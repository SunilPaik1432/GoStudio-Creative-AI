# GoStudio Creative AI — Deployment Guide

## 1. Local Production Build

```bash
npm install
cp .env.example .env.local
# Add FAL_KEY (with AGENT permission preset) inside .env.local
npm run build
npm run start
```

## 2. Docker & Docker Compose

```bash
# Build and start container with persistent .data volume
FAL_KEY=your_fal_agent_key docker compose up --build -d
```

- Exposes `http://localhost:3000`.
- Persists `.data/studio-db.json` and `.data/uploads/` on Docker volume `gostudio_data`.

## 3. Vercel / Cloud Deployment

1. Connect the Git repository to Vercel or any Node 22+ container host.
2. Configure environment variables in the platform dashboard:
   - `FAL_KEY` (Server-only secret with `AGENT` preset)
   - `GOSTUDIO_MAX_SESSION_SPEND_USD=10.00`
   - `GOSTUDIO_APPROVAL_THRESHOLD_USD=0.25`
3. Note: Serverless deployments with ephemeral filesystems should replace `.data/studio-db.json` with managed Postgres/KV for multi-instance persistence (scoped for Version 2).
