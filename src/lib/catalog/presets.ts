import { PromptTemplate, SavedSkillRecipe } from "@/lib/types/studio";

export const DEFAULT_PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: "pt-product-hero",
    title: "Studio Product Hero Shot",
    category: "image",
    prompt:
      "Minimalist matte ceramic espresso cup on warm travertine stone, soft architectural morning sunlight, shallow depth of field, editorial commercial photography, 85mm lens",
    recommendedModelId: "openai/gpt-image-2",
    tags: ["product", "editorial", "lighting"],
  },
  {
    id: "pt-cyberpunk-reel",
    title: "Version 2 - Cinematic Rainy Alley Push-In",
    category: "video",
    prompt:
      "Slow dolly push-in through a rain-slicked neon alleyway at midnight, volumetric mist, glowing holographic signage reflecting on wet asphalt, anamorphic lens flare, 24fps",
    recommendedModelId: "fal-ai/kling-video/v2/master/text-to-video",
    tags: ["video", "cinematic", "camera-motion"],
  },
  {
    id: "pt-bg-cutout",
    title: "E-Commerce Clean Cutout",
    category: "edit",
    prompt:
      "Remove the background cleanly from the attached product photo while preserving delicate edge highlights and natural drop-shadow separation.",
    recommendedModelId: "google/nano-banana-2.1/edit",
    tags: ["edit", "background-removal", "ecommerce"],
  },
  {
    id: "pt-style-transfer",
    title: "Architectural Risograph Poster",
    category: "edit",
    prompt:
      "Restyle the attached image as a 3-color Swiss brutalist risograph print on textured cotton paper, bold cobalt blue and vermilion ink grain, crisp geometric typography",
    recommendedModelId: "openai/gpt-image-2/edit",
    tags: ["style-transfer", "poster", "print"],
  },
  {
    id: "pt-ambient-score",
    title: "Version 2 - Warm Analog Synth Bed",
    category: "audio",
    prompt:
      "Warm analog Juno synthesizer ambient score, gentle tape saturation, 92 BPM, evolving airy pads suitable for a product launch reel",
    recommendedModelId: "fal-ai/stable-audio",
    tags: ["audio", "synth", "soundtrack"],
  },
  {
    id: "pt-3d-turntable",
    title: "Version 2 - Single-Image 3D Product Mesh",
    category: "3d",
    prompt:
      "Convert the attached isolated product image into a textured 3D mesh suitable for interactive turntable inspection.",
    recommendedModelId: "fal-ai/triposr",
    tags: ["3d", "mesh", "product"],
  },
];

export const DEFAULT_SAVED_SKILLS: SavedSkillRecipe[] = [
  {
    id: "skill-product-to-video",
    name: "Version 2 - Product Shot -> Launch Reel",
    slug: "product-to-launch-reel",
    description:
      "Generates a clean studio product hero image, asks for aspect ratio confirmation if needed, and animates a 5-second camera orbit clip.",
    category: "workflow",
    promptTemplate:
      "Create a studio hero product photograph of {{subject}}, then animate it into a smooth 5-second orbital showcase video.",
    steps: [
      "Compose studio hero shot with FLUX",
      "Confirm aspect ratio & budget approval",
      "Animate 5s orbit via Kling/Veo",
    ],
    defaultModelId: "fal-agent/auto",
    estimatedUsd: 0.39,
  },
  {
    id: "skill-ecommerce-pack",
    name: "Product Background Cleanup",
    slug: "clean-cutout-upscale",
    description:
      "Removes the background from an uploaded product image and requests sharper edges in one image edit.",
    category: "edit",
    promptTemplate:
      "Remove the background from my attached image and upscale the resulting subject to crisp high resolution for storefront use.",
    steps: [
      "Isolate the foreground",
      "Request crisp subject detail",
      "Return before/after comparison",
    ],
    defaultModelId: "fal-agent/auto",
    estimatedUsd: 0.30,
  },
  {
    id: "skill-social-storyboard",
    name: "3-Frame Ad Storyboard",
    slug: "three-frame-ad-storyboard",
    description:
      "Plans 3 cohesive keyframe visuals (hook, hero, CTA) for a social campaign and prepares image-to-video motion prompts.",
    category: "image",
    promptTemplate:
      "Design a cohesive 3-frame advertising storyboard (hook, product hero, closing callout) for {{subject}} with consistent lighting and palette.",
    steps: [
      "Plan 3 cohesive scene prompts",
      "Generate 3 matched frames",
      "Suggest motion transitions",
    ],
    defaultModelId: "fal-ai/flux/dev",
    estimatedUsd: 0.075,
  },
  {
    id: "skill-style-remix",
    name: "Editorial Style Transfer",
    slug: "editorial-style-transfer",
    description:
      "Transfers a chosen visual aesthetic onto a reference image or URL while keeping the original subject geometry intact.",
    category: "image",
    promptTemplate:
      "Transform the attached reference into an editorial cinema still inspired by {{subject}}, preserving subject proportions.",
    steps: [
      "Analyze reference composition",
      "Apply stylistic lighting and palette",
      "Provide before/after diff slider",
    ],
    defaultModelId: "google/nano-banana-2.1/edit",
    estimatedUsd: 0.30,
  },
];
