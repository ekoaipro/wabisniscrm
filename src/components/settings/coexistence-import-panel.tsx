'use client';
import {useEffect,useState} from 'react';
import {CoexistenceReviewPanel} from './coexistence-review-panel';

type Session={id:string;phone_number_id:string;state:string;expires_at:string;reported_progress:number|null;historyCount:number;contactCount:number;allow_history:boolean;allow_contacts:boolean;};
type Candidate={kind:'history'|'contact';phone?:string;userId?:string;name?:string|null;timestamp:string;direction?:string;text?:string};
type Status={available:boolean;session:Session|null;preview?:Candidate[]};
const url='/api/whatsapp/coexistence-import';

export function CoexistenceImportPanel() {
  const [data,setData]=useState<Status|null>(null);
  const [history,setHistory]=useState(false);
  const [contacts,setContacts]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [discard,setDiscard]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function refresh(preview=false) {
    const response=await fetch(url+(preview?'?preview=1':''),{cache:'no-store'});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error??'Could not read import');
    setData(result);
  }
  useEffect(()=>{
    let active=true;
    fetch(url,{cache:'no-store'}).then(async r=>{
      const result=await r.json();
      if(!active)return;
      if(r.ok)setData(result);else setMessage(result.error??'Import unavailable');
    }).catch(()=>{if(active)setMessage('Could not read import status.');});
    return()=>{active=false;};
  },[]);
  async function run(action:Record<string,unknown>) {
    setBusy(true);setMessage('');
    try {
      const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error??'Import request failed.');
      setConfirm(false);setDiscard(false);
      await refresh();
      setMessage(action.action==='start'?'Staging window opened. No Meta sync was requested.':action.action==='stop'?'Staging stopped. Existing candidates remain available.':'Only staged candidates were discarded.');
    } catch(e){setMessage(e instanceof Error?e.message:'Import request failed.');}
    finally{setBusy(false);}
  }
  async function read(preview=false) {
    setBusy(true);setMessage('');
    try{await refresh(preview);}catch(e){setMessage(e instanceof Error?e.message:'Import read failed.');}finally{setBusy(false);}
  }
  const session=data?.session;
  return <div className="space-y-3 rounded-md border p-4">
    <h3 className="font-medium">History &amp; contact import preview</h3>
    <p>Collect approved text history and contact candidates into a separate encrypted staging area. This does not send a request to Meta, change the live Inbox or contacts, or trigger automations.</p>
    {!session && data?.available && <>
      <label className="flex gap-2"><input type="checkbox" checked={history} onChange={e=>setHistory(e.target.checked)} disabled={busy}/> Stage text history</label>
      <label className="flex gap-2"><input type="checkbox" checked={contacts} onChange={e=>setContacts(e.target.checked)} disabled={busy}/> Stage new contact candidates</label>
      <label className="flex gap-2"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)} disabled={busy}/> I confirm the business has approved this selected data sharing in Meta and authorized this 24-hour staging window.</label>
      <button type="button" disabled={busy||!confirm||(!history&&!contacts)} className="rounded bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50" onClick={()=>void run({action:'start',history,contacts,confirm})}>Open import preview</button>
    </>}
    {!session && data && !data.available && <p className="text-muted-foreground">Import pilot is disabled for this phone. Ask the deployment administrator to enable the approved Coexistence phone.</p>}
    {session&&<div className="space-y-2">
      <p>Phone ID: {session.phone_number_id} · Status: {session.state}</p>
      <p>{session.historyCount} text messages · {session.contactCount} contact candidates staged</p>
      {session.reported_progress!==null&&<p>Highest Meta-reported history progress: {session.reported_progress}% (not proof of complete delivery)</p>}
      <p>Window ends: {new Date(session.expires_at).toLocaleString()}</p>
      <button type="button" className="rounded border px-3 py-2" disabled={busy} onClick={()=>void read(true)}>Preview latest 12 candidates</button>
      {session.state==='open'&&<button type="button" className="ml-2 rounded border px-3 py-2" disabled={busy} onClick={()=>void run({action:'stop',sessionId:session.id})}>Stop collecting</button>}
      {!!data?.preview?.length&&<ul className="max-h-72 space-y-2 overflow-auto">{data.preview.map((item,i)=><li key={i} className="rounded border p-2 break-words">
        <p className="font-medium">{item.phone??item.userId??'Unknown'} · {item.kind==='history'?item.direction:'Contact candidate'}</p>
        <p className="whitespace-pre-wrap">{item.kind==='history'?item.text:(item.name??'Unnamed contact')}</p>
        <p className="text-xs text-muted-foreground">{new Date(item.timestamp).toLocaleString()}</p>
      </li>)}</ul>}
      {session.state!=='open'&&session.state!=='denied'&&<CoexistenceReviewPanel key={session.id} sessionId={session.id}/>}
      <label className="flex gap-2"><input type="checkbox" checked={discard} onChange={e=>setDiscard(e.target.checked)} disabled={busy}/> I want to permanently discard this staged preview only (not existing CRM data or approved archive).</label>
      <button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={busy||!discard} onClick={()=>void run({action:'discard',sessionId:session.id,confirm:'DISCARD STAGED DATA'})}>Discard staged preview</button>
    </div>}
    <button type="button" className="rounded border px-3 py-2" disabled={busy} onClick={()=>void read()}>Refresh status</button>
    <p role="status" className="text-muted-foreground">{message}</p>
  </div>;
}
