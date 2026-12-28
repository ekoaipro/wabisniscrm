-- First connection only. Never UPDATE/DELETE existing whatsapp_config or CRM data.
-- Server verifies Meta immediately before calling; the RPC rechecks the live role
-- and locks the draft so discard/replay cannot race its consumption.
create function public.activate_whatsapp_signup_draft(
  p_draft_id uuid, p_account_id uuid, p_user_id uuid,
  p_expected_token text, p_verify_token text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  d public.whatsapp_signup_drafts%rowtype;
  config_id uuid;
begin
  perform 1 from public.profiles
    where user_id = p_user_id and account_id = p_account_id
      and account_role in ('owner', 'admin')
    for update;
  if not found then raise exception 'Admin role required' using errcode = '42501'; end if;

  select * into d from public.whatsapp_signup_drafts
    where id = p_draft_id and account_id = p_account_id and user_id = p_user_id
    for update;
  if not found or d.state <> 'verified' or d.expires_at <= clock_timestamp()
    or d.encrypted_access_token is null
    or d.encrypted_access_token is distinct from p_expected_token
    or d.phone_number_id is null or d.waba_id is null
    or p_verify_token is null or length(p_verify_token) = 0 then
    raise exception 'Draft expired or changed' using errcode = '22023';
  end if;

  -- Serializes with concurrent legacy config writes for the short transaction.
  -- Existing unique account/phone constraints remain the final protection.
  lock table public.whatsapp_config in share row exclusive mode;
  if exists (select 1 from public.whatsapp_config
    where account_id = p_account_id or phone_number_id = d.phone_number_id
       or waba_id = d.waba_id) then
    raise exception 'Existing WhatsApp configuration must be preserved' using errcode = '23505';
  end if;

  insert into public.whatsapp_config
    (account_id, user_id, phone_number_id, waba_id, access_token, verify_token,
      status, connected_at, subscribed_apps_at, registered_at)
  values (p_account_id, p_user_id, d.phone_number_id, d.waba_id,
    d.encrypted_access_token, p_verify_token, 'connected', now(), now(), null)
  returning id into config_id;

  -- Inbound registration proof is deliberately left unset until actual delivery.
  update public.whatsapp_signup_drafts set state = 'consumed', encrypted_access_token = null
    where id = d.id;
  return config_id;
end;
$$;
revoke all on function public.activate_whatsapp_signup_draft(uuid, uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.activate_whatsapp_signup_draft(uuid, uuid, uuid, text, text)
  to service_role;
