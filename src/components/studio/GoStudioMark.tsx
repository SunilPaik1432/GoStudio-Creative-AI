"use client";

import React from "react";

export function GoStudioMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="3"
        width="26"
        height="26"
        rx="7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeOpacity="0.85"
      />
      <path
        d="M9.5 16C9.5 12.4101 12.4101 9.5 16 9.5C18.389 9.5 20.477 10.789 21.605 12.711"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M22.5 16C22.5 19.5899 19.5899 22.5 16 22.5C13.611 22.5 11.523 21.211 10.395 19.289"
        stroke="var(--accent)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.2" fill="var(--accent)" />
    </svg>
  );
}

export function EntryIllustration({ variant }: { variant: "chat" | "image" | "video" | "empty" }) {
  if (variant === "chat") {
    return (
      <svg viewBox="0 0 120 56" fill="none" className="h-12 w-24 text-[var(--text-muted)]" aria-hidden="true">
        <rect x="6" y="10" width="64" height="14" rx="7" stroke="currentColor" strokeOpacity="0.45" />
        <rect x="44" y="30" width="68" height="16" rx="8" stroke="var(--accent)" strokeOpacity="0.85" />
        <circle cx="18" cy="17" r="2" fill="currentColor" fillOpacity="0.5" />
        <line x1="25" y1="17" x2="56" y2="17" stroke="currentColor" strokeOpacity="0.35" strokeLinecap="round" />
        <line x1="56" y1="38" x2="98" y2="38" stroke="var(--accent)" strokeOpacity="0.7" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === "image") {
    return (
      <svg viewBox="0 0 120 56" fill="none" className="h-12 w-24 text-[var(--text-muted)]" aria-hidden="true">
        <rect x="14" y="8" width="54" height="38" rx="5" stroke="currentColor" strokeOpacity="0.45" />
        <rect x="52" y="12" width="54" height="38" rx="5" stroke="var(--accent)" strokeOpacity="0.85" fill="var(--bg-surface)" />
        <circle cx="68" cy="24" r="4" stroke="var(--accent)" strokeWidth="1.4" />
        <path d="M58 42L72 30L83 39L91 33L100 42" stroke="currentColor" strokeOpacity="0.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (variant === "video") {
    return (
      <svg viewBox="0 0 120 56" fill="none" className="h-12 w-24 text-[var(--text-muted)]" aria-hidden="true">
        <rect x="12" y="8" width="96" height="40" rx="6" stroke="currentColor" strokeOpacity="0.45" />
        <line x1="12" y1="38" x2="108" y2="38" stroke="currentColor" strokeOpacity="0.25" />
        <line x1="24" y1="38" x2="64" y2="38" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="64" cy="38" r="3" fill="var(--accent)" />
        <path d="M56 18L68 24.5L56 31V18Z" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 140 64" fill="none" className="mx-auto h-14 w-32 text-[var(--text-muted)]" aria-hidden="true">
      <rect x="14" y="10" width="44" height="44" rx="6" stroke="currentColor" strokeOpacity="0.3" strokeDasharray="3 3" />
      <rect x="48" y="10" width="44" height="44" rx="6" stroke="var(--accent)" strokeOpacity="0.6" />
      <rect x="82" y="10" width="44" height="44" rx="6" stroke="currentColor" strokeOpacity="0.3" strokeDasharray="3 3" />
      <circle cx="70" cy="32" r="7" stroke="var(--accent)" strokeOpacity="0.8" />
    </svg>
  );
}
