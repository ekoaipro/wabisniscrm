import { describe, expect, it } from 'vitest';
import { chooseSignupPhone, parseSignupFinish, validTokenInspection } from './signup-validation';

describe('embedded signup', () => {
  const event = { type: 'WA_EMBEDDED_SIGNUP', event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING', data: { waba_id: '12' } };
  it('accepts coexistence with missing phone for validated discovery', () => expect(parseSignupFinish('https://www.facebook.com', JSON.stringify(event))).toEqual({ mode: 'coexistence', wabaId: '12' }));
  it('rejects spoofed origin', () => expect(parseSignupFinish('https://www.facebook.com.evil.test', event)).toBeNull());
  it('rejects cancelled events', () => expect(parseSignupFinish('https://www.facebook.com', {...event,event:'CANCEL'})).toBeNull());
  it('rejects invalid IDs', () => expect(parseSignupFinish('https://www.facebook.com', {...event,data:{waba_id:'abc'}})).toBeNull());
  it('never guesses between multiple phones', () => expect(chooseSignupPhone([{id:'1'},{id:'2'}])).toBeNull());
  it('rejects an unrelated requested phone', () => expect(chooseSignupPhone([{id:'1'}],'2')).toBeNull());
  it('selects an explicit phone in the WABA', () => expect(chooseSignupPhone([{id:'1'},{id:'2'}],'2')).toEqual({id:'2'}));
  const inspection = { data: { is_valid: true, app_id: '7', scopes: ['whatsapp_business_management','whatsapp_business_messaging'], granular_scopes: [{scope:'whatsapp_business_management',target_ids:['12']}] } };
  it('accepts valid app and WABA scope', () => expect(validTokenInspection(inspection,'7','12')).toBe(true));
  it('rejects a foreign app', () => expect(validTokenInspection(inspection,'8','12')).toBe(false));
  it('rejects an unrelated WABA scope', () => expect(validTokenInspection(inspection,'7','13')).toBe(false));
  it('rejects missing permission', () => expect(validTokenInspection({data:{...inspection.data,scopes:['whatsapp_business_management']}},'7','12')).toBe(false));
});
