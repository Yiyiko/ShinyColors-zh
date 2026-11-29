---
name: sczh-atlas-redraw
description: >-
  Capture, inspect, transplant, and redraw UI sprite atlases for ShinyColors-zh
  (data/local/image/*.png + *.webp and data/local/etc/image.csv). Use whenever
  capturing missing UI atlases with dev:recon, diagnosing resourceMismatches,
  or polishing rough button/card graphics in ShinyColors.
---

# ShinyColors-zh UI Atlas Redraw & Capture Workflow

## Hard Rules (Never Violate)

1. **Disable the production userscript during `dev:recon` capture.** If the main `ShinyColors-zh.user.js` stays enabled while capturing, the recon server records replaced GitHub Pages URLs (`?v=<8-char-hex-hash>`) instead of the game's real integer version (`?v=13`).
2. **Never write 8-char hex hashes into `data/local/etc/image.csv`.** Only numeric game versions belong in `data/local/etc/image.csv`, and ONLY for atlases that actually have redrawn files in `data/local/image/`. Unmodified upstream atlases must NOT be duplicated into `data/local/etc/image.csv`.
3. **Always export BOTH `.png` and lossless `.webp`** (`lossless=True, quality=100, method=6`) for every atlas in `data/local/image/`, because Firefox loads `.webp` whenever present in `manifest.json`.
4. **Never commit `.local-atlas/`** (gitignored raw game dumps).

## Workflow

1. **Capture (when new/upgraded atlases are missing from `.local-atlas/`)**:
   - Run `pnpm run dev:recon` (local receiver at `http://127.0.0.1:8787`, installs `recon.user.js`).
   - Ask the user to temporarily disable the main userscript in Violentmonkey, keep only `ShinyColors-zh-recon`, visit the target game screens, then re-enable the main userscript.
   - Verify captured `.meta.json` URLs start with `/assets/` (not `yiyiko.github.io`).

2. **Prefer Pixel-Exact Community Transplants First**:
   - Compare `.local-atlas/images_ui_<name>.json_image.png` against `data/upstream/image/<name>.png`.
   - For every sprite that already has hand-drawn Chinese art in `data/upstream/image/`, align via OpenCV/PIL correlation on the non-text icon/border region and transplant pixel-for-pixel onto the new atlas coordinates (clearing the target frame first to avoid ghost edges).

3. **Clean Redraw for New / Untranslated Sprites Only**:
   - Decode `data/upstream/font/yuanti.woff2` to a scratch `.ttf` via `fontTools.ttLib.TTFont`.
   - Keep borders, slanted frames, sparkles, and icons intact: restrict inpainting strictly inside the interior glyph mask (connected to text stroke pixels) — never sample across transparent or outer borders.
   - Render Chinese text at **4x supersampling (SSAA)** with `LANCZOS` downsampling, matching original stroke width, stroke color, and vertical baseline.

4. **Visual QA & Release**:
   - Save a 2x zoomed side-by-side preview (`original | before | rebuilt`) in the conversation scratch directory and inspect every modified button with `read_file` before committing.
   - Update the matching row in `data/local/etc/image.csv` with the real integer version from `.meta.json`.
   - Run full release verification (see `sczh-data-release` skill).
