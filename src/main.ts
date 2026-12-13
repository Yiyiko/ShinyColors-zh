import { installEzgCapture, installRequireCapture } from './boot';
import { BilingualStore } from './core';
import { DataRepository } from './data';
import {
  StoryEditorStore,
  exportRadarReportJson,
  formatRadarSummaryText,
  pushStorySnapshotToGateway,
  readAssetGatewayConfig,
  readStoryRadarBaseline,
  readStoryRadarFlag,
  scanRadarDiff,
  syncOfficialStoriesToGateway,
  syncRecentOfficialCardsToGateway,
  toggleStoryRadarFlag,
  writeAssetGatewayConfig,
  writeStoryRadarBaseline,
  type RawScenarioLoader,
  type StoryRadarScanResult,
} from './dev';
import {
  BackgroundBgmController,
  installApiHook,
  installFontHook,
  installPhraseHook,
  installResourceHook,
  installStoryHook,
  installTextHook,
  readStoryHintsFlag,
  toggleStoryHintsFlag,
} from './hooks';
import { isShinyColorsGameRequire, locateAllModules } from './locator';
import { APP_NAME, APP_VERSION } from './meta';
import { RuntimeTranslator } from './translate';
import {
  BilingualOverlay,
  BilingualSettingsPanel,
  DiagnosticsPanel,
  DiagnosticsStore,
  FloatingEntry,
  formatBilingualModeLabel,
  formatMtSummaryLabel,
  registerUserscriptMenus,
  showToast,
  TranslateSettingsPanel,
} from './ui';

const ENABLED_STORAGE_KEY = 'sczh:enabled';

function readEnabledFlag(): boolean {
  try {
    return localStorage.getItem(ENABLED_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function toggleEnabledFlag(): boolean {
  const next = !readEnabledFlag();
  try {
    localStorage.setItem(ENABLED_STORAGE_KEY, next ? 'on' : 'off');
  } catch {
    // Ignore storage restriction
  }
  return next;
}

async function bootstrap(): Promise<void> {
  const readyState = typeof document !== 'undefined' ? document.readyState : 'unknown';
  const href = typeof location !== 'undefined' ? location.href : 'unknown';
  const enabled = readEnabledFlag();

  console.info(
    `[${APP_NAME}] v${APP_VERSION} loaded (enabled=${enabled}, readyState=${readyState}, url=${href})`,
  );

  const repo = new DataRepository();
  const diag = new DiagnosticsStore();
  const editor = new StoryEditorStore();
  const translator = new RuntimeTranslator();
  const bilingual = new BilingualStore();
  const bilingualOverlay = new BilingualOverlay(bilingual);
  const bgmController = new BackgroundBgmController();
  diag.setEnabled(enabled);

  let panel!: DiagnosticsPanel;
  let bilingualPanel!: BilingualSettingsPanel;
  let mtPanel!: TranslateSettingsPanel;
  let floatingEntry!: FloatingEntry;

  // Lazy Story Radar state (zero boot overhead while disabled)
  let capturedRequireFn: ((id: number | string) => unknown) | null = null;
  let capturedAppBundle: string | null = null;
  let capturedExtraHints: Record<string, readonly number[]> | undefined;
  let cachedAssetMap: { getUrls?: () => unknown[]; getQueryString?: (urlOrPath: string) => string } | null = null;
  let rawScenarioLoadFn: RawScenarioLoader | null = null;
  let lastRadarResult: StoryRadarScanResult | null = null;

  const ensureAssetMap = () => {
    if (!capturedRequireFn) return null;
    if (!cachedAssetMap) {
      const located = locateAllModules(capturedRequireFn as never, {
        appBundle: capturedAppBundle,
        extraHints: capturedExtraHints,
        names: ['ASSET_MAP'],
      });
      const val = located.ASSET_MAP?.value as {
        getUrls?: () => unknown[];
        getQueryString?: (urlOrPath: string) => string;
      } | null;
      if (val && typeof val.getUrls === 'function') {
        cachedAssetMap = val;
      }
    }
    return cachedAssetMap;
  };

  const runStoryRadarScan = async (): Promise<StoryRadarScanResult | null> => {
    const assetMap = ensureAssetMap();
    if (!assetMap || typeof assetMap.getUrls !== 'function') {
      return null;
    }
    const urls = assetMap.getUrls();
    if (!Array.isArray(urls) || urls.length === 0) return null;

    const storyIndex = await repo.getStoryIndex();
    const storyIndexKeys = new Set<string>(storyIndex.keys());
    const baseline = readStoryRadarBaseline();
    const result = scanRadarDiff({
      urls,
      storyIndexKeys,
      baseline,
    });
    // Establish initial baseline automatically on first scan so next game update flags exact new cards
    if (!baseline && result.allPaths.length > 0) {
      writeStoryRadarBaseline(result.allPaths, result.scannedAt);
    }
    lastRadarResult = result;
    return result;
  };

  const closeOtherPanels = (except: 'diag' | 'bilingual' | 'mt') => {
    floatingEntry?.closeMenu();
    if (except !== 'diag') panel?.hide();
    if (except !== 'bilingual') bilingualPanel?.hide();
    if (except !== 'mt') mtPanel?.hide();
  };

  bilingualPanel = new BilingualSettingsPanel(bilingual, {
    onBeforeShow: () => closeOtherPanels('bilingual'),
  });
  mtPanel = new TranslateSettingsPanel(translator, {
    onBeforeShow: () => closeOtherPanels('mt'),
    onConfigChange: () => {
      floatingEntry?.refresh();
      panel?.refresh();
    },
  });

  panel = new DiagnosticsPanel(diag, {
    editor,
    onBeforeShow: () => closeOtherPanels('diag'),
    onClearCache: () => repo.clearCache(),
    onToggleEnabled: () => {
      const next = toggleEnabledFlag();
      diag.setEnabled(next);
      return next;
    },
    onOpenMtSettings: () => mtPanel.show(),
    onOpenBilingualSettings: () => bilingualPanel.show(),
    onToggleBgmBackground: () => bgmController.toggle(),
    isBgmBackgroundEnabled: () => bgmController.isEnabled(),
    onToggleFloatingEntry: () => floatingEntry.toggleVisible(),
    isFloatingEntryVisible: () => floatingEntry.isVisible(),
    onToggleStoryHints: () => toggleStoryHintsFlag(),
    isStoryHintsEnabled: () => readStoryHintsFlag(),
    onToggleStoryRadar: () => toggleStoryRadarFlag(),
    isStoryRadarEnabled: () => readStoryRadarFlag(),
    getStoryRadarResult: () => lastRadarResult,
    onScanStoryRadar: () => runStoryRadarScan(),
    onUpdateStoryRadarBaseline: () => {
      if (!lastRadarResult || lastRadarResult.allPaths.length === 0) return null;
      const saved = writeStoryRadarBaseline(lastRadarResult.allPaths);
      lastRadarResult = {
        ...lastRadarResult,
        hasBaseline: true,
        baselineSavedAt: saved.savedAt,
        newSinceBaseline: [],
        newByCategory: {},
      };
      return lastRadarResult;
    },
    exportStoryRadarJson: () => (lastRadarResult ? exportRadarReportJson(lastRadarResult) : null),
    formatStoryRadarSummary: () =>
      lastRadarResult ? formatRadarSummaryText(lastRadarResult) : null,
    getBilingualModeLabel: () => formatBilingualModeLabel(bilingual.getMode()),
    getMtSummaryLabel: () => formatMtSummaryLabel(translator.getConfig()),
    getUntranslatedVoicesCsv: () => ({
      count: editor.getUntranslatedVoiceCount(),
      csv: editor.exportUntranslatedVoicesCsv(),
    }),
    onConfigureAssetGateway: () => {
      const cur = readAssetGatewayConfig();
      const nextUrl = prompt(
        '输入自有资源网关地址（默认 https://assets.283-studio.org）：',
        cur.url,
      );
      if (nextUrl === null) return;
      const nextToken = prompt(
        '输入网关 ADMIN_TOKEN（仅保存在本机浏览器 localStorage，留空可清除）：',
        cur.token,
      );
      if (nextToken === null) return;
      const saved = writeAssetGatewayConfig({ url: nextUrl, token: nextToken });
      showToast(
        saved.token
          ? `自有资源网关已配置：${saved.url}`
          : `网关地址已更新（未配置 ADMIN_TOKEN，仅只读）`,
        { variant: 'info' },
      );
    },
    onPushCurrentStoryToGateway: async () => {
      const snap = editor.getLastStory();
      if (!snap) {
        showToast('当前尚未加载任何剧情，进入剧情后再推送', { variant: 'warn' });
        return;
      }
      try {
        showToast(`正在推送剧情 ${snap.path} 到自有资源网关...`, { variant: 'info' });
        const res = await pushStorySnapshotToGateway(snap);
        showToast(`推送成功：${res.path} (${res.bytes} 字节)`, { variant: 'info' });
      } catch (err) {
        showToast(`推送失败：${err instanceof Error ? err.message : String(err)}`, {
          variant: 'warn',
        });
      }
    },
    onSyncOfficialCardsToGateway: async () => {
      const assetMap = ensureAssetMap();
      if (!assetMap || !capturedRequireFn) {
        showToast('游戏资源解析模块尚未就绪，请进入游戏主页后再采集', { variant: 'warn' });
        return;
      }
      try {
        showToast('正在从官服直采最新卡图、剧情原文 JSON 与目录...', { variant: 'info' });
        const res = await syncRecentOfficialCardsToGateway({
          assetMap,
          requireFn: capturedRequireFn as never,
          rawScenarioLoad: rawScenarioLoadFn,
        });
        showToast(
          `官服直采完成：查 ${res.checkedCards} 卡｜卡图 +${res.uploadedImages}（跳过 ${res.skippedImages}）｜剧情 +${res.uploadedStories}（跳过 ${res.skippedStories}）｜目录 ${res.upsertedCatalogEntries}`,
          { variant: 'info' },
        );
      } catch (err) {
        showToast(`官服直采失败：${err instanceof Error ? err.message : String(err)}`, {
          variant: 'warn',
        });
      }
    },
    onSyncRadarStoriesToGateway: async () => {
      try {
        const radar = lastRadarResult ?? (await runStoryRadarScan());
        if (!radar) {
          showToast('请先进入游戏主页待资源清单就绪后再直采', { variant: 'warn' });
          return;
        }
        const candidates = (
          radar.newSinceBaseline.length > 0 ? radar.newSinceBaseline : radar.uncoveredStories
        ).map((x) => x.path);
        if (candidates.length === 0) {
          showToast('当前雷达没有待采集的新剧情或未覆盖剧情', { variant: 'info' });
          return;
        }
        showToast(`正在直采雷达发现的剧情 JSON（最多 25 话 / 共 ${candidates.length} 候选）...`, {
          variant: 'info',
        });
        const res = await syncOfficialStoriesToGateway({
          paths: candidates,
          rawScenarioLoad: rawScenarioLoadFn,
          limit: 25,
        });
        showToast(
          `雷达新剧情直采完成：检查 ${res.checked} 话，新传 ${res.uploaded} 话，已在 R2 跳过 ${res.skipped} 话${res.failed > 0 ? `，失败 ${res.failed}` : ''}`,
          { variant: 'info' },
        );
      } catch (err) {
        showToast(`雷达新剧情直采失败：${err instanceof Error ? err.message : String(err)}`, {
          variant: 'warn',
        });
      }
    },
  });

  floatingEntry = new FloatingEntry({
    getBilingualModeLabel: () => formatBilingualModeLabel(bilingual.getMode()),
    getMtSummaryLabel: () => formatMtSummaryLabel(translator.getConfig()),
    isBgmBackgroundEnabled: () => bgmController.isEnabled(),
    onOpenBilingual: () => bilingualPanel.toggle(),
    onOpenMt: () => mtPanel.toggle(),
    onOpenDiagnostics: () => panel.toggle(),
    onToggleBgmBackground: () => bgmController.toggle(),
  });
  floatingEntry.mount();

  bilingual.subscribe(() => {
    floatingEntry.refresh();
    panel.refresh();
  });
  bgmController.subscribe(() => {
    floatingEntry.refresh();
    panel.refresh();
  });
  floatingEntry.subscribe(() => {
    panel.refresh();
  });

  registerUserscriptMenus({
    panel,
    mtPanel,
    bilingualPanel,
    onToggleBgmBackground: () => bgmController.toggle(),
  });

  if (!enabled) {
    return;
  }

  // Install BGM background playback proxy at document-start (delegates transparently when disabled)
  bgmController.install();

  // 1. Install document-start boot captures and preload manifest concurrently
  const ezgHandle = installEzgCapture({ timeoutMs: 30_000 });
  const reqHandle = installRequireCapture({
    timeoutMs: 30_000,
    validateRequire: isShinyColorsGameRequire,
  });
  const manifestPromise = repo
    .getManifest()
    .then((loaded) => {
      diag.setDataInfo({
        source: loaded.source,
        version: loaded.manifest.version,
        upstreamCommit: loaded.manifest.upstreamCommit.slice(0, 8),
      });
      return loaded;
    })
    .catch((err) => {
      diag.recordError('manifest', err);
      diag.setDataInfo({ source: '加载失败（降级）' });
      return null;
    });

  // Install API queue hook early before first API request is dispatched
  installApiHook({
    modules: {} as never,
    repo,
    diag,
    editor,
    translator,
  });

  // Do NOT block on ezgHandle.promise (which can wait 30s if window.ezg was cleared before defineProperty).
  // Once webpack require is captured (~1s), AOBA can be retrieved immediately from module 77528.
  const [reqRes, loadedManifest] = await Promise.all([
    reqHandle.promise,
    manifestPromise,
  ]);

  const capturedEzg = ezgHandle.getCurrent();
  ezgHandle.cleanup();
  diag.setRequireBoot(reqRes);
  capturedRequireFn = reqRes.require;
  capturedAppBundle = reqRes.appBundle;
  capturedExtraHints = loadedManifest?.manifest.moduleHints;

  const modules = locateAllModules(reqRes.require, {
    appBundle: reqRes.appBundle,
    ezgFallback: capturedEzg,
    extraHints: loadedManifest?.manifest.moduleHints,
    names: ['AOBA', 'SCENARIO', 'PHRASE', 'WEBP'],
  });
  diag.setEzgBoot({
    ezg: (capturedEzg ?? (modules.AOBA?.value as Record<string, unknown> | null)) ?? null,
    method: capturedEzg ? 'defineProperty' : modules.AOBA?.value ? 'existing' : 'timeout',
    elapsedMs: reqRes.elapsedMs,
  });
  diag.setModules(modules);

  const hookCtx = {
    modules,
    repo,
    diag,
    editor,
    translator,
    bilingual,
    bilingualOverlay,
    showStoryHints: () => readStoryHintsFlag(),
  };

  // Capture unwrapped official SCENARIO.load BEFORE installStoryHook wraps it,
  // so admin direct-collection always fetches pure untranslated Japanese scenario JSON.
  const rawScenarioMod = modules.SCENARIO?.value as { load?: (p: string) => Promise<unknown> } | null;
  if (rawScenarioMod && typeof rawScenarioMod.load === 'function') {
    rawScenarioLoadFn = rawScenarioMod.load.bind(rawScenarioMod);
  }

  // Install remaining feature hooks concurrently; each isolates its own errors
  installStoryHook(hookCtx);
  await Promise.allSettled([
    installPhraseHook(hookCtx),
    installTextHook(hookCtx),
    installFontHook(hookCtx),
    installResourceHook(hookCtx),
  ]);

  console.info(`[${APP_NAME}] Ready:`, diag.getSnapshot().hooks);

  // Optional New Story Radar (default OFF; runs asynchronously after game boot only when opted-in)
  if (readStoryRadarFlag() && reqRes.require) {
    setTimeout(() => {
      void runStoryRadarScan()
        .then((res) => {
          if (!res) return;
          panel.refresh();
          if (res.newSinceBaseline.length > 0) {
            console.info(
              `[${APP_NAME}] Story Radar detected ${res.newSinceBaseline.length} new story(ies) since last baseline.`,
            );
          }
        })
        .catch(() => {
          // Radar is strictly non-critical; never disturb gameplay
        });
    }, 2500);
  }
}

void bootstrap();
