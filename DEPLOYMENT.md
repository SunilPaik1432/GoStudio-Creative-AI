# Reviewer deployment

Use one Node server behind HTTPS with a private persistent data directory. Keep the Node port on loopback. Forward the original Host, Origin and Authorization headers, disable shared caching and rate-limit login attempts at the reverse proxy. Avoid public previews and ephemeral filesystems.

1. Keep .env.local on the server only. Set FAL_KEY there only. Never put it in client variables, Docker layers, shell arguments, screenshots or Git.
2. Set REVIEWER_USER and a dedicated REVIEWER_PASSWORD of at least 20 random ASCII characters. Use a password manager to share only the reviewer login privately. Set REVIEWER_ORIGIN to the exact public HTTPS origin without a trailing slash. Production returns 503 without credentials and 401 on invalid login.
3. Use GOSTUDIO_DATA_DIR=.data/reviewer for a separate review workspace. Keep the same volume across restarts. Do not copy personal data. The reviewer can modify all projects in this workspace.
4. Set REVIEWER_GENERATION_LIMIT=5, GOSTUDIO_MAX_GENERATIONS_PER_MINUTE=2, GOSTUDIO_MAX_SESSION_SPEND_USD=1 and GOSTUDIO_DISABLE_PAID_GENERATION=true. Atomic slot files count attempts including failures, across restarts and spend resets. The dollar gate is estimated and resettable. The slot cap is independent.
5. Run npm run build then npm start -- --hostname 127.0.0.1. Check login at the public origin and verify unauthenticated /api/studio returns 401. Test Local mode first.
6. Only during an authorized live window set GOSTUDIO_DISABLE_PAID_GENERATION=false and restart. Stop before key expiry on 24 Dec 2026. Disable again and restart. Submit saved evidence by 25 Dec. Rotate credentials and remove access after review.

## Controlled local smoke

Use localhost before configuring the public origin. With the server stopped, load only the reviewer fields in PowerShell and start the production server with paid execution temporarily enabled. Do this only after approval.

```powershell
Get-Content .env.local | ForEach-Object { if ($_ -match '^(REVIEWER_USER|REVIEWER_PASSWORD)=(.+)$') { Set-Item -Path "Env:$($Matches[1])" -Value $Matches[2] } }
$env:GOSTUDIO_DISABLE_PAID_GENERATION='false'
npm.cmd start -- --hostname 127.0.0.1
```

In another PowerShell window repeat the first line only. Run one command at a time. Check the output and provider billing before the second. Paste a public HTTPS URL for an image you control.

```powershell
npm.cmd run smoke:fal -- generate --live
$image = Read-Host 'Public HTTPS image URL'
npm.cmd run smoke:fal -- edit --live $image
```

Stop with Ctrl+C and close both shells to discard overrides. Restart with paid generation disabled. The script sends one request per command through the same authenticated server and consumes the same quota.
