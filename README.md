# GoStudio Creative AI

A minimal, dual-provider conversational AI creative studio built for the **GoStudio.ai Product Engineering Intern Assignment**, featuring the official **fal Agent SDK** (`@fal-ai/client@1.11.0-alpha.4`) alongside a zero-cost **Local / Free Mode** powered by local **Ollama** and client-side HTML5 canvas tools.

---

## Scope: Version 1 (Shipped) vs Version 2 (Next)

### Version 1 — What Ships Live Now
- **Dual Provider Execution Modes:**
  - **Local / Free Mode (Default, INR 0):** Streams real conversational creative planning, prompt engineering, shot breakdowns, and model routing from local **Ollama** (`qwen2.5:3b` / `qwen3:4b`, auto-detected at `127.0.0.1:11434`), paired with real client-side HTML5 canvas image adjustments/PNG export and video frame extraction. Never fabricates AI images or videos.
  - **fal Agent SDK Mode (Mandatory Assignment Integration):** Connects via `@fal-ai/client@1.11.0-alpha.4` (`fal.agent.stream()`, `agent.responses.answer()`, `agent.responses.stream()`, `agent.responses.cancel()`, `fal.storage.upload()`, `agent.models.listAgentModels()`).
- **Minimal, Spacious Creative Workspace:** Slim collapsible sidebar (`240px <-> 64px`), Focus Mode, centered editorial chat with Markdown rendering, floating composer with advanced options popover, slide-over Saved Skills panel, and `Ctrl/Cmd + K` Command Palette across 4 refined themes (`Midnight Dark`, `Premium Light`, `Aurora`, `Cyber Neon`).
- **Studios & Media Management:** Canvas-first Image Studio (zoom, pan, drag-and-drop, local canvas adjustments, Before/After slider, AI operations), Video Studio (playback speed, trim range, frame extraction, storyboard strip), Media Library (Grid/List, favorites, project filter, search), Projects, Queue, and dedicated Cost Safeguards & 6-State Auth Verification inside Settings.
- **Security & Cost Guardrails:** Server-side `FAL_KEY` isolation, 6-state auth classification (`unconfigured`, `configured_unverified`, `verified`, `permission_denied`, `provider_unavailable`, `local_ready`), SSRF protection, magic-byte upload validation, sliding-window rate limiter, spend caps, and approval gates.

### Version 2 — What Comes Next (Priority Order)
1. **User Login & Cloud Workspace Sync** — Syncs conversations, favorites, and assets across devices and teams.
2. **Server-Side Multi-Track Video Timeline & FFmpeg Export** — Frame-accurate clip stitching, audio mixing, and single-file MP4 rendering.
3. **Organization Billing & Team Credit Quotas** — Shared credit pools, Stripe checkout, and per-member spending limits.
4. **Custom Brand Kits & LoRA Fine-Tuning** — Locks consistent characters, product geometry, and brand typography across campaigns.

---

## fal `AGENT` Permission Investigation & Resolution

The fal Agent SDK (`https://fal.ai/api/agent-v2/sdk`) requires an API key carrying **`AGENT` preset permissions** (`"This API key requires the AGENT preset permissions"`). Because `fal Agent` is in Early Access and the current `fal.ai/dashboard/keys` preset list only shows `API`, `Deploy`, `Read-only`, `Billing`, `Compute`, `Serverless`, `Full access`, and `Custom` on accounts without Agent Early Access enabled:
1. Sign in at `https://fal.ai/agent` first to activate Agent Early Access, then re-check `https://fal.ai/dashboard/keys`.
2. If the `AGENT` preset is still unavailable, contact `support@fal.ai` / apply at `https://fal.ai/agent-access/claim`, or email `careers@email.gostudio.ai` regarding assignment access.
3. Meanwhile, **Local / Free Mode** runs completely at **INR 0** without touching paid fal APIs.

---

## Setup & Environment Variables

```bash
npm install
cp .env.example .env.local
# Optional for live cloud generation: set FAL_KEY (with AGENT preset) in .env.local
# Optional for free local LLM mode: start Ollama (`ollama serve`) with qwen2.5:3b or qwen3:4b
npm run dev
# Open http://localhost:3000
```

| Variable | Required | Default | Description |
|---|---|---|---|
| `FAL_KEY` | For live fal Agent mode | *(unset)* | Server-side fal.ai key with `AGENT` preset. Never exposed to browser. |
| `GOSTUDIO_DISABLE_PAID_GENERATION` | No | `true` in `.env.example` | Hard server kill-switch keeping paid fal runs disabled (`INR 0`) while allowing zero-cost key verification. |
| `OLLAMA_BASE_URL` | No | `http://127.0.0.1:11434` | Local Ollama endpoint for Local / Free Mode. |
| `GOSTUDIO_MAX_SESSION_SPEND_USD` | No | `10.00` | Session spending cap for cloud runs. |
| `GOSTUDIO_APPROVAL_THRESHOLD_USD` | No | `0.25` | Estimated cost threshold prompting explicit user approval. |
| `GOSTUDIO_MAX_GENERATIONS_PER_MINUTE` | No | `12` | Sliding-window rate limit per client. |
| `GOSTUDIO_REQUEST_TIMEOUT_MS` | No | `60000` | Request stream timeout. |
| `GOSTUDIO_DATA_DIR` | No | `.data` | Local atomic JSON & upload storage directory. |

## Docker & Automated Container Verification

- **`.dockerignore`:** Excludes `.env`, `.env.*`, `.data/`, `node_modules/`, `.next/`, `.git/`, `docs/`, `test-results/`, `playwright-report/`, and build artifacts from the build context.
- **`Dockerfile` (`node:22-alpine`):** Prunes to production dependencies (`npm ci --omit=dev`), sets `GOSTUDIO_DISABLE_PAID_GENERATION=true`, configures `OLLAMA_BASE_URL=http://host.docker.internal:11434`, runs as non-root `nextjs:nodejs` (UID/GID `1001`) with writable `/app/.data`, and defines a `/api/health` `HEALTHCHECK`.
- **`compose.yaml`:** Starts without requiring `FAL_KEY`, persists `.data/` via `gostudio_data:/app/.data`, keeps `GOSTUDIO_DISABLE_PAID_GENERATION=true`, and maps `host.docker.internal:host-gateway` so containers reach host Ollama cleanly.
- **`.github/workflows/docker.yml`:** Builds the image on Ubuntu, validates `docker compose config`, verifies non-root `nextjs` execution and image hygiene, boots the container without `FAL_KEY`, checks `/api/health`, `/api/studio`, `/api/fal/auth-status`, paid-generation blocking (`paid_generation_disabled`), writable `/app/.data/studio-db.json`, Ollama DNS/env wiring, prints logs, and tears down cleanly.

## Verification Commands

```bash
npm run typecheck
npm run lint
npm run test
npm run secret-scan
npm run smoke:fal      # Dry-run by default (0 credits spent)
npm audit --omit=dev
npm run build
npm run test:e2e
```
