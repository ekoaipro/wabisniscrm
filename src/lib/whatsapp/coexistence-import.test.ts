import {describe,expect,it} from 'vitest';
import {candidateIdentity,parseCoexistenceImport} from './coexistence-import';
const now=1739322000000;
const base={messaging_product:'whatsapp',metadata:{phone_number_id:'100',display_phone_number:'15550783881'}};
const inbound={from:'16505551234',id:'wamid.IN',timestamp:'1739321024',type:'text',text:{body:'hello'},history_context:{status:'READ'}};
const outgoing={...inbound,from:'15550783881',id:'wamid.OUT',to:'16505551234'};
const history=(messages:unknown[])=>({...base,history:[{metadata:{phase:1,chunk_order:3,progress:42},threads:[{id:'16505551234',messages}]}]});
const state=(patch:Record<string,unknown>={})=>({...base,state_sync:[{type:'contact',action:'add',contact:{phone_number:'16505551234',full_name:'Ada'},metadata:{timestamp:'1739321024'},...patch}]});
describe('Coexistence import candidate parser',()=>{
  it('separates incoming and outgoing history from live messages',()=>{
    const r=parseCoexistenceImport('history',history([inbound,outgoing]),now);
    expect(r?.progress).toBe(42);expect(r?.candidates.map(x=>x.kind==='history'&&x.direction)).toEqual(['incoming','outgoing']);
    expect(r?.candidates.map(candidateIdentity)).toEqual(['message:wamid.IN','message:wamid.OUT']);
  });
  it.each([{from:'19999999999'},{to:'19999999999'},{type:'media_placeholder'},{id:'bad'},{timestamp:'9999999999'},{text:{body:''}}])('excludes malformed/unsupported history %j',patch=>{
    expect(parseCoexistenceImport('history',history([{...inbound,...patch}]),now)?.candidates).toEqual([]);
  });
  it('does not treat history denial as content',()=>{
    expect(parseCoexistenceImport('history',{...history([inbound]),errors:[{code:2593109}]},now)).toMatchObject({denied:true,candidates:[]});
  });
  it('accepts contact additions but not removals',()=>{
    expect(parseCoexistenceImport('smb_app_state_sync',state(),now)?.candidates[0]).toMatchObject({kind:'contact',phone:'16505551234',name:'Ada'});
    expect(parseCoexistenceImport('smb_app_state_sync',state({action:'remove'}),now)?.candidates).toEqual([]);
  });
  it('stages a username-only contact with BSUID',()=>{
    const r=parseCoexistenceImport('smb_app_state_sync',state({contact:{user_id:'US.123456789',first_name:'Ada'}}),now);
    expect(r?.candidates.map(candidateIdentity)).toEqual(['contact:US.123456789']);
  });
  it('rejects wrong event type and invalid phone metadata',()=>{
    expect(parseCoexistenceImport('messages',history([inbound]),now)).toBeNull();
    expect(parseCoexistenceImport('history',{...history([inbound]),metadata:{phone_number_id:'bad'}},now)).toBeNull();
  });
});
