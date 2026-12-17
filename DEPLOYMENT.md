# Private reviewer deployment

Use one Node process per reviewer and a private writable local filesystem with atomic rename and hard-link support. Keep the service behind TLS and a private access boundary. Forward Authorization and the original Origin. Disable proxy caching, response buffering for streams and credential logging. Never expose development mode.

1. Follow [README setup](README.md). Configure REVIEWER_USER, a unique random REVIEWER_PASSWORD of at least 20 characters, exact REVIEWER_ORIGIN including port, and persistent GOSTUDIO_DATA_DIR. Enable GOSTUDIO_DISABLE_PAID_GENERATION. Leave cloud keys unset for offline review.
2. Run npm ci, npm run build and npm start -- --hostname 127.0.0.1. If port 3000 is reserved, adjust the origin and use `npx next start --hostname 127.0.0.1 --port 14634`.
3. Alternatively export reviewer variables to Compose. Run `docker compose config --quiet` then `docker compose up --build -d`. Compose binds loopback port 3000, mounts /app/.data and disables paid requests. Avoid printing expanded configuration. Docker runtime qualification remains pending.
4. Verify unauthenticated requests fail, authenticated GET /api/health reports paid generation disabled, and a saved project and upload survive restart. Back up the entire stopped volume before upgrades. Roll back application and matching snapshot together.

## Existing data

Configured users now read GOSTUDIO_DATA_DIR/reviewers/<SHA-256 of exact UTF-8 REVIEWER_USER in lowercase hex>/. Changing the username changes the directory. Before switching, stop the app and back up the old root. After verifying sole ownership, copy the old database, uploads and generation slot records together into the empty reviewer directory. Exclude the reviewers tree itself. Check history, usage and files before retiring the original. Browser drafts are separately scoped and may require manual transfer. Never automatically attribute unowned data to a new login.

## Minimal live check only after explicit authorization

1. Obtain written permission for Agent, exact model scope, two operations and total spend ceiling. Verify provider controls enforce restrictions since Agent preferences are advisory. Stop if scope, price or enforcement is unclear. Use an isolated volume and company-approved server key. Leave optional media off.
2. With paid execution still disabled, check configuration and allowed account permissions. Set session and daily caps within authorization, require approval and limit attempts to two. Local estimates cannot enforce provider invoices. Enable spending only for this window.
3. Request one small single-image draft on the cheapest permitted Agent model. Record sanitized response ID, actual model, progress, output and provider charge. Stop on missing receipt or unexpected routing.
4. Only with sufficient confirmed balance, ask for one contextual edit in the same conversation. Reload after the response ID persists. Reopen and resume the same response. Verify one edit, unchanged response ID, retained source and exactly two billed operations. Never resubmit on ambiguity.
5. Disable spending, remove temporary credentials, restart and verify health. Reconcile provider receipts with ledger and reservations. Qualify video or other media under separate approval.
