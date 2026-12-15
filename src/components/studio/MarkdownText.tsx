"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\[([^\]]+)\]\((https:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={`code-${idx++}`}
          className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--text-primary)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`bold-${idx++}`} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (match[2] && match[3]) {
      parts.push(
        <a
          key={`link-${idx++}`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent)] underline underline-offset-2 hover:opacity-80"
        >
          {match[2]}
        </a>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function MarkdownText({ content }: { content: string }) {
  const blocks = content.split(/```/);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
      {blocks.map((block, bIdx) => {
        if (bIdx % 2 === 1) {
          const firstNewline = block.indexOf("\n");
          const codeBody = firstNewline >= 0 ? block.slice(firstNewline + 1) : block;
          return (
            <pre
              key={`pre-${bIdx}`}
              className="overflow-x-auto rounded-xl border border-[var(--border-color)] bg-black/30 p-3 font-mono text-xs leading-relaxed"
            >
              <code>{codeBody.trimEnd()}</code>
            </pre>
          );
        }

        const lines = block.split("\n");
        return (
          <div key={`blk-${bIdx}`} className="space-y-1.5">
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trimEnd();
              if (!line.trim()) return <div key={`sp-${lIdx}`} className="h-1" />;

              if (line.startsWith("#### ") || line.startsWith("##### ")) {
                return (
                  <h5 key={`h5-${lIdx}`} className="pt-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    {renderInline(line.replace(/^#{4,5}\s+/, ""))}
                  </h5>
                );
              }
              if (line.startsWith("### ")) {
                return (
                  <h4 key={`h4-${lIdx}`} className="pt-1 text-sm font-semibold">
                    {renderInline(line.slice(4))}
                  </h4>
                );
              }
              if (line.startsWith("## ")) {
                return (
                  <h3 key={`h3-${lIdx}`} className="pt-1 text-base font-semibold">
                    {renderInline(line.slice(3))}
                  </h3>
                );
              }
              if (line.startsWith("# ")) {
                return (
                  <h2 key={`h2-${lIdx}`} className="pt-1 text-lg font-semibold">
                    {renderInline(line.slice(2))}
                  </h2>
                );
              }

              const bulletMatch = /^[-*]\s+(.+)$/.exec(line);
              if (bulletMatch) {
                return (
                  <div key={`ul-${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                    <span className="flex-1">{renderInline(bulletMatch[1])}</span>
                  </div>
                );
              }

              const orderedMatch = /^(\d+)\.\s+(.+)$/.exec(line);
              if (orderedMatch) {
                return (
                  <div key={`ol-${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span className="shrink-0 text-xs font-semibold text-[var(--text-muted)]">
                      {orderedMatch[1]}.
                    </span>
                    <span className="flex-1">{renderInline(orderedMatch[2])}</span>
                  </div>
                );
              }

              return <p key={`p-${lIdx}`}>{renderInline(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
