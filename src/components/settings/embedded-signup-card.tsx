'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from '@/components/ui/card';
import { CoexistenceImportPanel } from './coexistence-import-panel';
import { EmbeddedSignupSdk } from './embedded-signup-sdk';
import { hostedSignupUrl } from '@/lib/whatsapp/hosted-signup';

export function EmbeddedSignupCard({ enabled }: { enabled: boolean }) {
  const [sdk, setSdk] = useState<{ appId: string; configId: string; version: string } | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch('/api/whatsapp/embedded-signup', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => response.ok ? response.json() : null)
      .then((payload) => {
        if (!controller.signal.aborted) {
          setUrl(hostedSignupUrl(payload?.url));
          setSdk(payload?.sdk ?? null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setUrl(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [enabled]);

  if (!enabled) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Connect WhatsApp Business app (Coexistence)</CardTitle>
        <CardDescription>Meta-hosted Embedded Signup — administrator setup</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>Keep your existing WhatsApp Business app when Meta offers the coexistence option. Do not delete or migrate your existing phone number.</p>
        <p>Meta must approve the app and provide an eligible signup configuration. Opening signup does not change or replace the saved CRM connection.</p>
        {loading ? <p role="status">Checking onboarding availability…</p> : url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground">
            Open Meta Embedded Signup
          </a>
        ) : (
          <p role="status" className="rounded-md border p-3 text-muted-foreground">
            Hosted signup is not configured. Complete Meta App Review and set META_HOSTED_SIGNUP_URL to the official link from your Meta app dashboard.
          </p>
        )}
        {sdk && <EmbeddedSignupSdk config={sdk} />}
        <CoexistenceImportPanel />
        <p className="text-muted-foreground">After Meta completes onboarding, have the administrator verify the approved phone, WABA and token using the manual configuration below. The hosted flow does not exchange tokens here; the separate v4 setup above can verify a draft server-side. The verified v4 draft can activate only a first connection after explicit confirmation. Existing configurations are preserved; historical chats can be staged for review but are not merged into the live Inbox.</p>
        <a className="underline" href="/privacy-policy">Privacy Policy</a>
        {' · '}
        <a className="underline" href="/data-deletion">Data deletion instructions</a>
      </CardContent>
    </Card>
  );
}
