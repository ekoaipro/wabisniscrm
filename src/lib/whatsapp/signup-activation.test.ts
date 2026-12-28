import { describe, expect, it } from 'vitest';
import { activationBlockReason } from './signup-activation';

describe('first connection activation', () => {
  it('requires positive Meta phone and exact app subscription proof', () => {
    expect(activationBlockReason('CONNECTED', 'VERIFIED', true)).toBeNull();
  });
  it.each(['PENDING','DISCONNECTED','RESTRICTED',null,undefined])('rejects unready status %s', (status) => {
    expect(activationBlockReason(status, 'VERIFIED', true)).not.toBeNull();
  });
  it.each(['NOT_VERIFIED',null,undefined])('rejects unverified phone %s', (verification) => {
    expect(activationBlockReason('CONNECTED', verification, true)).not.toBeNull();
  });
  it('rejects missing exact app subscription', () => {
    expect(activationBlockReason('CONNECTED','VERIFIED',false)).not.toBeNull();
  });
});
