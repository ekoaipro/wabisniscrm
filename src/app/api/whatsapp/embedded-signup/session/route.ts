import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { encrypt } from '@/lib/whatsapp/encryption';
import { signupSettings, exchangeAndVerifySignup } from '@/lib/whatsapp/signup-server';
import { isNumericMetaId } from '@/lib/whatsapp/waba-pairing';

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const { accountId, userId } = await requireRole('admin');
    if (request.headers.get('origin') !== new URL(request.url).origin || !request.headers.get('content-type')?.startsWith('application/json')) return error('Invalid request origin.', 403);
    const limit = checkRateLimit('whatsapp-signup:' + userId, RATE_LIMITS.whatsappAdmin);
    if (!limit.success) return rateLimitResponse(limit);
    const settings = signupSettings();
    if (!settings) return error('Embedded Signup is not configured.', 503);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return error('Invalid request.', 400);
    const db = supabaseAdmin();
    const now = new Date().toISOString();
    if (body.action === 'start') {
      if (body.mode !== 'cloud' && body.mode !== 'coexistence') return error('Invalid connection mode.', 400);
      // Remove expired transient drafts for this administrator only. Existing CRM records are untouched.
      const cleanup = await db.from('whatsapp_signup_drafts').delete().eq('account_id', accountId).eq('user_id', userId).lt('expires_at', now);
      if (cleanup.error) return error('Onboarding storage is unavailable. Apply the signup migration first.', 503);
      const result = await db.from('whatsapp_signup_drafts').insert({ account_id: accountId, user_id: userId, state: 'started', mode: body.mode, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() }).select('id').single();
      if (result.error) return error('Could not start onboarding.', 503);
      return NextResponse.json({ draftId: result.data.id });
    }
    if (body.action === 'discard') {
      if (typeof body.draftId !== 'string' || !uuid.test(body.draftId)) return error('Invalid draft.', 400);
      const discarded = await db.from('whatsapp_signup_drafts').delete().eq('id',body.draftId).eq('account_id',accountId).eq('user_id',userId).in('state',['started','verified','failed']);
      return discarded.error ? error('Could not discard draft.', 500) : NextResponse.json({ success:true });
    }
    if (body.action !== 'finish' || typeof body.draftId !== 'string' || !uuid.test(body.draftId) ||
        typeof body.code !== 'string' || !body.code || body.code.length > 4096 ||
        !isNumericMetaId(body.wabaId) || (body.phoneId != null && !isNumericMetaId(body.phoneId)) ||
        (body.mode !== 'cloud' && body.mode !== 'coexistence')) return error('Invalid completion data.', 400);
    // Atomic transition ensures only one request may exchange the one-time Meta code.
    const claim = await db.from('whatsapp_signup_drafts').update({ state: 'exchanging' })
      .eq('id', body.draftId).eq('account_id', accountId).eq('user_id', userId).eq('mode', body.mode).eq('state', 'started').gt('expires_at', now).select('id').maybeSingle();
    if (claim.error || !claim.data) return error('Onboarding session expired or already used.', 409);
    try {
      const result = await exchangeAndVerifySignup(settings, body.code, body.wabaId, body.phoneId);
      const { data: existing, error: existingError } = await db.from('whatsapp_config').select('account_id,phone_number_id').eq('phone_number_id',result.phoneId).maybeSingle();
      if (existingError || (existing && existing.account_id !== accountId)) throw new Error('Phone is already claimed by another workspace.');
      const saved = await db.from('whatsapp_signup_drafts').update({ state: 'verified', phone_number_id: result.phoneId, waba_id: body.wabaId, display_phone_number: result.displayPhone, phone_status: result.phoneStatus, encrypted_access_token: encrypt(result.token), expires_at: new Date(Date.now()+30*60_000).toISOString() })
        .eq('id',body.draftId).eq('account_id',accountId).eq('user_id',userId).eq('state','exchanging').select('id').single();
      if (saved.error) throw new Error('Could not save verified draft.');
      return NextResponse.json({ verified: true, draftId: saved.data.id, phoneId: result.phoneId, displayPhone: result.displayPhone, wabaId: body.wabaId, phoneStatus: result.phoneStatus, mode: body.mode, active: false });
    } catch {
      await db.from('whatsapp_signup_drafts').update({ state: 'failed', encrypted_access_token: null }).eq('id',body.draftId).eq('account_id',accountId).eq('user_id',userId).eq('state','exchanging');
      return error('Meta onboarding could not be verified. Check the app configuration, permissions and selected number. No active CRM connection was changed.', 422);
    }
  } catch (err) { return toErrorResponse(err); }
}
