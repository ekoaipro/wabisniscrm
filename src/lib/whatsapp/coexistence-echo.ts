/** Accept only new, direct, supported messages sent from the business phone.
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

export type CoexistenceMediaKind = 'image' | 'video' | 'audio' | 'document';
export type CoexistenceMediaEcho = Omit<CoexistenceTextEcho, 'text'> & {
  kind: CoexistenceMediaKind;
  mediaId: string;
  mimeType: string | null;
  text: string | null;
};
export type CoexistenceEcho = (CoexistenceTextEcho & { kind: 'text' }) | CoexistenceMediaEcho;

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

export function parseCoexistenceEchoes(raw: unknown, now = Date.now()): { phoneId: string; messages: CoexistenceEcho[] } | null {
  const value = object(raw);
  const metadata = object(value?.metadata);
  const phoneId = metadata?.phone_number_id;
  const businessPhone = phone(metadata?.display_phone_number);
  if (value?.messaging_product !== 'whatsapp' || typeof phoneId !== 'string' ||
      !/^\d{1,32}$/.test(phoneId) || !businessPhone || !Array.isArray(value.message_echoes)) return null;
  const messages: CoexistenceEcho[] = [];
  for (const rawEcho of value.message_echoes) {
    const echo = object(rawEcho);
    if (!echo || phone(echo.from) !== businessPhone) continue;
    const id = echo.id;
    const timestamp = echo.timestamp;
    if (typeof id !== 'string' || !/^wamid\.[A-Za-z0-9_+=/.-]{1,512}$/.test(id) ||
        typeof timestamp !== 'string' || !/^\d{10}$/.test(timestamp)) continue;
    const ms = Number(timestamp) * 1000;
    if (ms > now + 5 * 60_000) continue;
    const recipientPhone = phone(echo.to);
    const recipientUserId = bsuid(echo.to_user_id);
    // Explicit non-phone recipient values may be group or opaque IDs.
    // Do not infer a phone via digit stripping or the contacts array.
    if ((echo.to != null && !recipientPhone) || (echo.to_user_id != null && !recipientUserId) ||
        (!recipientPhone && !recipientUserId) || recipientPhone === businessPhone) continue;
    const common = { id, recipientPhone, recipientUserId, timestamp: new Date(ms).toISOString() };
    if (echo.type === 'text') {
      const body = object(echo.text)?.body;
      if (typeof body !== 'string' || body.length === 0 || body.length > 65536 || body.includes('\u0000')) continue;
      messages.push({ ...common, kind: 'text', text: body });
      continue;
    }
    const kind = echo.type;
    if (kind !== 'image' && kind !== 'video' && kind !== 'audio' && kind !== 'document') continue;
    const media = object(echo[kind]);
    const mediaId = media?.id;
    if (!media || typeof mediaId !== 'string' || !/^\d{1,32}$/.test(mediaId)) continue;
    // Only the numeric ID is retained. Never follow a webhook-provided URL.
    let mimeType: string | null = null;
    if (media.mime_type != null) {
      if (typeof media.mime_type !== 'string' || media.mime_type.length > 128) continue;
      const mime = media.mime_type.split(';')[0].trim().toLowerCase();
      if (!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(mime)) continue;
      if (kind !== 'document' && !mime.startsWith(kind + '/')) continue;
      if (kind === 'document' && !/^(application|text)\//.test(mime)) continue;
      mimeType = mime;
    }
    const safeText = (v: unknown, limit: number): string | null =>
      typeof v === 'string' && v.length <= limit && !v.includes('\u0000') && v.trim() ? v : null;
    const text = safeText(media.caption, 65536) ??
      (kind === 'document' ? safeText(media.filename, 255) : null);
    messages.push({ ...common, kind, mediaId, mimeType, text });
  }
  return { phoneId, messages };
}

/** Keep text-only callers/tests compatible. */
export function parseCoexistenceTextEchoes(raw: unknown, now = Date.now()): { phoneId: string; messages: CoexistenceTextEcho[] } | null {
  const parsed = parseCoexistenceEchoes(raw, now);
  if (!parsed) return null;
  return { phoneId: parsed.phoneId, messages: parsed.messages.flatMap(message => {
    if (message.kind !== 'text') return [];
    const { id, recipientPhone, recipientUserId, timestamp, text } = message;
    return [{id, recipientPhone, recipientUserId, timestamp, text}];
  }) };
}
