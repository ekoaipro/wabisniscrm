import type { Metadata } from 'next';
import { LegalPage, PrivacyContact } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Privacy Policy — WABisnisCRM' };

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <section><h2>Scope</h2><p>WABisnisCRM provides a workspace for businesses to manage WhatsApp communications, contacts, templates, pipelines and automation. The business using the workspace determines the contacts and communications it manages.</p></section>
      <section><h2>Information processed</h2><p>Depending on enabled features, the service processes account details (name, email and workspace role), WhatsApp business and phone identifiers, contact names and phone numbers, message content, attachments, delivery status, tags, and related CRM activity. Meta access credentials and webhook verification credentials are used to connect the workspace to the WhatsApp Business Platform.</p></section>
      <section><h2>Purpose and sharing</h2><p>Information is used to authenticate users, provide CRM and messaging functionality, administer permissions, troubleshoot the service and support requested features. The deployment uses Vercel for hosting, Supabase for authentication, database and file storage, and Meta for WhatsApp messaging. If an administrator enables an optional AI provider, relevant conversation or knowledge data may be sent to that configured provider for the requested functionality.</p><p>WhatsApp data is not made publicly available by this integration. Workspace users must only access and use data they are authorized to handle.</p></section>
      <section><h2>Security and retention</h2><p>Workspace permissions, authenticated access and encrypted stored WhatsApp credentials help protect information. CRM records remain in the workspace until they are deleted under the workspace administrator’s retention practices or applicable obligations. Copies in backups or logs may remain for their configured retention periods.</p><p>Messages synchronized through an eligible Coexistence connection may also remain in the WhatsApp Business app and in Meta's services. Deleting CRM records does not automatically delete copies held by other services or message recipients.</p></section>
      <section><h2>Your choices and requests</h2><p>Contact <PrivacyContact /> for questions, access, correction or deletion requests. See the <a className="underline" href="/data-deletion">data deletion instructions</a>. Requests may require verification to protect other users and businesses.</p></section>
    </LegalPage>
  );
}
