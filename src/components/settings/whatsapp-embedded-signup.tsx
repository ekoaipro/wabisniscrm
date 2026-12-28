'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, MessageCircle } from 'lucide-react';

declare global {
  interface Window {
    FB?: {
      init: (options: Record<string, unknown>) => void;
      login: (
        callback: (response: { authResponse?: { code?: string } }) => void,
        options: Record<string, unknown>,
      ) => void;
    };
    fbAsyncInit?: () => void;
  }
}

type SignupSession = { wabaId: string; phoneNumberId: string };



export function WhatsAppEmbeddedSignup() {
  const [sdkReady, setSdkReady] = useState(false);
  const [appId, setAppId] = useState('');
  const [configId, setConfigId] = useState('');
  const [configLoaded, setConfigLoaded] = useState(false);
  const [graphVersion, setGraphVersion] = useState('v21.0');
  const [connecting, setConnecting] = useState(false);
  const [pin, setPin] = useState('');
  const sessionRef = useRef<SignupSession | null>(null);
  const codeRef = useRef<string | null>(null);
  const finishingRef = useRef(false);

  const finishSignup = useCallback(async () => {
    if (!codeRef.current || !sessionRef.current || finishingRef.current) return;
    finishingRef.current = true;
    setConnecting(true);
    try {
      const response = await fetch('/api/whatsapp/embedded-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: codeRef.current,
          waba_id: sessionRef.current.wabaId,
          phone_number_id: sessionRef.current.phoneNumberId,
          pin: pin.trim() || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Gagal menghubungkan WhatsApp.');
      toast.success(result.registered
        ? 'WhatsApp berhasil terhubung dan terdaftar.'
        : 'WhatsApp terhubung. Registrasi webhook perlu pemeriksaan PIN bila diminta Meta.');
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menyelesaikan koneksi WhatsApp.');
    } finally {
      finishingRef.current = false;
      setConnecting(false);
      codeRef.current = null;
    }
  }, [pin]);

  useEffect(() => {
    let active = true;
    fetch('/api/whatsapp/embedded-signup', { cache: 'no-store' }).then((response) => response.json()).then((data) => {
      if (!active) return;
      if (data.configured && data.appId && data.configId) { setAppId(data.appId); setConfigId(data.configId); setGraphVersion(data.graphVersion || 'v21.0'); }
      setConfigLoaded(true);
    }).catch(() => { if (active) setConfigLoaded(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!appId || !configId) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://www.facebook.com' && event.origin !== 'https://web.facebook.com') return;
      if (typeof event.data !== 'string') return;
      try {
        const message = JSON.parse(event.data);
        if (message?.type !== 'WA_EMBEDDED_SIGNUP' || message?.event !== 'FINISH') return;
        const data = message.data ?? {};
        if (typeof data.waba_id !== 'string' || typeof data.phone_number_id !== 'string') {
          toast.error('Meta tidak mengirim WABA ID atau Phone Number ID. Coba ulangi proses.');
          return;
        }
        sessionRef.current = { wabaId: data.waba_id, phoneNumberId: data.phone_number_id };
        void finishSignup();
      } catch {
        // Ignore unrelated cross-window messages.
      }
    };
    window.addEventListener('message', onMessage);

    if (window.FB) {
      window.FB.init({ appId: appId, autoLogAppEvents: true, xfbml: false, version: graphVersion });
      setSdkReady(true);
    } else {
      window.fbAsyncInit = () => {
        window.FB?.init({ appId: appId, autoLogAppEvents: true, xfbml: false, version: graphVersion });
        setSdkReady(true);
      };
      if (!document.getElementById('facebook-jssdk')) {
        const script = document.createElement('script');
        script.id = 'facebook-jssdk';
        script.src = 'https://connect.facebook.net/en_US/sdk.js';
        script.async = true;
        script.defer = true;
        script.crossOrigin = 'anonymous';
        script.onerror = () => toast.error('Facebook SDK gagal dimuat. Periksa koneksi internet dan domain aplikasi Meta.');
        document.head.appendChild(script);
      }
    }
    return () => window.removeEventListener('message', onMessage);
  }, [appId, configId, finishSignup, graphVersion]);

  function launchSignup() {
    if (!window.FB || !sdkReady || !configId) {
      toast.error('Meta SDK belum siap atau konfigurasi Embedded Signup belum tersedia.');
      return;
    }
    sessionRef.current = null;
    codeRef.current = null;
    finishingRef.current = false;
    window.FB.login((response) => {
      const code = response.authResponse?.code;
      if (!code) {
        setConnecting(false);
        toast.info('Proses koneksi Meta dibatalkan atau belum selesai.');
        return;
      }
      codeRef.current = code;
      // Meta returns the authorization code and session-info message on separate channels.
      void finishSignup();
    }, {
      config_id: configId,
      response_type: 'code',
      override_default_response_type: true,
      extras: { setup: {} },
    });
  }

  if (!configLoaded) return <Card><CardContent className="flex items-center gap-2 py-5 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Memuat konfigurasi Meta...</CardContent></Card>;

  if (!appId || !configId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Hubungkan dengan Meta</CardTitle>
          <CardDescription>Embedded Signup belum dikonfigurasi pada environment browser.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Pastikan META_APP_ID dan META_EMBEDDED_SIGNUP_CONFIG_ID tersedia di Vercel, lalu redeploy.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hubungkan WhatsApp dengan Meta</CardTitle>
        <CardDescription>Buat atau pilih akun WhatsApp Business langsung dari WABisnisCRM. Token diproses dan disimpan di server.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="embedded-signup-pin">PIN verifikasi dua langkah (opsional)</Label>
          <Input
            id="embedded-signup-pin"
            inputMode="numeric"
            maxLength={6}
            placeholder="6 digit PIN Meta jika diminta"
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\\D/g, '').slice(0, 6))}
          />
          <p className="text-xs text-muted-foreground">Isi jika nomor memerlukan registrasi Cloud API dengan PIN. Jangan masukkan OTP SMS di sini.</p>
        </div>
        <Button onClick={launchSignup} disabled={!sdkReady || connecting} className="w-full">
          {connecting ? <Loader2 className="mr-2 size-4 animate-spin" /> : <MessageCircle className="mr-2 size-4" />}
          {connecting ? 'Menghubungkan...' : 'Hubungkan WhatsApp dengan Meta'}
        </Button>
      </CardContent>
    </Card>
  );
}
