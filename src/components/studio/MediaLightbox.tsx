"use client";

import React, { useEffect } from "react";
import { Download, X, Sparkles, Music } from "lucide-react";
import type { GeneratedArtifact } from "@/lib/types/studio";
import { ModelPreview } from "./MediaLab";
import { BeforeAfterCompare } from "./BeforeAfterCompare";

interface MediaLightboxProps {
  artifact: GeneratedArtifact | null;
  onClose: () => void;
}

export function MediaLightbox({ artifact, onClose }: MediaLightboxProps) {
  const panel=React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!artifact) return;
    const previous=document.activeElement as HTMLElement|null;
    panel.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {window.removeEventListener("keydown", onKeyDown);previous?.focus();};
  }, [artifact, onClose]);

  if (!artifact) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${artifact.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        ref={panel} tabIndex={-1}
        className="glass-panel relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-color)] px-5 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {artifact.title}
            </h3>
            {artifact.modelId && (
              <p className="truncate text-xs text-[var(--text-secondary)]">
                Model: {artifact.modelId} {artifact.width && artifact.height ? " / "+artifact.width+" x "+artifact.height : ""} {artifact.estimatedCostUsd!=null ? " / ~$"+artifact.estimatedCostUsd.toFixed(3) : ""}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {typeof document!=="undefined" && document.fullscreenEnabled && <button className="p-2 text-xs" onClick={()=>document.fullscreenElement?document.exitFullscreen():panel.current?.requestFullscreen()}>Fullscreen</button>}
            <a
              href={artifact.url}
              download={`${artifact.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)] hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fullscreen preview"
              className="rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {artifact.type === "image" && artifact.beforeUrl ? (
            <BeforeAfterCompare beforeUrl={artifact.beforeUrl} afterUrl={artifact.url} />
          ) : artifact.type === "image" ? (
            <img
              src={artifact.url}
              alt={artifact.prompt || artifact.title}
              className="mx-auto max-h-[70vh] rounded-xl object-contain"
            />
          ) : artifact.type === "video" ? (
            <video
              src={artifact.url}
              controls
              autoPlay
              className="mx-auto max-h-[70vh] w-full rounded-xl bg-black"
            />
          ) : artifact.type === "audio" ? (
            <div className="flex flex-col items-center gap-4 py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent)]/20 text-[var(--accent)]">
                <Music className="h-8 w-8" />
              </div>
              <audio src={artifact.url} controls className="w-full max-w-md" />
            </div>
          ) : artifact.type==="3d" ? <ModelPreview key={artifact.url} url={artifact.url}/> : (
            <div className="flex flex-col items-center gap-4 py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent)]/20 text-[var(--accent)]">
                <Sparkles className="h-8 w-8"/>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Asset ready for download ({artifact.mimeType || artifact.type}).
              </p>
            </div>
          )}

          {artifact.prompt && (
            <div className="mt-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3">
              <p className="text-xs font-medium text-[var(--text-muted)]">Prompt</p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{artifact.prompt}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
