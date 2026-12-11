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
   - **NEVER use loose `G > 165` / rectangular TELEA inpainting on glossy pink, purple, or blue buttons!** That destroys top diagonal sheen, halftone dots, and sparkles into flat rectangular blotches. Instead, ALWAYS reconstruct a spotless blank base first using one of:
     1. **Cross-splicing clean halves** from identical official buttons with different text `y` positions (e.g., `148×70` pink gloss button: top from mid-text button + bottom from top-text button + 45° diagonal phase-preserving fill);
     2. **Phase-exact periodic halftone tiling (`x % 4`)** from untouched left/right margins (e.g., `108×38` pink buttons and `124×44` / `164×44` pink tabs);
     3. **Curve-fitted gloss reconstruction** (for smooth curved-sheen `114×90` pink/purple cards: fit the gloss arc `x(y)` from clean top/bottom rows and interpolate left/right colors cleanly, or borrow clean top from `my_page_parts/common_menu_produce_button`).
   - Preserve original vertical text alignment (e.g., buttons whose bottom half holds a dynamic counter like `決定`, `テンション決定`, `スキップする` MUST keep Chinese text in the upper half at `cy ≈ 18.5–19.0`).
   - Render Chinese text at **4x supersampling (SSAA)** with `LANCZOS` downsampling, matching original stroke width, stroke color, and vertical baseline.

4. **Mandatory Pre-Publish 3x Visual QA & Second-Pass Polish Gate**:
   - Before EVERY commit/release, generate a **3x zoomed** side-by-side preview (`original | rebuilt`) covering **every modified button** (with a dedicated 3x strip for all glossy pink/purple/blue buttons) in the conversation scratch directory and inspect EVERY SINGLE ONE with `read_file`.
   - Never publish a first pass that still has flat color patches, corner smears, broken diagonal sheen, semi-transparent alpha ghosts, or misaligned text — run a dedicated polish pass and re-inspect at 3x until every glossy button is spotless.
   - Update the matching row in `data/local/etc/image.csv` with the real integer version from `.meta.json`.
   - Run full release verification (see `sczh-data-release` skill).
