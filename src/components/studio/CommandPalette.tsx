"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Home,
  MessageSquarePlus,
  Image as ImageIcon,
  Video,
  Library,
  Sparkles,
  FolderKanban,
  Activity,
  Settings,
  Palette,
  X,
} from "lucide-react";
import type { SavedSkillRecipe, StudioView, ThemeMode } from "@/lib/types/studio";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: StudioView) => void;
  onNewChat: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onRunSkill: (skill: SavedSkillRecipe) => void;
  skills: SavedSkillRecipe[];
  entries?: {id:string;label:string;group:string;terms:string;run:()=>void}[];
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onNewChat,
  onChangeTheme,
  onRunSkill,
  skills, entries = [],
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setQuery("");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const actions = useMemo(() => {
    const base = [
      {id:"media-lab",label:"Media studio - video, voice, sound and 3D",group:"Workspaces",icon:Video,run:()=>onNavigate("media-lab")},
      {id:"workspace",label:"Brand kit, moodboard, folders and ZIP",group:"Workspaces",icon:Palette,run:()=>onNavigate("workspace")},
      {id:"director",label:"Creative Director, Campaign Builder, Product Photography, Storyboard, Social Media, Prompt Lab and usage",group:"Workspaces",icon:Sparkles,run:()=>onNavigate("director")},
      ...entries.filter(e=>query.trim() && (e.label+" "+e.terms).toLowerCase().includes(query.trim().toLowerCase())).map(e=>({...e,icon:Search})),
      {
        id: "new-chat",
        label: "New Creative Chat",
        group: "Actions",
        icon: MessageSquarePlus,
        run: () => onNewChat(),
      },
      {
        id: "nav-home",
        label: "Go to Creative Home",
        group: "Workspaces",
        icon: Home,
        run: () => onNavigate("home"),
      },
      {
        id: "nav-chat",
        label: "Go to Chat Studio",
        group: "Workspaces",
        icon: Sparkles,
        run: () => onNavigate("chat"),
      },
      {
        id: "nav-image",
        label: "Go to Image Studio",
        group: "Workspaces",
        icon: ImageIcon,
        run: () => onNavigate("image-studio"),
      },
      {
        id: "nav-video",
        label: "Go to Video Studio",
        group: "Workspaces",
        icon: Video,
        run: () => onNavigate("video-studio"),
      },
      {
        id: "nav-library",
        label: "Go to Media Library",
        group: "Workspaces",
        icon: Library,
        run: () => onNavigate("media-library"),
      },
      {
        id: "nav-skills",
        label: "Go to Saved Skills & Prompts",
        group: "Workspaces",
        icon: Sparkles,
        run: () => onNavigate("prompts-skills"),
      },
      {
        id: "nav-projects",
        label: "Go to Projects",
        group: "Workspaces",
        icon: FolderKanban,
        run: () => onNavigate("projects"),
      },
      {
        id: "nav-queue",
        label: "Go to Generation Queue",
        group: "Workspaces",
        icon: Activity,
        run: () => onNavigate("queue"),
      },
      {
        id: "nav-settings",
        label: "Go to Settings & Cost Controls",
        group: "Workspaces",
        icon: Settings,
        run: () => onNavigate("settings"),
      },
      {
        id: "theme-light",
        label: "Theme: Premium Light",
        group: "Themes",
        icon: Palette,
        run: () => onChangeTheme("light"),
      },
      {
        id: "theme-dark",
        label: "Theme: Midnight Dark",
        group: "Themes",
        icon: Palette,
        run: () => onChangeTheme("dark"),
      },
      {
        id: "theme-aurora",
        label: "Theme: Aurora",
        group: "Themes",
        icon: Palette,
        run: () => onChangeTheme("aurora"),
      },
      {
        id: "theme-neon",
        label: "Theme: Cyber Neon",
        group: "Themes",
        icon: Palette,
        run: () => onChangeTheme("neon"),
      },
      ...skills.map((skill) => ({
        id: `skill-${skill.id}`,
        label: `Run Skill: ${skill.name}`,
        group: "Skills",
        icon: Sparkles,
        run: () => onRunSkill(skill),
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        "terms" in item || item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q)
    );
  }, [query, entries, skills, onNewChat, onNavigate, onChangeTheme, onRunSkill]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="studio-surface w-full max-w-xl overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-color)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--text-muted)]" />
          <input
            onKeyDown={e=>{if(e.key==="Enter"&&actions.length&&query.trim()){e.preventDefault();actions[0].run();handleClose();}}}
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, media, chats or commands..."
            aria-label="Search commands, projects, media and conversations"
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close command palette"
            className="rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {actions.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
              No matching commands found.
            </p>
          ) : (
            actions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    action.run();
                    handleClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {action.label}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">{action.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
