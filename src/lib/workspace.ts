import { z } from "zod";
import type { GeneratedArtifact } from "./types/studio";

const ids = z.array(z.string().max(180)).max(1000);
export const workspaceSchema = z.object({
  colors: z.string().max(250), fonts: z.string().max(250), guidelines: z.string().max(2000),
  logos: ids, mood: ids, apply: z.boolean(),
  folders: z.array(z.object({ name: z.string().trim().min(1).max(100), assets: ids })).max(100),
  recipes: z.array(z.object({ name: z.string().max(100), steps: z.string().max(6000) })).max(100),
});
export type Workspace = z.infer<typeof workspaceSchema>;
export const emptyWorkspace: Workspace = {
  colors: "", fonts: "", guidelines: "", logos: [], mood: [], apply: false, folders: [], recipes: [],
};
export function brandNotes(w: Workspace, assets: GeneratedArtifact[]) {
  return [w.colors && "Palette: " + w.colors, w.fonts && "Typography: " + w.fonts, w.guidelines,
    ...assets.filter(a => w.mood.includes(a.id)).slice(0,4).map(a => "Visual reference: " + a.title),
    ...assets.filter(a => w.logos.includes(a.id)).slice(0,2).map(a => "Logo: " + a.title)]
    .filter(Boolean).join(". ");
}

export const formats = ["1:1","16:9","9:16","4:3"] as const;
export type Format = typeof formats[number];
export const studios = {
  "Creative Director": ["Establish the hero subject and visual hierarchy","Explore a contrasting art direction","Refine the strongest composition with clean negative space"],
  "Campaign Builder": ["Awareness: bold launch key visual","Consideration: show the core benefit in use","Conversion: product hero with clear CTA space"],
  "Product Photography": ["Front hero on a seamless backdrop, 85mm softbox","Macro detail, raking light, tactile finish","Lifestyle context with realistic scale and reflections"],
  "Storyboard": ["Wide establishing shot, introduce the setting","Medium shot, same cast and wardrobe, decisive action","Close reaction shot, preserve screen direction","Wide resolution, return to opening composition"],
  "Social Media": ["Feed cover, strong first impression and readable silhouette","Carousel detail, one concise benefit","Vertical story composition, leave top and bottom UI safe zones"],
  "Prompt Lab": ["Editorial variant with soft daylight","Graphic variant with saturated complementary colours","Minimal variant with generous negative space"],
};
export function buildSteps(brief: string, steps: string, ratio: Format) {
  return steps.split("\n").map(s => s.trim()).filter(Boolean)
    .map((s,i) => brief.trim() + "\nFrame " + (i+1) + ": " + s + ". Compose for " + ratio + ". Keep subject identity consistent.");
}
export function reviewBrief(text: string, ratio: Format) {
  const tips = [];
  if (text.trim().split(/\s+/).length < 6) tips.push("Specify the subject, audience and desired action.");
  if (!/light|shadow|sun|softbox|glow/i.test(text)) tips.push("Use soft directional light to separate subject and background.");
  if (!/colou?r|palette|#[0-9a-f]{6}/i.test(text)) tips.push("Choose a restrained palette with one contrasting accent.");
  if (!/frame|composition|space|crop/i.test(text)) tips.push(ratio === "9:16" ? "Centre the subject and reserve space for mobile controls." : "Place the focus on a third and leave negative space for copy.");
  return tips;
}

export const directionFields: Record<keyof typeof studios,[string,string,string]> = {
  "Creative Director":["Audience","Emotional tone","Success criteria"],
  "Campaign Builder":["Campaign objective","Target audience","Offer and call to action"],
  "Product Photography":["Product and material","Backdrop and props","Lens and lighting"],
  "Storyboard":["Recurring character","Setting and time","Camera movement"],
  "Social Media":["Channel","Opening hook","Call to action"],
  "Prompt Lab":["Style anchor","Composition","Exclude"],
};

export function guidedBrief(studio:keyof typeof studios, brief:string, values:Record<string,string>){
  return [brief.trim(),...directionFields[studio].filter(label=>values[label]?.trim()).map(label=>label+": "+values[label].trim())].join("\n");
}
