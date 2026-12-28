-- Explicit review of staged data. History is deliberately isolated from live
-- messages (the live INSERT trigger advances customer-service timestamps).
alter table public.coexistence_import_items add column review_result text
  check (review_result in ('archived','already_archived','contact_created','contact_existing','identity_conflict','unsupported'));
alter table public.coexistence_import_items add column reviewed_at timestamptz;

create table public.coexistence_history_archive (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  phone_number_id text not null,
  waba_id text not null,
  item_key text not null check (item_key ~ '^[0-9a-f]{64}$'),
  encrypted_payload text not null check (length(encrypted_payload) between 1 and 600000),
  source_at timestamptz not null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz not null default now(),
  unique(account_id,phone_number_id,waba_id,item_key)
);
create index coexistence_history_archive_page_idx on public.coexistence_history_archive(account_id,source_at desc,id desc);
alter table public.coexistence_history_archive enable row level security;
revoke all on public.coexistence_history_archive from public,anon,authenticated;
grant select,insert,delete on public.coexistence_history_archive to service_role;

-- This is invoked only by the trusted server, which authenticates the
-- reviewer and verifies/decrypts the exact staged payload. The browser cannot
-- provide contact data or ciphertext to this RPC.
create function public.review_coexistence_import_item(
  p_account uuid,p_user uuid,p_session uuid,p_key text,p_cipher text,
  p_kind text,p_phone text,p_wa_user_id text,p_name text,p_variants text[]
) returns text
language plpgsql security invoker set search_path=''
as $$
declare
  s public.coexistence_import_sessions%rowtype;
  i public.coexistence_import_items%rowtype;
  result text;
  existing public.contacts%rowtype;
  new_id uuid;
begin
  -- Preserve the same config -> session lock order as ingestion.
  select * into s from public.coexistence_import_sessions where id=p_session and account_id=p_account;
  if not found then return 'unavailable'; end if;
  perform 1 from public.whatsapp_config where id=s.config_id and account_id=p_account
    and phone_number_id=s.phone_number_id and waba_id=s.waba_id and status='connected' for share;
  if not found then return 'unavailable'; end if;
  select * into s from public.coexistence_import_sessions where id=p_session and account_id=p_account for update;
  if not found or s.state='denied' or (s.state='open' and s.expires_at>clock_timestamp()) then return 'unavailable'; end if;
  perform 1 from public.profiles where user_id=p_user and account_id=p_account and account_role in ('owner','admin') for share;
  if not found then return 'unavailable'; end if;
  perform 1 from public.profiles where user_id=s.requested_by and account_id=p_account and account_role in ('owner','admin') for share;
  if not found then return 'unavailable'; end if;
  select * into i from public.coexistence_import_items where session_id=s.id and item_key=p_key for update;
  if not found or i.encrypted_payload is distinct from p_cipher or i.kind is distinct from p_kind
    or (i.kind='history' and not s.allow_history) or (i.kind='contact' and not s.allow_contacts) then return 'unavailable'; end if;
  if i.review_result is not null then return i.review_result; end if;

  if i.kind='history' then
    insert into public.coexistence_history_archive(account_id,phone_number_id,waba_id,item_key,encrypted_payload,source_at,approved_by)
    values(p_account,s.phone_number_id,s.waba_id,i.item_key,i.encrypted_payload,i.source_at,p_user)
    on conflict(account_id,phone_number_id,waba_id,item_key) do nothing returning id into new_id;
    result:=case when new_id is null then 'already_archived' else 'archived' end;
  elsif p_phone is null or p_phone !~ '^[1-9][0-9]{7,14}$' then
    -- No guessing a missing phone from username/BSUID.
    result:='unsupported';
  elsif p_wa_user_id is not null and p_wa_user_id !~ '^[A-Za-z]{2}\.(ENT\.)?[A-Za-z0-9]{4,64}$'
    or length(p_name)>256 or p_variants is null or cardinality(p_variants)>8 or not(p_phone=any(p_variants)) then
    return 'unavailable';
  else
    -- An exact existing contact is never updated. Suspected trunk-prefix
    -- or mismatching BSUID identities are held for manual review.
    select * into existing from public.contacts where account_id=p_account and phone_normalized=p_phone for share;
    if found then
      if (p_wa_user_id is not null and existing.wa_user_id is not null and existing.wa_user_id<>p_wa_user_id)
        or exists(select 1 from public.contacts c where c.account_id=p_account and c.id<>existing.id and c.wa_user_id=p_wa_user_id) then
        result:='identity_conflict';
      else result:='contact_existing'; end if;
    elsif exists(select 1 from public.contacts c where c.account_id=p_account and
      (c.phone_normalized=any(p_variants) or (p_wa_user_id is not null and c.wa_user_id=p_wa_user_id))) then
      result:='identity_conflict';
    else
      insert into public.contacts(account_id,user_id,phone,name,wa_user_id)
      values(p_account,p_user,p_phone,coalesce(nullif(btrim(p_name),''),p_phone),p_wa_user_id)
      on conflict do nothing returning id into new_id;
      -- A racing exact-phone/BSUID insert is never overwritten.
      result:=case when new_id is null then 'identity_conflict' else 'contact_created' end;
    end if;
  end if;
  update public.coexistence_import_items set review_result=result,reviewed_at=now()
    where session_id=s.id and item_key=i.item_key;
  return result;
end;
$$;
revoke all on function public.review_coexistence_import_item(uuid,uuid,uuid,text,text,text,text,text,text,text[]) from public,anon,authenticated;
grant execute on function public.review_coexistence_import_item(uuid,uuid,uuid,text,text,text,text,text,text,text[]) to service_role;
