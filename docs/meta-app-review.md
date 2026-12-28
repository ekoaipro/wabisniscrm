# WABisnisCRM — Meta App Review readiness (development branch)

## Audit (base d5b642f01c03696e4fa9b886e89721cfa82b1ba5)
- Existing WhatsApp API saves manually supplied WABA/phone IDs, encrypted token and verify token. An admin role is required. The schema enforces one configuration per account and unique phone numbers. Do not silently replace the test configuration.
- Incoming webhook verifies the app signature and routes by phone-number ID; the current handler handles messages and template events, not Coexistence historical imports or all SMB echo/state events.
- Existing template management and send API support the required review demonstration. The current test number returned PENDING despite VERIFIED, and Meta declined send with 133010; no successful real send has been established.
- No previous legal pages or Embedded Signup flow found in the source tree.
- No database schema change is included in this phase.

## Added in this phase
- Public /privacy-policy, /terms-of-service, /data-deletion pages. Review the actual operator identity, contact email, retention, subprocessors and applicable obligations before deployment. Set PRIVACY_CONTACT_EMAIL to a monitored, approved public mailbox. The last page is the instructions URL, not a signed_request callback.
- Admin-only launcher for an operator-configured Meta-hosted link. It opens Meta directly and never changes the stored WhatsApp configuration. The launcher is unavailable until META_HOSTED_SIGNUP_URL is set. Only official HTTPS Meta hosts are allowed; don't accept an arbitrary user URL.
- Coexistence guidance in Settings > WhatsApp. Select coexistence only if Meta offers the option; never delete the mobile account.

## Remaining work before a real onboarding
1. Complete App Review for whatsapp_business_messaging and whatsapp_business_management, and any other permissions actually requested by the Meta login configuration. Use a registered test/production sender and record real outbound delivery and template creation; do not fabricate proof.
2. Set app icon, category, Privacy Policy URL and Data Deletion Instructions URL after the legal content is approved and deployed. Confirm the appropriate business contact. Deploy pages only after review.
3. Obtain the official Meta-hosted configuration URL and confirm it offers Coexistence for the active WhatsApp Business app in the supported region. Hosted signup requires an approved partner/provider and is not guaranteed to offer every signup variation.
4. A complete automatic integration still requires authenticated onboarding sessions, signed account_update/PARTNER_ADDED handling, server-side asset/token retrieval, cryptographic verification of account/phone/app ownership, idempotent pending connections, explicit administrator confirmation, and account-scoped storage. Do not infer tenant ownership from a WABA ID or webhook alone. Never expose tokens in browser responses or logs.
5. User-facing coexistence sync requires implementing and testing smb_message_echoes, smb_app_state_sync and history payloads (tenant routing, deduplication, consent, media handling), then verifying both mobile and CRM send/receive. Historical synchronization is not implemented by this release.
6. The existing manual setup can connect a properly authorized and registered phone with credentials provisioned by Meta. Do not save over the test number without explicit confirmation; do not call register on a coexistence phone unless the documented flow requires it. Existing configuration is not modified by the launcher.
7. Confirm public URLs, role restrictions, invalid-host cases, manual connection behavior and regression tests in a non-production environment before merge.

No production redeploy, database data deletion, automatic credential changes, or partner application submission is performed by this branch.

## Phase 2: self-hosted v4 verification draft
- Add META_EMBEDDED_SIGNUP_CONFIG_ID (approved v4 configuration with the WhatsApp Business app onboarding option when eligible). Reuse META_APP_ID, META_APP_SECRET, META_API_VERSION, ENCRYPTION_KEY and existing Supabase variables. The app secret never goes to the browser. Allow the exact production origin in the Meta login configuration. Test SDK popups and Meta's permissions on a non-production workspace before enabling this.
- Migration 075 creates a new server-only RLS table, not an alteration of existing config. Apply it via normal reviewed migration flow. The admin starts a short-lived session, confirms the chosen signup mode in Meta, sends a one-time code, and receives a verified draft. Server checks app ID/required permissions via debug_token, confirms selected WABA/phone membership, rejects foreign workspace claims, and encrypts the access token. No registration, subscription, migration or active config write is executed. Drafts expire logically after 30 minutes; expired drafts of the same administrator are removed on the next start. Add scheduled database cleanup before production for inactive administrators. Explicit discard deletes only the administrator's transient draft.
- Current limitation: no activation endpoint yet. Existing one-per-account config stays exactly as it is; to activate an approved candidate safely, implement transactional confirmation with an audited backup and a verified subscription/connected state, plus explicit authorization to replace the old connection. Do not activate if Meta returns PENDING.
- Coexistence events and historical message import remain a separate integration task. Verify Meta's current event schema, consent, deduplication and account-scoped persistence before enabling them.
- App Review still requires actual real send and template videos; drafts do not prove approval or successful delivery.

## Phase 3: safe first activation
- Migration 076 adds a service-role-only, SECURITY INVOKER transaction. It checks current owner/admin membership, locks the draft, rejects existing account/phone/WABA configurations, inserts only a first configuration, and consumes the draft atomically. No existing row is overwritten. It requires the verified draft's unchanged encrypted token; plaintext credentials never go to the browser.
- Activation requires explicit confirmation and the Meta webhook verify token. Meta token, WABA membership, CONNECTED/VERIFIED phone status, exact app subscription are rechecked live. This path makes read-only Meta requests; it never calls register, deregister, subscribe or migrates a mobile account. Complete the subscription in Meta first. It does not claim actual inbound proof; check real delivery.
- Existing workspace owners must NOT reset or remove their saved configuration to use this flow. A separate empty workspace with a distinct WABA is required; a safe migration/multi-number model is a separate project. Coexistence echo/history/state events are explicitly excluded from live incoming message processing, preventing automatic replies to historical/mobile-originated data. Full synchronization is not implemented.
- Apply 075 then 076 only after clean migration replay and a reviewed deployment. Test live Meta in a non-production workspace; no production state is modified by this branch.
