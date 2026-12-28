import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { checkRateLimit,rateLimitResponse,RATE_LIMITS } from '@/lib/rate-limit';
import { echoPhoneEnabled } from '@/lib/whatsapp/coexistence-echo';
import { decrypt } from '@/lib/whatsapp/encryption';

const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
const failure=(message:string,status:number)=>json({error:message},status);
const fields='id,phone_number_id,waba_id,allow_history,allow_contacts,state,created_at,expires_at,reported_progress,last_event_at';

export async function GET(request:Request) {
  try {
    const {accountId,userId}=await requireRole('admin');
    const limit=checkRateLimit('coexistence-import-read:'+userId,RATE_LIMITS.whatsappAdmin);
    if(!limit.success) return rateLimitResponse(limit);
    const db=supabaseAdmin();
    const cfg=await db.from('whatsapp_config').select('id,phone_number_id,waba_id,status').eq('account_id',accountId).maybeSingle();
    if(cfg.error) return failure('Could not check import availability.',503);
    const available=cfg.data?.status==='connected'&&typeof cfg.data.phone_number_id==='string'&&typeof cfg.data.waba_id==='string'&&
      echoPhoneEnabled(cfg.data.phone_number_id,process.env.META_COEXISTENCE_IMPORT_PHONE_IDS);
    const session=await db.from('coexistence_import_sessions').select(fields).eq('account_id',accountId).maybeSingle();
    if(session.error) return failure('Import storage is not available. Apply the migration first.',503);
    if(!session.data) return json({available:Boolean(available),session:null});
    const s=session.data;
    const [history,contacts]=await Promise.all(['history','contact'].map(kind=>db.from('coexistence_import_items')
      .select('item_key',{count:'exact',head:true}).eq('session_id',s.id).eq('kind',kind)));
    if(history.error||contacts.error) return failure('Could not read import counts.',503);
    let preview:unknown[]|undefined;
    if(new URL(request.url).searchParams.get('preview')==='1') {
      const items=await db.from('coexistence_import_items').select('encrypted_payload').eq('session_id',s.id).order('source_at',{ascending:false}).limit(12);
      if(items.error) return failure('Could not read staged candidates.',503);
      try { preview=(items.data??[]).map(row=>JSON.parse(decrypt(row.encrypted_payload))); }
      catch { return failure('Could not decrypt staged candidates.',503); }
    }
    return json({available:Boolean(available),session:{...s,state:s.state==='open'&&Date.parse(s.expires_at)<=Date.now()?'expired':s.state,
      historyCount:history.count??0,contactCount:contacts.count??0},preview});
  } catch(e) {return toErrorResponse(e);}
}

export async function POST(request:Request) {
  try {
    const {accountId,userId}=await requireRole('admin');
    if(request.headers.get('origin')!==new URL(request.url).origin||!request.headers.get('content-type')?.startsWith('application/json')) return failure('Invalid request origin.',403);
    const limit=checkRateLimit('coexistence-import-write:'+userId,RATE_LIMITS.whatsappAdmin);
    if(!limit.success) return rateLimitResponse(limit);
    const body=await request.json().catch(()=>null);
    if(!body||typeof body!=='object') return failure('Invalid request.',400);
    const db=supabaseAdmin();
    if(body.action==='start') {
      if(body.confirm!==true||typeof body.history!=='boolean'||typeof body.contacts!=='boolean'||(!body.history&&!body.contacts))
        return failure('Select data types and explicitly confirm business consent.',400);
      const cfg=await db.from('whatsapp_config').select('id,phone_number_id,waba_id,status').eq('account_id',accountId).maybeSingle();
      if(cfg.error||!cfg.data||cfg.data.status!=='connected'||typeof cfg.data.waba_id!=='string'||!/^\d{1,32}$/.test(cfg.data.waba_id)||
         typeof cfg.data.phone_number_id!=='string'||!echoPhoneEnabled(cfg.data.phone_number_id,process.env.META_COEXISTENCE_IMPORT_PHONE_IDS))
        return failure('The connected phone is not enabled for the import pilot.',409);
      const saved=await db.from('coexistence_import_sessions').insert({account_id:accountId,config_id:cfg.data.id,
        phone_number_id:cfg.data.phone_number_id,waba_id:cfg.data.waba_id,requested_by:userId,allow_history:body.history,allow_contacts:body.contacts})
        .select('id').single();
      if(saved.error) return failure(saved.error.code==='23505'?'A staged session already exists. Review or explicitly discard it before opening another.':'Could not open import session.',saved.error.code==='23505'?409:503);
      return json({success:true,id:saved.data.id});
    }
    if(typeof body.sessionId!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.sessionId))
      return failure('Invalid session.',400);
    if(body.action==='stop') {
      const stopped=await db.from('coexistence_import_sessions').update({state:'stopped'}).eq('account_id',accountId).eq('id',body.sessionId).eq('state','open');
      return stopped.error?failure('Could not stop session.',503):json({success:true});
    }
    if(body.action==='discard'&&body.confirm==='DISCARD STAGED DATA') {
      // Explicit discard is restricted to these temporary imported candidates.
      // It never deletes contacts/messages or changes WhatsApp config.
      const discarded=await db.from('coexistence_import_sessions').delete().eq('account_id',accountId).eq('id',body.sessionId);
      return discarded.error?failure('Could not discard staged data.',503):json({success:true});
    }
    return failure('Invalid action or missing discard confirmation.',400);
  } catch(e) {return toErrorResponse(e);}
}
