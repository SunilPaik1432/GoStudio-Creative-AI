# GoStudio Creative AI — Security Specification

## Implemented Controls

1. **Server-Side `FAL_KEY` Isolation (`src/lib/fal/client.ts`, `src/lib/security/env.ts`)**
   - `FAL_KEY` is read strictly on the server via `process.env` and Zod-validated.
   - Production reviewer authentication protects health and studio data. See [deployment boundaries](DEPLOYMENT.md).
2. **SSRF Protection (`src/lib/security/ssrf.ts`)**
   - Reference URLs are validated before use and rejected unless `https:` with a public hostname.
   - Blocks loopback (`localhost`, `127.0.0.0/8`, `::1`), cloud metadata (`169.254.169.254`), private CIDRs (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`, `fe80::/10`), embedded credentials, `.local`/`.internal` TLDs, and integer/hex IP literals.
3. **Upload Validation (`src/lib/security/upload-validation.ts`, `src/app/api/uploads/`)**
   - Enforces allowlisted MIME types (`PNG`, `JPEG`, `WEBP`, `GIF`, `MP4`, `WebM`, `MOV`, `MP3`, `WAV`, `OGG`).
   - Enforces size limits (15MB images, 100MB videos, 25MB audio).
   - Verifies leading **magic bytes** as a format check. This cannot detect all malicious payloads.
   - Sanitizes filenames and enforces path-traversal containment on `GET /api/uploads/[id]`.
4. **API Hardening & Abuse Controls (`src/lib/security/rate-limit.ts`, `next.config.ts`)**
   - Zod schemas and route-specific input checks.
   - Sliding-window rate limiting (`429` with `Retry-After` header).
   - Request timeouts (`GOSTUDIO_REQUEST_TIMEOUT_MS`) via `AbortController` and bounded SDK retries.
   - Security HTTP headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`).
5. **Secret Scanning & Dependency Auditing (`scripts/secret-scan.mjs`, `npm audit`)**
   - Automated repository scan checks for committed `.env` files or API key literals.
   - Production dependencies pinned to patched releases (`next@16.5.1`, `zod@4.6.7`), verified with `npm audit --omit=dev` (**0 vulnerabilities**).
