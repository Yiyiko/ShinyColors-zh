---
name: sczh-data-release
description: >-
  Import, normalize, validate, commit, push, and verify live GitHub Pages
  releases for ShinyColors-zh translations (AI/local story CSVs, type-text.csv,
  title.csv, and UI atlases) on Windows PowerShell 5.1. Use whenever adding
  story/voice/title translations or publishing any data change to GitHub Pages.
---

# ShinyColors-zh Translation Import & Release Runbook

## Data Priority & Red Lines

- **Text & story merge priority** (`pipeline/merge.ts`, `pipeline/build.ts`):
  `data/upstream/` (community human, read-only) > `data/local/` (project human) > `data/ai/` (AI fallback).
- **UI atlas exception**: `data/local/image/` and `data/local/etc/image.csv` override `data/upstream/`.
- **Never modify `data/upstream/`**, never commit raw game assets/archives (`.7z`, `enza-story-resources.7z等3项文件/`, `.local-atlas/`, `HANDOFF_PROMPT.md`, API keys).
- **AI attribution**: Never disguise AI translations as human. Place AI stories in `data/ai/story/<category>/<id>.csv` with `译者,AI(<model>),,` and AI voice bubbles/titles in `data/ai/type-text.csv` / `data/ai/title.csv`.

## Story CSV Format & Style Conventions

- UTF-8 without BOM, LF (`\n`), header `id,name,text,trans`.
- Encode cell line breaks as literal `\n`, preserve original 13-digit line `id` (`0000000000000` for narration, `select` for choices).
- Mandatory trailing rows:
  - `info,<logical_path>,,` (valid prefix in `src/core/normalize.ts` `STORY_PATH_PREFIXES`, no `/assets/json/` prefix)
  - `译者,<translator or AI(model)>,,`
- Canonical terms & tone:
  - Units keep official names (`illumination STARS`, `L'Antica`, `放课后Climax Girls`, `ALSTROEMERIA`, `Straylight`, `noctchill`, `SHHis`, `CoMETIK`).
  - Characters: `樱木真乃`, `风野灯织`, `八宫巡`, `斑鸠路加`, `郁田春希`, `铃木羽那`, `七草叶月`, etc.
  - Honorifics: omit ちゃん/さん (no 酱/桑); Rinze calls Producer `制作人阁下`; use `“”`, `……`, `——`, full-width `，！？`.

## Windows PowerShell 5.1 Verification & Release Commands

PowerShell 5.1 does not support `&&`; use `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }`.

1. **Mandatory pre-push checks**:
   ```powershell
   pnpm run pipeline:lint; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   pnpm typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   pnpm test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   pnpm run pipeline:build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
   ```
2. **Git / GitHub CLI PATH & local proxy**:
   ```powershell
   $env:PATH = "C:\Users\34333\AppData\Local\Microsoft\WinGet\Packages\Git.MinGit_Microsoft.Winget.Source_8wekyb3d8bbwe\cmd;C:\Program Files\GitHub CLI;$env:PATH"
   $env:HTTP_PROXY = "http://127.0.0.1:7897"
   $env:HTTPS_PROXY = "http://127.0.0.1:7897"
   $env:http_proxy = "http://127.0.0.1:7897"
   $env:https_proxy = "http://127.0.0.1:7897"
   ```
3. **Audit, Push & Watch**:
   - Check `git status --short` and `git diff --cached --stat` before committing.
   - After `git push origin main`, run `gh run watch` on `CI`, `Sync Upstream & Deploy Pages`, and `pages-build-deployment`.
   - Fetch live `https://yiyiko.github.io/ShinyColors-zh/manifest.json`, `build-report.json`, and changed assets (`?t=<timestamp>`) to verify deployment.
