"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  Sparkles,
  Image as ImageIcon,
  Video,
  Library,
  Wand2,
  FolderKanban,
  Activity,
  Settings,
  MessageSquarePlus,
  Trash2,
  Menu,
  X,
  Command,
  Palette,
  Pencil,
  Check,
  History,
  Maximize2,
  Minimize2,
  Cpu,
  Cloud,
} from "lucide-react";
import type { CatalogModel } from "@/lib/catalog/models";
import type { SpendRecord } from "@/lib/cost/budget";
import type {
  ChatMessage,
  ConversationThread,
  CreativeModality,
  CreativeProject,
  GeneratedArtifact,
  GenerationJob,
  MediaAttachment,
  PendingAgentInput,
  PromptTemplate,
  ProviderAuthSnapshot,
  ProviderMode,
  SavedSkillRecipe,
  StudioSettings,
  StudioView,
  ThemeMode,
} from "@/lib/types/studio";
import { HomeWorkspace } from "./HomeWorkspace";
import { ChatWorkspace } from "./ChatWorkspace";
import { ImageStudio } from "./ImageStudio";
import {
  MediaLibraryView,
  ProjectsView,
  PromptsSkillsView,
  QueueView,
  SettingsView,
  VideoStudio,
} from "./StudioWorkspaces";
import { CommandPalette } from "./CommandPalette";
import { MediaLightbox } from "./MediaLightbox";
import { ConfirmDialog, ToastItem, ToastStack } from "./StudioFeedback";
import { GoStudioMark } from "./GoStudioMark";

interface StudioStatePayload {
  projects: CreativeProject[];
  conversations: ConversationThread[];
  artifacts: GeneratedArtifact[];
  jobs: GenerationJob[];
  prompts: PromptTemplate[];
  skills: SavedSkillRecipe[];
  spendLedger: SpendRecord[];
  settings: StudioSettings;
  models: CatalogModel[];
  auth: ProviderAuthSnapshot;
  runtime: {
    falConfigured: boolean;
    mode: "live" | "unconfigured";
    maxSessionSpendUsd: number;
    approvalThresholdUsd: number;
  };
}

const RAIL_ITEMS: Array<{
  id: StudioView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "home", label: "Home", icon: Home },
  { id: "chat", label: "Chat", icon: Sparkles },
  { id: "image-studio", label: "Image", icon: ImageIcon },
  { id: "video-studio", label: "Video", icon: Video },
  { id: "media-library", label: "Library", icon: Library },
  { id: "prompts-skills", label: "Skills", icon: Wand2 },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "queue", label: "Queue", icon: Activity },
  { id: "settings", label: "Settings", icon: Settings },
];

function getStatusPillMeta(
  providerMode: ProviderMode,
  auth: ProviderAuthSnapshot
): { label: string; dotClass: string } {
  if (providerMode === "local") {
    return auth.localReady
      ? { label: "Local Ready", dotClass: "bg-[var(--success)]" }
      : { label: "Local Planner", dotClass: "bg-[var(--warning)]" };
  }
  switch (auth.falAuthState) {
    case "verified":
      return { label: "Auth Verified", dotClass: "bg-[var(--success)]" };
    case "permission_denied":
      return { label: "AGENT Preset Needed", dotClass: "bg-[var(--danger)]" };
    case "configured_unverified":
      return { label: "Key Unverified", dotClass: "bg-[var(--warning)]" };
    case "provider_unavailable":
      return { label: "Provider Unavailable", dotClass: "bg-[var(--danger)]" };
    default:
      return { label: "Key Unconfigured", dotClass: "bg-[var(--warning)]" };
  }
}

export function StudioShell() {
  const [data, setData] = useState<StudioStatePayload | null>(null);
  const [activeView, setActiveView] = useState<StudioView>("home");
  const [activeProjectId, setActiveProjectId] = useState<string>("proj-default");
  const [activeConversationId, setActiveConversationId] = useState<string>("");
  const [draftPrompt, setDraftPrompt] = useState("");
  const [selectedModelId, setSelectedModelId] = useState("fal-agent/auto");
  const [selectedModality, setSelectedModality] = useState<CreativeModality>("auto");
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "16:9" | "9:16" | "4:3">("16:9");
  const [isStreaming, setIsStreaming] = useState(false);
  const [verifyingAuth, setVerifyingAuth] = useState(false);

  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [lightboxArtifact, setLightboxArtifact] = useState<GeneratedArtifact | null>(null);
  const [queuedRefineArtifact, setQueuedRefineArtifact] = useState<GeneratedArtifact | null>(null);
  const [conversationSearch, setConversationSearch] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const activeFalResponseIdRef = useRef<string | null>(null);

  const pushToast = useCallback((title: string, tone: ToastItem["tone"] = "info") => {
    const id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => {
      const filtered = title.startsWith("Theme: ")
        ? prev.filter((t) => !t.title.startsWith("Theme: "))
        : prev;
      return [...filtered.slice(-2), { id, title, tone }];
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const loadStudioState = useCallback(async () => {
    const res = await fetch("/api/studio", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as StudioStatePayload;
    setData(json);
    setActiveProjectId((prev) =>
      json.projects.some((p) => p.id === prev) ? prev : (json.projects[0]?.id ?? "proj-default")
    );
    setActiveConversationId((prev) =>
      json.conversations.some((c) => c.id === prev) ? prev : (json.conversations[0]?.id ?? "")
    );
    setSelectedModelId(json.settings.defaultModelId || "fal-agent/auto");
    setAspectRatio(json.settings.defaultAspectRatio || "16:9");
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/studio", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<StudioStatePayload>) : null))
      .then((json) => {
        if (!json || cancelled) return;
        setData(json);
        setActiveProjectId((prev) =>
          json.projects.some((p) => p.id === prev)
            ? prev
            : (json.projects[0]?.id ?? "proj-default")
        );
        setActiveConversationId((prev) =>
          json.conversations.some((c) => c.id === prev) ? prev : (json.conversations[0]?.id ?? "")
        );
        setSelectedModelId(json.settings.defaultModelId || "fal-agent/auto");
        setAspectRatio(json.settings.defaultAspectRatio || "16:9");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!data) return;
    document.documentElement.setAttribute("data-theme", data.settings.theme);
    document.documentElement.classList.toggle("reduce-motion", data.settings.reduceMotion);
  }, [data]);

  const handleNewConversation = useCallback(async () => {
    setMobileNavOpen(false);
    setActiveView("chat");
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: activeProjectId,
        title: "New Session",
        preferredModelId: selectedModelId,
        modality: selectedModality,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { conversation: ConversationThread };
      await loadStudioState();
      setActiveConversationId(json.conversation.id);
      return json.conversation.id;
    }
    return null;
  }, [activeProjectId, selectedModelId, selectedModality, loadStudioState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        void handleNewConversation();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNewConversation]);

  const activeConversation = useMemo(() => {
    if (!data) return null;
    return (
      data.conversations.find((c) => c.id === activeConversationId) ??
      data.conversations[0] ??
      null
    );
  }, [data, activeConversationId]);

  const filteredConversations = useMemo(() => {
    if (!data) return [];
    const q = conversationSearch.trim().toLowerCase();
    return data.conversations.filter((c) => {
      if (q && !c.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, conversationSearch]);

  const updateSettings = async (patch: Partial<StudioSettings>) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            settings: { ...prev.settings, ...patch },
          }
        : prev
    );
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadStudioState();
    }
  };

  const handleVerifyAuth = async () => {
    setVerifyingAuth(true);
    try {
      const res = await fetch("/api/fal/auth-status", { cache: "no-store" });
      if (res.ok) {
        const auth = (await res.json()) as ProviderAuthSnapshot;
        setData((prev) => (prev ? { ...prev, auth } : prev));
        pushToast(
          auth.falAuthState === "verified"
            ? "fal AGENT key verified"
            : auth.falAuthState === "permission_denied"
              ? "Key lacks AGENT preset permission"
              : auth.falMessage,
          auth.falAuthState === "verified" ? "success" : "warning"
        );
      }
    } finally {
      setVerifyingAuth(false);
    }
  };

  const consumeNdjsonStream = async (
    response: Response,
    convId: string,
    fallbackMsgId?: string
  ) => {
    if (!response.body) return;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let targetAssistantId = fallbackMsgId ?? "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const event = JSON.parse(line) as {
            type: string;
            userMessage?: ChatMessage;
            assistantMessageId?: string;
            providerUsed?: ProviderMode;
            snapshot?: {
              falResponseId?: string;
              status: ChatMessage["status"];
              phase: string;
              outputText: string;
              activities: ChatMessage["activities"];
              artifacts: ChatMessage["artifacts"];
              pendingInputs: ChatMessage["pendingInputs"];
              modelUsed: string;
              errorDetail?: string;
            };
            error?: string;
          };

          if (event.type === "init" && event.userMessage && event.assistantMessageId) {
            targetAssistantId = event.assistantMessageId;
            const tempAssistant: ChatMessage = {
              id: targetAssistantId,
              role: "assistant",
              content: "",
              createdAt: new Date().toISOString(),
              status: "streaming",
              providerUsed: data?.settings.providerMode ?? "local",
              phase: "queued",
              modelUsed: selectedModelId,
            };
            setData((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                conversations: prev.conversations.map((c) =>
                  c.id === convId
                    ? {
                        ...c,
                        messages: [...c.messages, event.userMessage!, tempAssistant],
                      }
                    : c
                ),
              };
            });
          } else if (event.type === "snapshot" && event.snapshot) {
            const snap = event.snapshot;
            if (snap.falResponseId) {
              activeFalResponseIdRef.current = snap.falResponseId;
            }
            const msgId = event.assistantMessageId || targetAssistantId;
            setData((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                conversations: prev.conversations.map((c) =>
                  c.id === convId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === msgId
                            ? {
                                ...m,
                                content: snap.outputText,
                                status: snap.status,
                                phase: snap.phase,
                                providerUsed: event.providerUsed ?? m.providerUsed,
                                activities: snap.activities,
                                artifacts: snap.artifacts,
                                pendingInputs: snap.pendingInputs,
                                modelUsed: snap.modelUsed,
                                errorDetail: snap.errorDetail,
                              }
                            : m
                        ),
                      }
                    : c
                ),
              };
            });
          } else if (event.type === "error" && event.error) {
            const msgId = event.assistantMessageId || targetAssistantId;
            setData((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                conversations: prev.conversations.map((c) =>
                  c.id === convId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === msgId
                            ? {
                                ...m,
                                status: "error",
                                content: event.error!,
                                errorDetail: event.error,
                              }
                            : m
                        ),
                      }
                    : c
                ),
              };
            });
          }
        } catch {
          // Ignore partial line
        }
      }
    }
  };

  const sendToConversation = async (
    targetConversationId: string,
    params: {
      prompt: string;
      attachments: MediaAttachment[];
      referenceUrls: string[];
      inputArtifactIds?: string[];
      skills?: string[];
      modelOverride?: string;
    }
  ) => {
    if (!data) return;
    setIsStreaming(true);
    activeFalResponseIdRef.current = null;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/agent/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: targetConversationId,
          projectId: activeProjectId,
          prompt: params.prompt,
          providerMode: data.settings.providerMode,
          ollamaModel: data.settings.ollamaModel,
          modelId: params.modelOverride ?? selectedModelId,
          modality: selectedModality,
          aspectRatio,
          attachments: params.attachments,
          referenceUrls: params.referenceUrls,
          inputArtifactIds: params.inputArtifactIds ?? [],
          skills: params.skills ?? [],
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Request rejected" }));
        pushToast(err.error || "Unable to start generation", "error");
        return;
      }

      await consumeNdjsonStream(res, targetConversationId);
    } catch {
      // Aborted or interrupted
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
      await loadStudioState();
    }
  };

  const handleSendMessage = async (params: {
    prompt: string;
    attachments: MediaAttachment[];
    referenceUrls: string[];
    inputArtifactIds?: string[];
    skills?: string[];
  }) => {
    if (!activeConversation) return;
    await sendToConversation(activeConversation.id, params);
  };

  const handleSubmitApproval = async (
    msg: ChatMessage,
    pending: PendingAgentInput,
    decision: "approve" | "reject"
  ) => {
    if (!activeConversation) return;
    setIsStreaming(true);
    try {
      const res = await fetch("/api/agent/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConversation.id,
          assistantMessageId: msg.id,
          responseId: pending.responseId,
          inputRequestId: pending.inputRequestId,
          kind: "approval",
          decision,
        }),
      });
      await consumeNdjsonStream(res, activeConversation.id, msg.id);
    } finally {
      setIsStreaming(false);
      await loadStudioState();
    }
  };

  const handleSubmitAnswers = async (
    msg: ChatMessage,
    pending: PendingAgentInput,
    answers: Array<{ question_id: string; selected_option_ids: string[]; text?: string }>
  ) => {
    if (!activeConversation) return;
    setIsStreaming(true);
    try {
      const res = await fetch("/api/agent/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConversation.id,
          assistantMessageId: msg.id,
          responseId: pending.responseId,
          inputRequestId: pending.inputRequestId,
          kind: "answers",
          answers,
        }),
      });
      await consumeNdjsonStream(res, activeConversation.id, msg.id);
    } finally {
      setIsStreaming(false);
      await loadStudioState();
    }
  };

  const handleRenameConversation = async (id: string) => {
    const trimmed = renameText.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    await fetch("/api/conversations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, title: trimmed }),
    });
    setRenamingId(null);
    await loadStudioState();
  };

  const handleCancelStream = () => {
    abortRef.current?.abort();
    const respId = activeFalResponseIdRef.current;
    if (respId) {
      void fetch("/api/agent/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ responseId: respId }),
      }).catch(() => {});
    }
    pushToast("Generation cancelled", "info");
  };

  const handleLaunchFromStudio = (
    prompt: string,
    modelId: string,
    modality: CreativeModality,
    options?: { attachments?: MediaAttachment[]; inputArtifactIds?: string[] }
  ) => {
    setSelectedModelId(modelId);
    setSelectedModality(modality);
    if (options?.inputArtifactIds?.[0]) {
      const match = data?.artifacts.find((a) => a.id.startsWith(options.inputArtifactIds![0]));
      if (match) setQueuedRefineArtifact(match);
    }
    if (options?.attachments?.length && activeConversation) {
      void sendToConversation(activeConversation.id, {
        prompt,
        attachments: options.attachments,
        referenceUrls: [],
        inputArtifactIds: options.inputArtifactIds,
        modelOverride: modelId,
      });
      setActiveView("chat");
      return;
    }
    setDraftPrompt(prompt);
    setActiveView("chat");
  };

  const handleRunSkill = (skill: SavedSkillRecipe) => {
    setSelectedModelId(skill.defaultModelId);
    setDraftPrompt(skill.promptTemplate.replace("{{subject}}", "your brand hero subject"));
    setActiveView("chat");
  };

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3">
          <div className="h-4 w-36 animate-pulse rounded bg-[var(--bg-elevated)]" />
          <div className="h-24 w-full animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
        </div>
      </div>
    );
  }

  const cycleTheme = () => {
    const order: ThemeMode[] = ["dark", "light", "aurora", "neon"];
    const next = order[(order.indexOf(data.settings.theme) + 1) % order.length];
    void updateSettings({ theme: next });
    pushToast(`Theme: ${next}`, "info");
  };

  const statusPill = getStatusPillMeta(data.settings.providerMode, data.auth);

  return (
    <div className="flex h-screen w-full overflow-hidden">
      {/* Slim Left Icon Navigation Rail (Desktop) + Slide Drawer (Mobile) */}
      {!focusMode && (
        <aside
          aria-label="Studio navigation"
          className={`fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-[var(--border-color)] bg-[var(--bg-rail)] transition-transform duration-150 md:static md:w-16 md:translate-x-0 ${
            mobileNavOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Logo */}
          <div className="flex h-12 items-center justify-between border-b border-[var(--border-color)] px-3.5 md:justify-center">
            <button
              type="button"
              onClick={() => {
                setActiveView("home");
                setMobileNavOpen(false);
              }}
              aria-label="GoStudio Creative AI Home"
              className="flex items-center gap-2.5 text-[var(--text-primary)]"
            >
              <GoStudioMark className="h-6 w-6 shrink-0" />
              <span className="text-sm font-semibold md:hidden">GoStudio AI</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1 text-[var(--text-muted)] md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Rail Icons */}
          <nav className="flex flex-1 flex-col gap-1 p-2" aria-label="Primary workspaces">
            <button
              type="button"
              onClick={() => void handleNewConversation()}
              title="New Creative Chat"
              aria-label="New Chat"
              className="mb-2 flex items-center gap-2.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90 md:justify-center md:px-0"
            >
              <MessageSquarePlus className="h-4 w-4 shrink-0" />
              <span className="md:hidden">New Chat</span>
            </button>

            {RAIL_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition md:flex-col md:gap-0.5 md:px-1 md:py-2 ${
                    active
                      ? "text-[var(--accent)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="rail-active-pill"
                      className="absolute inset-0 rounded-xl bg-[var(--accent-soft)]"
                      transition={{ duration: 0.16 }}
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10 text-[10px] md:text-[9px]">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Auth Status Indicator */}
          <div className="border-t border-[var(--border-color)] p-2">
            <button
              type="button"
              onClick={() => {
                setActiveView("settings");
                setMobileNavOpen(false);
              }}
              title={`${statusPill.label} — ${data.auth.falMessage}`}
              aria-label={`Provider status: ${statusPill.label}`}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs hover:bg-[var(--bg-subtle)] md:justify-center"
            >
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusPill.dotClass}`} />
              <span className="truncate text-[var(--text-secondary)] md:hidden">
                {statusPill.label}
              </span>
            </button>
          </div>
        </aside>
      )}

      {/* Expandable Contextual History Drawer */}
      {historyDrawerOpen && !focusMode && (
        <aside
          aria-label="Conversation history drawer"
          className="flex w-64 shrink-0 flex-col border-r border-[var(--border-color)] bg-[var(--bg-elevated)] p-3"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Threads ({filteredConversations.length})
            </span>
            <button
              type="button"
              onClick={() => setHistoryDrawerOpen(false)}
              aria-label="Close history drawer"
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <input
            type="search"
            value={conversationSearch}
            onChange={(e) => setConversationSearch(e.target.value)}
            placeholder="Search threads..."
            aria-label="Filter conversation history"
            className="mb-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs focus:border-[var(--accent)] focus:outline-none"
          />

          <div className="flex-1 space-y-1 overflow-y-auto">
            {filteredConversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center justify-between rounded-lg px-2 py-1.5 text-xs ${
                  activeConversation?.id === conv.id
                    ? "bg-[var(--accent-soft)] font-medium text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {renamingId === conv.id ? (
                  <div className="flex flex-1 items-center gap-1">
                    <input
                      autoFocus
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleRenameConversation(conv.id);
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      aria-label="Rename conversation title"
                      className="min-w-0 flex-1 rounded border border-[var(--accent)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleRenameConversation(conv.id)}
                      aria-label="Save conversation name"
                      className="text-[var(--success)]"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConversationId(conv.id);
                        setActiveView("chat");
                      }}
                      className="min-w-0 flex-1 truncate text-left"
                    >
                      {conv.title}
                    </button>
                    <div className="ml-1 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(conv.id);
                          setRenameText(conv.title);
                        }}
                        aria-label={`Rename conversation ${conv.title}`}
                        className="hover:text-[var(--accent)]"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: "Delete conversation?",
                            description: `Remove "${conv.title}" from your local history.`,
                            confirmLabel: "Delete",
                            onConfirm: () => {
                              setConfirmState(null);
                              void fetch("/api/conversations", {
                                method: "DELETE",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ id: conv.id }),
                              }).then(() => loadStudioState());
                            },
                          })
                        }
                        aria-label={`Delete conversation ${conv.title}`}
                        className="hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Main Stage */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Minimal Top Navigation */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-color)] px-4">
          <div className="flex min-w-0 items-center gap-2">
            {!focusMode && (
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-[var(--border-color)] p-1.5 md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
            )}

            {/* Elegant Project Switcher */}
            <select
              aria-label="Active project switcher"
              value={activeProjectId}
              onChange={(e) => {
                setActiveProjectId(e.target.value);
                pushToast("Switched project", "info");
              }}
              className="hidden max-w-[170px] truncate rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium sm:block"
            >
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <span className="hidden text-[var(--text-muted)] sm:inline">/</span>

            <p className="truncate text-xs font-medium text-[var(--text-secondary)]">
              {activeView === "chat"
                ? activeConversation?.title || "Chat"
                : RAIL_ITEMS.find((n) => n.id === activeView)?.label}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHistoryDrawerOpen((v) => !v)}
              aria-label="Toggle history drawer"
              title="Conversation History"
              className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs sm:inline-flex ${
                historyDrawerOpen
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">History</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const nextMode = data.settings.providerMode === "local" ? "fal" : "local";
                void updateSettings({ providerMode: nextMode });
                pushToast(
                  nextMode === "local"
                    ? "Switched to Local / Free Mode (INR 0)"
                    : "V1 images and edits. Cloud video, audio and 3D in Version 2.",
                  "info"
                );
              }}
              aria-label="Switch execution provider mode"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              {data.settings.providerMode === "local" ? (
                <>
                  <Cpu className="h-3.5 w-3.5 text-[var(--success)]" />
                  <span className="hidden sm:inline">Local / Free</span>
                </>
              ) : (
                <>
                  <Cloud className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span className="hidden sm:inline">fal V1 images</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setFocusMode((v) => !v)}
              aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"}
              title={focusMode ? "Exit focus mode" : "Focus mode"}
              className="hidden rounded-lg border border-[var(--border-color)] p-1.5 text-[var(--text-secondary)] hover:border-[var(--accent)] sm:inline-flex"
            >
              {focusMode ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              aria-label="Switch studio theme"
              title={`Theme: ${data.settings.theme}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-2.5 py-1 text-xs capitalize text-[var(--text-secondary)] hover:border-[var(--accent)]"
            >
              <Palette className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">{data.settings.theme}</span>
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)]"
            >
              <Command className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Ctrl+K</span>
            </button>
          </div>
        </header>

        {/* Active Canvas */}
        <main className="min-h-0 flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={data.settings.reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={data.settings.reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="h-full"
            >
              {activeView === "home" && (
                <HomeWorkspace
                  projects={data.projects}
                  activeProjectId={activeProjectId}
                  conversations={data.conversations}
                  artifacts={data.artifacts}
                  skills={data.skills}
                  models={data.models}
                  providerMode={data.settings.providerMode}
                  ollamaModel={data.settings.ollamaModel}
                  auth={data.auth}
                  onSelectProject={(id) => {
                    setActiveProjectId(id);
                    pushToast("Switched project", "info");
                  }}
                  onOpenView={setActiveView}
                  onOpenConversation={(id) => {
                    setActiveConversationId(id);
                    setActiveView("chat");
                  }}
                  onPreviewArtifact={setLightboxArtifact}
                  onChangeOllamaModel={(model) => void updateSettings({ ollamaModel: model })}
                  onStartPrompt={async (prompt, modelId, attachments) => {
                    setSelectedModelId(modelId);
                    const newId = await handleNewConversation();
                    if (newId) {
                      await sendToConversation(newId, {
                        prompt,
                        attachments,
                        referenceUrls: [],
                        modelOverride: modelId,
                      });
                    }
                  }}
                  onRunSkill={handleRunSkill}
                  onToast={pushToast}
                />
              )}

              {activeView === "chat" && activeConversation && (
                <ChatWorkspace
                  conversation={activeConversation}
                  models={data.models}
                  skills={data.skills}
                  providerMode={data.settings.providerMode}
                  ollamaModel={data.settings.ollamaModel}
                  auth={data.auth}
                  isStreaming={isStreaming}
                  draftPrompt={draftPrompt}
                  onDraftPromptChange={setDraftPrompt}
                  selectedModelId={selectedModelId}
                  onSelectModelId={setSelectedModelId}
                  selectedModality={selectedModality}
                  onSelectModality={setSelectedModality}
                  aspectRatio={aspectRatio}
                  onChangeAspectRatio={setAspectRatio}
                  onChangeProviderMode={(mode) => void updateSettings({ providerMode: mode })}
                  onChangeOllamaModel={(model) => void updateSettings({ ollamaModel: model })}
                  onSendMessage={handleSendMessage}
                  queuedRefineArtifact={queuedRefineArtifact}
                  onClearQueuedRefineArtifact={() => setQueuedRefineArtifact(null)}
                  onRefineArtifact={(art) => {
                    if (art.type === "image") setSelectedModelId("fal-agent/auto");
                    setQueuedRefineArtifact(art);
                    setActiveView("chat");
                  }}
                  onCancelStream={handleCancelStream}
                  onRetryMessage={(msg) => {
                    if (msg.retryPayload) {
                      void handleSendMessage({
                        prompt: msg.retryPayload.prompt,
                        attachments: msg.retryPayload.attachments ?? [],
                        referenceUrls: msg.retryPayload.referenceUrls ?? [],
                        inputArtifactIds: msg.retryPayload.inputArtifactIds ?? [],
                      });
                    }
                  }}
                  onPreviewArtifact={setLightboxArtifact}
                  onSubmitApproval={handleSubmitApproval}
                  onSubmitAnswers={handleSubmitAnswers}
                  onToast={pushToast}
                />
              )}

              {activeView === "image-studio" && (
                <ImageStudio
                  models={data.models}
                  artifacts={data.artifacts}
                  providerMode={data.settings.providerMode}
                  onPreviewArtifact={setLightboxArtifact}
                  onLaunchInChat={handleLaunchFromStudio}
                  onToast={pushToast}
                />
              )}

              {activeView === "video-studio" && (
                <VideoStudio
                  models={data.models}
                  artifacts={data.artifacts}
                  onLaunchInChat={handleLaunchFromStudio}
                  onToast={pushToast}
                />
              )}

              {activeView === "media-library" && (
                <MediaLibraryView
                  artifacts={data.artifacts}
                  projects={data.projects}
                  onPreview={setLightboxArtifact}
                  onRefine={(art) => {
                    if (art.type === "image") setSelectedModelId("fal-agent/auto");
                    setQueuedRefineArtifact(art);
                    setActiveView("chat");
                  }}
                  onToggleFavorite={async (id, favorite) => {
                    await fetch("/api/artifacts", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id, favorite }),
                    });
                    await loadStudioState();
                  }}
                />
              )}

              {activeView === "prompts-skills" && (
                <PromptsSkillsView
                  prompts={data.prompts}
                  skills={data.skills}
                  onUsePrompt={(pt) =>
                    handleLaunchFromStudio(
                      pt.prompt,
                      pt.recommendedModelId,
                      pt.category === "edit" ? "image" : pt.category
                    )
                  }
                  onRunSkill={handleRunSkill}
                  onCreateSkill={async (payload) => {
                    await fetch("/api/skills", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(payload),
                    });
                    pushToast("Saved custom skill", "success");
                    await loadStudioState();
                  }}
                />
              )}

              {activeView === "projects" && (
                <ProjectsView
                  projects={data.projects}
                  activeProjectId={activeProjectId}
                  onSelectProject={(id) => {
                    setActiveProjectId(id);
                    pushToast("Switched active project", "info");
                  }}
                  onCreateProject={async (name, description) => {
                    await fetch("/api/projects", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ name, description }),
                    });
                    pushToast(`Created project "${name}"`, "success");
                    await loadStudioState();
                  }}
                />
              )}

              {activeView === "queue" && <QueueView jobs={data.jobs} />}

              {activeView === "settings" && (
                <SettingsView
                  settings={data.settings}
                  models={data.models}
                  auth={data.auth}
                  spendLedger={data.spendLedger}
                  jobsCount={data.jobs.length}
                  artifactsCount={data.artifacts.length}
                  verifyingAuth={verifyingAuth}
                  onVerifyAuth={handleVerifyAuth}
                  onUpdateSettings={updateSettings}
                  onRequestResetSpend={() =>
                    setConfirmState({
                      title: "Reset spend ledger?",
                      description:
                        "Clears locally tracked session spend records. Does not affect fal.ai account billing.",
                      confirmLabel: "Reset Ledger",
                      onConfirm: () => {
                        setConfirmState(null);
                        void fetch("/api/studio/reset-spend", { method: "POST" }).then(() => {
                          pushToast("Spend ledger reset", "success");
                          return loadStudioState();
                        });
                      },
                    })
                  }
                  onExportWorkspace={() => {
                    const blob = new Blob([JSON.stringify(data, null, 2)], {
                      type: "application/json",
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `gostudio-workspace-${Date.now()}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    pushToast("Exported workspace JSON", "success");
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveView}
        onNewChat={() => void handleNewConversation()}
        onChangeTheme={(theme) => void updateSettings({ theme })}
        onRunSkill={handleRunSkill}
        skills={data.skills}
      />

      <MediaLightbox artifact={lightboxArtifact} onClose={() => setLightboxArtifact(null)} />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel={confirmState?.confirmLabel}
        destructive
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
