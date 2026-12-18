# Go Studio release matrix

Use the suffixes below with REQ- in [the original requirements](REQUIREMENTS.md). OFFLINE VERIFIED means local or simulated coverage of the indicated behavior. IMPLEMENTED means code or documentation exists without full exercise. PROVIDER BLOCKED means live evidence requires authorization. INCOMPLETE includes partial delivery. LIVE VERIFIED applies only to public catalog discovery. [Test evidence](TEST_REPORT.md).

| Requirement | Status | Scope and gaps |
|---|---|---|
| CORE-01 | OFFLINE VERIFIED | Chat and local planning flow. No live inference. |
| CORE-02 | OFFLINE VERIFIED | Official fal agent.responses create and stream with simulated transport. Direct fal.subscribe is separately labeled. |
| CORE-03 | OFFLINE VERIFIED | Streamed text, tool activity, progress events. Real timing unknown. |
| CORE-04 | INCOMPLETE | Image creation and contextual edits integrated. Explicit video creation and reference edits use optional queue adapters. Agent video routing unqualified. |
| CORE-05 | IMPLEMENTED | Media cards, playback and progress. Queue transitions mocked. |
| CORE-06 | OFFLINE VERIFIED | Image/video upload validation and HTTPS references. Provider ingestion unverified. |
| CORE-07 | IMPLEMENTED | Persistent conversation CRUD, reopen and follow-up. Full restart continuity pending. |
| CORE-08 | OFFLINE VERIFIED | Questions, approval continuation, cancellation and saved response recovery mocked. |
| CORE-09 | OFFLINE VERIFIED | Guided Home and unavailable service states. |
| CORE-10 | IMPLEMENTED | Lightbox and downloads depend on source availability and CORS. |
| V1-01 | IMPLEMENTED | Image preferences and separate video selection. Agent preferences cannot pin endpoints. |
| V1-02 | OFFLINE VERIFIED | Local recipes and mocked remote skill management. |
| V1-03 | OFFLINE VERIFIED | OpenUI React forms for supported choices, text and approval. |
| V1-04 | INCOMPLETE | Audio and mesh queue adapters and previews exist. No dedicated Agent routing. |
| V2-01 through V2-04 | INCOMPLETE | Individual cloud accounts, collaborative timeline, team billing and LoRA training deferred. |
| DEL-01 | INCOMPLETE | Setup documented. Public release outside scope. |
| DEL-02, DEL-03 | IMPLEMENTED | README priorities and one-page WRITEUP. |
| DEL-04 | PROVIDER BLOCKED | Real prompt to output, edit and recovery require approved spend and permission. |
| STUDIO-01 | INCOMPLETE | Chat, Image and Video workspaces available. Home opens first. |
| STUDIO-02 through STUDIO-06 | IMPLEMENTED | Projects, searchable gallery/history, prompt library, workflows, comparison slider, queue, settings and usage. |
| ADV-01 | INCOMPLETE | Local keying, healing and resampling. Prompt edits lack guaranteed segmentation or mask-aware expansion. |
| ADV-02 | INCOMPLETE | Playback, frame extraction and optional reference edits. Trimming and extension pending. |
| ADV-03 | IMPLEMENTED | Audio controls and model-viewer. Real WebGL assets unverified. |
| ADV-04 | OFFLINE VERIFIED | Routing, estimates and approval gates tested with fixtures. |
| UI-01 | OFFLINE VERIFIED | Theme switching in browser suite. |
| UI-02, UI-03 | IMPLEMENTED | Motion, drag/drop, fullscreen, shortcuts and palette. |
| UI-04 | INCOMPLETE | Responsive checks pass. Focus and ARIA support present. WCAG audit pending. |
| SEC-01 | IMPLEMENTED | Server-side credentials. Scan is no proof against all leaks. |
| SEC-02 | INCOMPLETE | Input and environment checks present. Universal Zod coverage unconfirmed. |
| SEC-03 | OFFLINE VERIFIED | Extension, MIME, size and signature gates. |
| SEC-04 | OFFLINE VERIFIED | HTTPS host filtering. No arbitrary URL proxy or DNS pinning guarantee. |
| SEC-05 | IMPLEMENTED | Process-local throttling, timeouts and bounded recovery. No distributed enforcement. |
| SEC-06 | OFFLINE VERIFIED | Session and UTC day estimated limits, holds and approvals. Provider overages possible. |
| SEC-07 | OFFLINE VERIFIED | Repository scanner and production dependency audit passed. |
| QA-01 through QA-03 | OFFLINE VERIFIED | Vitest, Playwright screenshots, typecheck and build. |
| DOC-01 | IMPLEMENTED | Release docs linked in README. |
| LOCAL-01 | OFFLINE VERIFIED | Local fallback and canvas flow. Running Ollama inference unverified. |
| AUTH-01 | INCOMPLETE | Five provider states plus independent local readiness. No live permission check this run. |

## Live Deployment and Demo

- Live application: https://gostudio-creative-ai.onrender.com
- Demo video: https://drive.google.com/file/d/1wzi4T5H_LSNnpUND8pyoX1kabzrLMeJH/view?usp=drivesdk
- Product write-up: [WRITEUP.md](WRITEUP.md)

### Latest Verification - 18 December 2026

- Render deployment successful.
- Live image generation and editing demonstrated.
- Image upload, download and creative workspace demonstrated.
- 74 automated tests passed.
- Official fal Agent SDK integration tested offline.
- Live Agent-specific execution and recovery remain unverified.
- Optional multimodal generation requires provider authorization.
- Reviewer credentials are shared privately.
