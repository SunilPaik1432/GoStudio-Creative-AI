"use client";

import React, { useRef, useState } from "react";
import {
  Send,
  Paperclip,
  Link2,
  Sparkles,
  Image as ImageIcon,
  Video,
  Music,
  Box,
  Download,
  Maximize2,
  RotateCcw,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  Wand2,
  X,
  Square,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  Cpu,
  Cloud,
} from "lucide-react";
import { imageIds, type CatalogModel } from "@/lib/catalog/models";
import type {
  ChatMessage,
  ConversationThread,
  CreativeModality,
  GeneratedArtifact,
  MediaAttachment,
  PendingAgentInput,
  ProviderAuthSnapshot,
  ProviderMode,
  SavedSkillRecipe,
} from "@/lib/types/studio";
import { PendingInputCard } from "./PendingInputCard";
import { MarkdownText } from "./MarkdownText";

interface ChatWorkspaceProps {
  conversation: ConversationThread;
  models: CatalogModel[];
  skills: SavedSkillRecipe[];
  providerMode: ProviderMode;
  ollamaModel: string;
  auth: ProviderAuthSnapshot;
  isStreaming: boolean;
  draftPrompt: string;
  onDraftPromptChange: (val: string) => void;
  selectedModelId: string;
  onSelectModelId: (id: string) => void;
  selectedModality: CreativeModality;
  onSelectModality: (m: CreativeModality) => void;
  aspectRatio: "1:1" | "16:9" | "9:16" | "4:3";
  onChangeAspectRatio: (r: "1:1" | "16:9" | "9:16" | "4:3") => void;
  onChangeProviderMode: (mode: ProviderMode) => void;
  onChangeOllamaModel: (model: string) => void;
  onSendMessage: (params: {
    prompt: string;
    attachments: MediaAttachment[];
    referenceUrls: string[];
    inputArtifactIds?: string[];
    skills?: string[];
  }) => Promise<void>;
  queuedRefineArtifact?: GeneratedArtifact | null;
  onClearQueuedRefineArtifact?: () => void;
  onRefineArtifact?: (artifact: GeneratedArtifact) => void;
  onCancelStream: () => void;
  onRetryMessage: (msg: ChatMessage) => void;
  onPreviewArtifact: (artifact: GeneratedArtifact) => void;
  onSubmitApproval: (
    msg: ChatMessage,
    pending: PendingAgentInput,
    decision: "approve" | "reject"
  ) => Promise<void>;
  onSubmitAnswers: (
    msg: ChatMessage,
    pending: PendingAgentInput,
    answers: Array<{ question_id: string; selected_option_ids: string[]; text?: string }>
  ) => Promise<void>;
  onToast: (title: string, tone?: "info" | "success" | "warning" | "error") => void;
}

const CONTEXTUAL_SUGGESTIONS = [
  "Plan a 3-shot studio campaign for matte ceramic mugs",
  "Craft a cinematic 5-second rain alley push-in prompt",
  "Suggest an e-commerce cutout + upscale pipeline",
];

export function ChatWorkspace({
  conversation,
  models,
  skills,
  providerMode,
  ollamaModel,
  auth,
  isStreaming,
  draftPrompt,
  onDraftPromptChange,
  selectedModelId,
  onSelectModelId,
  selectedModality,
  onSelectModality,
  aspectRatio,
  onChangeAspectRatio,
  onChangeProviderMode,
  onChangeOllamaModel,
  onSendMessage,
  queuedRefineArtifact,
  onClearQueuedRefineArtifact,
  onRefineArtifact,
  onCancelStream,
  onRetryMessage,
  onPreviewArtifact,
  onSubmitApproval,
  onSubmitAnswers,
  onToast,
}: ChatWorkspaceProps) {
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);
  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [showUrlBar, setShowUrlBar] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [skillsDrawerOpen, setSkillsDrawerOpen] = useState(false);
  const [expandedActivities, setExpandedActivities] = useState<Record<string, boolean>>({});
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedModel = models.find((m) => m.id === selectedModelId) ?? models[0];
  const estimate = selectedModel.isAgentAuto && (attachments.length || referenceUrls.length || queuedRefineArtifact)
    ? models.find(m=>m.id===imageIds[4]) ?? selectedModel : selectedModel;
  const hasUserMessages = conversation.messages.some((m) => m.role === "user");

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    for (const file of Array.from(files).slice(0, 4)) {
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await fetch("/api/uploads", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) {
          onToast(data.error || `Failed to upload ${file.name}`, "error");
          continue;
        }
        setAttachments((prev) => [...prev, data.attachment as MediaAttachment]);
        onToast(`Attached ${file.name}`, "success");
      } catch {
        onToast(`Network error uploading ${file.name}`, "error");
      }
    }
  };

  const handleAddUrl = async () => {
    setUrlError(null);
    const candidate = urlInput.trim();
    if (!candidate) return;
    try {
      const res = await fetch("/api/validate-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: candidate }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setUrlError(data.reason || "Invalid or unsafe URL.");
        return;
      }
      setReferenceUrls((prev) => [...prev, data.normalizedUrl as string]);
      setUrlInput("");
      setShowUrlBar(false);
      onToast("Reference URL attached", "success");
    } catch {
      setUrlError("Unable to validate URL.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftPrompt.trim() || isStreaming) return;
    const currentPrompt = draftPrompt.trim();
    const currentAttachments = [...attachments];
    const currentUrls = [...referenceUrls];
    const currentArtifactIds = queuedRefineArtifact
      ? [queuedRefineArtifact.id]
      : [];
    onDraftPromptChange("");
    setAttachments([]);
    setReferenceUrls([]);
    setAdvancedOpen(false);
    onClearQueuedRefineArtifact?.();
    await onSendMessage({
      prompt: currentPrompt,
      attachments: currentAttachments,
      referenceUrls: currentUrls,
      inputArtifactIds: currentArtifactIds,
    });
  };

  return (
    <div
      className="relative flex h-full flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFiles(e.dataTransfer.files);
      }}
    >
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-xs">
          <div className="studio-surface rounded-2xl border-2 border-dashed border-[var(--accent)] px-8 py-6 text-center">
            <Paperclip className="mx-auto h-7 w-7 text-[var(--accent)]" />
            <p className="mt-2 text-sm font-medium">Drop images, videos, or audio to attach</p>
          </div>
        </div>
      )}

      {/* Borderless Editorial Thread */}
      <div className="flex-1 overflow-y-auto px-4 py-8 md:px-10">
        <div className="mx-auto max-w-2xl space-y-8">
          {!hasUserMessages ? (
            <div className="py-14 text-center">
              <p className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                {providerMode === "local"
                  ? `Local Studio • ${auth.ollamaReachable ? ollamaModel : "Offline Planner"} • INR 0`
                  : providerMode === "agent" ? "fal Agent SDK" : "fal Direct"}
              </p>
              <h2 className="font-display mt-3 text-3xl text-[var(--text-primary)] sm:text-4xl">
                Begin a creative dialogue.
              </h2>
              <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
                Describe what you want to photograph, animate, or refine. Attach references or
                choose a suggestion below.
              </p>

              <div className="mt-7 flex flex-wrap justify-center gap-2">
                {CONTEXTUAL_SUGGESTIONS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => onDraftPromptChange(sample)}
                    className="rounded-full border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setSkillsDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--accent)] hover:underline"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Browse Saved Skills ({skills.length})
                </button>
              </div>
            </div>
          ) : (
            conversation.messages.map((msg) => {
              const isUser = msg.role === "user";
              const isExpanded = expandedActivities[msg.id] ?? false;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-lg rounded-2xl rounded-br-sm bg-[var(--user-bubble)] px-4 py-3 text-sm text-[var(--user-bubble-text)]">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-2">
                          {msg.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center gap-2 rounded-lg bg-black/20 px-2 py-1 text-xs"
                            >
                              {att.kind === "image" && (
                                <img
                                  src={att.url}
                                  alt={att.name}
                                  className="h-6 w-6 rounded object-cover"
                                />
                              )}
                              <span className="max-w-[150px] truncate">{att.name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.referenceUrls && msg.referenceUrls.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {msg.referenceUrls.map((u) => (
                            <span
                              key={u}
                              className="inline-flex items-center gap-1 rounded bg-black/20 px-2 py-0.5 text-[11px]"
                            >
                              <Link2 className="h-3 w-3" />
                              {u}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    </div>
                  </div>
                );
              }

              return (
                <article
                  key={msg.id}
                  className="border-t border-[var(--border-color)] pt-5 first:border-t-0 first:pt-0"
                >
                  {/* Subtle Unboxed Metadata Header */}
                  <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="font-mono-tech inline-flex items-center gap-1.5">
                      {msg.providerUsed === "local" ? (
                        <>
                          <Cpu className="h-3 w-3 text-[var(--success)]" />
                          Local • {msg.modelUsed || "Ollama"} • INR 0
                        </>
                      ) : (
                        <>
                          <Cloud className="h-3 w-3 text-[var(--accent)]" />
                          {msg.providerUsed === "agent" ? "fal Agent" : "fal Direct"} • {msg.modelUsed || "fal-agent/auto"}
                        </>
                      )}
                    </span>

                    <div className="flex items-center gap-2">
                      {msg.activities && msg.activities.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedActivities((prev) => ({
                              ...prev,
                              [msg.id]: !isExpanded,
                            }))
                          }
                          aria-live="polite"
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] px-2 py-0.5 text-[10px] hover:border-[var(--border-strong)]"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3 w-3" />
                          ) : (
                            <ChevronRight className="h-3 w-3" />
                          )}
                          Steps ({msg.activities.length})
                        </button>
                      )}

                      {msg.status === "streaming" ? (
                        <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {msg.phase || "working"}
                        </span>
                      ) : msg.status === "error" || msg.status === "unconfigured" ? (
                        <span className="inline-flex items-center gap-1 text-[var(--warning)]">
                          <AlertTriangle className="h-3 w-3" />
                          {msg.phase || msg.status}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--success)]">
                          <CheckCircle2 className="h-3 w-3" />
                          Done
                        </span>
                      )}
                    </div>
                  </div>

                  {msg.status==="streaming"&&<div className="mt-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3 text-xs" role="status">
                    <div className="flex justify-between gap-2"><strong>{msg.activities?.at(-1)?.label||"Preparing request"}</strong>
                      <span>{msg.modelUsed}</span></div>
                    <p className="mt-1 line-clamp-2">{msg.activities?.at(-1)?.detail}</p>
                    <progress className="mt-2 w-full" aria-label="Generation in progress"/>
                  </div>}
                  {/* Compact Expandable Activity Trace */}
                  {isExpanded && msg.activities && msg.activities.length > 0 && (
                    <ul className="mb-3 space-y-1 border-l-2 border-[var(--accent)]/40 pl-3 text-xs text-[var(--text-secondary)]">
                      {msg.activities.map((act) => (
                        <li key={act.id}>
                          <span className="font-medium text-[var(--text-primary)]">
                            {act.label}
                          </span>
                          {act.detail && (
                            <span className="ml-1.5 text-[11px] text-[var(--text-muted)]">
                              — {act.detail}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Borderless Editorial Body */}
                  {msg.content ? (
                    <MarkdownText content={msg.content} />
                  ) : (
                    <div className="space-y-2 py-1">
                      <div className="h-3 w-2/3 animate-pulse rounded bg-[var(--bg-subtle)]" />
                      <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--bg-subtle)]" />
                    </div>
                  )}

                  {/* Clarifications / Approvals */}
                  {msg.pendingInputs?.map((pending) => (
                    <PendingInputCard
                      key={pending.inputRequestId}
                      pending={pending}
                      disabled={isStreaming}
                      onSubmitApproval={(p, decision) => onSubmitApproval(msg, p, decision)}
                      onSubmitAnswers={(p, answers) => onSubmitAnswers(msg, p, answers)}
                    />
                  ))}

                  {/* Inline Media Outputs */}
                  {msg.artifacts && msg.artifacts.length > 0 && (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {msg.artifacts.map((art) => (
                        <div key={art.id} className="studio-card overflow-hidden rounded-xl">
                          {art.type === "image" ? (
                            <img
                              src={art.url}
                              alt={art.prompt || art.title}
                              className="aspect-video w-full cursor-pointer object-cover"
                              onClick={() => onPreviewArtifact(art)}
                            />
                          ) : art.type === "video" ? (
                            <video
                              src={art.url}
                              controls
                              className="aspect-video w-full bg-black object-contain"
                            />
                          ) : art.type === "audio" ? (
                            <div className="flex flex-col items-center gap-2 p-4">
                              <Music className="h-6 w-6 text-[var(--accent)]" />
                              <audio src={art.url} controls className="w-full" />
                            </div>
                          ) : (
                            <div className="flex flex-col items-center gap-2 p-5 text-center">
                              <Box className="h-6 w-6 text-[var(--accent)]" />
                              <span className="text-xs text-[var(--text-secondary)]">
                                {art.title}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between border-t border-[var(--border-color)] px-3 py-2 text-xs">
                            <span className="truncate font-medium text-[var(--text-secondary)]">
                              {art.title}
                            </span>
                            <div className="flex items-center gap-1">
                              {onRefineArtifact && (
                                <button
                                  type="button"
                                  onClick={() => onRefineArtifact(art)}
                                  className="rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                                >
                                  Refine
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onPreviewArtifact(art)}
                                aria-label="Fullscreen preview"
                                className="rounded p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              >
                                <Maximize2 className="h-3.5 w-3.5" />
                              </button>
                              <a
                                href={art.url}
                                download={art.id}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Download generated media"
                                className="rounded p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Recovery Bar */}
                  {(msg.status === "error" || msg.status === "unconfigured" || (msg.status === "streaming" && msg.providerUsed === "agent" && msg.falResponseId && !isStreaming)) &&
                    msg.retryPayload && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isStreaming}
                          onClick={() => onRetryMessage(msg)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {msg.providerUsed === "agent" && msg.falResponseId ? "Resume" : "Retry"}
                        </button>
                        {providerMode === "fal" && (
                          <button
                            type="button"
                            onClick={() => {
                              onChangeProviderMode("local");
                              onToast("Switched to Local / Free Mode (INR 0)", "success");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent)]"
                          >
                            <Cpu className="h-3.5 w-3.5" />
                            Use Local / Free Mode
                          </button>
                        )}
                      </div>
                    )}
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Floating Context-Aware Composer */}
      <div className="px-4 pb-5 pt-2 md:px-10">
        <form
          onSubmit={handleSubmit}
          className="studio-surface studio-composer relative mx-auto max-w-3xl rounded-3xl p-4"
        >
          {(attachments.length > 0 || referenceUrls.length > 0 || queuedRefineArtifact) && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {queuedRefineArtifact && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent)]">
                  <Wand2 className="h-3 w-3" />
                  Refining: {queuedRefineArtifact.title}
                  <button
                    type="button"
                    onClick={() => onClearQueuedRefineArtifact?.()}
                    aria-label="Remove queued refinement artifact"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {attachments.map((att) => (
                <span
                  key={att.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-2 py-0.5 text-xs"
                >
                  {att.name}
                  <button
                    type="button"
                    onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                    aria-label={`Remove ${att.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {referenceUrls.map((u) => (
                <span
                  key={u}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-2 py-0.5 text-xs"
                >
                  <Link2 className="h-3 w-3 text-[var(--accent)]" />
                  <span className="max-w-[180px] truncate">{u}</span>
                  <button
                    type="button"
                    onClick={() => setReferenceUrls((p) => p.filter((x) => x !== u))}
                    aria-label="Remove reference URL"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {showUrlBar && (
            <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] p-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste public https:// image or video URL..."
                aria-label="External HTTPS reference URL"
                className="flex-1 bg-transparent px-2 text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleAddUrl()}
                className="rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-medium text-[var(--accent-contrast)]"
              >
                Attach URL
              </button>
              {urlError && (
                <span className="w-full px-2 text-xs text-[var(--danger)]">{urlError}</span>
              )}
            </div>
          )}

          {advancedOpen && (
            <div className="mb-2.5 space-y-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[var(--text-secondary)]">Execution Provider</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeProviderMode("local")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      providerMode === "local"
                        ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                        : "border border-[var(--border-color)] text-[var(--text-secondary)]"
                    }`}
                  >
                    Local / Free (INR 0)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeProviderMode("fal")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      providerMode === "fal"
                        ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                        : "border border-[var(--border-color)] text-[var(--text-secondary)]"
                    }`}
                  >
                    fal Direct
                  </button>
                  <button type="button" onClick={() => onChangeProviderMode("agent")}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${providerMode === "agent" ? "bg-[var(--accent)] text-[var(--accent-contrast)]" : "border border-[var(--border-color)]"}`}>
                    fal Agent SDK
                  </button>
                </div>
              </div>

              {providerMode === "local" && auth.ollamaModels.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">Local Ollama Model</span>
                  <select
                    aria-label="Local Ollama model"
                    value={ollamaModel}
                    onChange={(e) => onChangeOllamaModel(e.target.value)}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                  >
                    {auth.ollamaModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[var(--text-secondary)]">Target Modality</span>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: "auto", label: "Auto (V1 images)", icon: Sparkles },
                      { id: "image", label: "Image", icon: ImageIcon },
                      { id: "video", label: "Video", icon: Video },
                      { id: "audio", label: "Audio", icon: Music },
                      { id: "3d", label: "3D", icon: Box },
                    ] as const
                  ).map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        disabled={providerMode!=="local"&&!["auto","image"].includes(mod.id)}
                        title={providerMode!=="local"?"Video, audio and 3D use Media studio":mod.label}
                        onClick={() => onSelectModality(mod.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] ${
                          selectedModality === mod.id
                            ? "bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {mod.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {providerMode!=="local"&&<p>For video, sound and 3D, open Media studio.</p>}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setAdvancedOpen(false);
                    setSkillsDrawerOpen(true);
                  }}
                  className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Open Saved Skills
                </button>
              </div>
            </div>
          )}

          <textarea
            rows={2}
            value={draftPrompt}
            onChange={(e) => onDraftPromptChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleSubmit(e);
              }
            }}
            placeholder="Describe a scene, visual edit, or ask the creative director..."
            aria-label="Creative prompt input"
            className="w-full resize-none bg-transparent px-1.5 py-1 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/wav,audio/ogg"
                className="hidden"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Upload media attachment"
                title="Attach media"
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowUrlBar((v) => !v)}
                aria-label="Attach HTTPS reference URL"
                title="Attach HTTPS URL"
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <Link2 className="h-4 w-4" />
              </button>

              {providerMode === "local" ? (
                <select
                  aria-label="Select AI model"
                  value={
                    auth.ollamaModels.includes(ollamaModel)
                      ? ollamaModel
                      : (auth.ollamaModels[0] ?? "local-planner")
                  }
                  onChange={(e) => onChangeOllamaModel(e.target.value)}
                  className="max-w-[185px] rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2 py-1 text-xs focus:outline-none"
                >
                  {auth.ollamaModels.length > 0 ? (
                    auth.ollamaModels.map((m) => (
                      <option key={m} value={m}>
                        Ollama • {m}
                      </option>
                    ))
                  ) : (
                    <option value="local-planner">Local Planner (INR 0)</option>
                  )}
                </select>
              ) : (
                <select
                  aria-label="Select AI model"
                  value={selectedModelId}
                  onChange={(e) => onSelectModelId(e.target.value)}
                  className="max-w-[185px] rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2 py-1 text-xs focus:outline-none"
                >
                  {models.filter(m=>m.isAgentAuto||m.modality==="image").map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} / ${m.estimatedUnitUsd.toFixed(3)}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Aspect ratio"
                value={aspectRatio}
                onChange={(e) =>
                  onChangeAspectRatio(e.target.value as "1:1" | "16:9" | "9:16" | "4:3")
                }
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2 py-1 text-xs focus:outline-none"
              >
                <option value="16:9">16:9</option>
                <option value="1:1">1:1</option>
                <option value="9:16">9:16</option>
                <option value="4:3">4:3</option>
              </select>

              <button
                type="button"
                onClick={() => setAdvancedOpen((v) => !v)}
                aria-label="Toggle advanced composer settings"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs ${
                  advancedOpen
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Options</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono-tech hidden text-[11px] text-[var(--text-muted)] md:inline">
                {providerMode === "local"
                  ? "INR 0"
                  : `~$${estimate.estimatedUnitUsd.toFixed(3)}`}
              </span>
              {isStreaming ? (
                <button
                  type="button"
                  onClick={onCancelStream}
                  aria-label="Stop generation"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--danger)] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Square className="h-3 w-3" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draftPrompt.trim()}
                  aria-label="Send prompt"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* Saved Skills Drawer */}
      {skillsDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Saved Skills"
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          onClick={() => setSkillsDrawerOpen(false)}
        >
          <div
            className="studio-surface flex h-full w-full max-w-sm flex-col p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <h3 className="text-sm font-semibold">Saved Skills & Recipes</h3>
              <button
                type="button"
                onClick={() => setSkillsDrawerOpen(false)}
                aria-label="Close skills panel"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto">
              {skills.map((skill) => (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => {
                    onDraftPromptChange(
                      skill.promptTemplate.replace("{{subject}}", "a studio product hero")
                    );
                    setSkillsDrawerOpen(false);
                  }}
                  className="studio-card block w-full rounded-xl p-3.5 text-left"
                >
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{skill.name}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    {skill.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
