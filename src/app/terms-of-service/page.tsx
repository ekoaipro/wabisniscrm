import type { Metadata } from 'next';
import { LegalPage, PrivacyContact } from '@/components/legal/legal-page';

export const metadata: Metadata = { title: 'Terms of Service — WABisnisCRM' };

export default function TermsOfServicePage() {
  return (
    <LegalPage title="Terms of Service">
      <section><h2>Use of the service</h2><p>WABisnisCRM provides CRM tools for authorized users of a business workspace. Access requires a valid account and the appropriate workspace permissions.</p></section>
      <section><h2>WhatsApp communications</h2><p>Users must have the necessary rights and consent to contact recipients, honor opt-outs, use approved templates where required, and comply with Meta’s WhatsApp Business policies and applicable law. Do not send unsolicited spam, impersonate others, or process data without authorization.</p><p>Meta controls its API availability, registration, message limits, pricing, policies and app review decisions. WABisnisCRM cannot guarantee delivery or approval.</p></section>
      <section><h2>Workspace responsibility</h2><p>Administrators are responsible for user access, safeguarding credentials, reviewing automated messages, and managing contacts and data retention. Do not disclose access tokens or passwords. Review any AI-generated content before relying on it.</p></section>
      <section><h2>Changes and support</h2><p>Features may change as third-party APIs and service requirements evolve. For support or questions about the service, contact <PrivacyContact />. See the <a className="underline" href="/privacy-policy">Privacy Policy</a> for information on data handling.</p></section>
    </LegalPage>
  );
}
