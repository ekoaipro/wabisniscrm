import { NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { requireRole, UnauthorizedError, ForbiddenError, toErrorResponse } from '@/lib/auth/account'
import { verifyPhoneNumber, listWabaPhoneNumbers, subscribeWabaToApp, registerPhoneNumber } from '@/lib/whatsapp/meta-api'
import { phoneNumberBelongsToWaba } from '@/lib/whatsapp/waba-pairing'
import { encrypt } from '@/lib/whatsapp/encryption'
import { metaApiBase, metaApiVersion } from '@/lib/whatsapp/meta-version'
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit'

let admin: ReturnType<typeof createAdminClient> | null = null
function supabaseAdmin(): any {
  if (!admin) admin = createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )
  return admin
}

export async function GET() {
  const appId = process.env.META_APP_ID
  const configId = process.env.META_EMBEDDED_SIGNUP_CONFIG_ID
  if (!appId || !configId) {
    return NextResponse.json({ configured: false }, { status: 200 })
  }
  return NextResponse.json({ configured: true, appId, configId, graphVersion: metaApiVersion() })
}

export async function POST(request: Request) {
  try {
    const { accountId, userId } = await requireRole('admin')
    const limit = checkRateLimit(`whatsapp-embedded-signup:${userId}`, RATE_LIMITS.whatsappAdmin)
    if (!limit.success) return rateLimitResponse(limit)

    const appId = process.env.META_APP_ID
    const appSecret = process.env.META_APP_SECRET
    if (!appId || !appSecret) {
      return NextResponse.json({ error: 'Konfigurasi META_APP_ID atau META_APP_SECRET belum tersedia di server.' }, { status: 503 })
    }

    const body = await request.json()
    const code = typeof body.code === 'string' ? body.code : ''
    const wabaId = typeof body.waba_id === 'string' ? body.waba_id : ''
    const phoneNumberId = typeof body.phone_number_id === 'string' ? body.phone_number_id : ''
    const pin = typeof body.pin === 'string' ? body.pin : ''
    if (!code || !/^\d+$/.test(wabaId) || !/^\d+$/.test(phoneNumberId)) {
      return NextResponse.json({ error: 'Authorization code, WABA ID, atau Phone Number ID tidak valid.' }, { status: 400 })
    }
    if (pin && !/^\d{6}$/.test(pin)) {
      return NextResponse.json({ error: 'PIN harus terdiri dari 6 digit.' }, { status: 400 })
    }

    const graph = metaApiBase()
    const exchangeUrl = new URL(`${graph}/oauth/access_token`)
    exchangeUrl.searchParams.set('client_id', appId)
    exchangeUrl.searchParams.set('client_secret', appSecret)
    exchangeUrl.searchParams.set('code', code)
    const exchange = await fetch(exchangeUrl, { method: 'GET', cache: 'no-store' })
    const exchangeData = await exchange.json()
    if (!exchange.ok || typeof exchangeData.access_token !== 'string') {
      console.error('[embedded-signup] Meta code exchange failed', exchangeData?.error?.code, exchangeData?.error?.fbtrace_id)
      return NextResponse.json({ error: exchangeData?.error?.message || 'Meta gagal menukar authorization code.' }, { status: 400 })
    }
    const accessToken = exchangeData.access_token as string

    const phoneInfo = await verifyPhoneNumber({ phoneNumberId, accessToken })
    const wabaPhones = await listWabaPhoneNumbers({ wabaId, accessToken })
    if (!phoneNumberBelongsToWaba(wabaPhones, phoneNumberId)) {
      return NextResponse.json({ error: 'Nomor telepon yang dipilih tidak terdaftar pada WhatsApp Business Account yang dikembalikan Meta.' }, { status: 400 })
    }

    const { data: claimed, error: claimedError } = await supabaseAdmin()
      .from('whatsapp_config').select('account_id').eq('phone_number_id', phoneNumberId).neq('account_id', accountId).maybeSingle()
    if (claimedError) throw claimedError
    if (claimed) return NextResponse.json({ error: 'Nomor WhatsApp ini sudah terhubung ke workspace lain.' }, { status: 409 })

    await subscribeWabaToApp({ wabaId, accessToken })
    let registeredAt: string | null = null
    let registrationError: string | null = null
    if (pin) {
      try {
        await registerPhoneNumber({ phoneNumberId, accessToken, pin })
        registeredAt = new Date().toISOString()
      } catch (error) {
        registrationError = error instanceof Error ? error.message : 'Registrasi nomor gagal.'
      }
    }

    const { data: existing, error: existingError } = await supabaseAdmin()
      .from('whatsapp_config').select('id, verify_token, registered_at, phone_number_id').eq('account_id', accountId).maybeSingle()
    if (existingError) throw existingError

    const row = {
      phone_number_id: phoneNumberId,
      waba_id: wabaId,
      access_token: encrypt(accessToken),
      verify_token: existing?.verify_token ?? null,
      status: registrationError ? 'disconnected' : 'connected',
      connected_at: registrationError ? null : new Date().toISOString(),
      registered_at: registeredAt ?? (existing?.phone_number_id === phoneNumberId ? existing.registered_at : null),
      subscribed_apps_at: new Date().toISOString(),
      last_registration_error: registrationError,
      updated_at: new Date().toISOString(),
    }
    const write = existing
      ? await supabaseAdmin().from('whatsapp_config').update(row).eq('account_id', accountId)
      : await supabaseAdmin().from('whatsapp_config').insert({ account_id: accountId, user_id: userId, ...row })
    if (write.error) throw write.error

    return NextResponse.json({
      success: true,
      registered: Boolean(row.registered_at),
      registration_error: registrationError,
      phone_info: { display_phone_number: phoneInfo.display_phone_number, verified_name: phoneInfo.verified_name },
    })
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) return toErrorResponse(error)
    console.error('[embedded-signup] Completion failed:', error instanceof Error ? error.message : 'unknown error')
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal menyelesaikan koneksi WhatsApp.' }, { status: 500 })
  }
}
