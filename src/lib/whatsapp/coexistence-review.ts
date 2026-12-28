import {createHash} from 'node:crypto';
import {candidateIdentity,type ImportCandidate} from './coexistence-import';

export const isItemKey=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const phone=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{7,14}$/.test(v);
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max&&!!v.trim()&&!v.includes('\u0000');

/** Validate decrypted server-side staging data, including its stable identity. */
export function validateReviewCandidate(raw:unknown,key:string,kind:string,sourceAt:string):ImportCandidate|null {
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!isItemKey(key))return null;
  const v=raw as Record<string,unknown>;
  if(v.kind!==kind||typeof v.timestamp!=='string'||!Number.isFinite(Date.parse(v.timestamp))||
    Date.parse(v.timestamp)!==Date.parse(sourceAt))return null;
  let candidate:ImportCandidate;
  if(kind==='history'){
    if(!phone(v.phone)||typeof v.id!=='string'||!/^wamid\.[A-Za-z0-9_+=/.-]{1,512}$/.test(v.id)||
      !text(v.text,65536)||(v.direction!=='incoming'&&v.direction!=='outgoing'))return null;
    candidate={kind:'history',phone:v.phone,id:v.id,direction:v.direction,text:v.text,timestamp:v.timestamp,
      deliveryStatus:typeof v.deliveryStatus==='string'&&['SENT','DELIVERED','READ','PLAYED','PENDING','ERROR'].includes(v.deliveryStatus)?v.deliveryStatus:null};
  }else if(kind==='contact'){
    if(v.phone!==undefined&&!phone(v.phone))return null;
    if(v.userId!==undefined&&(typeof v.userId!=='string'||!/^[A-Za-z]{2}\.(?:ENT\.)?[A-Za-z0-9]{4,64}$/.test(v.userId)))return null;
    if(!v.phone&&!v.userId)return null;
    if(v.name!==null&&!text(v.name,256))return null;
    candidate={kind:'contact',phone:v.phone as string|undefined,userId:v.userId as string|undefined,name:v.name as string|null,timestamp:v.timestamp};
  }else return null;
  return createHash('sha256').update(candidateIdentity(candidate)).digest('hex')===key?candidate:null;
}
