"use client";

import React,{useCallback,useEffect,useRef,useState} from "react";
import {AudioLines,Box,Film,ImageIcon,UploadCloud} from "lucide-react";
import {mediaModels,type Capability} from "@/lib/catalog/media";
import {MAX_FILE_SIZE_BYTES} from "@/lib/security/upload-validation";
import type {GenerationJob,GeneratedArtifact} from "@/lib/types/studio";

export type MediaSeed={source?:string;prompt?:string;modelId?:string};

export function ModelPreview({url}:{url:string}){
  const [error,setError]=useState(false);
  const [ready,setReady]=useState(false);
  const ref=useRef<HTMLElement>(null);
  useEffect(()=>{void import("@google/model-viewer").then(()=>setReady(true)).catch(()=>setError(true));},[]);
  useEffect(()=>{
    const element=ref.current;
    const failed=()=>setError(true);
    element?.addEventListener("error",failed);
    return ()=>element?.removeEventListener("error",failed);
  },[ready]);
  if(error)return <p role="alert">3D preview unavailable. Download the mesh to inspect it locally.</p>;
  return ready?React.createElement("model-viewer",{ref,src:url,"camera-controls":true,"auto-rotate":true,
    alt:"Interactive model. Drag to orbit and scroll to zoom.",style:{width:"100%",height:"65vh"}}):<p role="status">Loading 3D viewer…</p>;
}

export function MediaLab({projectId,assets,jobs,remaining,reload,preview,seed}:{
  projectId:string;assets:GeneratedArtifact[];jobs:GenerationJob[];remaining:number;
  reload:()=>Promise<unknown>;preview:(a:GeneratedArtifact)=>void;seed:MediaSeed;
}){
  const [models,setModels]=useState<Capability[]>([]);
  const [modelId,setModelId]=useState<string>(seed.modelId||mediaModels[1].id);
  const [prompt,setPrompt]=useState(seed.prompt||"");
  const [source,setSource]=useState(seed.source||"");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [version,refresh]=useState(0);
  const [paused,setPaused]=useState(false);
  const request=useRef("");
  const active=jobs.filter(j=>j.projectId===projectId&&j.media);
  const next=active.filter(j=>j.media?.remoteId&&["running","queued"].includes(j.status));
  const ids=next.map(j=>j.id).join(",");
  const selected=models.find(m=>m.id===modelId);
  const type=selected?.type??"video";
  useEffect(()=>{
    const c=new AbortController();
    fetch("/api/media-jobs",{signal:c.signal,cache:"no-store"}).then(async r=>{
      if(!r.ok)throw new Error();
      setModels((await r.json()).models);
    }).catch(()=>{if(!c.signal.aborted)setError("Model discovery failed. Refresh to retry.");});
    return ()=>c.abort();
  },[version]);
  const check=useCallback(async(id:string,cancel=false)=>{
    try{
      const r=await fetch("/api/media-jobs",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,cancel})});
      if(!r.ok)throw new Error((await r.json()).error);
      await reload();
    }catch(e){setPaused(true);setError((e as Error).message);}
  },[reload]);
  useEffect(()=>{
    if(!ids||paused)return;
    const list=ids.split(",");
    let stopped=false,timer:ReturnType<typeof setTimeout>;
    async function tick(){
      if(stopped)return;
      if(!document.hidden)await check(list[Math.floor(Date.now()/4000)%list.length]);
      if(!stopped)timer=setTimeout(tick,4000);
    }
    timer=setTimeout(tick,4000);
    return ()=>{stopped=true;clearTimeout(timer);};
  },[ids,paused,version,check]); // Poll persisted receipts, never repeat submissions.
  function choose(id:string){
    setModelId(id);setSource("");setError("");request.current="";
  }
  async function upload(file?:File){
    if(!file||!selected||selected.source==="none"||busy)return;
    if(!file.type.startsWith(selected.source+"/")||file.size>MAX_FILE_SIZE_BYTES[selected.source]){
      setError("Choose a matching "+selected.source+" within the upload limit.");return;
    }
    setBusy(true);setError("");
    try{
      const body=new FormData();body.append("file",file);
      const r=await fetch("/api/uploads",{method:"POST",body});
      const json=await r.json();
      if(!r.ok)throw new Error(json.error);
      setSource(json.attachment.url);
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function submit(){
    if(!selected||busy||selected.reason||!window.confirm("Submit "+selected.name+" using the optional media key? Reserve $"+selected.estimate.toFixed(3)+". Actual charges can vary."))return;
    setBusy(true);setError("");
    request.current ||= crypto.randomUUID();
    try{
      const r=await fetch("/api/media-jobs",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({projectId,prompt,source,modelId,requestId:request.current,approved:true,estimate:selected.estimate})});
      const result=await r.json();
      if(!r.ok)throw new Error(result.error);
      await reload();request.current="";setPaused(false);
    }catch(e){setError((e as Error).message+" Check the queue before retrying.");await reload();}
    finally{setBusy(false);}
  }
  return <div className="creative-desk mx-auto max-w-6xl space-y-6 p-4 sm:p-7">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="studio-kicker">Optional provider</p><h2 className="font-display text-3xl">Media studio</h2></div>
      <button onClick={()=>{setPaused(false);setError("");refresh(v=>v+1);void reload();}}>Refresh catalog & queue</button>
    </header>
    {error&&<p role="alert">{error}</p>}
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <section className="studio-surface min-w-0 space-y-4 rounded-3xl p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{([["image",ImageIcon],["video",Film],["audio",AudioLines],["3d",Box]] as const).map(([kind,Icon])=>
          <button key={kind} disabled={busy||!models.length} aria-pressed={type===kind} onClick={()=>choose((models.find(m=>m.type===kind&&!m.reason)??models.find(m=>m.type===kind))!.id)}>
            <Icon className="mx-auto mb-1 size-5"/>{kind.toUpperCase()}</button>)}</div>
        {!selected?<p role="status">Checking configured models…</p>:<>
          <label>Model<select disabled={busy} value={modelId} onChange={e=>choose(e.target.value)}>
            {models.filter(m=>m.type===type).map(m=><option key={m.id} value={m.id}>{m.name}{m.reason?" · unavailable":""}</option>)}
          </select></label>
          {selected.reason&&<p role="status" className="rounded-xl bg-[var(--bg-subtle)] p-3">{selected.reason}</p>}
          <label>{type==="3d"?"Asset title":modelId.includes("kokoro")?"Narration script":"Creative direction"}
            <textarea rows={4} maxLength={1500} disabled={busy} value={prompt} onChange={e=>setPrompt(e.target.value)}/></label>
          {selected.source!=="none"&&<>
            <label className="rounded-xl border border-dashed border-[var(--border-color)] p-4" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void upload(e.dataTransfer.files[0]);}}>
              <UploadCloud className="mb-2 size-5"/> Drop {selected.source} or browse · {selected.source==="video"?"100":"15"} MB
              <input type="file" disabled={busy||!!selected.reason} accept={selected.source==="video"?"video/mp4,video/webm,video/quicktime":"image/png,image/jpeg,image/webp"} onChange={e=>void upload(e.target.files?.[0])}/>
            </label>
            <select aria-label="Project source" disabled={busy} value={assets.some(a=>a.url===source)?source:""} onChange={e=>setSource(e.target.value)}>
              <option value="">Choose from this project</option>
              {assets.filter(a=>a.type===selected.source).map(a=><option key={a.id} value={a.url}>{a.title}</option>)}
            </select>
            <label>Upload path or HTTPS fal.media URL<input disabled={busy} value={source} onChange={e=>setSource(e.target.value.trim())}/></label>
          </>}
          <p>Session balance ${remaining.toFixed(3)} {selected.estimate>0&&" · configured allowance $"+selected.estimate.toFixed(3)}</p>
          {selected.estimate>remaining&&<p>Allowance exceeds available budget.</p>}
          <button className="primary w-full" disabled={busy||!!selected.reason||selected.estimate>remaining||!prompt.trim()||(selected.source!=="none"&&!source)}
            onClick={submit}>{busy?"Working…":"Review paid generation"}</button>
        </>}
      </section>
      <section className="space-y-3"><h3>Project queue · {next.length} active</h3>
        {!active.length&&<div className="studio-surface rounded-2xl p-6"><p>Results appear here and in your library. You can leave and return while a job runs.</p></div>}
        {active.map(j=>{
          const art=assets.find(a=>a.id===j.id);
          return <article key={j.id} className="studio-surface space-y-2 rounded-2xl p-4">
            <h3 className="break-words">{j.title}</h3><p role="status">{j.media?.phase} · ${j.estimatedUsd.toFixed(3)} estimate</p>
            {j.errorMessage&&<p>{j.errorMessage}</p>}
            {next.includes(j)&&<><progress className="w-full" aria-label="Provider job active"/>
              <button onClick={()=>{setPaused(false);void check(j.id);}}>Check status</button>{" "}
              <button onClick={()=>void check(j.id,true)}>Request cancellation</button></>}
            {art&&<><button onClick={()=>preview(art)}>Preview {art.type}</button>{" "}
              <a href={art.url} download target="_blank" rel="noreferrer">Download</a></>}
          </article>;
        })}
      </section>
    </div>
  </div>;
}
