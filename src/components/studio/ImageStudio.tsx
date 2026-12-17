"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Maximize2,
  Sliders,

  Upload,
  SplitSquareHorizontal,
  Move,
  PanelRightClose,
  PanelRightOpen,
  Scan,
} from "lucide-react";
import { uploadImage, type Run } from "./CreativeDesk";
import { formats, type Format } from "@/lib/workspace";
import { qualityReport, keyEdges, healBox, cropSize, type Box } from "@/lib/canvas-tools";
import { getModelById, imageIds, type CatalogModel } from "@/lib/catalog/models";
import type { GeneratedArtifact, ProviderMode } from "@/lib/types/studio";
import { BeforeAfterCompare } from "./BeforeAfterCompare";
import { EntryIllustration } from "./GoStudioMark";

interface ImageStudioProps {
  models: CatalogModel[];
  artifacts: GeneratedArtifact[];
  providerMode: ProviderMode;
  onPreviewArtifact: (artifact: GeneratedArtifact) => void;
  projectId:string; add:(a:Partial<GeneratedArtifact>)=>Promise<GeneratedArtifact>; run:Run; busy:boolean; available:boolean; remaining:number;
  onToast: (title: string, tone?: "info" | "success" | "warning" | "error") => void;
}

export function ImageStudio({
  models,
  artifacts,
  providerMode,
  onPreviewArtifact,
  projectId, add, run, busy, available, remaining,
  onToast,
}: ImageStudioProps) {
  const imageModels = models.filter((m) => m.modality === "image" || m.isAgentAuto);
  const imageArtifacts = artifacts.filter((a) => a.type === "image");

  const [tool, setTool] = useState<"canvas" | "compare" | "ai">("canvas");
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draggingPan, setDraggingPan] = useState(false);
  const panStart = useRef({ x: 0, y: 0 });

  const storageKey = "go:canvas:"+projectId;
  const defaults = {ratio:"Original", double:false, key:"#ffffff", tolerance:42, background:"Keep",
    fill:"#f6e9d2", boxes:[] as Box[], caption:"", ink:"#ffffff", position:{x:0.5,y:0.85}};
  const [draft] = useState(()=>{
    try {return JSON.parse(localStorage.getItem(storageKey)||"null") as {
      url:string; edits:typeof defaults; tones:number[]; prompt:string;
    } | null;} catch {return null;}
  });
  const [activeImageUrl, setActiveImageUrl] = useState(imageArtifacts.find(a=>a.url===draft?.url)?.url ?? imageArtifacts[0]?.url ?? "");
  const [edits,setEdits] = useState(draft?.url===activeImageUrl ? draft?.edits ?? defaults : defaults);
  const adjust = (patch:Partial<typeof defaults>)=>setEdits(prev=>({...prev,...patch}));
  const [pointer,setPointer] = useState("Pan");
  const [selection,setSelection] = useState<Box|null>(null);
  const [saving,setSaving] = useState(false);
  const [quality,setQuality] = useState("");
  const [ready,setReady] = useState(false);
  const [ratio,setRatio] = useState<Format>("1:1");
  const [count,setCount] = useState(1);
  const current = imageArtifacts.find(a=>a.url===activeImageUrl);
  const family = new Set([activeImageUrl]);
  const parents = new Map(imageArtifacts.map(a=>[a.url,a.beforeUrl]));
  let ancestor = current?.beforeUrl;
  while(ancestor && !family.has(ancestor)){
    family.add(ancestor);
    ancestor = parents.get(ancestor);
  }
  for(const a of [...imageArtifacts].reverse()){
    if(a.beforeUrl && family.has(a.beforeUrl))family.add(a.url);
  }
  const versions = imageArtifacts.filter(a=>family.has(a.url));
  const tones = draft?.url===activeImageUrl ? draft?.tones : undefined;
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [brightness, setBrightness] = useState(tones?.[0]??100);
  const [contrast, setContrast] = useState(tones?.[1]??100);
  const [saturation, setSaturation] = useState(tones?.[2]??100);
  const [sepia, setSepia] = useState(tones?.[3]??0);
  const [grayscale, setGrayscale] = useState(tones?.[4]??0);
  const [blurPx, setBlurPx] = useState(tones?.[5]??0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [operation, setOperation] = useState<
    "generate" | "bg-remove" | "replace" | "variation" | "upscale" | "inpaint" | "outpaint" | "object-remove" | "style-transfer"
  >("generate");
  const [prompt, setPrompt] = useState(draft?.prompt??"");
  const [modelId, setModelId] = useState("fal-agent/auto");
  const editMode = operation!=="generate";
  const price = providerMode==="local"?0:count*getModelById(modelId==="fal-agent/auto"?imageIds[editMode?4:0]:modelId).estimatedUnitUsd;
  const [compareBefore, setCompareBefore] = useState(current?.beforeUrl??imageArtifacts[1]?.url??"");
  const [compareAfter, setCompareAfter] = useState(activeImageUrl);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const restore = (art:GeneratedArtifact)=>{
    setCompareBefore(art.beforeUrl??activeImageUrl);
    setCompareAfter(art.url);
    setActiveImageUrl(art.url);setTool("canvas");setEdits(defaults);setPointer("Pan");
    setBrightness(100);setContrast(100);setSaturation(100);setGrayscale(0);setSepia(0);setBlurPx(0);
    setPan({x:0,y:0});setZoom(1);
  };
  useEffect(()=>{
    try { localStorage.setItem(storageKey,JSON.stringify({url:activeImageUrl,edits,prompt,
      tones:[brightness,contrast,saturation,sepia,grayscale,blurPx]})); }
    catch {onToast("Canvas autosave unavailable","warning");}
  },[storageKey,activeImageUrl,edits,prompt,brightness,contrast,saturation,sepia,grayscale,blurPx,onToast]);

  useEffect(() => {
    if (!activeImageUrl || !canvasRef.current) return;
    const img = new Image();
    const pending = requestAnimationFrame(()=>{if(!img.complete)setReady(false);});
    let stale=false;
    img.crossOrigin="anonymous";
    img.onerror=()=>{if(!stale){setReady(false);onToast("Canvas cannot read this source. Import a local copy.","error");}};
    img.onload=()=>{
      if(stale)return;
      const canvas=canvasRef.current;
      if(!canvas)return;
      const [cw,ch]=cropSize(img.naturalWidth,img.naturalHeight,edits.ratio);
      const scale=edits.double?2:1, w=cw*scale,h=ch*scale;
      if(w*h>24000000 || Math.max(w,h)>16384){setReady(false);onToast("Canvas limit exceeded. Reduce scale or crop.","warning");return;}
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      if(!ctx)return;
      ctx.imageSmoothingQuality="high";
      ctx.filter=`brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) sepia(${sepia}%) grayscale(${grayscale}%) blur(${blurPx}px)`;
      ctx.drawImage(img,(img.width-cw)/2,(img.height-ch)/2,cw,ch,0,0,w,h);
      ctx.filter="none";
      if(edits.boxes.length || edits.background!=="Keep"){
        const pixels=ctx.getImageData(0,0,w,h);
        for(const box of edits.boxes)healBox(pixels.data,w,h,box);
        if(edits.background!=="Keep")keyEdges(pixels.data,w,h,edits.key,edits.tolerance);
        ctx.putImageData(pixels,0,0);
        if(edits.background==="Replace"){
          ctx.globalCompositeOperation="destination-over";ctx.fillStyle=edits.fill;ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation="source-over";
        }
      }
      if(edits.caption){
        ctx.fillStyle=edits.ink;ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.font="bold "+Math.round(Math.min(w,h)*0.07)+"px sans-serif";
        ctx.fillText(edits.caption,w*edits.position.x,h*edits.position.y,w*0.95);
      }
      const sample=document.createElement("canvas");
      sample.width=128;sample.height=128;
      const review=sample.getContext("2d");
      if(review){review.drawImage(canvas,0,0,128,128);setQuality(qualityReport(review.getImageData(0,0,128,128).data,w,h));}
      setDimensions({w,h});setReady(true);
    };
    img.src=activeImageUrl;
    return ()=>{stale=true;cancelAnimationFrame(pending);};
  },[tool,activeImageUrl,edits,brightness,contrast,saturation,sepia,grayscale,blurPx,onToast]);

  const handleUpload = async (file:File|null)=>{
    if(!file || saving)return;
    setSaving(true);
    try {
      const att=await uploadImage(file);
      restore(await add({url:att.url,title:att.name,mimeType:att.mimeType}));
    }catch(e){onToast((e as Error).message,"error");}finally{setSaving(false);}
  };
  const saveVersion = async ()=>{
    const canvas=canvasRef.current;
    if(!canvas||!current||saving||!ready)return;
    setSaving(true);
    try{
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"));
      if(!blob)throw new Error("PNG export failed");
      const att=await uploadImage(new File([blob],"version.png",{type:"image/png"}));
      restore(await add({url:att.url,title:("Edit - "+current.title).slice(0,240),mimeType:att.mimeType,
        beforeUrl:current.url,width:canvas.width,height:canvas.height}));
      onToast("Version saved to project","success");
    }catch(e){onToast((e as Error).message,"error");}finally{setSaving(false);}
  };
  const point=(e:React.PointerEvent<HTMLCanvasElement>)=>{
    const rect=e.currentTarget.getBoundingClientRect();
    const clamp=(n:number)=>Math.max(0,Math.min(1,n));
    return {x:clamp((e.clientX-rect.left)/rect.width),y:clamp((e.clientY-rect.top)/rect.height)};
  };

  const exportCanvasPng = () => {
    const canvas = canvasRef.current;
    if (!canvas || !activeImageUrl) {
      onToast("Load an image onto the canvas first", "warning");
      return;
    }
    try {
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `gostudio-canvas-${Date.now()}.png`;
      a.click();
      onToast("Exported PNG locally (INR 0)", "success");
    } catch {
      onToast("Export blocked by remote CORS policy; download original instead.", "warning");
    }
  };

  const operationPrefix: Record<typeof operation, string> = {
    generate: "",
    replace:"Replace the background, preserving subject edges and matching light: ",
    variation:"Create a distinct variation preserving subject identity: ",
    "bg-remove": "Remove the background cleanly with crisp edge segmentation: ",
    upscale: "Upscale to crisp high resolution preserving fine texture and typography: ",
    inpaint: "Inpaint the described area seamlessly matching scene lighting: ",
    outpaint: "Outpaint and extend the canvas edges naturally: ",
    "object-remove": "Remove the unwanted distracting object cleanly and reconstruct background: ",
    "style-transfer": "Apply cohesive artistic style transfer while preserving subject composition: ",
  };

  return (
    <div className="flex h-full flex-col lg:flex-row">
      {/* Left Editor Tool Strip */}
      <div className="flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-rail)] px-3 py-2 lg:w-14 lg:flex-col lg:justify-start lg:gap-2 lg:border-r lg:border-b-0 lg:py-4">
        <div className="flex gap-1.5 lg:flex-col">
          <button
            type="button"
            onClick={() => setTool("canvas")}
            title="Tone & Color Adjustments (INR 0)"
            aria-label="Local canvas tools"
            className={`rounded-xl p-2.5 transition ${
              tool === "canvas"
                ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <Sliders className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setTool("compare")}
            title="Before / After Comparison"
            aria-label="Before and after comparison tool"
            className={`rounded-xl p-2.5 transition ${
              tool === "compare"
                ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <SplitSquareHorizontal className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setTool("ai")}
            title="AI Generation & Editing"
            aria-label="AI image tools"
            className={`rounded-xl p-2.5 transition ${
              tool === "ai"
                ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setInspectorOpen((v) => !v)}
          aria-label="Toggle studio settings panel"
          title="Toggle inspector"
          className="rounded-xl p-2.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:mt-auto"
        >
          {inspectorOpen ? (
            <PanelRightClose className="h-4 w-4" />
          ) : (
            <PanelRightOpen className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Large Canvas Stage */}
      <div
        className="relative flex min-w-0 flex-1 flex-col"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleUpload(e.dataTransfer.files?.[0] ?? null);
        }}
      >
        {/* Minimal Editor Subbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] px-4 py-2 text-xs">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold">Image Studio</h2>
            {dimensions && (
              <span className="font-mono-tech rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                {dimensions.w} × {dimensions.h}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => void handleUpload(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-2.5 py-1 hover:border-[var(--accent)]"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Image
            </button>
            {activeImageUrl && (
              <button
                type="button"
                disabled={!ready||tool==="compare"} onClick={exportCanvasPng}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-contrast)]"
              >
                <Download className="h-3.5 w-3.5" />
                Export PNG
              </button>
            )}
          </div>
        </div>

        {/* Checkerboard Canvas Viewport */}
        <div
          className="canvas-checkerboard relative flex min-h-56 lg:min-h-0 flex-1 items-center justify-center overflow-hidden p-6"
          onMouseDown={(e) => {
            if (zoom <= 1 || pointer!=="Pan") return;
            setDraggingPan(true);
            panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
          }}
          onMouseMove={(e) => {
            if (!draggingPan) return;
            setPan({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
          }}
          onMouseUp={() => setDraggingPan(false)}
          onMouseLeave={() => setDraggingPan(false)}
        >
          {tool === "compare" ? (
            <div className="w-full max-w-3xl">
              {compareBefore && compareAfter ? (
                <BeforeAfterCompare beforeUrl={compareBefore} afterUrl={compareAfter} />
              ) : (
                <div className="studio-surface rounded-2xl p-10 text-center text-xs text-[var(--text-muted)]">
                  Enter Before and After image URLs in the inspector to compare edits.
                </div>
              )}
            </div>
          ) : activeImageUrl ? (
            <div
              className={`relative transition-transform duration-75 ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
            >
              <canvas
                ref={canvasRef}
                style={{touchAction:pointer==="Pan"?"auto":"none",cursor:pointer==="Pan"?"grab":"crosshair"}}
                onPointerDown={e=>{
                  if(pointer==="Place text")adjust({position:point(e)});
                  if(pointer==="Heal object"){e.currentTarget.setPointerCapture(e.pointerId);setSelection({start:point(e),end:point(e)});}
                }}
                onPointerMove={e=>{if(selection)setSelection({...selection,end:point(e)});}}
                onPointerCancel={()=>setSelection(null)}
                onPointerUp={e=>{if(selection){adjust({boxes:[...edits.boxes,{...selection,end:point(e)}]});setSelection(null);}}}
                aria-label="Image studio canvas"
                className="max-h-[58vh] max-w-full rounded-lg shadow-2xl"
              />
              {selection && <div className="pointer-events-none absolute border-2 border-white bg-black/20" style={{
                left:Math.min(selection.start.x,selection.end.x)*100+"%",top:Math.min(selection.start.y,selection.end.y)*100+"%",
                width:Math.abs(selection.start.x-selection.end.x)*100+"%",height:Math.abs(selection.start.y-selection.end.y)*100+"%"}}/>}
              {zoom > 1 && (
                <span className="font-mono-tech absolute right-2 bottom-2 inline-flex items-center gap-1 rounded bg-black/70 px-2 py-0.5 text-[10px] text-white">
                  <Move className="h-3 w-3" /> Pan
                </span>
              )}
            </div>
          ) : (
            <div className="studio-surface max-w-md rounded-2xl p-8 text-center">
              <EntryIllustration variant="image" />
              <h3 className="font-display mt-3 text-2xl">Canvas ready</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Drop a PNG, JPEG, or WebP file here for live local color grading and export at INR
                0, or send an AI brief from the inspector.
              </p>
            </div>
          )}

          {/* Floating Bottom Zoom / Fit Dock */}
          <div className="studio-surface absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full px-2.5 py-1 text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
              aria-label="Zoom out"
              className="rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-tech min-w-[44px] text-center text-[11px]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
              aria-label="Zoom in"
              className="rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Fit canvas"
              title="Fit to screen"
              className="rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Scan className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset zoom and pan"
              className="rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Filmstrip Gallery */}
        {imageArtifacts.length > 0 && (
          <div className="flex gap-2.5 overflow-x-auto border-t border-[var(--border-color)] bg-[var(--bg-rail)] px-4 py-2.5">
            {imageArtifacts.map((art) => (
              <div
                key={art.id}
                className={`group relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border ${
                  activeImageUrl === art.url
                    ? "border-[var(--accent)]"
                    : "border-[var(--border-color)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => restore(art)}
                  className="h-full w-full"
                >
                  <img src={art.url} alt={art.title} className="h-full w-full object-cover" />
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewArtifact(art)}
                  aria-label="Fullscreen image"
                  className="absolute top-1 right-1 rounded bg-black/70 p-0.5 text-white opacity-0 group-hover:opacity-100"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible Property Inspector */}
      {inspectorOpen && (
        <aside className="max-h-[47vh] lg:max-h-none w-full shrink-0 overflow-y-auto border-t border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 lg:w-80 lg:border-t-0 lg:border-l">
          {tool === "canvas" && (
            <div className="space-y-4 text-xs">
              {current && <div className="creative-desk space-y-3">
                <h3>Canvas / device autosave</h3>
                <p className="break-words">{current.title} / {current.mimeType} / {current.modelId} / {current.estimatedCostUsd==null?"Cost unavailable":"~$"+current.estimatedCostUsd.toFixed(3)}</p>
                <div className="flex flex-wrap gap-2">
                  <select aria-label="Centre crop" value={edits.ratio} onChange={e=>adjust({ratio:e.target.value})}>{["Original",...formats].map(f=><option key={f}>{f}</option>)}</select>
                  <button aria-pressed={edits.double} onClick={()=>adjust({double:!edits.double})}>2x resample</button>
                </div>
                {ready && <p>Quality check: {quality}</p>}
                <label>Edge background<select value={edits.background} onChange={e=>adjust({background:e.target.value})}>{["Keep","Remove","Replace"].map(v=><option key={v}>{v}</option>)}</select></label>
                <div className="flex items-center gap-2">Key<input aria-label="Background key" type="color" value={edits.key} onChange={e=>adjust({key:e.target.value})}/>
                  Fill<input aria-label="Replacement colour" type="color" value={edits.fill} onChange={e=>adjust({fill:e.target.value})}/></div>
                <label>Tolerance {edits.tolerance}<input type="range" min="0" max="240" value={edits.tolerance} onChange={e=>adjust({tolerance:+e.target.value})}/></label>
                <label>Caption<input maxLength={120} value={edits.caption} onChange={e=>adjust({caption:e.target.value})}/></label>
                <div className="flex flex-wrap gap-1">
                  <input type="color" aria-label="Text colour" value={edits.ink} onChange={e=>adjust({ink:e.target.value})}/>
                  {["Pan","Place text","Heal object"].map(v=><button key={v} aria-pressed={pointer===v} onClick={()=>setPointer(v)}>{v}</button>)}
                  <button disabled={!edits.boxes.length} onClick={()=>adjust({boxes:edits.boxes.slice(0,-1)})}>Undo heal</button>
                </div>
                <p>{pointer==="Heal object"?"Drag over a small object on a smooth background to blend its edges.":pointer==="Place text"?"Enter a caption and tap its centre on the canvas.":"Zoom in to pan. Removal works best on solid backgrounds."}</p>
                <div className="flex flex-wrap gap-1">
                  <button className="primary" disabled={saving||!ready} onClick={saveVersion}>Save version</button>
                  <button disabled={!ready} onClick={()=>{
                    const canvas=canvasRef.current;
                    if(!canvas)return;
                    const fallback=()=>onPreviewArtifact({...current,url:canvas.toDataURL()});
                    if(canvas.requestFullscreen)void canvas.requestFullscreen().catch(fallback);else fallback();
                  }}>Fullscreen</button>
                  <button onClick={()=>restore(current)}>Revert edits</button>
                </div>
                <details><summary>Version history / restore or compare</summary>
                  <div className="max-h-60 space-y-1 overflow-auto py-2">{versions.map(a=><div key={a.id} className="flex items-center gap-1">
                    <button className="min-w-0 flex-1 truncate" onClick={()=>restore(a)} title={a.title}>Restore {new Date(a.createdAt).toLocaleString()} / {a.title}</button>
                    <button onClick={()=>{setCompareBefore(a.url);setCompareAfter(activeImageUrl);setTool("compare");}}>Compare</button>
                  </div>)}</div>
                </details>
              </div>}
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Color & Tone (INR 0)</h3>
                <button
                  type="button"
                  onClick={() => {
                    setBrightness(100);
                    setContrast(100);
                    setSaturation(100);
                    setSepia(0);
                    setGrayscale(0);
                    setBlurPx(0);
                  }}
                  className="text-[11px] text-[var(--accent)] hover:underline"
                >
                  Reset
                </button>
              </div>

              {(
                [
                  { label: "Brightness", value: brightness, min: 40, max: 180, unit: "%", set: setBrightness },
                  { label: "Contrast", value: contrast, min: 40, max: 180, unit: "%", set: setContrast },
                  { label: "Saturation", value: saturation, min: 0, max: 200, unit: "%", set: setSaturation },
                  { label: "Warm Sepia", value: sepia, min: 0, max: 100, unit: "%", set: setSepia },
                  { label: "Grayscale", value: grayscale, min: 0, max: 100, unit: "%", set: setGrayscale },
                  { label: "Soft Blur", value: blurPx, min: 0, max: 10, unit: "px", set: setBlurPx },
                ] as const
              ).map((ctrl) => (
                <label key={ctrl.label} className="block space-y-1">
                  <div className="flex justify-between text-[var(--text-secondary)]">
                    <span>{ctrl.label}</span>
                    <span className="font-mono-tech">
                      {ctrl.value}
                      {ctrl.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={ctrl.value}
                    onChange={(e) => ctrl.set(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </label>
              ))}


            </div>
          )}

          {tool === "compare" && (
            <div className="space-y-3 text-xs">
              <h3 className="font-semibold">Split Comparison</h3>
              <input
                type="url"
                value={compareBefore}
                onChange={(e) => setCompareBefore(e.target.value)}
                placeholder="Before image URL..."
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2"
              />
              <input
                type="url"
                value={compareAfter}
                onChange={(e) => setCompareAfter(e.target.value)}
                placeholder="After image URL..."
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2"
              />
            </div>
          )}

          {tool === "ai" && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">AI Image Operations</h3>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                  {providerMode === "local" ? "Planner" : providerMode === "agent" ? "fal Agent" : "fal Direct"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "generate", label: "Generate" },
                    { id: "replace", label: "Replace BG" },
                    { id: "variation", label: "Variation" },
                    { id: "bg-remove", label: "Remove BG" },
                    { id: "upscale", label: "Upscale" },
                    { id: "inpaint", label: "Inpaint" },
                    { id: "outpaint", label: "Outpaint" },
                    { id: "object-remove", label: "Erase" },
                    { id: "style-transfer", label: "Style" },
                  ] as const
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => {setOperation(op.id);setModelId("fal-agent/auto");}}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                      operation === op.id
                        ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                        : "border border-[var(--border-color)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {op.label}
                  </button>
                ))}
              </div>

              <textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the subject, region or required changes..."
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
              />

              <select
                aria-label="Image Studio model"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
              >
                {imageModels.filter(m=>m.isAgentAuto||m.id.endsWith("/edit")===editMode).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (~${m.estimatedUnitUsd.toFixed(3)})
                  </option>
                ))}
              </select>

              <div className="creative-desk space-y-3">
                <div className="flex gap-2">
                  <select aria-label="Generation ratio" value={ratio} onChange={e=>setRatio(e.target.value as Format)}>{formats.map(f=><option key={f}>{f}</option>)}</select>
                  <select aria-label="Batch size" value={count} onChange={e=>setCount(+e.target.value)}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n} variations</option>)}</select>
                </div>
                <p>{editMode?current?"Source: "+current.title+" (save canvas changes first)":"Import or select an image first.":"New image"} / estimated ${price.toFixed(3)}</p>
                <p>{!available?"Provider unavailable. Check settings.":price>remaining?"Above remaining budget.":providerMode==="local"?"Ollama plans edits only. Use Canvas for local pixel edits.":"Prompt-based edits. Model support for transparency and exact dimensions varies."}</p>
                <button className="primary w-full" disabled={busy||!available||price>remaining||(editMode&&!current)||(!prompt.trim()&&["generate","object-remove","inpaint","replace","style-transfer"].includes(operation))}
                  onClick={()=>void run(Array.from({length:count},(_,i)=>operationPrefix[operation]+prompt.trim()+
                    (count>1?" Variation "+(i+1)+": "+["soft daylight","bold contrast","wide negative space","close detail","warm light","cool tones"][i]:"")),ratio,modelId,editMode?current:undefined)}>
                  {providerMode==="local"?"Plan in chat":"Review paid batch"}
                </button>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
