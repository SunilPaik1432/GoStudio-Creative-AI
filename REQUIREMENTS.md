# GoStudio Creative AI — Requirements Specification

**Source Authority:**
1. **Primary Authoritative Source:** [Product Engineering Assignment — GoStudio.ai (Notion)](https://app.notion.com/p/Product-Engineering-Intern-Assignment-GoStudio-ai-42cdad62b1bd81bd81f6c02cbe90cfba) — retrieved verbatim on 2026-12-15.
2. **Secondary Engineering Brief:** GoStudio Creative AI Full-Stack Studio Specification (Phases 1–9).

> Where any ambiguity exists between optional studio enhancements and the official GoStudio.ai assignment, the **official assignment requirements take absolute precedence**.

---

## 1. Official GoStudio.ai Assignment Requirements (Authoritative)

### 1.1 Mandatory Core Requirements (Version 1 — Must Ship Working End-to-End)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| `REQ-CORE-01` | **Conversational AI Creative Agent:** Chat web app where a user describes a creative goal in natural language, and the agent responds conversationally (like ChatGPT / `pollo.ai/agent` / `fal.ai/agent`). | Mandatory | Official Assignment |
| `REQ-CORE-02` | **Official fal Agent SDK Integration:** Built with JavaScript/TypeScript using the official `@fal-ai/client` (`fal.agent`) SDK — not substituted with raw direct-only model calls for the agent loop. | Mandatory | Official Assignment |
| `REQ-CORE-03` | **Streaming Agent Replies:** Chat thread shows agent replies, reasoning/phase updates, and plans as they arrive via `agent.stream()` / `agent.responses.stream()`. | Mandatory | Official Assignment |
| `REQ-CORE-04` | **Image & Video Creation and Editing:** Supports text-to-image, image editing, text-to-video, image-to-video, and video editing through the agent. | Mandatory | Official Assignment |
| `REQ-CORE-05` | **Media Cards, Player & Live Progress:** Images displayed as rich cards, videos in an interactive video player, and running tasks as live progress cards (`activities` / `phase` / `status`). | Mandatory | Official Assignment |
| `REQ-CORE-06` | **Media Attachments & Reference URLs:** Users can upload/attach their own photos/videos or supply reference URLs for the agent to reference or edit. | Mandatory | Official Assignment |
| `REQ-CORE-07` | **Conversation History & Persistence:** Users can list, reopen, continue, and start new conversations and revisit past generations. | Mandatory | Official Assignment |
| `REQ-CORE-08` | **Questions, Approvals & Recovery:** Agent asks clarifying questions or requests human approval when needed (`pending_inputs` + `agent.responses.answer()`), and fails gracefully with recovery/retry. | Mandatory | Official Assignment |
| `REQ-CORE-09` | **Graceful Configuration & First-Time UX:** First-time user understands the app immediately; when `FAL_KEY` is unconfigured, the app remains navigable with clear setup guidance and safe simulation/preview notices (never fabricating live generation claims). | Mandatory | Official Assignment + Brief |
| `REQ-CORE-10` | **Download & Preview:** Users can inspect generated media in high resolution and download outputs locally. | Mandatory | Official Assignment |

### 1.2 Official Feature Ideas Included in Version 1 (High User-Value Selections)

| ID | Requirement | Decision | Rationale |
|---|---|---|---|
| `REQ-V1-01` | **Model Selection for Image & Video:** Allow users to auto-route via fal Agent or pick preferred models (FLUX, Kling, Veo, MiniMax, Seedance, etc.) with guidance. | **Included in V1** | Gives creators deterministic control alongside agent autonomy. |
| `REQ-V1-02` | **Saved Skills (One-Click Recipes):** Reusable creative recipes (`agent.skills` + studio recipes) executable in one click. | **Included in V1** | Accelerates first-time users and showcases product judgment. |
| `REQ-V1-03` | **Interactive Question/Approval Forms (OpenUI-inspired):** Structured interactive cards for `pending_inputs` questions, parameter choices, and expensive-op approvals. | **Included in V1** | Makes clarifying questions and budget approvals seamless. |
| `REQ-V1-04` | **Audio & 3D Generation Support:** Agent routing and preview cards for audio/3D outputs when requested. | **Included in V1 (Studio + Agent)** | Supported natively by fal Agent ecosystem. |

### 1.3 Official Version 2 Roadmap (Explicitly Scoped Next, Not Fake-Implemented)

| ID | Requirement | Status | User Value (1-line) |
|---|---|---|---|
| `REQ-V2-01` | **Multi-User Authentication & Cloud Sync (User Login)** | Deferred to V2 | Lets creators sync conversations, credits, and assets across devices with team workspaces. |
| `REQ-V2-02` | **Collaborative Multi-Track Timeline Editor & Export** | Deferred to V2 (Basic Timeline in V1) | Enables frame-accurate multi-clip NLE stitching and server-side FFmpeg/render export. |
| `REQ-V2-03` | **Team Billing, Stripe Checkout & Organization Quotas** | Deferred to V2 | Enables shared team credit pools, role-based spending limits, and invoicing. |
| `REQ-V2-04` | **Custom Fine-Tuned LoRA & Brand Kit Training** | Deferred to V2 | Lets brands lock consistent characters, typography, and product geometry across campaigns. |

### 1.4 Official Submission Deliverables

| ID | Deliverable | Required? | Implementation Path |
|---|---|---|---|
| `REQ-DEL-01` | Public Git repository with setup steps, env vars (`FAL_KEY`), and run instructions | Required | `README.md`, `.env.example` |
| `REQ-DEL-02` | Explicit Version 1 and Version 2 lists at top of `README.md` and in one-page write-up | Required | `README.md`, `WRITEUP.md` |
| `REQ-DEL-03` | One-page write-up (user problems, features chosen & why, V2 trade-offs, learnings) | Required | `WRITEUP.md` |
| `REQ-DEL-04` | Working end-to-end core flow (`prompt -> agent -> image/video`) | Required | `src/app/`, `src/app/api/agent/*` |

---

## 2. Extended Creative Studio, Security, QA & Documentation Requirements

### 2.1 Creative Workspace Modules (`REQ-STUDIO`)

| ID | Requirement | Priority |
|---|---|---|
| `REQ-STUDIO-01` | Dedicated **AI Chat Studio** (default entry), **Image Studio**, and **Video Studio** views | High |
| `REQ-STUDIO-02` | **Project Management** (organize conversations and generated assets by project) | High |
| `REQ-STUDIO-03` | **Media Library** & **Generation History** with filtering, search, preview, and download | High |
| `REQ-STUDIO-04` | **Prompt Library** & **Saved Workflows / Skills** | High |
| `REQ-STUDIO-05` | **Before/After Image Comparison Slider** for image editing / upscaling / background removal | High |
| `REQ-STUDIO-06` | **Generation Queue**, **Settings**, and **Usage Analytics** dashboard | High |

### 2.2 Advanced Studio Capabilities (`REQ-ADV`)

| ID | Requirement | Priority |
|---|---|---|
| `REQ-ADV-01` | Image operations via fal Agent / fal endpoints: background removal, upscaling, inpainting/outpainting, object removal, style transfer | Optional / Phase 5 |
| `REQ-ADV-02` | Video operations: video trimming parameters, frame extraction (client canvas capture), video extension, multi-clip storyboard timeline preview | Optional / Phase 5 |
| `REQ-ADV-03` | Audio & 3D asset generation cards & players | Optional / Phase 5 |
| `REQ-ADV-04` | Smart model routing & human approval gate for expensive operations | High |

### 2.3 UI/UX & Accessibility (`REQ-UI`)

| ID | Requirement | Priority |
|---|---|---|
| `REQ-UI-01` | Four cohesive themes: **Premium Light**, **Midnight Dark**, **Aurora**, **Cyber Neon** | High |
| `REQ-UI-02` | Glassmorphism surfaces, subtle 3D depth/tilt, smooth Framer Motion transitions honoring `prefers-reduced-motion` | High |
| `REQ-UI-03` | Drag-and-drop file upload, fullscreen media lightbox, Command Palette (`Ctrl/Cmd + K`), keyboard shortcuts | High |
| `REQ-UI-04` | Mobile responsiveness (`375px`+) and WCAG keyboard/focus/ARIA accessibility | High |

### 2.4 Security & Cost Control (`REQ-SEC`)

| ID | Requirement | Priority |
|---|---|---|
| `REQ-SEC-01` | Server-side `FAL_KEY` isolation (never shipped to client bundle or logged) | Mandatory |
| `REQ-SEC-02` | Zod schema validation on all API routes & environment validation | Mandatory |
| `REQ-SEC-03` | File upload MIME/extension/magic-byte & size validation | Mandatory |
| `REQ-SEC-04` | SSRF protection on user-supplied reference URLs (protocol allowlist, private IP/CIDR/localhost blocking) | Mandatory |
| `REQ-SEC-05` | API timeouts, sliding-window rate limiting, bounded retries | Mandatory |
| `REQ-SEC-06` | Pre-execution cost estimation, session/daily spending caps, and human approval gate above threshold | Mandatory |
| `REQ-SEC-07` | Secret scanning script and dependency auditing (`npm audit`) | Mandatory |

### 2.5 Testing & Documentation (`REQ-QA`, `REQ-DOC`)

| ID | Requirement | Priority |
|---|---|---|
| `REQ-QA-01` | Unit, integration, agent tool selection, API validation, security, error recovery, and conversation context tests (Vitest, mocked vs live clearly separated) | Mandatory |
| `REQ-QA-02` | Playwright end-to-end and responsive UI tests + real screenshots | Mandatory |
| `REQ-QA-03` | TypeScript `tsc --noEmit` and Next.js production `next build` clean pass | Mandatory |
| `REQ-DOC-01` | Full documentation suite: `README.md`, `WRITEUP.md`, `REQUIREMENTS.md`, `REQUIREMENTS_VERIFICATION.md`, `ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `TEST_REPORT.md`, `SECURITY.md`, `MODEL_CATALOG.md`, `COST_ANALYSIS.md`, `DEPLOYMENT.md`, `DEMO_GUIDE.md`, `CHANGELOG.md`, `Dockerfile`, `compose.yaml`, `.github/workflows/ci.yml` | Mandatory |
| `REQ-LOCAL-01` | Zero-cost Local / Free Mode (Ollama LLM + HTML5 Canvas image/video tools at INR 0) cleanly separated from mandatory fal Agent SDK Mode | High |
| `REQ-AUTH-01` | Non-spending 6-state auth verification (`unconfigured`, `configured_unverified`, `verified`, `permission_denied`, `provider_unavailable`, `local_ready`) | Mandatory |
