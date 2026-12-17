# Optional media provider

The company image and Agent integration continues to use its original server configuration. Media studio uses a separate fal client. It never substitutes the company key or routes a rejected job to another model.

## Server configuration

Leave both settings unset for a disabled media studio. Keep credentials in server secrets. Never use a NEXT_PUBLIC variable.

- GOSTUDIO_MEDIA_KEY must be a separate authorized fal credential. Reusing FAL_KEY is rejected.
- GOSTUDIO_MEDIA_ALLOWANCES_USD is a JSON object of endpoint IDs mapped to positive USD allowances per submission. The safe default is an empty object, `{}`. Only include endpoints your account is authorized to run. Choose conservative allowances using your account pricing and expected input lengths. These are estimates, not provider-enforced price ceilings.
- GOSTUDIO_DISABLE_PAID_GENERATION blocks new paid requests. Existing session caps, role restrictions and reviewer generation limits remain in force.

The [public catalog](https://fal.ai/docs/platform-apis/v1/models) is checked against the supported adapters and the configured allowances. An active listing does not grant permission. The app caches discovery for five minutes. A paid request needs confirmation and sufficient unreserved budget. No configuration was enabled during implementation.

## Supported adapters

| Endpoint documentation | Source | Result |
|---|---|---|
| [FLUX Schnell](https://fal.ai/models/fal-ai/flux/schnell/api) | Prompt | Image |
| [Wan text to video](https://fal.ai/models/fal-ai/wan/v2.2-5b/text-to-video/api) | Prompt | Video |
| [Wan image to video](https://fal.ai/models/fal-ai/wan/v2.2-5b/image-to-video/api) | Image and direction | Video |
| [Kling O1 edit](https://fal.ai/models/fal-ai/kling-video/o1/video-to-video/edit/api) | Reference video and edit instructions | Video |
| [Stable Audio](https://fal.ai/models/fal-ai/stable-audio/api) | Prompt | Music or audio |
| [Kokoro](https://fal.ai/models/fal-ai/kokoro/american-english/api) | Script | Narration |
| [ElevenLabs](https://fal.ai/models/fal-ai/elevenlabs/sound-effects/v2/api) | Sound description | Sound effect |
| [TRELLIS](https://fal.ai/models/fal-ai/trellis/api) | Image | Mesh |

Use validated uploads or HTTPS fal.media references with matching media extensions. Uploads are promoted to provider storage only for a confirmed cloud request. Browser preview requires compatible formats, CORS and WebGL for 3D.

## Recovery

Return to Media studio in the same project to poll saved [queue receipts](https://fal.ai/docs/documentation/model-apis/inference/queue). Polling and cancellation never submit a new job. A cancellation request may race with completion. If acceptance is uncertain and no receipt arrived, keep the reservation and check provider history before any manual reconciliation. There is no background worker or automated settlement against account billing.

In Creative studios, use `{{previous}}` in a later step to edit the preceding image. Approval continues the saved plan. After an interruption reopen the thread, resume its saved response or use Resume remaining steps. Missing dependencies and rejected actions stop advancement. Questions use the [OpenUI React renderer](https://www.openui.com/docs/surfaces/react) with an application-owned schema. Only the supported fal input types are rendered.

## Smoke test

Run `npx playwright test --config playwright.smoke.config.ts` with Chrome installed and localhost port 14633 free. It uses a temporary workspace and test-only reviewer credentials with paid generation disabled.
