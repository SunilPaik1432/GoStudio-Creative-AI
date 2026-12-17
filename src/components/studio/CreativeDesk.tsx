"use client";

import { useState } from "react";
import { exportAssets } from "@/lib/asset-zip";
import { guidedBrief, directionFields, buildSteps, formats, reviewBrief, studios, type Format, type Workspace } from "@/lib/workspace";
import type { GeneratedArtifact, MediaAttachment, ProviderMode } from "@/lib/types/studio";
import type { SpendRecord } from "@/lib/cost/budget";
import { getModelById, imageIds } from "@/lib/catalog/models";

export async function uploadImage(file: File) {
  const body = new FormData();
  body.append("file", file);
  const r = await fetch("/api/uploads", { method: "POST", body });
  const result = await r.json();
  if (!r.ok || result.attachment.kind !== "image") throw new Error(result.error || "Select an image.");
  return result.attachment as MediaAttachment;
}

type Props = {
  w: Workspace; save: (patch: Partial<Workspace>) => void; assets: GeneratedArtifact[];
  preview: (a: GeneratedArtifact) => void; add: (a: Partial<GeneratedArtifact>) => Promise<GeneratedArtifact>;
  notice: (message: string) => void; status: string;
};

function toggle(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(item => item !== id) : [...ids,id];
}

export function CreativeDesk({w, save, assets, preview, add, notice, status}: Props) {
  const [folder, setFolder] = useState("");
  const [name, setName] = useState("");
  const [busy,setBusy] = useState(false);
  const chosen = w.folders.find(f => f.name === folder);
  const items = assets.filter(a => !folder || (folder === "#mood" ? w.mood : folder === "#logos" ? w.logos : chosen?.assets)?.includes(a.id));
  const importAsset = async (file: File) => {
    setBusy(true);
    try {
      const att = await uploadImage(file);
      const a = await add({ title: att.name, url: att.url, mimeType: att.mimeType });
      if (folder === "#logos") save({logos: [...w.logos,a.id]});
      if (folder === "#mood") save({mood: [...w.mood,a.id]});
      if (chosen) changeFolder(chosen.name,a.id);
    } catch (e) { notice((e as Error).message); }
    finally { setBusy(false); }
  };
  function changeFolder(target: string, id: string) {
    save({folders:w.folders.map(f => f.name === target ? {...f,assets:toggle(f.assets,id)} : f)});
  }
  return <div className="creative-desk h-full overflow-y-auto p-4 md:p-7">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display text-3xl">Brand & assets</h2><small role="status">{status}</small>
    </header>
    <div className="grid gap-5 xl:grid-cols-[18rem_1fr]">
      <section className="studio-surface space-y-4 self-start rounded-2xl p-5">
        <h3>Brand memory</h3>
        <label>Palette<input maxLength={250} value={w.colors} onChange={e=>save({colors:e.target.value})} placeholder="#193143, warm ivory"/></label>
        <div className="flex flex-wrap gap-2">{w.colors.match(/#[0-9a-f]{6}/gi)?.map((c,i)=><span key={i} className="size-7 rounded-full border" title={c} style={{background:c}}/>)}</div>
        <label>Fonts<input maxLength={250} value={w.fonts} onChange={e=>save({fonts:e.target.value})} placeholder="Display and body typefaces"/></label>
        <label>Style guidelines<textarea rows={5} maxLength={2000} value={w.guidelines} onChange={e=>save({guidelines:e.target.value})}/></label>
        <label><input type="checkbox" checked={w.apply} onChange={e=>save({apply:e.target.checked})}/> Include brand notes and reference titles in new prompts</label>
        <h3>Collections</h3>
        <form onSubmit={e=>{e.preventDefault();const n=name.trim();if(!n || n.startsWith("#") || w.folders.some(f=>f.name===n)) return notice("Enter a unique folder name without a leading #.");
          save({folders:[...w.folders,{name:n,assets:[]}]});setName("");setFolder("");}}>
          <input aria-label="Folder name" maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Campaign / Launch"/>
          <button className="mt-2" disabled={!name.trim() || w.folders.length>=100}>Create folder</button>
        </form>
      </section>
      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Asset collection" value={folder} onChange={e=>setFolder(e.target.value)}>
            <option value="">All project assets</option><option value="#logos">Logos</option><option value="#mood">Moodboard</option>
            {w.folders.map(f=><option key={f.name} value={f.name}>{f.name} ({f.assets.length})</option>)}
          </select>
          {chosen && <button onClick={()=>{save({folders:w.folders.filter(f=>f!==chosen)});setFolder("");}}>Remove folder only</button>}
          <button className="primary" disabled={busy || !items.length} onClick={async()=>{setBusy(true);try{await exportAssets(items);}catch(e){notice("ZIP failed. Check media access. "+(e as Error).message);}finally{setBusy(false);}}}>Export ZIP ({items.length})</button>
        </div>
        <label>Import image into this collection<input disabled={busy} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void importAsset(file);e.target.value="";}}/></label>
        {!items.length && <p>Import a reference here or tag an image from All project assets.</p>}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-3">
          {items.map(a=><article key={a.id} className="studio-surface min-w-0 space-y-2 rounded-2xl p-3">
            <button className="w-full" onClick={()=>preview(a)}>
              {a.type==="image" && <img loading="lazy" src={a.url} alt="" className="mb-2 aspect-[4/3] w-full rounded-lg object-contain"/>}
              <span className="block truncate">{a.title}</span>
            </button>
            <div className="flex flex-wrap gap-1">
              {a.type==="image" && <><button aria-pressed={w.mood.includes(a.id)} onClick={()=>save({mood:toggle(w.mood,a.id)})}>Moodboard</button>
              <button aria-pressed={w.logos.includes(a.id)} onClick={()=>save({logos:toggle(w.logos,a.id)})}>Logo</button></>}
              {w.folders.map(f=><button key={f.name} aria-pressed={f.assets.includes(a.id)} onClick={()=>changeFolder(f.name,a.id)}>{f.name}</button>)}
            </div>
          </article>)}
        </div>
      </section>
    </div>
  </div>;
}

export type Run = (prompts: string[], ratio: Format, model: string, reference?: GeneratedArtifact, local?: boolean, skills?:string[]) => Promise<string | undefined>;

export function Director({w,save,assets,run,provider,busy,remaining,ledger,projectId,status,available,ollama}: Pick<Props,"w"|"save"|"assets"|"status"> & {
  run: Run; provider:ProviderMode; busy:boolean; remaining:number; ledger:SpendRecord[];projectId:string;available:boolean;ollama:boolean;
}) {
  const key = "go:brief:"+projectId;
  const [brief,setBrief] = useState(()=>{try{return localStorage.getItem(key)??"";}catch{return "";}});
  const [fields,setFields] = useState<Record<string,string>>(()=>{try{return JSON.parse(localStorage.getItem(key+":fields")||"{}");}catch{return {};}});
  const [studio,setStudio] = useState<keyof typeof studios>("Creative Director");
  function savedSteps(s:keyof typeof studios){
    try {return localStorage.getItem(key+":"+s)??studios[s].join("\n");}catch{return studios[s].join("\n");}
  }
  const [steps,setWorkflow] = useState(()=>savedSteps(studio));
  function setSteps(value:string){
    setWorkflow(value);
    try{localStorage.setItem(key+":"+studio,value);}catch{setResult("Device autosave unavailable.");}
  }
  const [ratio,setRatio] = useState<Format>("1:1");
  const [name,setName] = useState("");
  const [reference,setReference] = useState("");
  const [thinking,setThinking] = useState(false);
  const [result,setResult] = useState("");
  const ref = assets.find(a=>a.id===reference);
  const guided = guidedBrief(studio,brief,fields);
  const prompts = buildSteps(guided,steps,ratio);
  const tips = reviewBrief(guided,ratio);
  const cost = provider==="local" ? 0 : prompts.reduce((sum,p,i)=>sum+getModelById(imageIds[ref||(i>0&&p.includes("{{previous}}"))?4:0]).estimatedUnitUsd,0);
  const update = (v:string)=>{setBrief(v);try{localStorage.setItem(key,v);}catch{setResult("Device autosave unavailable.");}};
  const consult = async (instruction:string)=>{
    setThinking(true);
    try {
      const answer = await run([instruction+"\n"+studio+" brief: "+guided+"\nPlan: "+steps],ratio,"fal-agent/auto",undefined,true);
      setResult(answer || "No completed local response. Check chat for details.");
    } finally { setThinking(false); }
  };
  return <div className="creative-desk h-full overflow-y-auto p-4 md:p-7">
    <div className="mb-5 flex flex-wrap gap-2">{(Object.keys(studios) as (keyof typeof studios)[]).map(s=>
      <button key={s} aria-pressed={studio===s} onClick={()=>{setStudio(s);setWorkflow(savedSteps(s));setRatio(s==="Social Media"?"9:16":s==="Storyboard"?"16:9":"1:1");setResult("");}}>{s}</button>)}</div>
    <div className="grid gap-5 xl:grid-cols-[1fr_20rem]">
      <section className="studio-surface min-w-0 space-y-4 rounded-2xl p-5">
        <h2 className="font-display text-3xl">{studio}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {directionFields[studio].map(label=><label key={label}>{label}
            <input maxLength={160} value={fields[label]??""} onChange={e=>{
              const next={...fields,[label]:e.target.value};
              setFields(next);
              try{localStorage.setItem(key+":fields",JSON.stringify(next));}catch{setResult("Device autosave unavailable.");}
            }}/>
          </label>)}
        </div>
        <label>Creative brief · autosaved on this device<textarea rows={4} maxLength={3000} value={brief} onChange={e=>update(e.target.value)} placeholder="Subject, audience, objective and desired feeling"/></label>
        <div className="flex flex-wrap gap-2">
          <button disabled={!brief.trim() || !tips.length} onClick={()=>update([brief,...tips].join(" "))}>Enhance brief</button>
          {["Plan shots","Rewrite prompt","Review quality"].map((task,i)=><button key={task} disabled={busy||thinking||!brief.trim()||!ollama} onClick={()=>void consult([
            "Plan a sequence of 3 production-ready shots, one prompt per line.",
            "Rewrite this as one detailed production prompt. Return only the prompt.",
            "Critique this creative brief and plan for clarity, brand fit, continuity and accessibility. Suggest specific revisions."
          ][i])}>{task} · Ollama</button>)}
        </div>
        {!ollama && <p>Ollama is unavailable. Brief checks and shot templates work offline. Local runs return planning guidance only.</p>}
        {thinking && <p role="status">Consulting the local planner…</p>}
        {result && <div className="space-y-2"><p className="whitespace-pre-wrap">{result}</p>
          <button onClick={()=>update(result.slice(0,3000))}>Use as brief</button> <button onClick={()=>setSteps(result.slice(0,6000))}>Use as steps</button></div>}
        <p>Use {"{{previous}}"} in a later step to edit the previous image. A missing image stops the sequence.</p>
        <label>Workflow · one prompt per line, up to six<textarea rows={6} maxLength={6000} value={steps} onChange={e=>setSteps(e.target.value)}/></label>
        <button onClick={()=>setSteps(studios[studio].join("\n"))}>Restore default steps</button>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Output ratio" value={ratio} onChange={e=>setRatio(e.target.value as Format)}>{formats.map(f=><option key={f}>{f}</option>)}</select>
          <select aria-label="Image reference" value={reference} onChange={e=>setReference(e.target.value)}>
            <option value="">No image reference</option>{assets.filter(a=>a.type==="image").map(a=><option key={a.id} value={a.id}>{a.title}</option>)}
          </select>
        </div>
        {studio==="Social Media" && <div className="flex flex-wrap gap-1">
          {([["Feed","1:1"],["Story","9:16"],["Landscape","16:9"]] as const).map(([label,value])=>
            <button key={value} aria-pressed={ratio===value} onClick={()=>setRatio(value)}>{label} {value}</button>)}
        </div>}
        {ref && <img src={ref.url} alt={ref.title} className="h-24 rounded-xl object-contain"/>}
        <details><summary>{studio==="Storyboard"?"Shot list":"Preview individual prompts"}</summary>
          <ol className="space-y-2 py-3">{prompts.map((p,i)=><li className="rounded-lg border border-[var(--border-color)] p-3" key={i}>
            <p className="whitespace-pre-wrap break-words">{p}</p>
            <button className="mt-2" disabled={!available||busy||thinking||!brief.trim()||cost/prompts.length>remaining}
              onClick={()=>void run([p],ratio,"fal-agent/auto",ref)}>{provider==="local"?"Plan":"Review paid step"} {i+1}</button>
          </li>)}</ol>
        </details>
        <p>{w.apply?"Brand memory on":"Brand memory off"} · {provider==="local"?"Local planning only":provider==="agent"?"fal Agent · model preferences only":"fal Direct"} · {prompts.length} steps · estimated ${cost.toFixed(3)}</p>
        <button className="primary" disabled={busy||thinking||!brief.trim()||!prompts.length||prompts.length>6||cost>remaining||!available} onClick={()=>void run(prompts,ratio,"fal-agent/auto",ref)}>
          {provider==="local"?"Run local plan":"Review paid workflow"}</button>
        {!available && <p>Cloud unavailable. Check credentials and paid generation settings or choose Local.</p>}
        {cost>remaining && <p>Estimate exceeds remaining session budget.</p>}
      </section>
      <aside className="space-y-4">
        <section className="studio-surface space-y-3 rounded-2xl p-5">
          <h3>Brief review</h3>{tips.map(t=><p key={t}>{t}</p>)}
          {!tips.length && <p>Lighting, colour and composition cues are present. Review subject accuracy before export.</p>}
          <h3>Workflow templates</h3>
          <input aria-label="Template name" placeholder="Template name" maxLength={100} value={name} onChange={e=>setName(e.target.value)}/>
          <button disabled={!name.trim() || !steps.trim() || w.recipes.length>=100} onClick={()=>{save({recipes:[...w.recipes,{name,steps}]});setName("");}}>Save steps</button>
          <small className="block">{status}</small>
          {w.recipes.map((r,i)=><div className="flex gap-1" key={i}><button onClick={()=>setSteps(r.steps)}>{r.name}</button><button aria-label={"Remove "+r.name} onClick={()=>save({recipes:w.recipes.filter((_,j)=>i!==j)})}>×</button></div>)}
        </section>
        <section className="studio-surface space-y-3 rounded-2xl p-5">
          <h3>Session usage · USD</h3>
          <strong className="text-2xl">${remaining.toFixed(3)} left</strong>
          <p>Recorded provider costs ${ledger.reduce((n,r)=>n+(r.actualUsd??0),0).toFixed(3)}</p>
          <p>Unsettled estimates ${ledger.reduce((n,r)=>n+(r.actualUsd==null?r.estimatedUsd:0),0).toFixed(3)}</p>
          <small>Session ledger only. Account credits are unavailable.</small>
          {ledger.slice(0,8).map(r=><p className="break-all" key={r.id}>{r.modelId} · {r.actualUsd==null?"~":""}${(r.actualUsd??r.estimatedUsd).toFixed(3)}</p>)}
        </section>
      </aside>
    </div>
  </div>;
}
