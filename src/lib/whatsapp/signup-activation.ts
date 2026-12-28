/** Only a live Meta CONNECTED phone with verified ownership and the exact app
 * subscription may be added. This is not proof that real messages arrive. */
export function activationBlockReason(status: unknown, verification: unknown, appSubscribed: boolean): string | null {
  if (typeof status !== 'string' || status !== 'CONNECTED' || verification !== 'VERIFIED') {
    return 'Meta has not confirmed a connected, verified phone. Finish setup in Meta and retry; do not register a Coexistence phone manually.';
  }
  if (!appSubscribed) return 'This WABA is not subscribed to the configured Meta app. Complete the WABA subscription in Meta and retry.';
  return null;
}
