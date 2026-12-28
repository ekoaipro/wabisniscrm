import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { hostedSignupUrl } from '@/lib/whatsapp/hosted-signup';

/** Read-only configuration. Never returns tokens, app secrets or changes a workspace. */
export async function GET() {
  try {
    await requireRole('admin');
    const url = hostedSignupUrl(process.env.META_HOSTED_SIGNUP_URL);
    return NextResponse.json({ available: Boolean(url), url });
  } catch (error) {
    return toErrorResponse(error);
  }
}
