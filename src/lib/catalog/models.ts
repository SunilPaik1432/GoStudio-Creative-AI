import { CreativeModality } from "@/lib/types/studio";

export interface CatalogModel {
  id: string;
  name: string;
  provider: string;
  modality: Exclude<CreativeModality, "auto"> | "auto";
  capabilities: string[];
  description: string;
  estimatedUnitUsd: number;
  unitLabel: string;
  speedTier: "fast" | "balanced" | "quality";
  isAgentAuto?: boolean;
  recommendedFor: string[];
  limitations: string[];
}

export const MODEL_CATALOG: CatalogModel[] = [
  {
    id: "fal-agent/auto",
    name: "fal Agent (Auto-Router)",
    provider: "fal.ai",
    modality: "auto",
    capabilities: [
      "text-to-image",
      "image-editing",
      "text-to-video",
      "image-to-video",
      "video-editing",
      "multi-step-planning",
      "audio",
      "3d",
    ],
    description:
      "Official fal Agent orchestrator that analyzes intent, selects optimal models, writes prompts, and executes multi-step workflows.",
    estimatedUnitUsd: 0.05,
    unitLabel: "estimated per generated step (reasoning covered by fal)",
    speedTier: "balanced",
    isAgentAuto: true,
    recommendedFor: [
      "Conversational multi-step creative tasks",
      "Automatic model routing across image, video, audio, and 3D",
      "Clarifying questions & interactive approvals",
    ],
    limitations: [
      "Requires FAL_KEY with AGENT permission preset",
      "Final cost depends on the downstream model(s) selected by the agent",
    ],
  },
  {
    id: "fal-ai/flux/schnell",
    name: "FLUX.1 Schnell",
    provider: "Black Forest Labs",
    modality: "image",
    capabilities: ["text-to-image", "rapid-prototyping"],
    description: "Ultra-fast 1–4 step photorealistic & stylized text-to-image model.",
    estimatedUnitUsd: 0.003,
    unitLabel: "per megapixel (est.)",
    speedTier: "fast",
    recommendedFor: ["Rapid ideation", "Concept art thumbnails", "Low-cost iterations"],
    limitations: ["Fewer fine typography controls than FLUX Pro"],
  },
  {
    id: "fal-ai/flux/dev",
    name: "FLUX.1 Dev",
    provider: "Black Forest Labs",
    modality: "image",
    capabilities: ["text-to-image", "image-to-image", "style-transfer"],
    description: "High-detail 12B parameter open-weights diffusion model with strong prompt adherence.",
    estimatedUnitUsd: 0.025,
    unitLabel: "per megapixel (est.)",
    speedTier: "balanced",
    recommendedFor: ["Detailed product renders", "Complex scenes", "Style transfer"],
    limitations: ["Slower than Schnell (~6–12s)"],
  },
  {
    id: "fal-ai/flux-pro/v1.1",
    name: "FLUX 1.1 Pro",
    provider: "Black Forest Labs",
    modality: "image",
    capabilities: ["text-to-image", "editorial-photography", "typography"],
    description: "Flagship commercial-grade image generation with crisp typography and composition.",
    estimatedUnitUsd: 0.04,
    unitLabel: "per megapixel (est.)",
    speedTier: "quality",
    recommendedFor: ["Hero marketing banners", "Editorial photography", "Poster typography"],
    limitations: ["Higher per-image cost than Schnell/Dev"],
  },
  {
    id: "fal-ai/birefnet",
    name: "BiRefNet Background Removal",
    provider: "fal.ai",
    modality: "image",
    capabilities: ["background-removal", "segmentation"],
    description: "High-precision dichotomous image segmentation preserving fine hair and transparent edges.",
    estimatedUnitUsd: 0.005,
    unitLabel: "per image (est.)",
    speedTier: "fast",
    recommendedFor: ["E-commerce cutouts", "Transparent PNG subjects", "Compositing prep"],
    limitations: ["Requires input image attachment or URL"],
  },
  {
    id: "fal-ai/clarity-upscaler",
    name: "Clarity Upscaler",
    provider: "fal.ai",
    modality: "image",
    capabilities: ["upscale", "detail-enhancement"],
    description: "High-frequency detail reconstruction upscaler preserving faces and crisp text.",
    estimatedUnitUsd: 0.03,
    unitLabel: "per upscale (est.)",
    speedTier: "balanced",
    recommendedFor: ["2x–4x print upscaling", "Restoring low-res generations"],
    limitations: ["Requires input image; latency scales with output megapixels"],
  },
  {
    id: "fal-ai/kling-video/v2/master/text-to-video",
    name: "Kling Video",
    provider: "Kuaishou",
    modality: "video",
    capabilities: ["text-to-video", "image-to-video", "cinematic-motion"],
    description: "DiT-based cinematic video generator with strong physical motion and camera control.",
    estimatedUnitUsd: 0.35,
    unitLabel: "per 5s clip (est.)",
    speedTier: "quality",
    recommendedFor: ["Cinematic commercial clips", "Image-to-video product motion"],
    limitations: ["Higher cost & queue latency (30–90s); triggers approval gate by default"],
  },
  {
    id: "fal-ai/veo2",
    name: "Google Veo",
    provider: "Google DeepMind",
    modality: "video",
    capabilities: ["text-to-video", "image-to-video", "high-coherence"],
    description: "High-coherence video generation with realistic lighting, physics, and camera framing.",
    estimatedUnitUsd: 0.5,
    unitLabel: "per 5s clip (est.)",
    speedTier: "quality",
    recommendedFor: ["Photorealistic establishing shots", "Complex camera pans"],
    limitations: ["Expensive per-second generation; triggers approval gate"],
  },
  {
    id: "fal-ai/minimax/video-01",
    name: "MiniMax Hailuo Video",
    provider: "MiniMax",
    modality: "video",
    capabilities: ["text-to-video", "image-to-video"],
    description: "Balanced speed/quality video generation for social clips and storyboards.",
    estimatedUnitUsd: 0.2,
    unitLabel: "per clip (est.)",
    speedTier: "balanced",
    recommendedFor: ["Social reels", "Rapid video storyboarding"],
    limitations: ["Shorter clip durations"],
  },
  {
    id: "fal-ai/bytedance/seedance/v1/pro",
    name: "ByteDance Seedance",
    provider: "ByteDance",
    modality: "video",
    capabilities: ["text-to-video", "image-to-video", "physics-motion"],
    description: "Director-level camera framing and physically plausible multi-subject motion.",
    estimatedUnitUsd: 0.28,
    unitLabel: "per 5s clip (est.)",
    speedTier: "quality",
    recommendedFor: ["Dynamic action sequences", "Character motion"],
    limitations: ["Triggers approval gate above $0.25 default threshold"],
  },
  {
    id: "fal-ai/stable-audio",
    name: "Stable Audio",
    provider: "Stability AI",
    modality: "audio",
    capabilities: ["text-to-audio", "sound-effects", "music"],
    description: "Generates stereo soundtracks, ambient beds, and Foley SFX from text prompts.",
    estimatedUnitUsd: 0.02,
    unitLabel: "per track (est.)",
    speedTier: "fast",
    recommendedFor: ["Video background scores", "UI/product sound design"],
    limitations: ["Instrumental/SFX focus; not geared for full lead vocals"],
  },
  {
    id: "fal-ai/triposr",
    name: "TripoSR 3D",
    provider: "Tripo AI / Stability",
    modality: "3d",
    capabilities: ["image-to-3d", "mesh-generation"],
    description: "Single-image-to-3D textured mesh reconstruction for product and game prototypes.",
    estimatedUnitUsd: 0.04,
    unitLabel: "per 3D mesh (est.)",
    speedTier: "fast",
    recommendedFor: ["3D product turntables", "Prototype GLB/OBJ assets"],
    limitations: ["Best results require clean, isolated subject images"],
  },
];

export function getModelById(modelId: string): CatalogModel {
  return (
    MODEL_CATALOG.find((m) => m.id === modelId) ??
    MODEL_CATALOG[0]
  );
}

export function selectRecommendedModel(params: {
  prompt: string;
  requestedModality?: CreativeModality;
  hasImageAttachment?: boolean;
  hasVideoAttachment?: boolean;
}): CatalogModel {
  const lower = params.prompt.toLowerCase();

  if (params.requestedModality && params.requestedModality !== "auto") {
    const firstMatch = MODEL_CATALOG.find((m) => m.modality === params.requestedModality);
    if (firstMatch) return firstMatch;
  }

  if (lower.includes("remove background") || lower.includes("cutout") || lower.includes("transparent bg")) {
    return getModelById("fal-ai/birefnet");
  }
  if (lower.includes("upscale") || lower.includes("4k") || lower.includes("enhance resolution")) {
    return getModelById("fal-ai/clarity-upscaler");
  }
  if (lower.includes("3d") || lower.includes("mesh") || lower.includes("glb")) {
    return getModelById("fal-ai/triposr");
  }
  if (lower.includes("audio") || lower.includes("music") || lower.includes("soundtrack") || lower.includes("sfx")) {
    return getModelById("fal-ai/stable-audio");
  }
  if (
    params.hasVideoAttachment ||
    /\b(video|animate|animation|clip|motion|reel|footage|cinematic shot|trim|extend)\b/.test(lower)
  ) {
    if (lower.includes("veo")) return getModelById("fal-ai/veo2");
    if (lower.includes("seedance")) return getModelById("fal-ai/bytedance/seedance/v1/pro");
    if (lower.includes("minimax")) return getModelById("fal-ai/minimax/video-01");
    return getModelById("fal-ai/kling-video/v2/master/text-to-video");
  }
  if (params.hasImageAttachment || /\b(image|photo|poster|logo|illustration|portrait|inpaint|outpaint|edit)\b/.test(lower)) {
    if (lower.includes("fast") || lower.includes("quick") || lower.includes("draft")) {
      return getModelById("fal-ai/flux/schnell");
    }
    if (lower.includes("pro") || lower.includes("editorial") || lower.includes("typography")) {
      return getModelById("fal-ai/flux-pro/v1.1");
    }
    return getModelById("fal-ai/flux/dev");
  }

  return MODEL_CATALOG[0];
}
