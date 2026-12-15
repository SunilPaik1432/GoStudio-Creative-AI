# GoStudio Creative AI — System Architecture

## 1. Dual-Provider Creative Architecture

```mermaid
flowchart LR
  UI["Minimal Studio UI (Chat, Image Canvas, Video Stage, Library, Settings)"]
  API["Next.js 16 App Router API (/api/*)"]
  Auth["6-State Auth & Ollama Probe (src/lib/fal/auth-status.ts)"]
  Sec["Security & Cost Guard (Zod, SSRF, Magic Bytes, Rate Limit, Spend Gate)"]

  Local["Local / Free Mode (INR 0): Ollama + Client Canvas & Frame Tools"]
  Fal["fal Agent SDK Mode: @fal-ai/client@1.11.0-alpha.4"]
  Store["Atomic Store (.data/studio-db.json & .data/uploads/)"]

  UI --> API
  API --> Auth
  API --> Sec
  Sec -->|providerMode = local| Local
  Sec -->|providerMode = fal| Fal
  API --> Store
```

## 2. Six-State Authentication Classification

| State | Meaning | Credits Used |
|---|---|---|
| `local_ready` | Local Ollama (`127.0.0.1:11434`) reachable + client canvas tools ready | INR 0 |
| `unconfigured` | `FAL_KEY` is missing | INR 0 |
| `configured_unverified` | `FAL_KEY` exists on server, not yet verified remotely | INR 0 |
| `verified` | Read-only `fal.agent.models.listAgentModels()` succeeded | INR 0 |
| `permission_denied` | Key rejected (`AGENT` preset missing / 401 / 403) | INR 0 |
| `provider_unavailable` | Network, timeout, or upstream 5xx error | INR 0 |
