export type ThemeMode = "light" | "dark" | "aurora" | "neon";

export type ProviderMode = "local" | "fal" | "agent";

export type FalAuthState =
  | "unconfigured"
  | "configured_unverified"
  | "verified"
  | "permission_denied"
  | "provider_unavailable";

export type StudioView =
  | "home"
  | "chat"
  | "media-lab"
  | "workspace"
  | "director"
  | "image-studio"
  | "video-studio"
  | "media-library"
  | "prompts-skills"
  | "projects"
  | "queue"
  | "settings";

export type CreativeModality = "auto" | "image" | "video" | "audio" | "3d";

export type MediaAssetType = "image" | "video" | "audio" | "3d" | "file";

export interface MediaAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: "image" | "video" | "audio";
  url: string;
  source: "upload" | "url" | "generated";
  uploadedToFal?: boolean;
}

export interface GeneratedArtifact {
  id: string;
  title: string;
  type: MediaAssetType;
  url: string;
  mimeType?: string;
  width?: number;
  height?: number;
  durationSec?: number;
  modelId?: string;
  prompt?: string;
  beforeUrl?: string;
  favorite?: boolean;
  provider?: ProviderMode;
  createdAt: string;
  conversationId: string;
  projectId: string;
  estimatedCostUsd?: number;
}

export interface AgentActivityItem {
  id: string;
  label: string;
  status: "pending" | "in_progress" | "completed" | "failed";
  detail?: string;
  modelId?: string;
}

export interface PendingQuestionOption {
  id: string;
  label: string;
  description?: string;
  value: string;
}

export interface PendingQuestionField {
  multiple?:boolean;
  allowText?:boolean;
  id: string;
  prompt: string;
  type: "choice" | "text" | "confirm" | "approval";
  required?: boolean;
  options?: PendingQuestionOption[];
  defaultValue?: string;
  estimatedCostUsd?: number;
}

export interface PendingAgentInput {
  accepted?:("approve"|"reject")[];
  inputRequestId: string;
  responseId: string;
  kind: "question" | "approval";
  title: string;
  description?: string;
  fields: PendingQuestionField[];
  status: "waiting" | "answered" | "rejected";
}

export interface ChatMessage {
  workflowStep?:string;
  workflowRejected?:boolean;
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  status?: "streaming" | "waiting_for_input" | "completed" | "error" | "unconfigured";
  providerUsed?: ProviderMode;
  falResponseId?: string;
  phase?: string;
  modelUsed?: string;
  attachments?: MediaAttachment[];
  referenceUrls?: string[];
  activities?: AgentActivityItem[];
  artifacts?: GeneratedArtifact[];
  pendingInputs?: PendingAgentInput[];
  activatedSkills?: string[];
  errorDetail?: string;
  jobId?: string;
  retryPayload?: {
    skills?: string[];
    durationSec?: number;
    aspectRatio?: "1:1" | "16:9" | "9:16" | "4:3";
    prompt: string;
    modelId: string;
    modality: CreativeModality;
    providerMode?: ProviderMode;
    attachments?: MediaAttachment[];
    referenceUrls?: string[];
    inputArtifactIds?: string[];
  };
}

export interface CreativeProject {
  workspace?: import("../workspace").Workspace;
  id: string;
  name: string;
  description: string;
  accentColor: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationThread {
  workflow?: import("../workflow").Workflow;
  id: string;
  falConversationId?: string;
  projectId: string;
  title: string;
  preferredModelId: string;
  modality: CreativeModality;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface PromptTemplate {
  id: string;
  title: string;
  category: "image" | "video" | "edit" | "audio" | "3d";
  prompt: string;
  recommendedModelId: string;
  tags: string[];
}

export interface SavedSkillRecipe {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: "image" | "video" | "workflow" | "edit";
  promptTemplate: string;
  steps: string[];
  defaultModelId: string;
  falSkillName?: string;
  estimatedUsd: number;
}

export interface GenerationJob {
  media?: { remoteId?:string; phase:string; prompt:string; source?:string };
  fingerprint?: string;
  requestId?: string;
  id: string;
  conversationId: string;
  projectId: string;
  title: string;
  modelId: string;
  modality: CreativeModality;
  providerUsed?: ProviderMode;
  status: "queued" | "running" | "waiting_for_input" | "completed" | "failed" | "cancelled";
  progressPct: number;
  estimatedUsd: number;
  createdAt: string;
  updatedAt: string;
  errorMessage?: string;
}

export interface StudioSettings {
  theme: ThemeMode;
  providerMode: ProviderMode;
  ollamaModel: string;
  defaultModelId: string;
  defaultAspectRatio: "1:1" | "16:9" | "9:16" | "4:3";
  autoApproveUnderUsd: number;
  maxSessionSpendUsd: number;
  requireApprovalForExpensive: boolean;
  reduceMotion: boolean;
}

export interface ProviderAuthSnapshot {
  falAuthState: FalAuthState;
  falMessage: string;
  localReady: boolean;
  ollamaReachable: boolean;
  ollamaModels: string[];
  checkedAt: string;
}
