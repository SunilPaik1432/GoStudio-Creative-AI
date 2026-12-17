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


export const imageIds = ["fal-ai/flux/schnell","fal-ai/flux/dev","google/nano-banana-2.1","openai/gpt-image-2","google/nano-banana-2.1/edit","openai/gpt-image-2/edit"] as const;

export const MODEL_CATALOG: CatalogModel[] = [
  {
    id: "fal-agent/auto", name: "Auto (V1 images)", provider: "fal.ai", modality: "auto",
    capabilities: ["text-to-image","image-editing"], description: "Schnell for new images, Nano Banana Edit for image inputs. Cloud video, audio and 3D are Version 2.",
    estimatedUnitUsd: 0.003, unitLabel: "estimated per draft", speedTier: "fast", isAgentAuto: true,
    recommendedFor: ["Image generation and edits"], limitations: ["Attach an image for edits"],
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
    capabilities: ["text-to-image"],
    description: "High-detail 12B parameter open-weights diffusion model with strong prompt adherence.",
    estimatedUnitUsd: 0.025,
    unitLabel: "per megapixel (est.)",
    speedTier: "balanced",
    recommendedFor: ["Detailed product renders", "Complex scenes", "Style transfer"],
    limitations: ["Slower than Schnell (~6–12s)"],
  },
  ...imageIds.slice(2).map((id): CatalogModel => ({
    id, name: (id.startsWith("google") ? "Nano Banana 2.1" : "GPT Image 2") + (id.endsWith("/edit") ? " Edit" : ""),
    provider: id.split("/")[0], modality: "image",
    capabilities: [id.endsWith("/edit") ? "image-editing" : "text-to-image"],
    description: id.endsWith("/edit") ? "Edit attached images" : "Generate from text",
    estimatedUnitUsd: 0.30, unitLabel: "planning allowance per image", speedTier: "quality",
    recommendedFor: ["Studio images"], limitations: ["Price unverified"],
  })),
  {
    id: "fal-ai/kling-video/v2/master/text-to-video",
    name: "Version 2 - Kling Video",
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
    name: "Version 2 - Google Veo",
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
    name: "Version 2 - MiniMax Hailuo Video",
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
    name: "Version 2 - ByteDance Seedance",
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
    name: "Version 2 - Stable Audio",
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
    name: "Version 2 - TripoSR 3D",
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
  if (params.hasImageAttachment) return getModelById(imageIds[4]);
  const lower = params.prompt.toLowerCase();

  if (params.requestedModality && params.requestedModality !== "auto") {
    const firstMatch = MODEL_CATALOG.find((m) => m.modality === params.requestedModality);
    if (firstMatch) return firstMatch;
  }

  if (lower.includes("remove background") || lower.includes("cutout") || lower.includes("transparent bg")) {
    return getModelById("google/nano-banana-2.1/edit");
  }
  if (lower.includes("upscale") || lower.includes("4k") || lower.includes("enhance resolution")) {
    return getModelById("google/nano-banana-2.1/edit");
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
      return getModelById("openai/gpt-image-2");
    }
    return getModelById("fal-ai/flux/dev");
  }

  return MODEL_CATALOG[0];
}
