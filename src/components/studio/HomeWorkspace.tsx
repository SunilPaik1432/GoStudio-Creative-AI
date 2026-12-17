"use client";

import React, { useRef, useState } from "react";
import {
  ArrowUpRight,
  Paperclip,
  Send,
  FolderKanban,
  Wand2,
  MessageSquare,
  Plus,
} from "lucide-react";
import type { CatalogModel } from "@/lib/catalog/models";
import type {
  ConversationThread,
  CreativeProject,
  GeneratedArtifact,
  MediaAttachment,
  ProviderAuthSnapshot,
  ProviderMode,
  SavedSkillRecipe,
  StudioView,
} from "@/lib/types/studio";
import { EntryIllustration, GoStudioMark } from "./GoStudioMark";

interface HomeWorkspaceProps {
  projects: CreativeProject[];
  activeProjectId: string;
  conversations: ConversationThread[];
  artifacts: GeneratedArtifact[];
  skills: SavedSkillRecipe[];
  models: CatalogModel[];
  providerMode: ProviderMode;
  ollamaModel: string;
  auth: ProviderAuthSnapshot;
  onSelectProject: (id: string) => void;
  onOpenView: (view: StudioView) => void;
  onOpenConversation: (id: string) => void;
  onPreviewArtifact: (artifact: GeneratedArtifact) => void;
  onChangeOllamaModel: (model: string) => void;
  onStartPrompt: (prompt: string, modelId: string, attachments: MediaAttachment[]) => Promise<void>;
  onRunSkill: (skill: SavedSkillRecipe) => void;
  onToast: (title: string, tone?: "info" | "success" | "warning" | "error") => void;
}

export function HomeWorkspace({
  projects,
  activeProjectId,
  conversations,
  artifacts,
  skills,
  models,
  providerMode,
  ollamaModel,
  auth,
  onSelectProject,
  onOpenView,
  onOpenConversation,
  onPreviewArtifact,
  onChangeOllamaModel,
  onStartPrompt,
  onRunSkill,
  onToast,
}: HomeWorkspaceProps) {
  const [welcome,setWelcome]=useState(()=>{try{return !localStorage.getItem("go:onboarded");}catch{return true;}});
  const [prompt, setPrompt] = useState("");
  const [modelId, setModelId] = useState("fal-agent/auto");
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleAttach = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        onToast(data.error || "Upload failed", "error");
        return;
      }
      setAttachments((prev) => [...prev, data.attachment as MediaAttachment]);
      onToast(`Attached ${file.name}`, "success");
    } catch {
      onToast("Upload failed", "error");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const text = prompt.trim();
    const files = [...attachments];
    setPrompt("");
    setAttachments([]);
    await onStartPrompt(text, modelId, files);
  };

  const recentThreads = conversations.slice(0, 4);
  const recentAssets = artifacts.slice(0, 4);

  return (
    <div className="min-h-full">
      {/* Studio Hero Stage */}
      <section className="studio-hero border-b border-[var(--border-color)] px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3.5 py-1 text-xs text-[var(--text-secondary)]">
            <GoStudioMark className="h-4 w-4 text-[var(--text-primary)]" />
            <span>
              {providerMode === "local"
                ? `Local / Free Studio • ${auth.ollamaReachable ? ollamaModel : "Planner"} • INR 0`
                : providerMode === "agent" ? "fal Agent SDK Studio" : "fal Direct Studio"}
            </span>
          </div>

          <h2 className="font-display text-4xl tracking-tight text-[var(--text-primary)] sm:text-6xl">
            Direct your next <span className="italic text-[var(--accent)]">frame</span>.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            A calm multimodal workspace to plan shoots, refine prompts, adjust photography on a
            live canvas, inspect video frames, and orchestrate fal Agent workflows.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {["A minimalist product photo in morning light","A botanical editorial cover","An architectural study at dusk"].map((text,i)=>
              <button key={text} onClick={()=>setPrompt(text)} className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs hover:border-[var(--accent)]">
                {["Product photo","Editorial cover","Architecture"][i]}</button>)}
          </div>
          {/* Prominent Hero Composer */}
          <form
            onSubmit={handleSubmit}
            className="studio-surface mx-auto mt-8 max-w-2xl rounded-2xl p-3 text-left"
          >
            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5 px-1">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs"
                  >
                    {att.name}
                  </span>
                ))}
              </div>
            )}

            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit(e);
                }
              }}
              placeholder="Describe a campaign visual, product shoot, motion sequence, or edit..."
              aria-label="Home creative prompt"
              className="w-full resize-none bg-transparent px-2 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-2">
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => void handleAttach(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  Attach
                </button>
                {providerMode === "local" ? (
                  <select
                    aria-label="Home model selector"
                    value={auth.ollamaModels.includes(ollamaModel) ? ollamaModel : (auth.ollamaModels[0] ?? "local-planner")}
                    onChange={(e) => onChangeOllamaModel(e.target.value)}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                  >
                    {auth.ollamaModels.length > 0 ? (
                      auth.ollamaModels.map((m) => (
                        <option key={m} value={m}>
                          Ollama • {m} (INR 0)
                        </option>
                      ))
                    ) : (
                      <option value="local-planner">Local Planner (INR 0)</option>
                    )}
                  </select>
                ) : (
                  <select
                    aria-label="Home model selector"
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                  >
                    {models.filter(m=>m.isAgentAuto||m.modality==="image").map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="submit"
                disabled={!prompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                Start Creating
              </button>
            </div>
          </form>
          <div className="mx-auto mt-6 grid max-w-2xl gap-2 text-left sm:grid-cols-3">
            {([["workspace","Brand kit","Add a palette and logo"],["director","Creative studios","Start a campaign or shot list"],["media-lab","Media studio","Explore video, sound and 3D"]] as const).map(([view,title,hint],i)=>
              <button key={view} onClick={()=>onOpenView(view)} className="studio-card rounded-2xl p-4">
                <span className="studio-kicker">0{i+1}</span><strong className="mt-2 block text-sm">{title}</strong>
                <span className="mt-1 block text-xs text-[var(--text-secondary)]">{hint}</span>
              </button>)}
          </div>
          {welcome&&<div className="mx-auto mt-5 flex max-w-2xl items-center gap-3 rounded-xl bg-[var(--accent-soft)] px-4 py-3 text-left text-xs">
            <p className="flex-1">Start in Local to plan for free. Cloud generation can incur charges. Use Ctrl+K to find any workspace or saved project.</p>
            <button className="font-semibold underline" onClick={()=>{setWelcome(false);try{localStorage.setItem("go:onboarded","1");}catch{}}}>Got it</button>
          </div>}
        </div>
      </section>

      {/* Studio Entry Cards */}
      <section className="mx-auto max-w-5xl space-y-10 px-5 py-10 md:px-10">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
              Workspaces
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <button
              type="button"
              onClick={() => onOpenView("chat")}
              className="studio-card group flex flex-col justify-between rounded-2xl p-5 text-left"
            >
              <div className="flex items-start justify-between">
                <EntryIllustration variant="chat" />
                <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]" />
              </div>
              <div className="mt-4">
                <h4 className="text-sm font-semibold">Creative Agent Chat</h4>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Conversational direction, prompt crafting, clarifying choices, and fal Agent SDK
                  orchestration.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenView("image-studio")}
              className="studio-card group flex flex-col justify-between rounded-2xl p-5 text-left"
            >
              <div className="flex items-start justify-between">
                <EntryIllustration variant="image" />
                <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]" />
              </div>
              <div className="mt-4">
                <h4 className="text-sm font-semibold">Image Canvas & Editing</h4>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Zoom/pan viewport, zero-cost canvas tone adjustments, split before/after diffing,
                  and AI edits.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenView("video-studio")}
              className="studio-card group flex flex-col justify-between rounded-2xl p-5 text-left"
            >
              <div className="flex items-start justify-between">
                <EntryIllustration variant="video" />
                <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]" />
              </div>
              <div className="mt-4">
                <h4 className="text-sm font-semibold">Video Theatre & Storyboard</h4>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Cinematic playback controls, storyboard clip strip, PNG frame capture, and motion
                  prompts.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Two-Column Projects + Creations / Skills */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Recent Projects & Threads */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                Projects & Threads
              </h3>
              <button
                type="button"
                onClick={() => onOpenView("projects")}
                className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Manage
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectProject(p.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-[border-color] ${
                    p.id === activeProjectId
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--text-primary)]"
                      : "border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <FolderKanban className="h-3 w-3 text-[var(--accent)]" />
                  {p.name}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              {recentThreads.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onOpenConversation(conv.id)}
                  className="studio-card flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                    <span className="truncate font-medium">{conv.title}</span>
                  </span>
                  <span className="font-mono-tech ml-3 shrink-0 text-[10px] text-[var(--text-muted)]">
                    {conv.messages.length} msgs
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Creations or One-Click Recipes */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
                {recentAssets.length > 0 ? "Recent Creations" : "Quick Recipes (Skills)"}
              </h3>
              <button
                type="button"
                onClick={() =>
                  onOpenView(recentAssets.length > 0 ? "media-library" : "prompts-skills")
                }
                className="text-xs text-[var(--accent)] hover:underline"
              >
                View all
              </button>
            </div>

            {recentAssets.length > 0 ? (
              <div className="grid grid-cols-2 gap-3">
                {recentAssets.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => onPreviewArtifact(art)}
                    className="studio-card overflow-hidden rounded-xl text-left"
                  >
                    {art.type === "image" ? (
                      <img
                        src={art.url}
                        alt={art.title}
                        className="aspect-video w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-video items-center justify-center bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)]">
                        {art.type.toUpperCase()}
                      </div>
                    )}
                    <p className="truncate px-2.5 py-1.5 text-[11px] font-medium">{art.title}</p>
                  </button>
                ))}
              </div>
            ) : (
              <div className="studio-card rounded-2xl p-4">
                <EntryIllustration variant="empty" />
                <p className="mt-2 text-center text-xs text-[var(--text-secondary)]">
                  No cloud creations generated yet. Launch a recipe or enter a prompt above:
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {skills.slice(0, 2).map((sk) => (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => onRunSkill(sk)}
                      className="flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs hover:border-[var(--accent)]"
                    >
                      <Wand2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      <span className="truncate font-medium">{sk.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
