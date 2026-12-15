---
name: sczh-collector-debug
description: >-
  Debug, extend, and verify the ShinyColors-zh official asset collector,
  New Story Radar, and Cloudflare R2 gateway (`assets.283-studio.org` /
  `sc-asset-gateway` / `sc-assets`). Use whenever modifying `src/dev/asset-collector.ts`,
  `src/dev/story-radar.ts`, `src/ui/direct-collect-panel.ts`, or diagnosing
  R2 dedup, whisper voice sync, story JSON decryption, or 429/timeout issues.
---

# ShinyColors-zh Asset Collector & R2 Gateway Debug Runbook

## Architecture Map

- **Userscript collector**: `src/dev/asset-collector.ts` (barrel `src/dev/index.ts`), UI progress window `src/ui/direct-collect-panel.ts`, read-only diff scanner `src/dev/story-radar.ts`.
- **Local storage keys**: `sczh:assetGatewayUrl` (default `https://assets.283-studio.org`), `sczh:assetGatewayToken` (admin bearer token — never hardcode or commit).
- **Cloudflare backend** (inspect via `cloudflare` MCP):
  - Zone: `283-studio.org` -> Worker Custom Domain `assets.283-studio.org` -> Worker `sc-asset-gateway` (`production`).
  - R2 bucket: `sc-assets` (`ASSETS_BUCKET` binding; `r2.dev` public domain stays **disabled**).
  - Key Worker env bindings: `ADMIN_TOKEN` (secret), `ALLOW_FALLBACK_ARCHIVE=true`, `CATALOG_CACHE_TTL_SEC=1800`, `MAX_UPLOAD_BYTES=94371840` (~90 MB).

## Hard Rules & Known Pitfalls

1. **Webpack URL transformer signature**: `findAssetUrlTransformer()` MUST require all three tokens (`invalid path`, `encryptPath`, `ENABLE_CRYPTO`) so it never grabs an unrelated chunk helper.
2. **R2 dedup HEAD cache busting**: `existsInGatewayR2()` MUST send `HEAD /assets/<encoded>?_=<Date.now()>` with `Cache-Control: no-cache` and check `x-asset-source` is `r2-hit` or `fallback-archived`. Otherwise Cloudflare edge cache returns stale 404/200 results.
3. **Firefox Violentmonkey `GM_xmlhttpRequest` hangs**: Always pass raw `ArrayBuffer` (never `Blob`) to `uploadBinaryToGateway()` to avoid structured-clone stalls, and always attach explicit `timeout` + `AbortSignal` support.
4. **Never trigger official game reload modals**: Before invoking `rawScenarioLoad()`, pre-check `knownStories` (from `ASSET_MAP`) and temporarily mute `scenarioModule._handleError` inside a `try / finally` with a strict 5s `callWithTimeout()`.
5. **Card metadata & rate limits**:
   - Use `fetchCardMetaFromStatusMax()` (`extractCardMetaFromStatusMax`) as the `cardHash` / event fallback when datasite metadata lacks hashes.
   - Use `fetchWithRetryAfter()` for `429` backoff instead of tight retry loops.
   - S-card whisper voices use full-catalog sweep with cookie-free `API_CLIENT` metadata (`extractWhisperMetaFromStatusMax`) and fast R2 dedup; filter out gacha preview clips via `isGachaPreviewClip()`.
6. **Admin-only opt-in**: Never auto-run collection on page load and never log or commit `ADMIN_TOKEN`.

## Verification Checklist

1. **Unit tests**:
   ```powershell
   pnpm test tests/whisper-collector.test.ts tests/story-radar.test.ts; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   pnpm typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   ```
2. **Cloudflare R2 / Worker inspection** (read-only via `cloudflare` MCP):
   - Verify `sc-asset-gateway` bindings/routes, `assets.283-studio.org` Custom Domain status, and `sc-assets` bucket `objectCount` / `uploadCount` (`uploadCount` should stay `0`).
3. **Live Firefox verification** (via `firefox-mcp`):
   - Open `https://shinycolors.enza.fun/`, open Diagnostics / 「一键直采」 panel, confirm draggable panel, live progress stats, zero unhandled console errors, and expected `r2-hit` / upload logs.
