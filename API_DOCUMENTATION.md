# GoStudio Creative AI — API Documentation

Production requires reviewer authentication including health checks. Mutations require the configured origin. See [deployment](DEPLOYMENT.md) for storage scope.

| Method | Endpoint | Purpose | Auth / Notes |
|---|---|---|---|
| `GET` | `/api/health` | Protected runtime & SDK configuration status | Never exposes `FAL_KEY` |
| `GET` | `/api/fal/capabilities` | Queries `fal.agent.models.listAgentModels()` & `fal.agent.skills.list()` when `FAL_KEY` is configured | Returns local catalog when unconfigured |
| `GET` | `/api/studio` | Load projects, conversations, artifacts, jobs, prompts, skills, settings, analytics | Local atomic persistence |
| `POST` | `/api/studio/reset-spend` | Reset local session spend ledger | Atomic update to `reviewer-scoped studio-db.json` |
| `POST` | `/api/agent/stream` | Stream `agent.responses.create / stream` snapshots as NDJSON (`application/x-ndjson`) | Rate-limited; SSRF & budget gated |
| `POST` | `/api/agent/answer` | Submit `pending_inputs` clarification answers or approval decisions (`agent.responses.answer()`) | Supports local cost gate & fal SDK |
| `POST` | `/api/agent/cancel` | Cancel an active response (`agent.responses.cancel()`) | Graceful local fallback if unconfigured |
| `POST` | `/api/uploads` | Validate & upload image/video/audio (`MIME` + size + magic bytes) with extension validation | Max 15MB image / 100MB video / 25MB audio |
| `GET` | `/api/uploads/[id]` | Serve locally staged validated uploads | Path-traversal guarded |
| `POST` | `/api/validate-url` | SSRF validation for external reference URLs | HTTPS public hostnames only |
| `POST/PATCH` | `/api/projects` | Manage creative projects | Zod validated |
| `POST/PATCH/DELETE` | `/api/conversations` | Create, rename/update, or delete conversations | Persisted to `reviewer-scoped studio-db.json` |
| `POST` | `/api/prompts` | Save reusable prompt template | Zod validated |
| `POST` | `/api/skills` | Save custom multi-step skill recipe | Zod validated |
| `PATCH` | `/api/settings` | Update theme, default model, aspect ratio, spend limits, reduced motion | Persisted immediately |

Optional media jobs use /api/media-jobs with separate credentials and allowances. See [media configuration](docs/MULTIMODAL.md).

## NDJSON Event Format (`/api/agent/stream` & `/api/agent/answer`)

Example stream events include
- `{"type":"init","conversationId":"...","userMessage":{...},"assistantMessageId":"...","jobId":"..."}`
- `{"type":"snapshot","assistantMessageId":"...","snapshot":{...}}`
- `{"type":"done","assistantMessageId":"..."}`
- `{"type":"error","assistantMessageId":"...","error":"..."}`
