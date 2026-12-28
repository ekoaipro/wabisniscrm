import {NextResponse} from 'next/server';
import {requireRole,toErrorResponse} from '@/lib/auth/account';
import {supabaseAdmin} from '@/lib/flows/admin-client';
import {checkRateLimit,rateLimitResponse,RATE_LIMITS} from '@/lib/rate-limit';
import {echoPhoneEnabled} from '@/lib/whatsapp/coexistence-echo';
import {decrypt} from '@/lib/whatsapp/encryption';
import {phoneVariants} from '@/lib/whatsapp/phone-utils';
import {isItemKey,validateReviewCandidate} from '@/lib/whatsapp/coexistence-review';

const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error:string,status:number)=>json({error},status);
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const allowed=(phone:string)=>echoPhoneEnabled(phone,process.env.META_COEXISTENCE_IMPORT_PHONE_IDS)&&echoPhoneEnabled(phone,process.env.META_COEXISTENCE_APPLY_PHONE_IDS);
type DB=ReturnType<typeof supabaseAdmin>;
async function ready(db:DB,accountId:string,sessionId:string){
  const s=await db.from('coexistence_import_sessions').select('id,config_id,phone_number_id,waba_id,state,expires_at').eq('id',sessionId).eq('account_id',accountId).maybeSingle();
  if(s.error)throw new Error('Review session unavailable');
  if(!s.data||!allowed(s.data.phone_number_id)||s.data.state==='denied'||
    (s.data.state==='open'&&Date.parse(s.data.expires_at)>Date.now()))return false;
  const cfg=await db.from('whatsapp_config').select('id').eq('account_id',accountId).eq('id',s.data.config_id)
    .eq('phone_number_id',s.data.phone_number_id).eq('waba_id',s.data.waba_id).eq('status','connected').maybeSingle();
  if(cfg.error)throw new Error('Review configuration unavailable');
  return !!cfg.data;
}

export async function GET(request:Request){
  try{
    const {accountId,userId}=await requireRole('admin');
    const limit=checkRateLimit('coexistence-review-read:'+userId,RATE_LIMITS.whatsappAdmin);
    if(!limit.success)return rateLimitResponse(limit);
    const params=new URL(request.url).searchParams;
    const id=params.get('sessionId'),after=params.get('after');
    if(after!==null&&!isItemKey(after))return fail('Invalid cursor',400);
    if(!uuid(id))return fail('Invalid session',400);
    const db=supabaseAdmin();
    if(!await ready(db,accountId,id))return json({ready:false,items:[]});
    let query=db.from('coexistence_import_items').select('item_key,kind,encrypted_payload,source_at')
      .eq('session_id',id).is('review_result',null).order('item_key').limit(13);
    if(after)query=query.gt('item_key',after);
    const rows=await query;
    if(rows.error)return fail('Could not read review items',503);
    try{
      const items=(rows.data??[]).slice(0,12).map(row=>{
        const candidate=validateReviewCandidate(JSON.parse(decrypt(row.encrypted_payload)),row.item_key,row.kind,row.source_at);
        if(!candidate)throw new Error('Invalid staged item');
        return {key:row.item_key,candidate};
      });
      return json({ready:true,items,next:(rows.data?.length??0)>12?items[items.length-1].key:null});
    }catch{return fail('Staged candidate could not be verified. No data was applied.',409);}
  }catch(e){return toErrorResponse(e);}
}

export async function POST(request:Request){
  try{
    const {accountId,userId}=await requireRole('admin');
    if(request.headers.get('origin')!==new URL(request.url).origin||!request.headers.get('content-type')?.startsWith('application/json'))return fail('Invalid request origin',403);
    const limit=checkRateLimit('coexistence-review-write:'+userId,RATE_LIMITS.whatsappAdmin);
    if(!limit.success)return rateLimitResponse(limit);
    const body=await request.json().catch(()=>null);
    if(!body||body.confirm!=='APPROVE SELECTED IMPORT'||!uuid(body.sessionId)||!Array.isArray(body.keys)||
      body.keys.length<1||body.keys.length>12||!body.keys.every(isItemKey)||new Set(body.keys).size!==body.keys.length)
      return fail('Select up to 12 candidates and confirm approval',400);
    const db=supabaseAdmin();
    if(!await ready(db,accountId,body.sessionId))return fail('Stop collection and verify the approved configuration first',409);
    const rows=await db.from('coexistence_import_items').select('item_key,kind,encrypted_payload,source_at')
      .eq('session_id',body.sessionId).in('item_key',body.keys);
    if(rows.error||rows.data?.length!==body.keys.length)return fail('Selected items are unavailable',409);
    // Validate every candidate before the first write; never trust client data.
    const reviewed=(rows.data??[]).map(row=>{
      try{return {row,candidate:validateReviewCandidate(JSON.parse(decrypt(row.encrypted_payload)),row.item_key,row.kind,row.source_at)};}
      catch{return {row,candidate:null};}
    });
    if(reviewed.some(x=>!x.candidate))return fail('Selected data failed validation; nothing applied',409);
    const outcomes:{key:string;result:string}[]=[];
    for(const {row,candidate} of reviewed){
      if(!candidate)continue;
      const contact=candidate.kind==='contact'?candidate:null;
      const rpc=await db.rpc('review_coexistence_import_item',{
        p_account:accountId,p_user:userId,p_session:body.sessionId,p_key:row.item_key,p_cipher:row.encrypted_payload,
        p_kind:row.kind,p_phone:contact?.phone??null,p_wa_user_id:contact?.userId??null,p_name:contact?.name??null,
        p_variants:contact?.phone?phoneVariants(contact.phone):[],
      });
      outcomes.push({key:row.item_key,result:rpc.error?'retry_required':String(rpc.data??'retry_required')});
    }
    return json({outcomes});
  }catch(e){return toErrorResponse(e);}
}
