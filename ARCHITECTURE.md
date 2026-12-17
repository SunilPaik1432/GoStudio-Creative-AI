# Go Studio architecture

React workspaces share project, conversation and asset state. Browser canvas, comparison, frame capture and exports run locally. Drafts and workflow checkpoints depend on the browser. Server routes validate requests behind the production reviewer gate.

- Local uses Ollama when available and a labeled fallback otherwise.
- Agent uses the official fal responses API. The server streams NDJSON, persists response identifiers and handles answers, cancellation and reconnection.
- Direct images use fal.subscribe with restricted model selection.
- Optional [Media studio](docs/MULTIMODAL.md) uses a separate credential, endpoint allowances and fal queue receipts. Browser polling drives updates.

Provider readiness is separate from reviewer authentication and local readiness. The [reviewer store](DEPLOYMENT.md) serializes JSON mutations inside one process. File writes and remote submissions do not form a distributed transaction. Missing receipts need manual reconciliation. Never horizontally scale this store.
