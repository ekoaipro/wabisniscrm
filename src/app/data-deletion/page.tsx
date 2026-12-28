import type { Metadata } from 'next';
import { LegalPage, PrivacyContact } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Data Deletion Instructions — WABisnisCRM' };

export default function DataDeletionPage() {
  return (
    <LegalPage title="Data Deletion Instructions">
      <section><h2>Request deletion</h2><p>To request deletion of your information stored in WABisnisCRM, contact <PrivacyContact /> with the subject “Data deletion request”. Include your workspace or the business you contacted, the email or WhatsApp number associated with your records, and which information you want removed. Never send passwords, PINs or access tokens.</p></section>
      <section><h2>Verification and handling</h2><p>The administrator will need to verify your identity or authority before reviewing the request, locate the relevant records, and determine what can be deleted without affecting information belonging to others. If information must be retained for legal or security reasons, the administrator should explain the applicable restriction.</p><p>This page provides instructions, not an automatic deletion endpoint. Submitting an inquiry does not itself erase any records. Disconnecting WhatsApp does not automatically delete messages, contacts or backups.</p></section>
      <section><h2>Meta and WhatsApp copies</h2><p>Requests about records held by Meta or in the WhatsApp Business app may need to be handled through those services separately. If you are a workspace administrator, coordinate deletion with the deployment operator and avoid removing an active phone number simply to delete CRM data.</p></section>
    </LegalPage>
  );
}
