# GoStudio Creative AI — One-Page Write-Up

**Assignment:** Product Engineering Intern — GoStudio.ai
**Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS, Official fal Agent SDK (`@fal-ai/client@1.11.0-alpha.4`)

---

## Version 1 (Shipped Live) vs Version 2 (Next)

### Version 1 — Shipped Working End-to-End
1. **Conversational AI Creative Agent:** Streaming chat interface powered by `fal.agent.stream()` with multi-turn `conversation` continuity.
2. **Rich Multimodal Output & Live Progress:** Live phase/tool activity cards, image cards, interactive `<video>` / `<audio>` players, 3D cards, fullscreen lightbox, and local downloads.
3. **Media Attachments & Reference URLs:** Drag-and-drop uploads (MIME, size, and magic-byte validated; uploaded via `fal.storage.upload()`) and SSRF-protected `https://` reference URLs.
4. **Interactive Clarifications & Approvals:** OpenUI-style interactive cards for `pending_inputs` questions and cost approvals (`agent.responses.answer()` + `agent.responses.stream()`), plus active cancellation (`agent.responses.cancel()`).
5. **Model Selection, Saved Skills & Creative Studios:** Auto-routing or manual model picking, one-click saved skills, Image Studio (with Before/After comparison slider), Video Studio (with frame extraction), Media Library, Projects, Queue, Analytics, Settings, and 4 responsive themes.

### Version 2 — Prioritized Next
1. **User Login & Cloud Postgres Sync:** Lets creators sync conversations, assets, and spend history securely across devices and teams.
2. **Server-Side Multi-Track Video Timeline & FFmpeg Export:** Enables frame-accurate clip stitching, audio mixing, and single-file MP4 rendering.
3. **Organization Billing, Stripe Checkout & Team Quotas:** Adds shared credit pools, role-based spending caps, and automated invoicing.
4. **Custom Brand Kits & LoRA Fine-Tuning:** Locks consistent characters, product geometry, and brand typography across campaigns.

---

## User Problems Focused On

- **Blank-Page Paralysis & Fragmented Tools:** Creators normally switch between separate image generators, video generators, background removers, and upscalers. Combining a natural-language `fal.agent` thread with focused Image/Video studios and one-click Saved Skills lets first-time users get results immediately.
- **Opaque Progress & Silent Failures:** Generation jobs take seconds to minutes. Streaming `fal.phase` and `fal.activities` snapshots live, supporting `Stop` cancellation (`responses.cancel`), and preserving attachments on `Retry` keeps users in control.
- **Surprise Costs & Security Exposure:** Unbounded video generations and unvalidated URLs/uploads create financial and SSRF risks. Pre-execution cost gates, session caps, server-side `FAL_KEY` isolation, and magic-byte upload checks enforce safety by default.

## Key Features Chosen, Trade-Offs & What I Learned

- **Prioritizing the Core Agent Loop + Guardrails:** Getting `prompt -> fal.agent.stream() -> pending_inputs/artifacts -> preview/download` solid came first, followed by high-impact creative controls (attachment refinement via `fal.input_artifact`, Before/After diffing, saved skills, and cost gates). Multi-user auth and server-side video rendering were consciously cut for V2.
- **Technical Discovery (`@fal-ai/client` Alpha):** Inspecting the actual `.d.ts` files inside `node_modules/@fal-ai/client` showed that `1.11.0` lacked the `agent` namespace while `1.11.0-alpha.4` exposed the complete `AgentClient` surface (`agent.stream`, `responses.answer`, `skills`, `models`, `conversations`). Pinning `1.11.0-alpha.4` ensured genuine SDK compliance.
- **Zero-Cost Dual-Provider Architecture (INR 0):** Added **Local / Free Mode** powered by local **Ollama** (`qwen2.5:3b` / `qwen3:4b`) and browser HTML5 canvas/video processing alongside the mandatory **fal Agent SDK Mode** (`@fal-ai/client@1.11.0-alpha.4`), plus a 6-state non-spending auth verifier (`GET /api/fal/auth-status`) that cleanly diagnoses missing `AGENT` preset permissions.
- **Minimal Studio Redesign:** Replaced cluttered borders and header budget badges with a collapsible grouped sidebar, Focus Mode, centered editorial chat with Markdown rendering, floating composer with progressive-disclosure options, and canvas-first Image & Video studios.
