# GoStudio Creative AI — Model Catalog & Hardware Compatibility

## 1. Local / Free Mode Models (Verified on Target Hardware)

**Host Hardware Verified:** Intel Core i7-10870H (8C/16T), NVIDIA GeForce GTX 1650 (4,096 MiB VRAM), 16,219 MB RAM (~3.5 GB free), 10.41 GB free on `C:\`, 91.87 GB free on `D:\`.

| Model / Engine | Size | Mode | Capabilities | Cost |
|---|---|---|---|---|
| `ollama/qwen2.5:3b` | 1.9 GB | Local / Free | Conversational creative planning, prompt engineering, shot lists | INR 0 |
| `ollama/qwen3:4b` | 2.5 GB | Local / Free | Deeper multi-step creative reasoning & structured workflows | INR 0 |
| Browser HTML5 Canvas / Video | Built-in | Local / Free | Image filters/adjustments, PNG export, video frame capture | INR 0 |

> **Hardware Trade-off:** Because GTX 1650 has 4 GB VRAM and host free RAM is ~3.5 GB, local FLUX/SDXL/video diffusion models (8–24 GB+) are intentionally NOT auto-downloaded. Cloud pixel synthesis is routed through fal Agent SDK Mode.

## 2. Cloud fal Agent SDK Catalog (Estimates Only)

| Model ID | Name | Provider | Modality | Est. Unit Cost (USD) |
|---|---|---|---|---|
| `fal-agent/auto` | fal Agent (Auto-Router) | fal.ai | Auto | ~$0.050 / step |
| `fal-ai/flux/schnell` | FLUX.1 Schnell | Black Forest Labs | Image | ~$0.003 / MP |
| `fal-ai/flux/dev` | FLUX.1 Dev | Black Forest Labs | Image | ~$0.025 / MP |
| `fal-ai/flux-pro/v1.1` | FLUX 1.1 Pro | Black Forest Labs | Image | ~$0.040 / MP |
| `fal-ai/birefnet` | BiRefNet | fal.ai | Image Edit | ~$0.005 / image |
| `fal-ai/clarity-upscaler` | Clarity Upscaler | fal.ai | Image Edit | ~$0.030 / upscale |
| `fal-ai/kling-video/v2/master/text-to-video` | Kling Video | Kuaishou | Video | ~$0.350 / 5s |
| `fal-ai/veo2` | Google Veo | Google DeepMind | Video | ~$0.500 / 5s |
| `fal-ai/minimax/video-01` | MiniMax Hailuo | MiniMax | Video | ~$0.200 / clip |
| `fal-ai/bytedance/seedance/v1/pro` | ByteDance Seedance | ByteDance | Video | ~$0.280 / 5s |
| `fal-ai/stable-audio` | Stable Audio | Stability AI | Audio | ~$0.020 / track |
| `fal-ai/triposr` | TripoSR 3D | Tripo / Stability | 3D | ~$0.040 / mesh |
