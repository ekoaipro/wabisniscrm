import {NextResponse} from 'next/server';
import {requireRole,toErrorResponse} from '@/lib/auth/account';
import {supabaseAdmin} from '@/lib/flows/admin-client';
import {checkRateLimit,rateLimitResponse,RATE_LIMITS} from '@/lib/rate-limit';
import {decrypt} from '@/lib/whatsapp/encryption';
import {validateReviewCandidate} from '@/lib/whatsapp/coexistence-review';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request){
  try{
    const {accountId,userId}=await requireRole('admin');
    const limit=checkRateLimit('coexistence-history-read:'+userId,RATE_LIMITS.whatsappAdmin);
    if(!limit.success)return rateLimitResponse(limit);
    const raw=new URL(request.url).searchParams.get('page')??'0';
    if(!/^\d{1,5}$/.test(raw)||Number(raw)>5000)return json({error:'Invalid page'},400);
    const page=Number(raw),size=20;
    const result=await supabaseAdmin().from('coexistence_history_archive')
      .select('id,phone_number_id,item_key,encrypted_payload,source_at')
      .eq('account_id',accountId).order('source_at',{ascending:false}).order('id',{ascending:false}).range(page*size,page*size+size);
    if(result.error)return json({error:'History archive unavailable'},503);
    const rows=result.data??[];
    try{
      const items=rows.slice(0,size).map(row=>{
        const candidate=validateReviewCandidate(JSON.parse(decrypt(row.encrypted_payload)),row.item_key,'history',row.source_at);
        if(!candidate||candidate.kind!=='history')throw new Error('Invalid archive');
        return {archiveId:row.id,businessPhoneId:row.phone_number_id,...candidate};
      });
      return json({items,hasMore:rows.length>size});
    }catch{return json({error:'Could not verify archived data'},409);}
  }catch(e){return toErrorResponse(e);}
}
