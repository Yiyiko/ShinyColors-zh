import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ManifestData, StoryIndexTuple } from '../src/data/manifest';
import { MODULE_SIGNATURES, type ModuleName } from '../src/locator/signatures';
import { REPO_NAME, REPO_OWNER } from '../src/meta';
import { mergeCsvRowsByPriority, mergeStoryLayers, mergeTypeTextLayers } from './merge';
import type { UpstreamMeta } from './sync-upstream';
import { copyTree, readTextUtf8, sha256File, sha256Hex, toPosixPath, walkFiles, writeTextUtf8 } from './utils';

const TOP_LEVEL_CSVS: ReadonlyArray<{ file: string; keyCol: string; valCol: string }> = [
  { file: 'phrase.csv', keyCol: 'id', valCol: 'trans' },
  { file: 'common.csv', keyCol: 'text', valCol: 'trans' },
  { file: 'comm-story.csv', keyCol: 'text', valCol: 'trans' },
  { file: 'name.csv', keyCol: 'name', valCol: 'trans' },
  { file: 'profile.csv', keyCol: 'id', valCol: '' },
  { file: 'skill.csv', keyCol: 'text', valCol: 'trans' },
  { file: 'title.csv', keyCol: 'text', valCol: 'trans' },
];

export interface BuildDistOptions {
  rootDir: string;
  distDir?: string;
  version?: string;
}

export interface BuildDistReport {
  version: string;
  generatedAt: string;
  upstreamCommit: string;
  stats: {
    stories: number;
    upstreamStories: number;
    localStories: number;
    aiStories: number;
    patchedStories: number;
    patchedStoryRows: number;
    supersededAiCount: number;
    skippedNoInfoCount: number;
    pictures: number;
    indexedFiles: number;
  };
  supersededAi: Array<{ infoPath: string; aiFile: string; winnerTier: string; winnerFile: string }>;
}

function readPackageVersion(rootDir: string): string {
  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return '0.0.0';
  const pkg = JSON.parse(readTextUtf8(pkgPath)) as { version?: string };
  return pkg.version ?? '0.0.0';
}

function readUpstreamMeta(upstreamDir: string): UpstreamMeta | null {
  const metaPath = path.join(upstreamDir, '.upstream-meta.json');
  if (!fs.existsSync(metaPath)) return null;
  try {
    return JSON.parse(readTextUtf8(metaPath)) as UpstreamMeta;
  } catch {
    return null;
  }
}

function getDefaultModuleHints(): Partial<Record<ModuleName, number[]>> {
  const hints: Partial<Record<ModuleName, number[]>> = {};
  for (const sig of MODULE_SIGNATURES) {
    hints[sig.name] = [...sig.hintIds];
  }
  return hints;
}

function renderInstallPage(manifest: ManifestData, report: BuildDistReport): string {
  const pagesUrl = `https://${REPO_OWNER}.github.io/${REPO_NAME}`;
  const jsdelivrUrl = `https://cdn.jsdelivr.net/gh/${REPO_OWNER}/${REPO_NAME}@gh-pages/ShinyColors-zh.user.js`;
  const repoUrl = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>ShinyColors-zh 偶像大师闪耀色彩汉化</title>
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, "Microsoft YaHei", sans-serif;
      max-width: 820px;
      margin: 28px auto 48px;
      padding: 0 max(16px, env(safe-area-inset-left, 16px)) 0 max(16px, env(safe-area-inset-right, 16px));
      color: #0f172a;
      background: #f8fafc;
      line-height: 1.65;
    }
    h1 { margin: 0 0 8px; font-size: 1.75rem; color: #0f172a; }
    h2 { margin: 24px 0 10px; font-size: 1.15rem; color: #0369a1; }
    h3 { margin: 0 0 8px; font-size: 1rem; color: #0f172a; }
    p { margin: 8px 0; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin: 16px 0; }
    .btn {
      display: inline-block; background: #0284c7; color: #fff; text-decoration: none;
      padding: 10px 18px; border-radius: 9px; font-weight: 600;
    }
    .btn:hover { background: #0369a1; }
    .btn-sec {
      display: inline-block; background: #e2e8f0; color: #0f172a; text-decoration: none;
      padding: 9px 14px; border-radius: 9px; font-weight: 600; font-size: 0.92rem;
    }
    .btn-sec:hover { background: #cbd5e1; }
    .card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;
      padding: 16px 18px; margin: 16px 0; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .subcard {
      background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 9px; padding: 12px 14px;
    }
    .badge {
      display: inline-block; font-size: 0.78rem; padding: 1px 8px; border-radius: 99px;
      background: #e0f2fe; color: #0369a1; font-weight: 600; margin-left: 6px;
    }
    ul { margin: 6px 0 0; padding-left: 20px; }
    li { margin: 4px 0; }
    code { background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-size: 0.88em; word-break: break-all; }
    details { border-top: 1px solid #e2e8f0; padding: 10px 0; }
    details:first-of-type { border-top: none; padding-top: 2px; }
    summary { cursor: pointer; font-weight: 600; color: #0f172a; }
    @media (prefers-color-scheme: dark) {
      body { background: #0b1120; color: #e2e8f0; }
      h1, h3, summary { color: #f8fafc; }
      h2 { color: #38bdf8; }
      a { color: #7dd3fc; }
      .btn { color: #fff; }
      .btn-sec { background: #1e293b; color: #e2e8f0; }
      .btn-sec:hover { background: #334155; }
      .card { background: #111827; border-color: #1f2937; }
      .subcard { background: #0f172a; border-color: #1e293b; }
      .badge { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; }
      code { background: #1e293b; color: #bae6fd; }
      details { border-color: #1f2937; }
    }
  </style>
</head>
<body>
  <h1>ShinyColors-zh 汉化发布页 <span class="badge">v${manifest.version}</span></h1>
  <p>《偶像大师 闪耀色彩》网页版中文汉化脚本与自动更新翻译数据源，支持 <strong>PC 桌面端（Firefox / Chrome / Edge）</strong> 与 <strong>手机端（Firefox Android / Kiwi / X 浏览器）</strong>。</p>
  <div class="actions">
    <a class="btn" href="./ShinyColors-zh.user.js">安装 / 更新油猴脚本</a>
    <a class="btn-sec" href="./notices/">游戏内公告时序归档</a>
    <a class="btn-sec" href="${jsdelivrUrl}">备用镜像（jsDelivr）</a>
    <a class="btn-sec" href="${repoUrl}">GitHub 仓库</a>
  </div>

  <div class="card">
    <h3>当前数据状态</h3>
    <ul>
      <li>版本：<code>${manifest.version}</code> · 构建时间：<code>${manifest.generatedAt}</code></li>
      <li>上游译文提交：<code>${manifest.upstreamCommit}</code></li>
      <li>已收录剧情：<strong>${report.stats.stories}</strong> 篇（社区人工 ${report.stats.upstreamStories} / 本地人工 ${report.stats.localStories} / AI 补译 ${report.stats.aiStories}）</li>
      <li>数据索引：<a href="./manifest.json">manifest.json</a> · <a href="./story-index.json">story-index.json</a> · <a href="./build-report.json">build-report.json</a></li>
    </ul>
  </div>

  <div class="card">
    <h2>桌面端与手机端安装指南</h2>
    <div class="grid">
      <div class="subcard">
        <h3>PC 桌面端（Firefox / Edge / Chrome）</h3>
        <p>Firefox 推荐 <strong>Violentmonkey</strong>；Edge / Chrome 安装 <strong>Tampermonkey</strong> 后需在 <code>edge://extensions</code> 开启「开发人员模式 / 允许用户脚本」，点击上方安装按钮后打开 <a href="https://shinycolors.enza.fun/">shinycolors.enza.fun</a>。</p>
      </div>
      <div class="subcard">
        <h3>Firefox Android / Kiwi</h3>
        <p>在扩展商店安装 <strong>Violentmonkey</strong> 后点击上方安装按钮。进游戏后可通过扩展菜单或屏幕边缘的 <strong>悬浮入口（中）</strong> 一键调出设置。</p>
      </div>
      <div class="subcard">
        <h3>X 浏览器（Android）</h3>
        <p>直接点击上方按钮或复制脚本直链到「脚本管理」添加。无油猴菜单时，直接使用页内可拖动自动贴边的 <strong>半透明悬浮入口（中）</strong> 管理全部功能。</p>
      </div>
    </div>
  </div>

  <div class="card">
    <h2>双语字幕三方案 · 实时生效不污染履历</h2>
    <div class="grid">
      <div class="subcard">
        <h3>方案 3 · 框内双层</h3>
        <p>白框内上层小号日文 + 下层主号中文，自动缩字换行零溢出，原生一体化视觉。</p>
      </div>
      <div class="subcard">
        <h3>方案 4A · 悬浮日文条</h3>
        <p>白框内保留完整大字中文，框顶悬浮毛玻璃日文条，支持划词查词与一键复制原文。</p>
      </div>
      <div class="subcard">
        <h3>方案 4B · 底部番剧字幕</h3>
        <p>白框保留原版日文，画布底部居中大字描边中文字幕，已适配挖孔屏与手势条安全区。</p>
      </div>
    </div>
    <p><small>支持 <strong>按主台词时长等比例缩放</strong> 次字幕速度（默认开启，零闪烁）与 <strong>自定义打字速度滑块（5–60 字/秒）</strong>。</small></p>
  </div>

  <div class="card">
    <h2>实时机翻与国内免费模型向导</h2>
    <p>为防止低配设备或弱网环境卡顿，<strong>实时机翻默认关闭</strong>，可在设置面板中按需开启。严格遵守 <code>社区人工 &gt; 本地人工 &gt; 离线 AI &gt; 实时机翻</code>，结果缓存在本地 IndexedDB。</p>
    <ul>
      <li><strong>智谱 BigModel（国内直连免费）</strong>：注册领取 API Key，选择「智谱 BigModel」+ <code>glm-4-flash</code> 即可直连。</li>
      <li><strong>硅基流动 SiliconFlow（国内直连）</strong>：选择「硅基流动」+ <code>Qwen/Qwen2.5-7B-Instruct</code>，稳定低延迟。</li>
      <li><strong>Google Gemini / OpenRouter / DeepSeek / 本地 Ollama</strong>：内置全套预设，API Key 仅存本机浏览器绝不上传。</li>
      <li><strong>免 Key 免费保底</strong>：无需任何密钥，内置 3 通道自动降级与 283 事务所角色译名修正。</li>
    </ul>
  </div>

  <div class="card">
    <h2>常见问答（FAQ）</h2>
    <details>
      <summary>手机端看不到油猴菜单怎么打开设置？</summary>
      <p>手机端与无油猴菜单环境会默认在屏幕边缘显示半透明的 <code>中</code> 悬浮胶囊，点击即可打开双语设置、机翻设置、控制面板与 BGM 后台播放开关；支持拖动自动贴边。PC 端默认隐藏，可在油猴菜单或控制面板开启。</p>
    </details>
    <details>
      <summary>切后台或切标签页时游戏 BGM 会静音怎么办？</summary>
      <p>在油猴菜单、控制面板或悬浮入口中打开 <strong>BGM 后台播放</strong>（默认关闭，随时热切换，无需刷新页面）即可保持切后台不断音。</p>
    </details>
    <details>
      <summary>Edge 浏览器装好后没汉化，或者画面掉帧/卡顿怎么办？</summary>
      <p>① 打开 <code>edge://extensions</code> 开启 <strong>开发人员模式</strong> 并在 Tampermonkey 详情中开启 <strong>允许用户脚本</strong>；② 若掉帧，请在 <code>edge://settings/privacy</code> 将 <code>shinycolors.enza.fun</code> 加入「增强安全性」例外（避免 Edge 关闭 V8 JIT），并在 <code>edge://settings/system</code> 确认开启「使用图形加速」。</p>
    </details>
    <details>
      <summary>更新脚本或数据没有立刻生效怎么办？</summary>
      <p>在控制面板或菜单中点击「清缓存」并刷新游戏页面；如国内直连 GitHub Pages 较慢，脚本会自动回退至 jsDelivr 镜像，亦可在菜单填写自定义数据源 URL。</p>
    </details>
  </div>

  <p><small>数据来源与致谢：<a href="https://github.com/ShinyGroup/SCTranslationData">ShinyGroup/SCTranslationData</a> 全体译者及 <a href="https://github.com/biuuu/ShinyColors">biuuu/ShinyColors</a>。录剧情视频发布至公开网站请先取得对应译者同意。</small></p>
  <p><small>Pages 源：<code>${pagesUrl}/</code></small></p>
</body>
</html>
`;
}

export function buildDataDist(options: BuildDistOptions): {
  manifest: ManifestData;
  report: BuildDistReport;
} {
  const rootDir = options.rootDir;
  const distDir = options.distDir ?? path.join(rootDir, 'dist');
  const distDataDir = path.join(distDir, 'data');
  const distStoryDir = path.join(distDataDir, 'story');

  const upstreamDir = path.join(rootDir, 'data', 'upstream');
  const upstreamAiDir = path.join(upstreamDir, '.upstream-ai');
  const hasUpstreamAi = fs.existsSync(upstreamAiDir);
  const localDir = path.join(rootDir, 'data', 'local');
  const aiDir = path.join(rootDir, 'data', 'ai');
  const priorityDirs = hasUpstreamAi
    ? [upstreamDir, localDir, aiDir, upstreamAiDir]
    : [upstreamDir, localDir, aiDir];

  fs.mkdirSync(distDir, { recursive: true });
  fs.rmSync(distDataDir, { recursive: true, force: true });
  fs.mkdirSync(distStoryDir, { recursive: true });

  // 1. Merge and emit hashed story CSVs + story-index.json
  const storyMerge = mergeStoryLayers({
    upstreamDir,
    localDir,
    upstreamAiDir: hasUpstreamAi ? upstreamAiDir : undefined,
    aiDir,
    baseDir: rootDir,
  });

  const usedHashes = new Map<string, string>();
  const storyIndex: StoryIndexTuple[] = [];
  let upstreamStories = 0;
  let localStories = 0;
  let aiStories = 0;

  const sortedPaths = Array.from(storyMerge.stories.keys()).sort((a, b) => a.localeCompare(b));
  for (const logicalPath of sortedPaths) {
    const entry = storyMerge.stories.get(logicalPath)!;
    const fullHash = sha256Hex(entry.content);
    let shortHash = fullHash.slice(0, 8);
    const prevFull = usedHashes.get(shortHash);
    if (prevFull && prevFull !== fullHash) {
      shortHash = fullHash.slice(0, 12);
    }
    usedHashes.set(shortHash, fullHash);

    writeTextUtf8(path.join(distStoryDir, `${shortHash}.csv`), entry.content);
    storyIndex.push(entry.isAI ? [logicalPath, shortHash, true] : [logicalPath, shortHash]);

    if (entry.tier === 'upstream') upstreamStories += 1;
    else if (entry.tier === 'local') localStories += 1;
    else aiStories += 1;
  }

  writeTextUtf8(path.join(distDir, 'story-index.json'), JSON.stringify(storyIndex));

  // 2. Merge top-level dictionary CSVs
  for (const spec of TOP_LEVEL_CSVS) {
    const contents: string[] = [];
    for (const dir of priorityDirs) {
      const f = path.join(dir, spec.file);
      if (fs.existsSync(f)) contents.push(readTextUtf8(f));
    }
    if (contents.length === 0) continue;
    const merged = mergeCsvRowsByPriority(contents, spec.keyCol, spec.valCol);
    if (merged) {
      writeTextUtf8(path.join(distDataDir, spec.file), merged);
    }
  }

  // 3. Merge type-text.csv + type-text/**/*.csv
  const mergedTypeText = mergeTypeTextLayers(priorityDirs);
  if (mergedTypeText) {
    writeTextUtf8(path.join(distDataDir, 'type-text.csv'), mergedTypeText);
  }

  // 4. Copy & overlay etc/, picture/ (upstream highest for raw files),
  // then row-merge structured etc/*.csv tables with priority upstream > local > ai > .upstream-ai.
  // For UI image atlases, etc/image.csv, and font/ (.woff2), local overrides upstream so freshly
  // redrawn UI atlases and unified HD fonts supersede outdated upstream assets.
  const overlayOrder = hasUpstreamAi
    ? [upstreamAiDir, aiDir, localDir, upstreamDir]
    : [aiDir, localDir, upstreamDir];
  for (const dir of overlayOrder) {
    copyTree(path.join(dir, 'etc'), path.join(distDataDir, 'etc'));
    copyTree(path.join(dir, 'picture'), path.join(distDataDir, 'picture'));
  }

  const ETC_KEY_COLS: Record<string, { keyCol: string; valCol: string }> = {
    'idol-name.csv': { keyCol: 'name', valCol: 'trans' },
    'speaker-icon.csv': { keyCol: 'name', valCol: 'id' },
    'caiyun-prefix.csv': { keyCol: 'text', valCol: 'fixed' },
    'noun-fix.csv': { keyCol: 'text', valCol: 'fixed' },
  };
  const etcCsvNames = new Set<string>();
  for (const dir of priorityDirs) {
    const etcDir = path.join(dir, 'etc');
    if (!fs.existsSync(etcDir)) continue;
    for (const entry of fs.readdirSync(etcDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.csv')) continue;
      if (entry.name === 'image.csv' || entry.name === 'text.csv') continue;
      etcCsvNames.add(entry.name);
    }
  }
  for (const csvName of Array.from(etcCsvNames).sort()) {
    const contents: string[] = [];
    for (const dir of priorityDirs) {
      const f = path.join(dir, 'etc', csvName);
      if (fs.existsSync(f)) contents.push(readTextUtf8(f));
    }
    if (contents.length === 0) continue;
    const spec = ETC_KEY_COLS[csvName] ?? { keyCol: 'text', valCol: 'trans' };
    const merged = mergeCsvRowsByPriority(contents, spec.keyCol, spec.valCol);
    if (merged) {
      writeTextUtf8(path.join(distDataDir, 'etc', csvName), merged);
    }
  }

  for (const dir of [aiDir, upstreamDir, localDir]) {
    copyTree(path.join(dir, 'image'), path.join(distDataDir, 'image'));
    copyTree(path.join(dir, 'font'), path.join(distDataDir, 'font'));
  }

  // Merge etc/image.csv by `name` with local taking precedence over upstream
  const imageCsvSources: string[] = [];
  for (const dir of [localDir, upstreamDir, aiDir]) {
    const f = path.join(dir, 'etc', 'image.csv');
    if (fs.existsSync(f)) imageCsvSources.push(readTextUtf8(f));
  }
  if (imageCsvSources.length > 0) {
    const mergedImageCsv = mergeCsvRowsByPriority(imageCsvSources, 'name', 'version');
    if (mergedImageCsv) {
      writeTextUtf8(path.join(distDataDir, 'etc', 'image.csv'), mergedImageCsv);
    }
  }

  // 5. Build picture.json index
  const distPictureDir = path.join(distDataDir, 'picture');
  const pictureEntries: Array<[string, string]> = [];
  if (fs.existsSync(distPictureDir)) {
    for (const file of walkFiles(distPictureDir)) {
      const rel = toPosixPath(path.relative(distPictureDir, file));
      pictureEntries.push([rel, sha256File(file).slice(0, 8)]);
    }
  }
  writeTextUtf8(path.join(distDir, 'picture.json'), JSON.stringify(pictureEntries));

  // 6. Hash non-story published files for manifest.json
  const filesMap: Record<string, string> = {};
  filesMap['story-index.json'] = sha256File(path.join(distDir, 'story-index.json')).slice(0, 8);
  filesMap['picture.json'] = sha256File(path.join(distDir, 'picture.json')).slice(0, 8);

  for (const file of walkFiles(distDataDir)) {
    const relFromDist = toPosixPath(path.relative(distDir, file));
    if (relFromDist.startsWith('data/story/')) continue;
    filesMap[relFromDist] = sha256File(file).slice(0, 8);
  }

  const version = options.version ?? readPackageVersion(rootDir);
  const generatedAt = new Date().toISOString();
  const upstreamMeta = readUpstreamMeta(upstreamDir);
  const upstreamCommit = upstreamMeta?.commit ?? 'local-dev';

  const manifest: ManifestData = {
    version,
    generatedAt,
    upstreamCommit,
    files: filesMap,
    moduleHints: getDefaultModuleHints(),
  };

  const report: BuildDistReport = {
    version,
    generatedAt,
    upstreamCommit,
    stats: {
      stories: storyIndex.length,
      upstreamStories,
      localStories,
      aiStories,
      patchedStories: storyMerge.patchedStories,
      patchedStoryRows: storyMerge.patchedRows,
      supersededAiCount: storyMerge.supersededAi.length,
      skippedNoInfoCount: storyMerge.skippedNoInfo.length,
      pictures: pictureEntries.length,
      indexedFiles: Object.keys(filesMap).length,
    },
    supersededAi: storyMerge.supersededAi,
  };

  writeTextUtf8(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeTextUtf8(path.join(distDir, 'build-report.json'), JSON.stringify(report, null, 2) + '\n');
  writeTextUtf8(path.join(distDir, 'index.html'), renderInstallPage(manifest, report));
  writeTextUtf8(path.join(distDir, '.nojekyll'), '');

  console.info(
    `[pipeline:build] Built ${report.stats.stories} stories (upstream=${upstreamStories}, local=${localStories}, ai=${aiStories}, patched=${report.stats.patchedStories}/${report.stats.patchedStoryRows} rows, supersededAI=${report.stats.supersededAiCount}), ${report.stats.indexedFiles} manifest files.`,
  );

  return { manifest, report };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  buildDataDist({ rootDir });
}
