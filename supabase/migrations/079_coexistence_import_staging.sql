-- Staging only: no existing contact, conversation, message or automation is changed.
create table public.coexistence_import_sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null unique references public.accounts(id) on delete cascade,
  config_id uuid not null,
  phone_number_id text not null,
  waba_id text not null,
  requested_by uuid references auth.users(id) on delete set null,
  allow_history boolean not null default false,
  allow_contacts boolean not null default false,
  state text not null default 'open' check (state in ('open','stopped','denied','limit_reached')),
  reported_progress integer check (reported_progress between 0 and 100),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '24 hours',
  last_event_at timestamptz,
  check (allow_history or allow_contacts)
);
create table public.coexistence_import_items (
  session_id uuid not null references public.coexistence_import_sessions(id) on delete cascade,
  item_key text not null check (item_key ~ '^[0-9a-f]{64}$'),
  kind text not null check(kind in ('history','contact')),
  encrypted_payload text not null check (length(encrypted_payload) between 1 and 600000),
  source_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key(session_id,item_key)
);
create index coexistence_import_items_kind_idx on public.coexistence_import_items(session_id,kind,source_at desc);
alter table public.coexistence_import_sessions enable row level security;
alter table public.coexistence_import_items enable row level security;
revoke all on public.coexistence_import_sessions,public.coexistence_import_items from public,anon,authenticated;
grant select,insert,update,delete on public.coexistence_import_sessions,public.coexistence_import_items to service_role;

-- Locks the active approval row so stop/discard and ingestion serialize.
-- The RPC only stores vetted encrypted candidates; no triggers on live CRM.
create function public.stage_coexistence_import_batch(
  p_account_id uuid,p_config_id uuid,p_phone_id text,p_waba_id text,
  p_session_id uuid,p_kind text,p_progress integer,p_denied boolean,p_items jsonb
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  s public.coexistence_import_sessions%rowtype;
  n integer;
begin
  if p_kind is null or p_kind not in ('history','contact')
    or p_items is null or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items)>200
    or (p_progress is not null and p_progress not between 0 and 100)
    or p_denied is null then return false; end if;
  perform 1 from public.whatsapp_config where id=p_config_id and account_id=p_account_id
    and phone_number_id=p_phone_id and waba_id=p_waba_id and status='connected' for share;
  if not found then return false; end if;
  select * into s from public.coexistence_import_sessions where id=p_session_id and account_id=p_account_id
    and config_id=p_config_id and phone_number_id=p_phone_id and waba_id=p_waba_id for update;
  if not found or s.state<>'open' or s.expires_at<=clock_timestamp()
    or (p_kind='history' and not s.allow_history)
    or (p_kind='contact' and not s.allow_contacts) then return false; end if;
  if not exists(select 1 from public.profiles where user_id=s.requested_by and account_id=p_account_id and account_role in ('owner','admin')) then return false; end if;

  if p_denied then
    if p_kind<>'history' then return false; end if;
    update public.coexistence_import_sessions set state='denied',last_event_at=now() where id=s.id;
    return true;
  end if;

  -- Count distinct new keys so a replay never consumes the quota.
  select count(*) into n
  from (select distinct i.item_key from jsonb_to_recordset(p_items) as i(item_key text)
        where not exists(select 1 from public.coexistence_import_items old where old.session_id=s.id and old.item_key=i.item_key)) keys;
  if (select count(*) from public.coexistence_import_items where session_id=s.id)+n>10000 then
    update public.coexistence_import_sessions set state='limit_reached',last_event_at=now() where id=s.id;
    return false;
  end if;

  insert into public.coexistence_import_items(session_id,item_key,kind,encrypted_payload,source_at)
  select s.id,i.item_key,p_kind,i.encrypted_payload,i.source_at
  from jsonb_to_recordset(p_items) as i(item_key text,encrypted_payload text,source_at timestamptz)
  on conflict(session_id,item_key) do nothing;

  update public.coexistence_import_sessions
    set last_event_at=now(), reported_progress=case when p_kind='history' and p_progress is not null
      then greatest(coalesce(reported_progress,0),p_progress) else reported_progress end
    where id=s.id;
  return true;
end;
$$;
revoke all on function public.stage_coexistence_import_batch(uuid,uuid,text,text,uuid,text,integer,boolean,jsonb) from public,anon,authenticated;
grant execute on function public.stage_coexistence_import_batch(uuid,uuid,text,text,uuid,text,integer,boolean,jsonb) to service_role;
