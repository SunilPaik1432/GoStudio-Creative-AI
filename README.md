# GoStudio Creative AI

Version 1 supports cloud image generation and editing. Local / Free Mode retains Ollama planning, canvas adjustments, PNG export and video frame capture. Projects, media, saved prompts and history use the existing file store. Cloud video, audio and 3D are reserved for Version 2.

## Run locally

Use Node 22.13+ and the lockfile. Run `npm ci` on a fresh checkout. Create .env.local from .env.example only if absent. Keep paid execution disabled. Run `npm run dev` and open http://localhost:3000. A configured reviewer login applies in development too.

Auto uses Schnell for a new image and Nano Banana Edit when an image is attached. Select an edit endpoint for a reference URL or a previous image. Include the desired changes in the prompt. V1 does not resume remote Agent conversations or execute cloud skills.

The installed @fal-ai/client Agent types define only one image task, text-to-image. The typed request builder uses that key for both operations. Agent preferences cannot guarantee endpoint isolation, so production sends the exact selected model to fal.subscribe. The Agent permission check is separate from endpoint access.

See [models](MODEL_CATALOG.md), [reviewer setup](DEPLOYMENT.md), [demo](DEMO_GUIDE.md), [requirements](REQUIREMENTS_VERIFICATION.md) and [tests](TEST_REPORT.md). These V1 instructions supersede earlier multimodal design notes.
