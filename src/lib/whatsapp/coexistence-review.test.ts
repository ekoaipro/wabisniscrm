import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {validateReviewCandidate} from './coexistence-review';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const timestamp='2026-01-01T00:00:00.000Z';
const history={kind:'history',id:'wamid.EXAMPLE',phone:'15550000123',direction:'incoming',timestamp,text:'Sample',deliveryStatus:null};
const contact={kind:'contact',phone:'15550000123',name:'Sample',timestamp};
describe('coexistence review validation',()=>{
  it('accepts authenticated candidate identities',()=>{
    expect(validateReviewCandidate(history,hash('message:wamid.EXAMPLE'),'history',timestamp)).toEqual(history);
    expect(validateReviewCandidate(contact,hash('contact:15550000123'),'contact',timestamp)).toMatchObject(contact);
  });
  it('rejects mismatched keys, kinds, timestamps and malformed data',()=>{
    for(const candidate of [{...history,phone:'abc'},{...history,direction:'other'},{...history,text:''},{...history,id:'wrong'},{...history,timestamp:'invalid'}]){
      expect(validateReviewCandidate(candidate,hash('message:wamid.EXAMPLE'),'history',timestamp)).toBeNull();
    }
    expect(validateReviewCandidate(history,hash('message:wamid.OTHER'),'history',timestamp)).toBeNull();
    expect(validateReviewCandidate(history,hash('message:wamid.EXAMPLE'),'contact',timestamp)).toBeNull();
    expect(validateReviewCandidate(history,hash('message:wamid.EXAMPLE'),'history','2026-01-02T00:00:00.000Z')).toBeNull();
    expect(validateReviewCandidate({...contact,userId:'garbage'},hash('contact:15550000123'),'contact',timestamp)).toBeNull();
  });
});
