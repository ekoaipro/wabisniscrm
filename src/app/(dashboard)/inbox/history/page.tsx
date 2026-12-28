'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import type {HistoryCandidate} from '@/lib/whatsapp/coexistence-import';

type Archived=HistoryCandidate&{archiveId:string;businessPhoneId:string};
export default function HistoryArchivePage(){
  const [page,setPage]=useState(0);
  const [items,setItems]=useState<Archived[]>([]);
  const [hasMore,setHasMore]=useState(false);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let active=true;
    fetch('/api/whatsapp/coexistence-history?page='+page,{cache:'no-store'}).then(async response=>{
      const data=await response.json();
      if(!active)return;
      if(!response.ok){setItems([]);setHasMore(false);setError(data.error??'History unavailable');return;}
      setItems(data.items??[]);setHasMore(!!data.hasMore);
    }).catch(()=>{if(active)setError('Could not load history archive');}).finally(()=>{if(active)setBusy(false);});
    return()=>{active=false;};
  },[page,revision]);
  function go(p:number){setBusy(true);setError('');setItems([]);setPage(p);setRevision(v=>v+1);}
  return <main className="mx-auto max-w-3xl space-y-4">
    <Link href="/inbox" className="text-sm underline">Back to Inbox</Link>
    <h1 className="text-2xl font-semibold">WhatsApp history archive</h1>
    <p className="text-sm text-muted-foreground">Administrator-approved historical text messages. Read-only: these messages do not change unread counts, active conversations, the 24-hour messaging window, or automation.</p>
    <div className="flex flex-wrap items-center gap-2">
      <button className="rounded border px-3 py-2" disabled={busy} onClick={()=>go(0)}>Refresh</button>
      <button className="rounded border px-3 py-2" disabled={busy||page===0} onClick={()=>go(page-1)}>Previous</button>
      <span className="text-sm">Page {page+1}</span>
      <button className="rounded border px-3 py-2" disabled={busy||!hasMore} onClick={()=>go(page+1)}>Next</button>
    </div>
    {busy&&<p role="status">Loading archive…</p>}
    {error&&<p role="alert">{error}</p>}
    {!busy&&!error&&!items.length&&<p>No approved history on this page.</p>}
    <ul className="space-y-3">{items.map(item=><li key={item.archiveId} className="rounded-lg border p-3 break-words">
      <p className="font-medium">+{item.phone} · {item.direction==='incoming'?'Customer':'Business'}</p>
      <p className="whitespace-pre-wrap">{item.text}</p>
      <p className="text-xs text-muted-foreground">{new Date(item.timestamp).toLocaleString()} · Phone ID {item.businessPhoneId}</p>
    </li>)}</ul>
  </main>;
}
