-- Mobile-origin text echoes. Existing messages are unchanged; false is
-- only a default marker for rows created before Coexistence.
alter table public.messages add column mobile_echo boolean not null default false;
alter table public.messages add constraint messages_mobile_echo_sender
  check (not mobile_echo or (sender_type = 'agent' and sender_id is null));

-- Only the signed webhook server may invoke this transaction.
-- The existing authenticated insert policy requires sender_id = auth.uid(),
-- so browser callers cannot impersonate mobile-origin rows.
create function public.persist_coexistence_text_echo(
  p_account_id uuid, p_config_id uuid, p_phone_id text, p_waba_id text,
  p_conversation_id uuid, p_wamid text, p_text text, p_created_at timestamptz
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  inserted_id uuid;
begin
  -- Block stale routing if credentials were replaced concurrently.
  perform 1 from public.whatsapp_config
    where id=p_config_id and account_id=p_account_id and phone_number_id=p_phone_id and waba_id=p_waba_id
      and status='connected'
    for share;
  if not found then return false; end if;

  perform 1 from public.conversations
    where id=p_conversation_id and account_id=p_account_id for update;
  if not found then return false; end if;

  if p_wamid is null or p_wamid !~ '^wamid\.[A-Za-z0-9_+=/.-]{1,512}$'
    or p_text is null or length(p_text) not between 1 and 65536
    or p_created_at is null or p_created_at > clock_timestamp() + interval '5 minutes'
    then return false; end if;

  insert into public.messages
    (conversation_id,sender_type,sender_id,content_type,content_text,message_id,status,created_at,mobile_echo)
  values
    (p_conversation_id,'agent',null,'text',p_text,p_wamid,'sent',p_created_at,true)
  on conflict (conversation_id,message_id) do nothing
  returning id into inserted_id;
  if inserted_id is null then return false; end if;

  -- Late echoes cannot overwrite a newer preview. No unread, status,
  -- first-inbound or assignment changes. Nothing triggers a new reply.
  update public.conversations
    set last_message_text=p_text, last_message_at=p_created_at, updated_at=now()
    where id=p_conversation_id and account_id=p_account_id
      and (last_message_at is null or last_message_at <= p_created_at);
  return true;
end;
$$;
revoke all on function public.persist_coexistence_text_echo(uuid,uuid,text,text,uuid,text,text,timestamptz)
  from public,anon,authenticated;
grant execute on function public.persist_coexistence_text_echo(uuid,uuid,text,text,uuid,text,text,timestamptz)
  to service_role;
