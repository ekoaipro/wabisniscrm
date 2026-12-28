-- New mobile media references, not an automatic upload or history import.
-- The trusted webhook derives the URL server-side from a numeric Meta media ID.
create function public.persist_coexistence_media_echo(
  p_account_id uuid, p_config_id uuid, p_phone_id text, p_waba_id text,
  p_conversation_id uuid, p_wamid text, p_kind text, p_text text,
  p_media_id text, p_mime_type text, p_created_at timestamptz
) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  inserted_id uuid;
begin
  perform 1 from public.whatsapp_config
    where id=p_config_id and account_id=p_account_id and phone_number_id=p_phone_id and waba_id=p_waba_id
      and status='connected'
    for share;
  if not found then return false; end if;
  perform 1 from public.conversations
    where id=p_conversation_id and account_id=p_account_id for update;
  if not found then return false; end if;

  if p_wamid is null or p_wamid !~ '^wamid\.[A-Za-z0-9_+=/.-]{1,512}$'
    or p_kind is null or p_kind not in ('image','video','audio','document')
    or p_media_id is null or p_media_id !~ '^[0-9]{1,32}$'
    or length(p_text) > 65536 or length(p_mime_type) > 128
    or (p_mime_type is not null and (
         p_mime_type !~ '^[a-z0-9.+-]+/[a-z0-9.+-]+$'
         or (p_kind <> 'document' and split_part(p_mime_type,'/',1) <> p_kind)
         or (p_kind = 'document' and split_part(p_mime_type,'/',1) not in ('application','text'))
       ))
    or p_created_at is null or p_created_at > clock_timestamp() + interval '5 minutes'
    then return false; end if;

  insert into public.messages
    (conversation_id,sender_type,sender_id,content_type,content_text,media_url,media_type,message_id,status,created_at,mobile_echo)
  values
    (p_conversation_id,'agent',null,p_kind,p_text,'/api/whatsapp/media/' || p_media_id,p_mime_type,p_wamid,'sent',p_created_at,true)
  on conflict (conversation_id,message_id) do nothing
  returning id into inserted_id;
  if inserted_id is null then return false; end if;

  update public.conversations
    set last_message_text=coalesce(nullif(p_text,''),'[' || p_kind || ']'),
        last_message_at=p_created_at,updated_at=now()
    where id=p_conversation_id and account_id=p_account_id
      and (last_message_at is null or last_message_at <= p_created_at);
  return true;
end;
$$;
revoke all on function public.persist_coexistence_media_echo(uuid,uuid,text,text,uuid,text,text,text,text,text,timestamptz)
  from public,anon,authenticated;
grant execute on function public.persist_coexistence_media_echo(uuid,uuid,text,text,uuid,text,text,text,text,text,timestamptz)
  to service_role;
