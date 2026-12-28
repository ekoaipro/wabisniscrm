'use client';
import {useState} from 'react';
import type {ImportCandidate} from '@/lib/whatsapp/coexistence-import';

type Review={key:string;candidate:ImportCandidate};
const endpoint='/api/whatsapp/coexistence-review';
export function CoexistenceReviewPanel({sessionId}:{sessionId:string}){
  const [items,setItems]=useState<Review[]>([]);
  const [selected,setSelected]=useState<string[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function refresh(after?:string){
    const response=await fetch(endpoint+'?sessionId='+encodeURIComponent(sessionId)+(after?'&after='+after:''),{cache:'no-store'});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error??'Review unavailable');
    setItems(data.items??[]);setNext(data.next??null);setSelected([]);setConfirm(false);
    if(!data.ready)setMessage('Review disabled: enable the approved phone for applying imports and stop the collection first.');
    else if(!data.items?.length)setMessage('No pending candidates on this page.');
  }
  async function load(after?:string){
    setBusy(true);setMessage('');
    try{await refresh(after);}catch(e){setItems([]);setNext(null);setSelected([]);setConfirm(false);setMessage(e instanceof Error?e.message:'Review unavailable');}
    finally{setBusy(false);}
  }
  async function approve(){
    setBusy(true);setMessage('');
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionId,keys:selected,confirm:'APPROVE SELECTED IMPORT'})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error??'Approval failed');
      const counts:Record<string,number>={};
      for(const outcome of data.outcomes??[])counts[outcome.result]=(counts[outcome.result]??0)+1;
      setSelected([]);setConfirm(false);
      await refresh();
      setMessage(Object.entries(counts).map(([status,count])=>status.replaceAll('_',' ')+': '+count).join(' · '));
    }catch(e){setMessage(e instanceof Error?e.message:'Approval failed; refresh before retrying.');}
    finally{setBusy(false);}
  }
  return <section className="space-y-3 rounded border p-3">
    <h4 className="font-medium">Review &amp; approve selected imports</h4>
    <p className="text-sm text-muted-foreground">Approved text history goes to a read-only Inbox archive. New phone contacts are added without replacing existing contacts. Conflicting identities and contacts without a phone are skipped. Review is administrator-only.</p>
    <button type="button" className="rounded border px-3 py-2" disabled={busy} onClick={()=>void load()}>Load pending candidates</button>
    {!!items.length&&<>
      <label className="flex items-center gap-2"><input type="checkbox" checked={selected.length===items.length} disabled={busy} onChange={e=>{setSelected(e.target.checked?items.map(x=>x.key):[]);setConfirm(false);}}/> Select this page</label>
      <ul className="max-h-80 space-y-2 overflow-auto">{items.map(({key,candidate})=><li key={key} className="rounded border p-2">
        <label className="flex items-start gap-2 break-all"><input type="checkbox" checked={selected.includes(key)} disabled={busy} onChange={e=>{setSelected(old=>e.target.checked?[...old,key]:old.filter(x=>x!==key));setConfirm(false);}}/>
        <span className="min-w-0"><strong>{candidate.phone??'No phone'} · {candidate.kind==='history'?candidate.direction:'Contact'}</strong>
          <span className="block whitespace-pre-wrap">{candidate.kind==='history'?candidate.text:candidate.name??'Unnamed'}</span>
          <span className="block text-xs text-muted-foreground">{new Date(candidate.timestamp).toLocaleString()}</span>
        </span></label>
      </li>)}</ul>
      <label className="flex gap-2"><input type="checkbox" disabled={busy||!selected.length} checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> I approve importing the selected data into this workspace.</label>
      <button type="button" className="rounded bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50" disabled={busy||!confirm||!selected.length} onClick={()=>void approve()}>Approve selected ({selected.length})</button>
      {next&&<button type="button" className="ml-2 rounded border px-3 py-2" disabled={busy} onClick={()=>void load(next)}>Next pending page</button>}
    </>}
    <p role="status" className="text-sm text-muted-foreground">{message}</p>
    <a className="text-sm underline" href="/inbox/history">Open approved history archive</a>
  </section>;
}
