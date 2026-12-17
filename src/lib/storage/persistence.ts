import fs from "node:fs/promises";
import path from "node:path";
import { getDataDir } from "@/lib/security/env";
import {
  ConversationThread,
  CreativeProject,
  GenerationJob,
  GeneratedArtifact,
  PromptTemplate,
  SavedSkillRecipe,
  StudioSettings,
} from "@/lib/types/studio";
import { SpendRecord } from "@/lib/cost/budget";
import { DEFAULT_PROMPT_TEMPLATES, DEFAULT_SAVED_SKILLS } from "@/lib/catalog/presets";

export interface StudioDatabase {
  priorSpend?: { day:string; usd:number };
  projects: CreativeProject[];
  conversations: ConversationThread[];
  artifacts: GeneratedArtifact[];
  jobs: GenerationJob[];
  prompts: PromptTemplate[];
  skills: SavedSkillRecipe[];
  spendLedger: SpendRecord[];
  settings: StudioSettings;
}

const DEFAULT_SETTINGS: StudioSettings = {
  theme: "dark",
  providerMode: "local",
  ollamaModel: "qwen2.5:3b",
  defaultModelId: "fal-agent/auto",
  defaultAspectRatio: "16:9",
  autoApproveUnderUsd: 0.25,
  maxSessionSpendUsd: 10,
  requireApprovalForExpensive: true,
  reduceMotion: false,
};

function createInitialDatabase(): StudioDatabase {
  const now = new Date().toISOString();
  const defaultProject: CreativeProject = {
    id: "proj-default",
    name: "GoStudio Launch Workspace",
    description: "Default creative workspace for image, video, audio, and 3D explorations.",
    accentColor: "#6366f1",
    createdAt: now,
    updatedAt: now,
  };

  const welcomeConversation: ConversationThread = {
    id: "conv-welcome",
    projectId: defaultProject.id,
    title: "Welcome to GoStudio Creative AI",
    preferredModelId: "fal-agent/auto",
    modality: "auto",
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: "msg-welcome",
        role: "assistant",
        content:
          "Welcome to **GoStudio Creative AI**.\n\nChoose **Local / Free Mode** (Ollama + client canvas tools at INR 0) for zero-cost creative planning, prompt engineering, image adjustments, and video frame capture, or switch to **fal Agent SDK Mode** (`@fal-ai/client`) for cloud images and edits. Cloud video, audio and 3D are Version 2.",
        createdAt: now,
        status: "completed",
        modelUsed: "fal-agent/auto",
      },
    ],
  };

  return {
    projects: [defaultProject],
    conversations: [welcomeConversation],
    artifacts: [],
    jobs: [],
    prompts: DEFAULT_PROMPT_TEMPLATES,
    skills: DEFAULT_SAVED_SKILLS,
    spendLedger: [],
    settings: DEFAULT_SETTINGS,
  };
}

let writeQueue: Promise<void> = Promise.resolve();

function getDbFilePath(): string {
  return path.join(getDataDir(), "studio-db.json");
}

export async function readStudioDb(): Promise<StudioDatabase> {
  const dbPath = getDbFilePath();
  try {
    const raw = await fs.readFile(dbPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<StudioDatabase>;
    const fallback = createInitialDatabase();
    return {
      projects: parsed.projects?.length ? parsed.projects : fallback.projects,
      conversations: parsed.conversations?.length ? parsed.conversations : fallback.conversations,
      artifacts: parsed.artifacts ?? [],
      jobs: parsed.jobs ?? [],
      prompts: parsed.prompts?.length ? parsed.prompts : fallback.prompts,
      skills: parsed.skills ?? fallback.skills,
      priorSpend:parsed.priorSpend,
      spendLedger: parsed.spendLedger ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const initial = createInitialDatabase();
    await fs.mkdir(path.dirname(dbPath),{recursive:true});
    const seed=dbPath+".seed-"+crypto.randomUUID();
    await fs.writeFile(seed,JSON.stringify(initial),"utf8");
    try {await fs.link(seed,dbPath);}
    catch(cause){
      if((cause as NodeJS.ErrnoException).code!=="EEXIST")throw cause;
      return readStudioDb();
    }finally{await fs.unlink(seed);}
    return initial;
  }
}

export async function writeStudioDb(db: StudioDatabase): Promise<void> {
  const dbPath = getDbFilePath();
  const dir = path.dirname(dbPath);

  writeQueue = writeQueue.catch(() => {}).then(async () => {
    await fs.mkdir(dir, { recursive: true });
    const tmpPath = `${dbPath}.tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), "utf8");
    await fs.rename(tmpPath, dbPath);
  });

  return writeQueue;
}

const store = globalThis as typeof globalThis & { studioMutations?: Promise<void> };

export async function updateStudioDb(
  mutator: (db: StudioDatabase) => StudioDatabase | void
): Promise<StudioDatabase> {
  const pending = (store.studioMutations ?? Promise.resolve()).then(async () => {
    const current = await readStudioDb();
    const next = mutator(current) ?? current;
    await writeStudioDb(next);
    return next;
  });
  store.studioMutations = pending.then(() => {}, () => {});
  return pending;
}
