/** Parse only direct text history and add/edit contact candidates.
 * No raw webhook storage, no media download, no contact removals.
 */
type Obj = Record<string, unknown>;
export type HistoryCandidate = {kind:'history'; id:string; phone:string; direction:'incoming'|'outgoing'; timestamp:string; text:string; deliveryStatus:string|null};
export type ContactCandidate = {kind:'contact'; phone?:string; userId?:string; name:string|null; timestamp:string};
export type ImportCandidate = HistoryCandidate | ContactCandidate;
export type ImportEvent = {phoneId:string; kind:'history'|'contact'; progress:number|null; denied:boolean; candidates:ImportCandidate[]};
function obj(v:unknown):Obj|null {return v && typeof v==='object' && !Array.isArray(v) ? v as Obj : null;}
function phone(v:unknown):string|undefined {
  if(typeof v!=='string' || !/^\+?[\d\s().-]+$/.test(v)) return;
  const n=v.replace(/\D/g,'');
  return /^[1-9]\d{7,14}$/.test(n)?n:undefined;
}
function bsuid(v:unknown):string|undefined {return typeof v==='string' && /^[A-Za-z]{2}\.(?:ENT\.)?[A-Za-z0-9]{4,64}$/.test(v)?v:undefined;}
function time(v:unknown,now:number):string|null {
  if(typeof v!=='string' || !/^\d{10}$/.test(v)) return null;
  const ms=Number(v)*1000;
  return ms<=now+300000?new Date(ms).toISOString():null;
}
function safeText(v:unknown,max:number):string|null {return typeof v==='string' && v.length<=max && v.trim() && !v.includes('\u0000')?v:null;}
function errors(v:unknown):unknown[] {return Array.isArray(v)?v:[];}

export function parseCoexistenceImport(field:string,raw:unknown,now=Date.now()):ImportEvent|null {
  if(field!=='history' && field!=='smb_app_state_sync') return null;
  const value=obj(raw), meta=obj(value?.metadata);
  const phoneId=meta?.phone_number_id, business=phone(meta?.display_phone_number);
  if(value?.messaging_product!=='whatsapp'||typeof phoneId!=='string'||!/^\d{1,32}$/.test(phoneId)||!business) return null;
  const result:ImportEvent={phoneId,kind:field==='history'?'history':'contact',progress:null,denied:false,candidates:[]};
  if(field==='history') {
    const chunks=Array.isArray(value.history)?value.history:[];
    const failures=[...errors(value.errors),...chunks.flatMap(c=>errors(obj(c)?.errors))];
    if(failures.length) {
      result.denied=failures.some(e=>String(obj(e)?.code)==='2593109');
      return result.denied?result:null;
    }
    for(const rawChunk of chunks) {
      const chunk=obj(rawChunk), cm=obj(chunk?.metadata);
      if(!cm || typeof cm.phase!=='number'|| ![0,1,2].includes(cm.phase) ||
         typeof cm.chunk_order!=='number'||!Number.isSafeInteger(cm.chunk_order)||cm.chunk_order<0||
         typeof cm.progress!=='number'||!Number.isInteger(cm.progress)||cm.progress<0||cm.progress>100) continue;
      result.progress=Math.max(result.progress??0,cm.progress);
      if(!Array.isArray(chunk?.threads)) continue;
      for(const rawThread of chunk.threads) {
        const thread=obj(rawThread), peer=phone(thread?.id);
        if(!peer || peer===business || !Array.isArray(thread?.messages)) continue;
        for(const rawMessage of thread.messages) {
          const m=obj(rawMessage);
          if(!m || m.type!=='text') continue;
          const from=phone(m.from), to=phone(m.to), id=m.id, timestamp=time(m.timestamp,now), text=safeText(obj(m.text)?.body,65536);
          if(!from||!timestamp||!text||typeof id!=='string'||!/^wamid\.[A-Za-z0-9_+=/.-]{1,512}$/.test(id)) continue;
          const direction=from===business?'outgoing':from===peer?'incoming':null;
          if(!direction || (m.to!=null && to!==(direction==='outgoing'?peer:business))) continue;
          const rawStatus=obj(m.history_context)?.status;
          const deliveryStatus=typeof rawStatus==='string' && ['SENT','DELIVERED','READ','PLAYED','PENDING','ERROR'].includes(rawStatus)?rawStatus:null;
          result.candidates.push({kind:'history',id,phone:peer,direction,timestamp,text,deliveryStatus});
        }
      }
    }
  } else {
    if(!Array.isArray(value.state_sync)) return null;
    for(const rawState of value.state_sync) {
      const state=obj(rawState), contact=obj(state?.contact);
      if(state?.type!=='contact'||state.action!=='add'||!contact) continue;
      const phoneNumber=phone(contact.phone_number), userId=bsuid(contact.user_id), timestamp=time(obj(state.metadata)?.timestamp,now);
      if(!timestamp||(!phoneNumber&&!userId)||phoneNumber===business||
         (contact.phone_number!=null&&!phoneNumber)||(contact.user_id!=null&&!userId)) continue;
      const name=safeText(contact.full_name,256)??safeText(contact.first_name,256);
      result.candidates.push({kind:'contact',phone:phoneNumber,userId,name,timestamp});
    }
  }
  return result;
}

export function candidateIdentity(candidate:ImportCandidate):string {
  return candidate.kind==='history'?'message:'+candidate.id:'contact:'+(candidate.userId??candidate.phone);
}
