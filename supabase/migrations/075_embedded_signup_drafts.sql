-- Staging only: never updates whatsapp_config or existing tenant data.
create table public.whatsapp_signup_drafts (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  state text not null check (state in ('started','exchanging','verified','failed','consumed')),
  mode text not null check (mode in ('cloud','coexistence')),
  phone_number_id text,
  waba_id text,
  display_phone_number text,
  phone_status text,
  encrypted_access_token text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (encrypted_access_token is null or state = 'verified')
);
create index whatsapp_signup_drafts_owner_idx on public.whatsapp_signup_drafts(account_id,user_id,expires_at);
alter table public.whatsapp_signup_drafts enable row level security;
revoke all on public.whatsapp_signup_drafts from public, anon, authenticated;
grant select, insert, update, delete on public.whatsapp_signup_drafts to service_role;
-- No browser RLS policies: only the server role with explicit user/account scoping accesses drafts.
