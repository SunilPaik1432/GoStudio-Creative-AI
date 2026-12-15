"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Maximize2,
  Sliders,
  Sparkles,
  Upload,
  SplitSquareHorizontal,
  Move,
  PanelRightClose,
  PanelRightOpen,
  Scan,
} from "lucide-react";
import type { CatalogModel } from "@/lib/catalog/models";
import type { GeneratedArtifact, MediaAttachment, ProviderMode } from "@/lib/types/studio";
import { BeforeAfterCompare } from "./BeforeAfterCompare";
import { EntryIllustration } from "./GoStudioMark";

interface ImageStudioProps {
  models: CatalogModel[];
  artifacts: GeneratedArtifact[];
  providerMode: ProviderMode;
  onPreviewArtifact: (artifact: GeneratedArtifact) => void;
  onLaunchInChat: (
    prompt: string,
    modelId: string,
    modality: "image",
    options?: { attachments?: MediaAttachment[]; inputArtifactIds?: string[] }
  ) => void;
  onToast: (title: string, tone?: "info" | "success" | "warning" | "error") => void;
}

export function ImageStudio({
  models,
  artifacts,
  providerMode,
  onPreviewArtifact,
  onLaunchInChat,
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

  const [activeImageUrl, setActiveImageUrl] = useState<string>(imageArtifacts[0]?.url ?? "");
  const [uploadedAttachment, setUploadedAttachment] = useState<MediaAttachment | null>(null);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [sepia, setSepia] = useState(0);
  const [grayscale, setGrayscale] = useState(0);
  const [blurPx, setBlurPx] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [operation, setOperation] = useState<
    "generate" | "bg-remove" | "upscale" | "inpaint" | "outpaint" | "object-remove" | "style-transfer"
  >("generate");
  const [prompt, setPrompt] = useState("");
  const [modelId, setModelId] = useState(imageModels[0]?.id ?? "fal-ai/flux/dev");

  const [compareBefore, setCompareBefore] = useState("");
  const [compareAfter, setCompareAfter] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!activeImageUrl || !canvasRef.current) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = img.naturalWidth || 800;
      const h = img.naturalHeight || 600;
      canvas.width = w;
      canvas.height = h;
      setDimensions({ w, h });
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) sepia(${sepia}%) grayscale(${grayscale}%) blur(${blurPx}px)`;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
    };
    img.src = activeImageUrl;
  }, [activeImageUrl, brightness, contrast, saturation, sepia, grayscale, blurPx]);

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Upload failed", "error");
        return;
      }
      const att = data.attachment as MediaAttachment;
      setUploadedAttachment(att);
      setActiveImageUrl(att.url);
      onToast(`Loaded ${file.name} on canvas`, "success");
    } catch {
      onToast("Upload failed", "error");
    }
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
    "bg-remove": "Remove the background cleanly with crisp edge segmentation: ",
    upscale: "Upscale to crisp high resolution preserving fine texture and typography: ",
    inpaint: "Inpaint the selected region seamlessly matching scene lighting: ",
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
                onClick={exportCanvasPng}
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
          className="canvas-checkerboard relative flex flex-1 items-center justify-center overflow-hidden p-6"
          onMouseDown={(e) => {
            if (zoom <= 1) return;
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
                aria-label="Image studio canvas"
                className="max-h-[58vh] max-w-full rounded-lg shadow-2xl"
              />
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
                  onClick={() => setActiveImageUrl(art.url)}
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
        <aside className="w-full shrink-0 overflow-y-auto border-t border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 lg:w-80 lg:border-t-0 lg:border-l">
          {tool === "canvas" && (
            <div className="space-y-4 text-xs">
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

              {uploadedAttachment && (
                <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] p-3 text-[11px] text-[var(--text-secondary)]">
                  <p className="font-semibold text-[var(--text-primary)]">Asset Metadata</p>
                  <p className="mt-1 truncate">File: {uploadedAttachment.name}</p>
                  <p>Format: {uploadedAttachment.mimeType}</p>
                  <p>Size: {Math.round(uploadedAttachment.sizeBytes / 1024)} KB</p>
                </div>
              )}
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
                  {providerMode === "local" ? "Planner" : "fal Agent"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "generate", label: "Generate" },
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
                    onClick={() => setOperation(op.id)}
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
                placeholder="Describe image or edit..."
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
              />

              <select
                aria-label="Image Studio model"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
              >
                {imageModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (~${m.estimatedUnitUsd.toFixed(3)})
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={!prompt.trim()}
                onClick={() =>
                  onLaunchInChat(`${operationPrefix[operation]}${prompt.trim()}`, modelId, "image", {
                    attachments: uploadedAttachment ? [uploadedAttachment] : undefined,
                  })
                }
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Send to Agent
              </button>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
