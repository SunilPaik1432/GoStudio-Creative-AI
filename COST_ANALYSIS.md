# GoStudio Creative AI — Cost Analysis & Zero-Cost Architecture

## 1. Zero-Cost Local / Free Mode (INR 0)

- **Local Conversational Agent:** Streams via local **Ollama** (`qwen2.5:3b` / `qwen3:4b`) on CPU/GTX 1650 (4GB VRAM) at **INR 0**.
- **Local Image Adjustments:** HTML5 `<canvas>` brightness, contrast, saturation, grayscale, blur, zoom/pan, and PNG export execute entirely in the browser at **INR 0**.
- **Local Video Frame Capture & Playback:** HTML5 `<video>` playback speed, trim markers, and frame-to-PNG capture execute locally at **INR 0**.
- **Zero-Cost Key Verification:** `GET /api/fal/auth-status` calls read-only `fal.agent.models.listAgentModels()` and never triggers paid inference.

## 2. Cloud fal Agent SDK Mode (When Authorized)

- **Actual Provider Billing:** Per fal.ai Agent pricing docs, fal bills only completed model runs (image, video, audio, 3D). Reasoning turns, search, URL reading, and errors (HTTP 5xx) are not billed.
- **Cost Transparency & Controls (in Settings -> Cost Safeguards):**
  - Header budget clutter removed; actual vs estimated spend is separated cleanly.
  - Session cap (`GOSTUDIO_MAX_SESSION_SPEND_USD`, default `$10.00`) and approval gate (`GOSTUDIO_APPROVAL_THRESHOLD_USD`, default `$0.25`) block or pause paid runs before execution.
  - Smoke-test script (`scripts/smoke-test-fal.mjs`) defaults to `--dry-run` (0 credits) and requires explicit `--confirm-spend` for paid calls.
