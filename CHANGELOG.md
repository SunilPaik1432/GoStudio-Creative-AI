# Changelog

## [1.0.0] - 2026-12-15

### Added
- Official `@fal-ai/client@1.11.0-alpha.4` (`fal.agent`) streaming integration (`agent.stream`, `responses.answer`, `responses.stream`, `responses.cancel`, `storage.upload`).
- Conversational AI Chat Studio with live phase/activities progress cards, interactive clarification/approval cards, media cards, video/audio players, and download/fullscreen lightbox.
- Image Studio (T2I, background removal, upscaling, inpainting/outpainting, object removal, style transfer, before/after comparison slider).
- Video Studio (T2V, I2V, trim parameters, client-side frame extraction, storyboard sequence).
- Project management, Media Library, Prompt Library, Saved One-Click Skills, Generation Queue, Usage Analytics, and Settings.
- 4 Themes (`Midnight Dark`, `Premium Light`, `Aurora`, `Cyber Neon`), Command Palette (`Ctrl/Cmd + K`), and mobile-responsive drawer.
- Security & Cost Guardrails: SSRF URL validator, magic-byte upload validation, sliding-window rate limiter, session spend cap, human approval gate, and secret scanner.
- Vitest unit/integration tests, Playwright E2E/responsive suite, Dockerfiles, and GitHub Actions CI.
