import { z } from "zod";

export const mediaModels = [
  {id:"fal-ai/flux/schnell",name:"FLUX Schnell",type:"image",source:"none",output:"images"},
  {id:"fal-ai/wan/v2.2-5b/text-to-video",name:"Wan · Text to video",type:"video",source:"none",output:"video"},
  {id:"fal-ai/wan/v2.2-5b/image-to-video",name:"Wan · Animate image",type:"video",source:"image",output:"video"},
  {id:"fal-ai/kling-video/o1/video-to-video/edit",name:"Kling O1 · Edit video",type:"video",source:"video",output:"video"},
  {id:"fal-ai/stable-audio",name:"Stable Audio · Music",type:"audio",source:"none",output:"audio_file"},
  {id:"fal-ai/kokoro/american-english",name:"Kokoro · Narration",type:"audio",source:"none",output:"audio"},
  {id:"fal-ai/elevenlabs/sound-effects/v2",name:"ElevenLabs · Sound effects",type:"audio",source:"none",output:"audio"},
  {id:"fal-ai/trellis",name:"TRELLIS · Image to mesh",type:"3d",source:"image",output:"model_mesh"},
] as const;
export type MediaModel = typeof mediaModels[number];
export type Capability = MediaModel & {reason:string; estimate:number};
export const requestSchema = z.object({
  requestId:z.string().uuid(), projectId:z.string().min(1).max(150), modelId:z.string().max(160),
  prompt:z.string().trim().min(1).max(1500), source:z.string().max(2048).default(""),
  estimate:z.number().positive(), approved:z.literal(true),
});
export function mediaInput(model:MediaModel,prompt:string,url?:string){
  if((model.source!=="none")!==Boolean(url)) throw new Error("Source does not match the selected model.");
  if(model.type==="3d")return {image_url:url};
  if(model.source==="video")return {prompt,video_url:url};
  if(model.source==="image")return {prompt,image_url:url};
  if(model.id.includes("sound-effects"))return {text:prompt};
  if(model.type==="image")return {prompt,num_images:1};
  return {prompt};
}
