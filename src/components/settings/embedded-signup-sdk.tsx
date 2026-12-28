'use client';

import { useEffect, useRef, useState } from 'react';
import { parseSignupFinish, type SignupFinish, type SignupMode } from '@/lib/whatsapp/signup-validation';

type FacebookSdk = {
  init(options: { appId: string; version: string; cookie: boolean; xfbml: boolean }): void;
  login(callback: (response: { authResponse?: { code?: string } }) => void, options: Record<string, unknown>): void;
};
type Candidate = { draftId: string; displayPhone: string | null; phoneId: string; wabaId: string; phoneStatus: string | null; mode: SignupMode };
type Config = { appId: string; configId: string; version: string };

function getSdk() { return (window as Window & { FB?: FacebookSdk }).FB; }

async function session(body: Record<string, unknown>) {
  const response = await fetch('/api/whatsapp/embedded-signup/session', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Onboarding request failed.');
  return data;
}
export function EmbeddedSignupSdk({ config }: { config: Config }) {
  const [sdkReady, setSdkReady] = useState(false);
  const [mode, setMode] = useState<SignupMode>('coexistence');
  const [draftId, setDraftId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [verifyToken, setVerifyToken] = useState('');
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const pending = useRef<{ id: string; mode: SignupMode; code?: string; finish?: SignupFinish; submitted: boolean } | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let active = true;
    const initialize = () => {
      if (!active) return;
      const sdk = getSdk();
      if (!sdk) { setMessage('Meta SDK could not load.'); return; }
      sdk.init({ appId: config.appId, version: config.version, cookie: true, xfbml: false });
      setSdkReady(true);
    };
    if (getSdk()) { initialize(); return () => { active = false; }; }
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.onload = initialize;
    script.onerror = () => { if (active) setMessage('Meta SDK could not load. Check browser settings.'); };
    document.head.appendChild(script);
    return () => { active = false; script.onload = null; script.onerror = null; };
  }, [config.appId, config.version]);

  useEffect(() => {
    const finish = async () => {
      const current = pending.current;
      if (!current || current.submitted || !current.code || !current.finish) return;
      if (current.mode !== current.finish.mode) {
        pending.current = null; setBusy(false); setMessage('Meta returned a different onboarding mode. Start again.'); return;
      }
      current.submitted = true;
      if (timeout.current) clearTimeout(timeout.current);
      try {
        const result = await session({ action:'finish', draftId:current.id, code:current.code, ...current.finish });
        setCandidate(result as Candidate);
        setMessage('Meta assets verified. The active CRM connection has not changed.');
      } catch (e) { setMessage(e instanceof Error ? e.message : 'Verification failed.'); }
      finally { pending.current = null; setDraftId(null); setBusy(false); }
    };
    const listener = (event: MessageEvent) => {
      const current = pending.current;
      if (!current || current.submitted) return;
      const parsed = parseSignupFinish(event.origin, event.data);
      if (parsed) { current.finish = parsed; void finish(); }
    };
    window.addEventListener('message', listener);
    const poll = setInterval(() => { void finish(); }, 200);
    return () => {
      window.removeEventListener('message', listener); clearInterval(poll);
      if (timeout.current) clearTimeout(timeout.current);
      pending.current = null;
    };
  }, []);

  async function prepare() {
    setBusy(true); setCandidate(null); setMessage('');
    try { const result = await session({action:'start',mode}); setDraftId(result.draftId); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to prepare onboarding.'); }
    finally { setBusy(false); }
  }
  function launch() {
    const sdk = getSdk();
    if (!sdk || !draftId) return;
    setBusy(true); setMessage('');
    const current = { id:draftId, mode, submitted:false } as NonNullable<typeof pending.current>;
    pending.current = current;
    timeout.current = setTimeout(() => {
      if (pending.current === current && !current.submitted) {
        pending.current = null; setBusy(false); setDraftId(null); setMessage('Onboarding timed out. Start again.');
      }
    }, 10 * 60_000);
    try {
      sdk.login((response) => {
        if (pending.current !== current || current.submitted) return;
        const code = response.authResponse?.code;
        if (!code) {
          pending.current = null; if (timeout.current) clearTimeout(timeout.current);
          setBusy(false); setDraftId(null); setMessage('Meta signup was cancelled or did not return a code.'); return;
        }
        current.code = code;
      }, {
        config_id: config.configId, response_type:'code', override_default_response_type:true,
        extras: { setup: {}, ...(mode === 'coexistence' ? {featureType:'whatsapp_business_app_onboarding'} : {}) },
      });
    } catch {
      pending.current = null; if (timeout.current) clearTimeout(timeout.current);
      setBusy(false); setDraftId(null); setMessage('Unable to open Meta signup.');
    }
  }
  async function activate() {
    if (!candidate || !confirm || !verifyToken) return;
    setBusy(true);
    try {
      await session({action:'activate',draftId:candidate.draftId,confirm,verifyToken});
      setCandidate(null); setConfirm(false); setVerifyToken('');
      setMessage('Connection saved. Refresh Settings and test a real incoming and outgoing message. No historical chats were imported.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Activation failed.'); }
    finally { setBusy(false); }
  }
  async function discard() {
    if (!candidate) return;
    setBusy(true);
    try { await session({action:'discard',draftId:candidate.draftId}); setCandidate(null); setConfirm(false); setVerifyToken(''); setMessage('Verified draft discarded.'); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to discard draft.'); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-3 rounded-md border p-4">
      <h3 className="font-medium">Embedded Signup (v4) — verify a connection</h3>
      <label className="block">Connection mode
        <select className="mt-1 block w-full rounded border bg-background p-2" value={mode} disabled={busy || !!draftId} onChange={(e) => setMode(e.target.value as SignupMode)}>
          <option value="coexistence">Existing WhatsApp Business app (Coexistence)</option>
          <option value="cloud">Cloud API only</option>
        </select>
      </label>
      {draftId ? (
        <button type="button" className="rounded bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50" disabled={busy || !sdkReady} onClick={launch}>Continue with Meta</button>
      ) : (
        <button type="button" className="rounded bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50" disabled={busy || !sdkReady || !!candidate} onClick={prepare}>Prepare secure signup</button>
      )}
      <p role="status" className="text-muted-foreground">{message || (!sdkReady ? 'Loading Meta SDK…' : 'Choose the option offered by Meta. Never delete the existing mobile account.')}</p>
      {candidate && <div className="space-y-2 rounded border p-3">
        <p className="font-semibold">Verified draft — NOT active</p>
        <p>Phone: {candidate.displayPhone ?? candidate.phoneId}</p>
        <p>WABA: {candidate.wabaId}</p>
        <p>Meta status: {candidate.phoneStatus ?? 'Unknown'}</p>
        <p>Activation is available only for a workspace without a saved WhatsApp configuration. Existing credentials cannot be replaced. Meta must confirm that the phone is connected and the app subscribed. Draft expires after 30 minutes.</p>
        <label className="block">Meta webhook verify token
          <input type="password" autoComplete="off" maxLength={256} className="mt-1 block w-full rounded border bg-background p-2" value={verifyToken} disabled={busy} onChange={(e) => setVerifyToken(e.target.value)} />
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={confirm} disabled={busy} onChange={(e) => setConfirm(e.target.checked)} />
          I confirm this is the intended first connection. Do not replace existing configuration, change the mobile account, or import chat history.
        </label>
        <button type="button" className="rounded bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50" disabled={busy || !confirm || !verifyToken.trim()} onClick={() => void activate()}>Verify and activate first connection</button>
        <button type="button" className="rounded border px-3 py-2" disabled={busy} onClick={() => void discard()}>Discard draft</button>
      </div>}
    </div>
  );
}
