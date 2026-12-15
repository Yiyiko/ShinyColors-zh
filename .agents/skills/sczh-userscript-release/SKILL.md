---
name: sczh-userscript-release
description: >-
  Bump version, build, regression-check, commit, push, and verify live
  GitHub Pages releases for the ShinyColors-zh userscript (`src/**`,
  `package.json`, `src/meta.ts`, `vite.config.ts`). Use whenever shipping
  userscript code changes, UI/bilingual/hook fixes, or Edge/mobile
  compatibility updates.
---

# ShinyColors-zh Userscript Release & Regression Runbook

## Version Sync Rules

Every userscript release MUST bump the exact same SemVer string in **both** files (keep `vite.config.ts` reading `pkg.version`):
1. `package.json` -> `"version": "0.3.x"`
2. `src/meta.ts` -> `export const APP_VERSION = '0.3.x';`

Confirm `vite.config.ts` `@connect` includes any newly added external domain and `@grant` stays minimal (`GM_registerMenuCommand`, `GM_xmlhttpRequest`, `unsafeWindow`).

## Cross-Browser & Mobile Regression Guardrails

Before shipping changes touching `src/boot/`, `src/hooks/`, `src/ui/`, or `src/translate/`:
1. **Tampermonkey / Edge sandbox**: Always access page globals through `getPageWindow()` (`unsafeWindow` fallback); avoid V8 prototype deopts on hot paths (`Object.setPrototypeOf`, mutating hidden classes).
2. **Webpack bundle guard**: Keep `webpackChunk` validation strict so third-party chunks (e.g. `webpackChunkezpf`) are rejected cleanly.
3. **Mobile performance**: Avoid synchronous heavy work at startup or per-click; keep floating entry, BGM background playback, and bilingual typewriter timers flicker-free and non-blocking.
4. **Translator tools default-off**: Dev/admin features (New Story Radar, bottom hint toasts, asset collector, MT) stay opt-in / default-off for normal players.

## Windows PowerShell 5.1 Pre-Push Gate

PowerShell 5.1 does not support `&&`; chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }`:

```powershell
pnpm typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
pnpm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
pnpm run pipeline:lint; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
pnpm run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
pnpm run build:recon; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```

## Commit, Push & Live Verification

1. **Audit staged diff**: Run `git status --short` and `git diff --cached --stat`. Never stage untracked scratch assets (`json.zip`, `*.7z`, `HANDOFF_PROMPT.md`, `.local-atlas/`, demo media folders).
2. **Push with Git / GH PATH & proxy** (if needed in shell):
   ```powershell
   $env:PATH = "C:\Users\34333\AppData\Local\Microsoft\WinGet\Packages\Git.MinGit_Microsoft.Winget.Source_8wekyb3d8bbwe\cmd;C:\Program Files\GitHub CLI;$env:PATH"
   $env:HTTP_PROXY = "http://127.0.0.1:7897"
   $env:HTTPS_PROXY = "http://127.0.0.1:7897"
   git push origin main
   ```
3. **Watch GitHub Actions**: Monitor `CI` (`ci.yml`) and `Sync Upstream & Deploy Pages` (`sync-and-deploy.yml` triggers on `src/**`, `pipeline/**`, `data/local/**`, `data/ai/**`, `package.json`, `vite.config.ts`) via `gh run watch`.
4. **Verify live script**: Fetch `https://yiyiko.github.io/ShinyColors-zh/ShinyColors-zh.user.js?t=<ts>` and confirm `@version` matches `package.json` / `src/meta.ts`.
