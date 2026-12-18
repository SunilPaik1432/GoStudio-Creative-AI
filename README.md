# Go Studio Creative AI

## Version 1 shipped capabilities

Go Studio turns a brief into a project with reusable prompts, an editable canvas and a record of each generation. Start in Local for planning, image adjustments, version restore, PNG export and video frame capture. Organize work with brand kits, moodboards, folders, search and ZIP export.

The cloud integration includes official fal Agent response streaming, forms, approval checkpoints, skills and recovery, plus a separately labeled Direct image path. Media studio offers optional video generation and editing, audio, narration, sound effects and image-to-3D through a separate queue. These paths shipped in source. Direct image generation and editing have been demonstrated. Live Agent inference remains unverified. Only the public catalog was checked live.

## Version 2 priorities and reasons

1. Qualify real Agent image edits, recovery and permitted multimodal routing so the team can measure cost and retry safety.
2. Add a durable worker and provider reconciliation so jobs finish without a browser and uncertain receipts can be resolved.
3. Add individual accounts, managed storage and project permissions before sharing workspaces. Follow with collaborative timeline editing, team quotas and brand training.

## Run locally

Use Node.js 22.13+ and npm. From the repository root, run:

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [Go Studio](http://127.0.0.1:3000). No credentials are needed for unconfigured local development. Local planning uses Ollama when available and otherwise returns a labeled planning outline. The canvas works without an AI service. Keep cloud execution disabled during review.

## Server configuration

Create an ignored .env.local only if needed. Use the names below in your server secret manager. Never place a provider key in browser configuration.

| Purpose | Environment names |
|---|---|
| Required production login and exact permitted origin | REVIEWER_USER, REVIEWER_PASSWORD, REVIEWER_ORIGIN |
| Persistent storage and local planner | GOSTUDIO_DATA_DIR, OLLAMA_BASE_URL |
| Company image and Agent access | FAL_KEY |
| Paid execution policy and attempt limit | GOSTUDIO_DISABLE_PAID_GENERATION, REVIEWER_GENERATION_LIMIT |
| Budget, request and rate controls | GOSTUDIO_MAX_SESSION_SPEND_USD, GOSTUDIO_MAX_DAILY_SPEND_USD, GOSTUDIO_APPROVAL_THRESHOLD_USD, GOSTUDIO_MAX_GENERATIONS_PER_MINUTE, GOSTUDIO_REQUEST_TIMEOUT_MS |
| Optional, separately authorized media | GOSTUDIO_MEDIA_KEY, GOSTUDIO_MEDIA_ALLOWANCES_USD |

Keep the company key restricted. Direct pins an image endpoint. Agent preferences do not enforce an endpoint allowlist, so use Agent only within explicit account permissions. A successful key check proves discovery access only. Optional media requires a distinct key and configured endpoint allowances. See [model inputs and configuration](docs/MULTIMODAL.md).

## Architecture and deployment

React workspaces call Next.js App Router handlers. The server validates inputs, reserves estimated spend and streams NDJSON or saves a provider queue receipt. A single Node server persists JSON, uploads and generation slots on disk. See [architecture](ARCHITECTURE.md) and [API](API_DOCUMENTATION.md).

Provision a private volume and reviewer credentials, then run `npm run build` and `npm start -- --hostname 127.0.0.1`. Place a private HTTPS reverse proxy in front. The [deployment guide](DEPLOYMENT.md) covers Docker, existing data and the approval-only live test.

**Reviewer access.** Obtain the private URL and dedicated login from the operator through a secure channel. Use the browser login prompt. Start with [the four-minute demo](DEMO_GUIDE.md). A reviewer can modify all data in their instance. Use separate credentials, volumes and provider accounts for unrelated reviewers.

## Evidence and limits

The [release tests](TEST_REPORT.md) passed 69 Vitest cases and five Playwright cases against the production server, including mobile emulation. TypeScript, ESLint, secret scan, production dependency audit and production build passed. Reproduce with `npm run verify`, `npm run lint`, `npm audit --omit=dev`, then `npm run test:e2e`. Use installed Chrome on Windows or `npx playwright install chromium` on Linux.

See the latest deployment and demo verification below. Docker runtime is pending. Browser polling, estimated charges, CORS, WebGL support and single-process file storage limit production use. See the [one-page product write-up](WRITEUP.md), [status tracker](IMPLEMENTATION_TRACKER.md) and [requirements matrix](REQUIREMENTS_VERIFICATION.md).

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
