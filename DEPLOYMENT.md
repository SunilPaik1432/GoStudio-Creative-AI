# GoStudio Creative AI — Deployment Guide

## 1. Local Production Build

```bash
npm install
cp .env.example .env.local
# Add FAL_KEY (with AGENT permission preset) inside .env.local
npm run build
npm run start
```

## 2. Docker & Docker Compose (Zero-Cost Default)

```bash
# Build and start container without requiring FAL_KEY (paid generation disabled by default)
docker compose up --build -d
```

- **Build Context Security (`.dockerignore`):** Excludes `.env`, `.env.*`, `.data/`, `node_modules/`, `.next/`, `.git/`, `docs/`, `test-results/`, and `playwright-report/` so local credentials and runtime files never enter the image.
- **Zero-Spend Safeguard:** Both `Dockerfile` and `compose.yaml` set `GOSTUDIO_DISABLE_PAID_GENERATION=true`, keeping paid cloud generation disabled even when `FAL_KEY` is omitted or unconfigured.
- **Non-Root Storage:** Runs as `nextjs:nodejs` (`1001:1001`) and exposes `http://localhost:3000` with writable persistent storage at `/app/.data` backed by Docker volume `gostudio_data`.
- **Host Ollama Connectivity:** Configures `OLLAMA_BASE_URL=http://host.docker.internal:11434` and `extra_hosts: ["host.docker.internal:host-gateway"]` so Linux and Docker Desktop containers can reach Ollama running on the host (`0.0.0.0:11434` or `OLLAMA_HOST=0.0.0.0`).
- **Automated Verification (`.github/workflows/docker.yml`):** GitHub Actions (`ubuntu-latest`) builds the image, validates `docker compose config`, verifies non-root `nextjs` UID `1001` + clean image filesystem, boots via Docker Compose without `FAL_KEY`, checks `/api/health`, `/api/studio`, `/api/fal/auth-status`, `paid_generation_disabled`, and `/app/.data/studio-db.json` persistence, inspects logs, and runs `docker compose down -v`.

## 3. Vercel / Cloud Deployment

1. Connect the Git repository to Vercel or any Node 22+ container host.
2. Configure environment variables in the platform dashboard:
   - `FAL_KEY` (Server-only secret with `AGENT` preset)
   - `GOSTUDIO_MAX_SESSION_SPEND_USD=10.00`
   - `GOSTUDIO_APPROVAL_THRESHOLD_USD=0.25`
3. Note: Serverless deployments with ephemeral filesystems should replace `.data/studio-db.json` with managed Postgres/KV for multi-instance persistence (scoped for Version 2).
