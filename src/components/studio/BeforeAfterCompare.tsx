"use client";

import React, { useState } from "react";
import { MoveHorizontal } from "lucide-react";

interface BeforeAfterCompareProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export function BeforeAfterCompare({
  beforeUrl,
  afterUrl,
  beforeLabel = "Original",
  afterLabel = "Edited",
}: BeforeAfterCompareProps) {
  const sliderId=React.useId();
  const [position, setPosition] = useState(50);

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-[var(--border-color)] bg-black/30 select-none">
      <div className="relative aspect-video w-full touch-none cursor-ew-resize"
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();setPosition(Math.round(100*(e.clientX-r.left)/r.width));}}
        onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect();setPosition(Math.min(100,Math.max(0,Math.round(100*(e.clientX-r.left)/r.width))));}}
        onDragStart={e=>e.preventDefault()}>
        {/* After image (full width base) */}
        <img
          src={afterUrl}
          alt={afterLabel}
          className="absolute inset-0 h-full w-full object-contain"
        />

        {/* Before image (clipped) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt={beforeLabel}
            className="h-full w-full object-contain"
          />
        </div>

        {/* Divider line */}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.75)]"
          style={{ left: `${position}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-black/75 text-white shadow-lg">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>

        {/* Labels */}
        <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-black/65 px-2 py-0.5 text-xs font-medium text-white">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute top-3 right-3 rounded-md bg-black/65 px-2 py-0.5 text-xs font-medium text-white">
          {afterLabel}
        </span>
      </div>

      {/* Accessible range control */}
      <div className="flex items-center gap-3 border-t border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-2">
        <label htmlFor={sliderId} className="text-xs text-[var(--text-secondary)]">
          Split ({position}%)
        </label>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label="Before and after comparison split percentage"
          className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
        />
      </div>
    </div>
  );
}
