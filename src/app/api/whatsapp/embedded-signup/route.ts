import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { metaApiVersion } from '@/lib/whatsapp/meta-version';
import { signupSettings } from '@/lib/whatsapp/signup-server';
import { hostedSignupUrl } from '@/lib/whatsapp/hosted-signup';

/** Read-only configuration. Never returns tokens, app secrets or changes a workspace. */
export async function GET() {
  try {
    await requireRole('admin');
    const url = hostedSignupUrl(process.env.META_HOSTED_SIGNUP_URL);
    const settings = signupSettings();
    return NextResponse.json({ available: Boolean(url), url, sdk: settings ? { appId: settings.appId, configId: settings.configId, version: metaApiVersion() } : null });
  } catch (error) {
    return toErrorResponse(error);
  }
}
