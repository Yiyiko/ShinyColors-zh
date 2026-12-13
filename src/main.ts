import { installEzgCapture, installRequireCapture } from './boot';
import { BilingualStore } from './core';
import { DataRepository } from './data';
import {
  StoryEditorStore,
  discoverWhisperAssetsInAssetMap,
  formatRadarSummaryText,
  pushStorySnapshotToGateway,
  readAssetGatewayConfig,
  readStoryRadarBaseline,
  readStoryRadarFlag,
  scanRadarDiff,
  syncOfficialStoriesToGateway,
  syncRecentOfficialCardsToGateway,
  syncWhisperVoicesToGateway,
  toggleStoryRadarFlag,
  writeAssetGatewayConfig,
  writeStoryRadarBaseline,
  type ApiClientLike,
  type RawScenarioLoader,
  type ScenarioModuleLike,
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
  DirectCollectPanel,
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
  const directCollectPanel = new DirectCollectPanel();
  let directCollectAbort: AbortController | null = null;

  // Lazy Story Radar state (zero boot overhead while disabled)
  let capturedRequireFn: ((id: number | string) => unknown) | null = null;
  let capturedAppBundle: string | null = null;
  let capturedExtraHints: Record<string, readonly number[]> | undefined;
  let cachedAssetMap: { getUrls?: () => unknown[]; getQueryString?: (urlOrPath: string) => string } | null = null;
  let cachedApiClient: ApiClientLike | null = null;
  let rawScenarioLoadFn: RawScenarioLoader | null = null;
  let rawScenarioModule: ScenarioModuleLike | null = null;
  let directCollectBusy = false;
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

  const ensureApiClient = (): ApiClientLike | null => {
    if (!capturedRequireFn) return cachedApiClient;
    if (!cachedApiClient) {
      const located = locateAllModules(capturedRequireFn as never, {
        appBundle: capturedAppBundle,
        extraHints: capturedExtraHints,
        names: ['API_CLIENT'],
      });
      const val = located.API_CLIENT?.value as ApiClientLike | null;
      if (val && typeof val.get === 'function') {
        cachedApiClient = val;
      }
    }
    return cachedApiClient;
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
    onOneClickDirectCollect: async () => {
      if (directCollectBusy) {
        directCollectPanel.show();
        return;
      }
      const cfg = readAssetGatewayConfig();
      if (!cfg.token) {
        showToast('请先点击「配置自有资源网关」填入 ADMIN_TOKEN', { variant: 'warn' });
        return;
      }
      const assetMap = ensureAssetMap();
      if (!assetMap || !capturedRequireFn) {
        showToast('游戏资源模块尚未就绪，请进入游戏主页后再点一键直采', { variant: 'warn' });
        return;
      }
      directCollectBusy = true;
      directCollectAbort = new AbortController();
      const signal = directCollectAbort.signal;

      const liveStats = {
        uploadedImages: 0,
        uploadedStories: 0,
        uploadedWhispers: 0,
        upsertedCatalog: 0,
        skipped: 0,
        failed: 0,
      };
      const syncStats = () => directCollectPanel.setStats({ ...liveStats });

      const runTargetedWhisperCollect = async (rawSupportIdolId: string) => {
        if (directCollectBusy) return;
        const cleanId = rawSupportIdolId.trim();
        if (!/^\d{6,12}$/.test(cleanId)) {
          showToast('请输入有效的 S 卡 supportIdolId（例如 2040120190）', { variant: 'warn' });
          return;
        }
        const activeCfg = readAssetGatewayConfig();
        if (!activeCfg.token) {
          showToast('请先点击「配置自有资源网关」填入 ADMIN_TOKEN', { variant: 'warn' });
          return;
        }
        const activeMap = ensureAssetMap();
        if (!activeMap || !capturedRequireFn) {
          showToast('游戏资源模块尚未就绪，请进入游戏主页后再试', { variant: 'warn' });
          return;
        }

        directCollectBusy = true;
        directCollectAbort = new AbortController();
        const wSignal = directCollectAbort.signal;
        const wStats = {
          uploadedImages: 0,
          uploadedStories: 0,
          uploadedWhispers: 0,
          upsertedCatalog: 0,
          skipped: 0,
          failed: 0,
        };
        directCollectPanel.reset(`定向直采 S 卡耳语：${cleanId}...`);
        directCollectPanel.appendLog('info', `目标网关：${activeCfg.url}`);
        directCollectPanel.appendLog('info', `开始免 Cookie 定向直采 S 卡 ${cleanId} 耳语语音...`);

        try {
          const wRes = await syncWhisperVoicesToGateway({
            supportIdolIds: [cleanId],
            assetMap: activeMap,
            requireFn: capturedRequireFn as never,
            apiClient: ensureApiClient(),
            cfg: activeCfg,
            signal: wSignal,
            onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
            onProgress: (msg, done = 0, total = 1) => {
              directCollectPanel.setProgress(Math.round((done / Math.max(1, total)) * 100), msg);
            },
            onSummaryChange: (s) => {
              wStats.uploadedWhispers = s.uploadedTracks;
              wStats.skipped = s.skippedTracks;
              wStats.failed = s.failedTracks;
              directCollectPanel.setStats({ ...wStats });
            },
          });

          if (wSignal.aborted) {
            directCollectPanel.setRunningState(false, '已停止');
            directCollectPanel.appendLog('warn', '已停止耳语定向采集。');
          } else {
            directCollectPanel.setProgress(100, `S 卡 ${cleanId} 耳语采集完成`);
            directCollectPanel.setRunningState(false, '已完成');
            const msg = `耳语采集完成 (${cleanId})：新传 +${wRes.uploadedTracks}｜跳过 ${wRes.skippedTracks}｜失败 ${wRes.failedTracks}`;
            directCollectPanel.appendLog('ok', msg);
            showToast(msg, { variant: 'info' });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          directCollectPanel.setRunningState(false, wSignal.aborted ? '已停止' : '出错');
          directCollectPanel.appendLog('err', `耳语采集失败：${msg}`);
          showToast(`耳语采集失败：${msg}`, { variant: 'warn' });
        } finally {
          directCollectBusy = false;
          directCollectAbort = null;
        }
      };

      const scanAllWhisperCards = () => {
        const activeMap = ensureAssetMap();
        if (!activeMap) {
          showToast('游戏资源清单尚未就绪', { variant: 'warn' });
          return;
        }
        const discovered = discoverWhisperAssetsInAssetMap(activeMap);
        if (discovered.byCard.size === 0) {
          directCollectPanel.appendLog(
            'warn',
            `当前游戏资源清单未检测到 sounds/voice/whisper/ 音轨${
              discovered.diagnosticSamples.length > 0
                ? `（样例：${discovered.diagnosticSamples.join(', ')}）`
                : ''
            }`,
          );
          return;
        }
        const ids = Array.from(discovered.byCard.keys()).sort((a, b) =>
          b.localeCompare(a, undefined, { numeric: true }),
        );
        directCollectPanel.appendLog(
          'ok',
          `游戏清单共检测到 ${ids.length} 张耳语 S 卡（共 ${discovered.totalTracks} 条音频）：`,
        );
        for (const id of ids.slice(0, 25)) {
          const cnt = discovered.byCard.get(id)?.length ?? 0;
          directCollectPanel.appendLog('info', `  • ${id}（${cnt} 轨）`);
        }
        if (ids.length > 25) {
          directCollectPanel.appendLog('info', `  … 其余 ${ids.length - 25} 张卡已省略`);
        }
        directCollectPanel.setWhisperInput(ids[0]);
      };

      directCollectPanel.show({
        onAbort: () => directCollectAbort?.abort(),
        onCollectWhisperCard: (id) => {
          void runTargetedWhisperCollect(id);
        },
        onScanWhisperCards: scanAllWhisperCards,
      });
      directCollectPanel.reset('准备启动一键直采...');
      directCollectPanel.appendLog('info', `目标网关：${cfg.url}`);

      try {
        let curUploaded = 0;
        const snap = editor.getLastStory();
        if (snap && !signal.aborted) {
          directCollectPanel.setProgress(5, `推送当前剧情：${snap.path}`);
          try {
            const pushed = await pushStorySnapshotToGateway(snap, cfg);
            curUploaded = 1;
            liveStats.uploadedStories += 1;
            directCollectPanel.appendLog('ok', `已推送当前剧情 ${pushed.path} (${pushed.bytes} B)`);
            syncStats();
          } catch (e) {
            liveStats.failed += 1;
            directCollectPanel.appendLog(
              'warn',
              `当前剧情推送失败：${e instanceof Error ? e.message : String(e)}`,
            );
            syncStats();
          }
        }

        const cardRes = await syncRecentOfficialCardsToGateway({
          assetMap,
          requireFn: capturedRequireFn as never,
          apiClient: ensureApiClient(),
          rawScenarioLoad: rawScenarioLoadFn,
          scenarioModule: rawScenarioModule,
          cfg,
          signal,
          onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
          onProgress: (msg, done = 0, total = 1) => {
            const pct = 10 + Math.round((done / Math.max(1, total)) * 55);
            directCollectPanel.setProgress(pct, msg);
          },
          onSummaryChange: (s) => {
            liveStats.uploadedImages = s.uploadedImages;
            liveStats.uploadedStories = curUploaded + s.uploadedStories;
            liveStats.uploadedWhispers = s.uploadedWhispers;
            liveStats.upsertedCatalog = s.upsertedCatalogEntries;
            liveStats.skipped = s.skippedImages + s.skippedStories + s.skippedWhispers;
            liveStats.failed = s.failedCards + s.failedWhispers;
            syncStats();
          },
        });

        let radarUploaded = 0;
        if (!signal.aborted) {
          const radar = lastRadarResult ?? (await runStoryRadarScan());
          if (radar && rawScenarioLoadFn) {
            const candidates = (
              radar.newSinceBaseline.length > 0 ? radar.newSinceBaseline : radar.uncoveredStories
            ).map((x) => x.path);
            if (candidates.length > 0) {
              directCollectPanel.appendLog(
                'info',
                `开始直采雷达候选剧情（最多 15 话 / 共 ${candidates.length} 话）...`,
              );
              const radarRes = await syncOfficialStoriesToGateway({
                paths: candidates,
                assetMap,
                requireFn: capturedRequireFn as never,
                rawScenarioLoad: rawScenarioLoadFn,
                scenarioModule: rawScenarioModule,
                cfg,
                limit: 15,
                signal,
                onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
                onProgress: (msg, done = 0, total = 1) => {
                  const pct = 68 + Math.round((done / Math.max(1, total)) * 30);
                  directCollectPanel.setProgress(pct, msg);
                },
              });
              radarUploaded = radarRes.uploaded;
              liveStats.uploadedStories = curUploaded + cardRes.uploadedStories + radarUploaded;
              liveStats.skipped += radarRes.skipped;
              liveStats.failed += radarRes.failed;
              syncStats();
            } else {
              directCollectPanel.appendLog('info', '雷达暂无待补采的新剧情。');
            }
          }
        }

        if (signal.aborted) {
          directCollectPanel.setRunningState(false, '已停止');
          directCollectPanel.appendLog('warn', '用户已手动停止本次一键直采。');
        } else {
          directCollectPanel.setProgress(100, '一键直采全部完成！');
          directCollectPanel.setRunningState(false, '已完成');
          const summaryMsg = `一键直采完成：卡图 +${liveStats.uploadedImages}｜剧情 +${liveStats.uploadedStories}｜耳语 +${liveStats.uploadedWhispers}｜目录 +${liveStats.upsertedCatalog}｜跳过 ${liveStats.skipped}`;
          directCollectPanel.appendLog('ok', summaryMsg);
          showToast(summaryMsg, { variant: 'info' });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        directCollectPanel.setRunningState(false, signal.aborted ? '已停止' : '出错');
        directCollectPanel.appendLog('err', `采集终止：${msg}`);
        showToast(`一键直采失败：${msg}`, { variant: 'warn' });
      } finally {
        directCollectBusy = false;
        directCollectAbort = null;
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
  const rawScenarioMod = modules.SCENARIO?.value as ScenarioModuleLike | null;
  if (rawScenarioMod && typeof rawScenarioMod.load === 'function') {
    rawScenarioModule = rawScenarioMod;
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
