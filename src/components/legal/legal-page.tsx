import type { ReactNode } from 'react';

export function LegalLinks() {
  return (
    <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
      <a className="hover:underline" href="/privacy-policy">Privacy Policy</a>
      <a className="hover:underline" href="/terms-of-service">Terms of Service</a>
      <a className="hover:underline" href="/data-deletion">Data Deletion</a>
    </nav>
  );
}

export function PrivacyContact() {
  const email = process.env.PRIVACY_CONTACT_EMAIL?.trim();
  const valid = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  return valid ? (
    <a className="break-all underline" href={'mailto:' + email}>{email}</a>
  ) : (
    <span>the administrator of the workspace or business that uses WABisnisCRM to communicate with you</span>
  );
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
      <a href="/login" className="text-sm font-semibold text-primary">WABisnisCRM</a>
      <h1 className="mt-5 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: 28 December 2026</p>
      <article className="mt-8 space-y-6 leading-relaxed [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mb-2 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </article>
      <footer className="mt-10 border-t pt-6"><LegalLinks /></footer>
    </main>
  );
}
