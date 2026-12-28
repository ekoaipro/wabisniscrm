/** Accept only new, direct, text messages sent from the business phone.
 * Never interpret history, edits, revokes, statuses or contact sync as live messages.
 * The sender is the business itself; the recipient is the CRM contact.
 */
export type CoexistenceTextEcho = {
  id: string;
  recipientPhone?: string;
  recipientUserId?: string;
  timestamp: string;
  text: string;
};

function object(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}
function phone(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^\+?[\d\s().-]+$/.test(value)) return;
  const digits = value.replace(/\D/g, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : undefined;
}
function bsuid(value: unknown): string | undefined {
  return typeof value === 'string' && /^[A-Za-z]{2}\.(?:ENT\.)?[A-Za-z0-9]{4,64}$/.test(value)
    ? value : undefined;
}

export function echoPhoneEnabled(phoneId: string, configured: string | undefined): boolean {
  return /^\d{1,32}$/.test(phoneId) && (configured ?? '').split(',').some(id => id.trim() === phoneId);
}

export function parseCoexistenceTextEchoes(raw: unknown, now = Date.now()): { phoneId: string; messages: CoexistenceTextEcho[] } | null {
  const value = object(raw);
  const metadata = object(value?.metadata);
  const phoneId = metadata?.phone_number_id;
  const businessPhone = phone(metadata?.display_phone_number);
  if (value?.messaging_product !== 'whatsapp' || typeof phoneId !== 'string' ||
      !/^\d{1,32}$/.test(phoneId) || !businessPhone || !Array.isArray(value.message_echoes)) return null;
  const messages: CoexistenceTextEcho[] = [];
  for (const rawEcho of value.message_echoes) {
    const echo = object(rawEcho);
    if (!echo || echo.type !== 'text' || phone(echo.from) !== businessPhone) continue;
    const id = echo.id;
    const timestamp = echo.timestamp;
    const body = object(echo.text)?.body;
    if (typeof id !== 'string' || !/^wamid\.[A-Za-z0-9_+=/.-]{1,512}$/.test(id) ||
        typeof timestamp !== 'string' || !/^\d{10}$/.test(timestamp) ||
        typeof body !== 'string' || body.length === 0 || body.length > 65536 || body.includes('\u0000')) continue;
    const ms = Number(timestamp) * 1000;
    if (ms > now + 5 * 60_000) continue;
    const recipientPhone = phone(echo.to);
    const recipientUserId = bsuid(echo.to_user_id);
    // Explicit non-phone recipient values may be group or opaque IDs.
    // Do not infer a phone via digit stripping or the contacts array.
    if ((echo.to != null && !recipientPhone) || (echo.to_user_id != null && !recipientUserId) ||
        (!recipientPhone && !recipientUserId) || recipientPhone === businessPhone) continue;
    messages.push({ id, recipientPhone, recipientUserId, timestamp: new Date(ms).toISOString(), text: body });
  }
  return { phoneId, messages };
}
