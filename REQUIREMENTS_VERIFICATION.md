# Requirements Verification Matrix

| Req ID | Description | Implementation Path(s) | Verification & Evidence |
|---|---|---|---|
| `REQ-CORE-01` | Conversational AI creative agent | `src/components/studio/ChatWorkspace.tsx`, `src/components/studio/StudioShell.tsx` | Verified via Playwright (`tests/e2e/studio.spec.ts`) in Local/Free Mode & mocked fal mode |
| `REQ-CORE-02` | Official fal Agent SDK (`@fal-ai/client`) | `src/lib/fal/client.ts`, `src/lib/fal/agent-service.ts`, `src/lib/fal/auth-status.ts` | Verified via `tsc --noEmit` & mocked SDK integration tests (live cloud run blocked by missing `AGENT` preset / zero-spend rule) |
| `REQ-CORE-03` | Streaming replies & Markdown rendering | `src/app/api/agent/stream/route.ts`, `src/lib/local/ollama-agent.ts`, `src/components/studio/MarkdownText.tsx` | Verified via Vitest stream tests & Playwright E2E |
| `REQ-CORE-04..05` | Image/video creation, editing, progress & players | `src/components/studio/ImageStudio.tsx`, `src/components/studio/StudioWorkspaces.tsx`, `src/components/studio/MediaLightbox.tsx` | Verified via Vitest + Playwright screenshots |
| `REQ-CORE-06` | Uploads & SSRF-protected reference URLs | `src/app/api/uploads/route.ts`, `src/app/api/validate-url/route.ts` | Verified via 22 security tests, integration tests & Playwright UI SSRF test |
| `REQ-CORE-07` | Persistent conversation history (search, rename, delete) | `src/lib/storage/persistence.ts`, `src/app/api/conversations/route.ts` | Verified via integration tests & Playwright |
| `REQ-CORE-08` | Clarifications, approvals, cancellation & recovery | `src/components/studio/PendingInputCard.tsx`, `src/app/api/agent/answer/route.ts`, `src/app/api/agent/cancel/route.ts` | Verified via mocked SDK approval/clarification/cancel integration tests |
| `REQ-CORE-09` | Zero-cost Local Mode & 6-state Auth indicator | `src/lib/fal/auth-status.ts`, `src/lib/local/ollama-agent.ts`, `src/app/api/fal/auth-status/route.ts` | Verified via `tests/unit/auth-and-local.test.ts` & `/api/fal/auth-status` test |
| `REQ-UI-01..04` | Minimal redesign, 4 themes, Focus Mode, Mobile & A11y | `src/app/globals.css`, `src/components/studio/StudioShell.tsx`, `src/components/studio/CommandPalette.tsx` | Verified across all 4 themes & desktop/mobile Playwright tests |
| `REQ-SEC-01..07` | Security, SSRF, uploads, rate limit, zero-vuln deps | `src/lib/security/*`, `scripts/secret-scan.mjs`, `package.json` | Verified via `npm audit --omit=dev` (0 vulns) & `secret-scan.mjs` (0 secrets) |
