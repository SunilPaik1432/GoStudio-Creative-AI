# GoStudio Creative AI — API Documentation

All API endpoints are implemented under `src/app/api/` with Zod request validation and strict server-side `FAL_KEY` isolation.

| Method | Endpoint | Purpose | Auth / Notes |
|---|---|---|---|
| `GET` | `/api/health` | Public runtime & SDK configuration status | Never exposes `FAL_KEY` |
| `GET` | `/api/fal/capabilities` | Queries `fal.agent.models.listAgentModels()` & `fal.agent.skills.list()` when `FAL_KEY` is configured | Returns local catalog when unconfigured |
| `GET` | `/api/studio` | Load projects, conversations, artifacts, jobs, prompts, skills, settings, analytics | Local atomic persistence |
| `POST` | `/api/studio/reset-spend` | Reset local session spend ledger | Atomic update to `.data/studio-db.json` |
| `POST` | `/api/agent/stream` | Stream `fal.agent.stream()` snapshots as NDJSON (`application/x-ndjson`) | Rate-limited; SSRF & budget gated |
| `POST` | `/api/agent/answer` | Submit `pending_inputs` clarification answers or approval decisions (`agent.responses.answer()`) | Supports local cost gate & fal SDK |
| `POST` | `/api/agent/cancel` | Cancel an active response (`agent.responses.cancel()`) | Graceful local fallback if unconfigured |
| `POST` | `/api/uploads` | Validate & upload image/video/audio (`MIME` + size + magic bytes); forwards to `fal.storage.upload()` when `FAL_KEY` is configured | Max 15MB image / 100MB video / 25MB audio |
| `GET` | `/api/uploads/[id]` | Serve locally staged validated uploads | Path-traversal guarded |
| `POST` | `/api/validate-url` | SSRF validation for external reference URLs | HTTPS public hostnames only |
| `POST` | `/api/projects` | Create creative project | Zod validated |
| `POST/PATCH/DELETE` | `/api/conversations` | Create, rename/update, or delete conversations | Persisted to `.data/studio-db.json` |
| `POST` | `/api/prompts` | Save reusable prompt template | Zod validated |
| `POST` | `/api/skills` | Save custom multi-step skill recipe | Zod validated |
| `PATCH` | `/api/settings` | Update theme, default model, aspect ratio, spend limits, reduced motion | Persisted immediately |

## NDJSON Event Format (`/api/agent/stream` & `/api/agent/answer`)

Each newline-delimited JSON chunk is one of:
- `{"type":"init","conversationId":"...","userMessage":{...},"assistantMessageId":"...","jobId":"..."}`
- `{"type":"snapshot","assistantMessageId":"...","snapshot":{...}}`
- `{"type":"done","assistantMessageId":"..."}`
- `{"type":"error","assistantMessageId":"...","error":"..."}`
