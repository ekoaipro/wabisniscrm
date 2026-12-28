import { isNumericMetaId } from './waba-pairing';

export type SignupMode = 'cloud' | 'coexistence';
export type SignupFinish = { mode: SignupMode; wabaId: string; phoneId?: string };

export function parseSignupFinish(origin: string, raw: unknown): SignupFinish | null {
  if (!['https://www.facebook.com', 'https://web.facebook.com', 'https://business.facebook.com'].includes(origin)) return null;
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!data || data.type !== 'WA_EMBEDDED_SIGNUP') return null;
    const mode = data.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING' ? 'coexistence' :
      data.event === 'FINISH' ? 'cloud' : null;
    if (!mode || !isNumericMetaId(data.data?.waba_id)) return null;
    const phoneId = data.data.phone_number_id;
    if (phoneId != null && !isNumericMetaId(phoneId)) return null;
    return { mode, wabaId: data.data.waba_id, ...(phoneId ? { phoneId } : {}) };
  } catch { return null; }
}

export function chooseSignupPhone<T extends { id: string }>(phones: readonly T[], wanted?: string): T | null {
  if (wanted) return phones.find((p) => p.id === wanted) ?? null;
  return phones.length === 1 ? phones[0] : null;
}

export function validTokenInspection(raw: unknown, appId: string, wabaId: string): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const d = (raw as { data?: Record<string, unknown> }).data;
  if (!d || d.is_valid !== true || d.app_id !== appId || !Array.isArray(d.scopes)) return false;
  if (!['whatsapp_business_management','whatsapp_business_messaging'].every((s) => (d.scopes as unknown[]).includes(s))) return false;
  // If Meta supplies granular target restrictions, reject a mismatched WABA.
  if (Array.isArray(d.granular_scopes)) {
    for (const item of d.granular_scopes) {
      if (item?.scope === 'whatsapp_business_management' && Array.isArray(item.target_ids) && !item.target_ids.includes(wabaId)) return false;
    }
  }
  return true;
}
