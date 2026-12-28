import { metaApiBase } from './meta-version';
import { chooseSignupPhone, validTokenInspection } from './signup-validation';
import { isNumericMetaId } from './waba-pairing';

export function signupSettings() {
  const appId = process.env.META_APP_ID?.trim();
  const configId = process.env.META_EMBEDDED_SIGNUP_CONFIG_ID?.trim();
  const secret = process.env.META_APP_SECRET?.trim();
  // Reject multi-app secret lists: select exactly the configured app.
  return isNumericMetaId(appId) && isNumericMetaId(configId) && secret && !secret.includes(',')
    ? { appId, configId, secret } : null;
}

async function metaJson(url: URL, token?: string) {
  const response = await fetch(url, {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('Meta rejected the onboarding request.');
  return response.json();
}

export async function exchangeAndVerifySignup(settings: NonNullable<ReturnType<typeof signupSettings>>, code: string, wabaId: string, phoneId?: string) {
  const base = metaApiBase();
  const exchange = new URL(base + '/oauth/access_token');
  exchange.search = new URLSearchParams({ client_id: settings.appId, client_secret: settings.secret, code }).toString();
  const tokenResult = await metaJson(exchange);
  const token: unknown = tokenResult.access_token;
  if (typeof token !== 'string' || !token || token.length > 8192) throw new Error('Meta did not provide an access token.');
  const debug = new URL(base + '/debug_token');
  debug.searchParams.set('input_token', token);
  const inspection = await metaJson(debug, settings.appId + '|' + settings.secret);
  if (!validTokenInspection(inspection, settings.appId, wabaId)) throw new Error('The token does not grant the required app and WhatsApp permissions.');
  const phonesUrl = new URL(base + '/' + wabaId + '/phone_numbers');
  phonesUrl.searchParams.set('fields','id,display_phone_number');
  phonesUrl.searchParams.set('limit','100');
  const phoneList = await metaJson(phonesUrl, token);
  if (!Array.isArray(phoneList.data)) throw new Error('Meta did not return phone numbers for the selected account.');
  // Never follow a pagination URL containing untrusted endpoints or guess an ambiguous number.
  if (!phoneId && phoneList.paging?.next) throw new Error('Select an explicit phone number in Meta.');
  const phone = chooseSignupPhone<{ id: string }>(phoneList.data.filter((p: { id?: unknown }) => isNumericMetaId(p?.id)), phoneId);
  if (!phone) throw new Error('No unique matching phone number was verified.');
  const details = new URL(base + '/' + phone.id);
  details.searchParams.set('fields', 'id,display_phone_number,status,code_verification_status');
  const phoneInfo = await metaJson(details, token);
  if (phoneInfo.id !== phone.id) throw new Error('Phone identity mismatch.');
  return { token, phoneId: phone.id, displayPhone: typeof phoneInfo.display_phone_number === 'string' ? phoneInfo.display_phone_number.slice(0,64) : null,
    phoneStatus: typeof phoneInfo.status === 'string' ? phoneInfo.status.slice(0,64) : null };
}
