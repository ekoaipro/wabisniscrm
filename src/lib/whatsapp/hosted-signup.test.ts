import { describe, expect, it } from 'vitest';
import { hostedSignupUrl } from './hosted-signup';

describe('hosted signup URL', () => {
  it('allows a configured HTTPS Meta link', () => {
    expect(hostedSignupUrl('https://business.facebook.com/example?config_id=123')).toBe('https://business.facebook.com/example?config_id=123');
  });
  it.each([undefined, '', 'https://evil.test', 'http://business.facebook.com/example', 'https://business.facebook.com.evil.test', 'https://business.facebook.com@evil.test', 'https://user@business.facebook.com/example', 'https://business.facebook.com:444/example', 'javascript:alert(1)'])('rejects %s', (url) => {
    expect(hostedSignupUrl(url)).toBeNull();
  });
});
