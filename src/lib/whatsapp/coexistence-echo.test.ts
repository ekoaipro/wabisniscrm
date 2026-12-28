import { describe, expect, it } from 'vitest';
import { echoPhoneEnabled, parseCoexistenceTextEchoes, parseCoexistenceEchoes } from './coexistence-echo';

const now = 1739322000000;
const echo = { id:'wamid.TEST1', from:'15550783881', to:'16505551234', timestamp:'1739321024', type:'text', text:{body:'Hello from my phone'} };
function payload(overrides: Record<string, unknown> = {}) {
  return { messaging_product:'whatsapp', metadata:{phone_number_id:'106540352242922',display_phone_number:'+1 555-078-3881'}, message_echoes:[{...echo,...overrides}] };
}

describe('Coexistence mobile text parser', () => {
  it('maps the recipient instead of the business sender', () => {
    expect(parseCoexistenceTextEchoes(payload(),now)?.messages[0]).toEqual({
      id:echo.id,recipientPhone:echo.to,recipientUserId:undefined,timestamp:new Date(Number(echo.timestamp)*1000).toISOString(),text:echo.text.body,
    });
  });
  it('supports BSUID-only direct recipients', () => {
    expect(parseCoexistenceTextEchoes(payload({to:undefined,to_user_id:'US.13491208655302741918'}),now)?.messages[0]?.recipientUserId).toBe('US.13491208655302741918');
  });
  it.each([
    {from:'16505551234'}, {to:'15550783881'}, {to:'12345@g.us'},
    {to:undefined}, {to_user_id:'not-valid'}, {type:'image'}, {type:'edit'}, {type:'revoke'},
    {timestamp:'9999999999'}, {timestamp:'bad'}, {id:'wrong-id'}, {text:{body:''}}, {text:{body:'\u0000'}},
  ])('rejects malformed or unsupported echo %j', (patch) => {
    expect(parseCoexistenceTextEchoes(payload(patch),now)?.messages).toEqual([]);
  });
  it('rejects live-message envelope and invalid metadata', () => {
    expect(parseCoexistenceTextEchoes({...payload(),message_echoes:undefined,messages:[echo]},now)).toBeNull();
    expect(parseCoexistenceTextEchoes({...payload(),metadata:{phone_number_id:'abc'}},now)).toBeNull();
  });
  it('requires an explicit, exact phone ID allowlist', () => {
    expect(echoPhoneEnabled('123',undefined)).toBe(false);
    expect(echoPhoneEnabled('123','*')).toBe(false);
    expect(echoPhoneEnabled('123','1234')).toBe(false);
    expect(echoPhoneEnabled('123',' 123,456 ')).toBe(true);
  });
});

describe('mobile media references', () => {
  it.each([
    ['image','image/jpeg'],['video','video/mp4'],['audio','audio/ogg; codecs=opus'],['document','application/pdf'],
  ])('accepts %s by numeric ID, never a URL', (kind,mime) => {
    const r=parseCoexistenceEchoes(payload({type:kind,[kind]:{id:'12345678',mime_type:mime,caption:'From mobile',url:'https://evil.invalid/x'}}),now)?.messages[0];
    expect(r).toMatchObject({kind,mediaId:'12345678',mimeType:mime.split(';')[0],text:'From mobile'});
    expect(r).not.toHaveProperty('url');
  });
  it('uses document filename if caption is absent', () => {
    expect(parseCoexistenceEchoes(payload({type:'document',document:{id:'42',filename:'invoice.pdf'}}),now)?.messages[0]).toMatchObject({kind:'document',text:'invoice.pdf',mimeType:null});
  });
  it.each([
    {type:'image',image:{url:'https://example.invalid/a'}},
    {type:'image',image:{id:'123/../me'}},
    {type:'image',image:{id:'42',mime_type:'application/pdf'}},
    {type:'video',video:{id:42}},
    {type:'sticker',sticker:{id:'42'}},
    {type:'document',document:{id:'42',mime_type:'image/png'}},
    {type:'audio',audio:{id:'42',mime_type:'audio/ogg\nX-Evil: 1'}},
  ])('rejects unsupported or invalid references %j', patch => {
    expect(parseCoexistenceEchoes(payload(patch),now)?.messages).toEqual([]);
  });
  it('does not admit media into the legacy text parser', () => {
    expect(parseCoexistenceTextEchoes(payload({type:'image',image:{id:'42'}}),now)?.messages).toEqual([]);
  });
});
