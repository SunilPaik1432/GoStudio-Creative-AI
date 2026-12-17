"use client";

import React, { useRef, useState } from "react";
import {
  Video,
  Download,
  Wand2,
  FolderPlus,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Camera,
  Sliders,
  Star,
  LayoutGrid,
  List,
  PanelRightClose,
  PanelRightOpen,
  ShieldCheck,
  RefreshCw,
  Upload,
  Cpu,
  Cloud,
} from "lucide-react";
import { EntryIllustration } from "./GoStudioMark";
import type { CatalogModel } from "@/lib/catalog/models";
import type { SpendRecord } from "@/lib/cost/budget";
import type {
  CreativeProject,
  GeneratedArtifact,
  GenerationJob,
  MediaAttachment,
  PromptTemplate,
  ProviderAuthSnapshot,
  ProviderMode,
  SavedSkillRecipe,
  StudioSettings,
  ThemeMode,
} from "@/lib/types/studio";

interface VideoStudioProps {
  models: CatalogModel[];
  artifacts: GeneratedArtifact[];
  onLaunchInChat: (
    prompt: string,
    modelId: string,
    modality: "video",
    options?: { attachments?: MediaAttachment[]; inputArtifactIds?: string[] }
  ) => void;
  onToast: (title: string, tone?: "info" | "success" | "warning" | "error") => void;
}

export function VideoStudio({ artifacts, onLaunchInChat, onToast }: VideoStudioProps) {

  const videoArtifacts = artifacts.filter((a) => a.type === "video");

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [prompt, setPrompt] = useState("");

  const [mode, setMode] = useState<"t2v" | "i2v" | "extend">("t2v");
  const [playbackRate, setPlaybackRate] = useState(1);
  const [selectedClipIndex, setSelectedClipIndex] = useState(0);
  const [localVideoUrl, setLocalVideoUrl] = useState<string>("");
  const [uploadedAttachment, setUploadedAttachment] = useState<MediaAttachment | null>(null);
  const [extractedFrame, setExtractedFrame] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeClip = videoArtifacts[selectedClipIndex] ?? videoArtifacts[0];
  const previewSrc = localVideoUrl || activeClip?.url || "";

  const handleUploadMedia = async (file: File | null) => {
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
      if (att.kind === "video") setLocalVideoUrl(att.url);
      onToast(`Loaded ${file.name} in Video Studio`, "success");
    } catch {
      onToast("Upload failed", "error");
    }
  };

  const captureFrame = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) {
      onToast("Load or play a video clip first to extract a frame", "warning");
      return;
    }
    try {
      const canvas = document.createElement("canvas");
      canvas.width = vid.videoWidth;
      canvas.height = vid.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      setExtractedFrame(canvas.toDataURL("image/png"));
      onToast("Captured video frame locally (INR 0)", "success");
    } catch {
      onToast("Frame extraction blocked by remote CORS headers", "warning");
    }
  };

  return (
    <div className="flex h-full flex-col lg:flex-row">
      {/* Large Video Stage */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Video studio</h2>
            <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
              {videoArtifacts.length} clip(s)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => void handleUploadMedia(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-2.5 py-1 hover:border-[var(--accent)]"
            >
              <Upload className="h-3.5 w-3.5" />
              Attach Media
            </button>
            <select
              aria-label="Playback speed"
              value={playbackRate}
              onChange={(e) => {
                const rate = Number(e.target.value);
                setPlaybackRate(rate);
                if (videoRef.current) videoRef.current.playbackRate = rate;
              }}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2 py-1"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1.0x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2.0x</option>
            </select>
            {previewSrc && (
              <button
                type="button"
                onClick={captureFrame}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1 font-medium text-[var(--accent-contrast)]"
              >
                <Camera className="h-3.5 w-3.5" />
                Extract Frame
              </button>
            )}
            <button
              type="button"
              onClick={() => setInspectorOpen((v) => !v)}
              aria-label="Toggle video settings panel"
              className="rounded-lg border border-[var(--border-color)] p-1.5"
            >
              {inspectorOpen ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Center Video Preview */}
        <div className="flex flex-1 flex-col items-center justify-center bg-black/25 p-6">
          {previewSrc ? (
            <div className="w-full max-w-3xl space-y-3">
              <video
                ref={videoRef}
                src={previewSrc}
                controls
                crossOrigin="anonymous"
                className="aspect-video w-full rounded-2xl bg-black shadow-2xl"
              />
              {extractedFrame && (
                <div className="studio-card flex items-center justify-between gap-4 rounded-xl p-3 text-xs">
                  <div className="flex items-center gap-3">
                    <img
                      src={extractedFrame}
                      alt="Extracted video frame"
                      className="h-14 w-24 rounded-lg object-cover"
                    />
                    <span>Captured frame ready (INR 0)</span>
                  </div>
                  <a
                    href={extractedFrame}
                    download="gostudio-frame.png"
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 font-medium text-[var(--accent-contrast)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PNG
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="studio-surface max-w-md rounded-2xl p-8 text-center">
              <EntryIllustration variant="video" />
              <h3 className="font-display mt-3 text-2xl">Cinema Theatre</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Attach a local MP4/WebM clip to scrub playback and capture PNG frames at INR 0, or
                compose a text-to-video / image-to-video prompt in the panel.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Storyboard Clip Strip */}
        {videoArtifacts.length > 0 && (
          <div className="flex gap-2.5 overflow-x-auto border-t border-[var(--border-color)] bg-[var(--bg-sidebar)] px-4 py-2.5">
            {videoArtifacts.map((clip, i) => (
              <button
                type="button"
                key={clip.id}
                onClick={() => {
                  setLocalVideoUrl("");
                  setSelectedClipIndex(i);
                }}
                className={`studio-card min-w-[160px] rounded-xl px-3 py-2 text-left text-xs ${
                  !localVideoUrl && i === selectedClipIndex ? "border-[var(--accent)]" : ""
                }`}
              >
                <p className="font-semibold">Clip {i + 1}</p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {clip.modelId || "Video"}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible Video Generation Settings */}
      {inspectorOpen && (
        <aside className="w-full shrink-0 overflow-y-auto border-t border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 lg:w-80 lg:border-t-0 lg:border-l">
          <div className="space-y-3 text-xs">
            <h3 className="font-semibold">Video Workflow Settings</h3>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "t2v", label: "Text-to-Video" },
                  { id: "i2v", label: "Image-to-Video" },
                  { id: "extend", label: "Extend / Re-direct" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                    mode === item.id
                      ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                      : "border border-[var(--border-color)] text-[var(--text-secondary)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe camera movement, lighting, and motion..."
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
            />

            <p>Choose an available endpoint and review costs in Media studio.</p>

            <button
              type="button"
              disabled={!prompt.trim()}
              onClick={() => {
                const prefix =
                  mode === "extend"
                    ? "Extend the video smoothly preserving motion continuity: "
                    : mode === "i2v"
                      ? "Animate reference image into video: "
                      : "";
                onLaunchInChat(`${prefix}${prompt.trim()}`, mode==="extend"?"fal-ai/kling-video/o1/video-to-video/edit":mode==="i2v"?"fal-ai/wan/v2.2-5b/image-to-video":"fal-ai/wan/v2.2-5b/text-to-video", "video", {
                  attachments: mode==="extend" && uploadedAttachment ? [uploadedAttachment] : undefined,
                  inputArtifactIds:
                    mode === "extend" && activeClip
                      ? [activeClip.id]
                      : undefined,
                });
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-45"
            >
              <Video className="h-3.5 w-3.5" />
              Open in Media studio
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}

export function MediaLibraryView({
  artifacts,
  projects,
  onPreview,
  onRefine,
  onToggleFavorite,
}: {
  artifacts: GeneratedArtifact[];
  projects: CreativeProject[];
  onPreview: (a: GeneratedArtifact) => void;
  onRefine: (a: GeneratedArtifact) => void;
  onToggleFavorite: (id: string, nextFavorite: boolean) => Promise<void>;
}) {
  const [filter, setFilter] = useState<"all" | "image" | "video" | "audio" | "3d" | "favorites">("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");

  const filtered = artifacts.filter((item) => {
    if (filter === "favorites" && !item.favorite) return false;
    if (filter !== "all" && filter !== "favorites" && item.type !== filter) return false;
    if (projectFilter !== "all" && item.projectId !== projectFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        (item.prompt ?? "").toLowerCase().includes(q) ||
        (item.modelId ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Media Library</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Generated images, videos, audio, and 3D assets across your projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts..."
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
          />
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <div className="flex rounded-xl border border-[var(--border-color)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`rounded-lg p-1.5 ${viewMode === "grid" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-muted)]"}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={`rounded-lg p-1.5 ${viewMode === "list" ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-muted)]"}`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(["all", "favorites", "image", "video", "audio", "3d"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            className={`rounded-full px-3 py-1 text-xs capitalize ${
              filter === t
                ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                : "border border-[var(--border-color)] text-[var(--text-secondary)]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="studio-surface rounded-2xl p-12 text-center text-xs text-[var(--text-muted)]">
          No generated assets match the current filter. Create media in AI Chat Studio or adjust
          your filters.
        </div>
      ) : viewMode === "grid" ? (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {filtered.map((art) => (
            <div key={art.id} className="studio-card mb-4 break-inside-avoid overflow-hidden rounded-2xl">
              <button
                type="button"
                onClick={() => onPreview(art)}
                className="block w-full text-left"
              >
                {art.type === "image" ? (
                  <img
                    src={art.url}
                    alt={art.prompt || art.title}
                    loading="lazy" className="max-h-[32rem] w-full object-contain"
                  />
                ) : art.type === "video" ? (
                  <video src={art.url} className="aspect-video w-full bg-black object-cover" />
                ) : (
                  <div className="flex aspect-video items-center justify-center bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)]">
                    {art.type.toUpperCase()} Asset
                  </div>
                )}
              </button>
              {art.type==="audio" && <audio className="w-full" controls preload="none" src={art.url}/>}
              <div className="flex items-center justify-between p-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{art.title}</p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">{art.modelId}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void onToggleFavorite(art.id, !art.favorite)}
                    aria-label="Toggle favorite"
                    className="rounded-lg p-1.5 hover:bg-[var(--bg-subtle)]"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${art.favorite ? "fill-amber-400 text-amber-400" : "text-[var(--text-muted)]"}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRefine(art)}
                    className="rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                  >
                    Refine
                  </button>
                  <a
                    href={art.url}
                    download={art.id}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Download asset"
                    className="rounded-lg p-1.5 hover:bg-[var(--bg-subtle)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((art) => (
            <div
              key={art.id}
              className="studio-card flex items-center justify-between gap-4 rounded-xl px-4 py-3 text-xs"
            >
              <button
                type="button"
                onClick={() => onPreview(art)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate font-semibold">{art.title}</p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {art.type} • {art.modelId}
                </p>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onToggleFavorite(art.id, !art.favorite)}
                  aria-label="Toggle favorite"
                >
                  <Star
                    className={`h-4 w-4 ${art.favorite ? "fill-amber-400 text-amber-400" : "text-[var(--text-muted)]"}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onRefine(art)}
                  className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent)]"
                >
                  Refine
                </button>
                <a
                  href={art.url}
                  download={art.id}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[var(--border-color)] p-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PromptsSkillsView({
  prompts,
  skills,
  onUsePrompt,
  onRunSkill,
  onCreateSkill, onRemoveSkill,
}: {
  prompts: PromptTemplate[];
  skills: SavedSkillRecipe[];
  onUsePrompt: (p: PromptTemplate) => void;
  onRunSkill: (s: SavedSkillRecipe) => void;
  onRemoveSkill:(id:string)=>Promise<void>;
  onCreateSkill: (payload: {
    id?:string;
    name: string;
    description: string;
    promptTemplate: string;
    steps: string[];
  }) => Promise<boolean>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [promptTemplate, setPromptTemplate] = useState("");
  const [editing,setEditing]=useState<SavedSkillRecipe|null>(null);
  const [stepsText, setStepsText] = useState("Plan visual layout\nGenerate hero asset");

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <section>
        <h2 className="text-lg font-semibold">Saved Skills & Recipes</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          One-click reusable workflows ready to run in Chat Studio.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {skills.map((skill) => (
            <div key={skill.id} className="studio-card flex flex-col justify-between rounded-2xl p-4">
              <div>
                <h3 className="text-sm font-semibold">{skill.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {skill.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRunSkill(skill)}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Run Skill
              </button>
              <div className="mt-3 flex gap-4 text-xs">
                <button onClick={()=>{setEditing(skill);setName(skill.name);setDescription(skill.description);setPromptTemplate(skill.promptTemplate);setStepsText(skill.steps.join("\n"));document.getElementById("skill-editor")?.scrollIntoView();}}>Edit</button>
                <button onClick={()=>{if(confirm("Delete this local skill?"))void onRemoveSkill(skill.id);}}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="studio-surface rounded-2xl p-5">
        <h3 id="skill-editor" className="text-sm font-semibold">{editing?"Edit local skill":"Create custom skill"}</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Skill name..."
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description..."
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={promptTemplate}
            onChange={(e) => setPromptTemplate(e.target.value)}
            placeholder="Prompt template (supports {{subject}})"
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3 text-xs"
          />
          <textarea
            rows={2}
            value={stepsText}
            onChange={(e) => setStepsText(e.target.value)}
            placeholder="Steps (one per line)"
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3 text-xs"
          />
        </div>
        <button
          type="button"
          disabled={!name.trim() || promptTemplate.trim().length<3||!stepsText.trim()}
          onClick={async () => {
            if(!await onCreateSkill({
              ...(editing??{}),
              name: name.trim(),
              description: description.trim() || "Custom studio workflow",
              promptTemplate: promptTemplate.trim(),
              steps: stepsText
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean),
            }))return;
            setEditing(null);
            setName("");
            setDescription("");
            setPromptTemplate("");
          }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-45"
        >
          <Plus className="h-3.5 w-3.5" />
          Save Skill
        </button>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Prompt Library</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {prompts.map((pt) => (
            <div key={pt.id} className="studio-card rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">{pt.title}</h3>
                <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] uppercase">
                  {pt.category}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {pt.prompt}
              </p>
              <button
                type="button"
                onClick={() => onUsePrompt(pt)}
                className="mt-3 rounded-lg bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent)]"
              >
                Use Prompt
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ProjectsView({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
}: {
  projects: CreativeProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string, description: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="studio-surface rounded-2xl p-5">
        <h2 className="text-lg font-semibold">Creative Projects</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Group threads and generated assets by client, campaign, or experiment.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name..."
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description..."
            className="flex-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={!name.trim()}
            onClick={async () => {
              await onCreateProject(name.trim(), description.trim());
              setName("");
              setDescription("");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-45"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            New Project
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectProject(p.id)}
            className={`studio-card rounded-2xl p-4 text-left ${
              p.id === activeProjectId ? "border-[var(--accent)]" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: p.accentColor }}
              />
              {p.id === activeProjectId && (
                <span className="text-[11px] font-semibold text-[var(--accent)]">Active</span>
              )}
            </div>
            <h3 className="mt-2 text-sm font-semibold">{p.name}</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {p.description || "Creative studio workspace"}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function QueueView({ jobs }: { jobs: GenerationJob[] }) {
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-6">
      <h2 className="text-lg font-semibold">Generation Queue</h2>
      {jobs.length === 0 ? (
        <div className="studio-surface rounded-2xl p-10 text-center text-xs text-[var(--text-muted)]">
          No generation jobs recorded yet.
        </div>
      ) : (
        <div className="space-y-2">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="studio-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
            >
              <div className="flex items-center gap-3">
                {job.status === "completed" ? (
                  <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                ) : job.status === "failed" ? (
                  <AlertTriangle className="h-4 w-4 text-[var(--danger)]" />
                ) : (
                  <Clock className="h-4 w-4 text-[var(--accent)]" />
                )}
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{job.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {job.providerUsed === "local" ? "Local / Free Mode" : job.providerUsed === "agent" ? "fal Agent SDK" : "fal Direct"} •{" "}
                    {job.modelId}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 capitalize">
                  {job.status.replace(/_/g, " ")}
                </span>
                <span className="text-[var(--text-secondary)]">
                  {job.providerUsed === "local" || job.estimatedUsd === 0
                    ? "INR 0"
                    : `Est. ~$${job.estimatedUsd.toFixed(3)}`}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsView({
  settings,
  models,
  auth,
  spendLedger,
  jobsCount,
  artifactsCount,
  verifyingAuth,
  onVerifyAuth,
  onUpdateSettings,
  onRequestResetSpend,
  onExportWorkspace,
}: {
  settings: StudioSettings;
  models: CatalogModel[];
  auth: ProviderAuthSnapshot;
  spendLedger: SpendRecord[];
  jobsCount: number;
  artifactsCount: number;
  verifyingAuth: boolean;
  onVerifyAuth: () => Promise<void>;
  onUpdateSettings: (patch: Partial<StudioSettings>) => Promise<void>;
  onRequestResetSpend: () => void;
  onExportWorkspace: () => void;
}) {
  const committedSpend = spendLedger.reduce(
    (sum, r) => sum + (r.status === "charged" ? (r.actualUsd ?? r.estimatedUsd) : 0),
    0
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      {/* Provider & Authentication Panel */}
      <section className="studio-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">Provider & Authentication Status</h2>
          </div>
          <button
            type="button"
            disabled={verifyingAuth}
            onClick={() => void onVerifyAuth()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${verifyingAuth ? "animate-spin" : ""}`} />
            Verify FAL_KEY (INR 0)
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="studio-card rounded-xl p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Cpu className="h-3.5 w-3.5 text-[var(--success)]" />
                Local / Free Mode (Ollama)
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  auth.localReady
                    ? "bg-emerald-500/15 text-[var(--success)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                }`}
              >
                {auth.localReady ? "Local Ready" : "Ollama Offline"}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
              {auth.ollamaReachable
                ? `Detected models: ${auth.ollamaModels.join(", ")}`
                : "Start ollama serve locally for free LLM planning; client canvas tools remain ready at INR 0."}
            </p>
          </div>

          <div className="studio-card rounded-xl p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Cloud className="h-3.5 w-3.5 text-[var(--accent)]" />
                Company image mode / optional media provider in Media studio
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  auth.falAuthState === "verified"
                    ? "bg-emerald-500/15 text-[var(--success)]"
                    : auth.falAuthState === "permission_denied"
                      ? "bg-rose-500/15 text-[var(--danger)]"
                      : "bg-amber-500/15 text-[var(--warning)]"
                }`}
              >
                {auth.falAuthState.replace(/_/g, " ")}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {auth.falMessage}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-color)] pt-4 text-xs">
          <div>
            <p className="font-semibold">Active Execution Mode</p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Local / Free Mode costs INR 0. Switch to fal Agent SDK Mode for cloud generation.
            </p>
          </div>
          <div className="flex gap-2">
            {(
              [
                { id: "local", label: "Local / Free Mode" },
                { id: "fal", label: "fal Direct" },
                { id: "agent", label: "fal Agent SDK Mode" },
              ] as Array<{ id: ProviderMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => void onUpdateSettings({ providerMode: opt.id })}
                className={`rounded-xl px-3 py-1.5 font-medium ${
                  settings.providerMode === opt.id
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "border border-[var(--border-color)] text-[var(--text-secondary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Appearance & Model Defaults */}
      <section className="studio-surface rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold">Studio Preferences & Themes</h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Studio Theme
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  { id: "light", label: "Premium Light" },
                  { id: "dark", label: "Midnight Dark" },
                  { id: "aurora", label: "Aurora" },
                  { id: "neon", label: "Cyber Neon" },
                ] as Array<{ id: ThemeMode; label: string }>
              ).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ theme: theme.id })}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                    settings.theme === theme.id
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]"
                      : "border-[var(--border-color)] bg-[var(--bg-surface)]"
                  }`}
                >
                  {theme.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="default-model-select"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Default fal Model
              </label>
              <select
                id="default-model-select"
                value={settings.defaultModelId}
                onChange={(e) => void onUpdateSettings({ defaultModelId: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              >
                {models.filter(m=>m.isAgentAuto||m.modality==="image").map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            {auth.ollamaModels.length > 0 && (
              <div>
                <label
                  htmlFor="default-ollama-select"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Default Local Ollama Model
                </label>
                <select
                  id="default-ollama-select"
                  value={settings.ollamaModel}
                  onChange={(e) => void onUpdateSettings({ ollamaModel: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                >
                  {auth.ollamaModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-6 text-xs">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.reduceMotion}
              onChange={(e) => void onUpdateSettings({ reduceMotion: e.target.checked })}
              className="accent-[var(--accent)]"
            />
            Reduce UI animations
          </label>
        </div>
      </section>

      {/* Dedicated Cost Safeguards & Usage Analytics Panel */}
      <section className="studio-surface rounded-2xl p-5">
        <h2 className="text-base font-semibold">Cost Safeguards & Usage Analytics</h2>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          Local / Free Mode runs incur INR 0. Cloud fal Agent SDK runs check session limits and
          require explicit approval above threshold.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="studio-card rounded-xl p-3">
            <p className="text-[11px] text-[var(--text-muted)]">Actual fal Spend</p>
            <p className="mt-1 text-lg font-semibold">${committedSpend.toFixed(3)}</p>
          </div>
          <div className="studio-card rounded-xl p-3">
            <p className="text-[11px] text-[var(--text-muted)]">Session Spend Cap</p>
            <p className="mt-1 text-lg font-semibold">${settings.maxSessionSpendUsd.toFixed(2)}</p>
          </div>
          <div className="studio-card rounded-xl p-3">
            <p className="text-[11px] text-[var(--text-muted)]">Total Runs</p>
            <p className="mt-1 text-lg font-semibold">{jobsCount}</p>
          </div>
          <div className="studio-card rounded-xl p-3">
            <p className="text-[11px] text-[var(--text-muted)]">Saved Artifacts</p>
            <p className="mt-1 text-lg font-semibold">{artifactsCount}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="session-cap-input"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Max Session Spend Cap (USD)
            </label>
            <input
              id="session-cap-input"
              type="number"
              step="0.5"
              min="0.5"
              max="1000"
              value={settings.maxSessionSpendUsd}
              onChange={(e) =>
                void onUpdateSettings({ maxSessionSpendUsd: Number(e.target.value) })
              }
              className="mt-1.5 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="approval-threshold-input"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Human Approval Threshold (USD)
            </label>
            <input
              id="approval-threshold-input"
              type="number"
              step="0.05"
              min="0"
              max="100"
              value={settings.autoApproveUnderUsd}
              onChange={(e) =>
                void onUpdateSettings({ autoApproveUnderUsd: Number(e.target.value) })
              }
              className="mt-1.5 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            />
          </div>
        </div>

        <label className="mt-4 flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={settings.requireApprovalForExpensive}
            onChange={(e) =>
              void onUpdateSettings({ requireApprovalForExpensive: e.target.checked })
            }
            className="accent-[var(--accent)]"
          />
          Require explicit approval before paid runs above threshold
        </label>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportWorkspace}
            className="rounded-xl border border-[var(--border-color)] px-3.5 py-2 text-xs font-medium hover:border-[var(--accent)]"
          >
            Export Workspace JSON
          </button>
          <button
            type="button"
            onClick={onRequestResetSpend}
            className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3.5 py-2 text-xs font-medium text-[var(--danger)]"
          >
            Reset Spend Ledger
          </button>
        </div>
      </section>
    </div>
  );
}
