import { installEzgCapture, installRequireCapture } from './boot';
import { BilingualStore } from './core';
import { DataRepository } from './data';
import {
  StoryEditorStore,
  formatRadarSummaryText,
  parseAlbumCharacterIdsInput,
  pushStorySnapshotToGateway,
  readAssetGatewayConfig,
  readStoryRadarBaseline,
  readStoryRadarFlag,
  scanRadarDiff,
  syncAlbumVoicesToGateway,
  syncOfficialStoriesToGateway,
  syncRecentOfficialCardsToGateway,
  syncStaticVoiceJsonsToGateway,
  syncWhisperVoicesToGateway,
  toggleStoryRadarFlag,
  triggerTextDownload,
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
        uploadedVoiceJson: 0,
        upsertedCatalog: 0,
        skipped: 0,
        failed: 0,
      };
      const syncStats = () => directCollectPanel.setStats({ ...liveStats });

      const runFullWhisperSweep = async () => {
        if (directCollectBusy) return;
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
        directCollectPanel.reset('全量检索并补采全部 S 卡耳语语音...');
        directCollectPanel.appendLog('info', `目标网关：${activeCfg.url}`);

        try {
          const wRes = await syncWhisperVoicesToGateway({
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
            directCollectPanel.appendLog('warn', '已停止全量耳语采集（已上传部分会保留，下次自动续传）。');
          } else {
            directCollectPanel.setProgress(100, '全量耳语检索与采集完成');
            directCollectPanel.setRunningState(false, '已完成');
            const msg = `全量耳语完成（${wRes.checkedCards} 张卡）：新传 +${wRes.uploadedTracks}｜跳过 ${wRes.skippedTracks}｜失败 ${wRes.failedTracks}`;
            directCollectPanel.appendLog('ok', msg);
            showToast(msg, { variant: 'info' });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          directCollectPanel.setRunningState(false, wSignal.aborted ? '已停止' : '出错');
          directCollectPanel.appendLog('err', `全量耳语采集失败：${msg}`);
          showToast(`全量耳语采集失败：${msg}`, { variant: 'warn' });
        } finally {
          directCollectBusy = false;
          directCollectAbort = null;
        }
      };

      const runAlbumVoiceSweep = async () => {
        if (directCollectBusy) return;
        const activeCfg = readAssetGatewayConfig();
        if (!activeCfg.token) {
          showToast('请先点击「配置自有资源网关」填入 ADMIN_TOKEN', { variant: 'warn' });
          return;
        }
        const activeMap = ensureAssetMap();
        const apiClient = ensureApiClient();
        if (!activeMap || !capturedRequireFn || !apiClient || typeof apiClient.post !== 'function') {
          showToast('游戏资源模块或 API_CLIENT.post 尚未就绪，请进入游戏主页后再试', { variant: 'warn' });
          return;
        }
        const rawIds = window.prompt(
          '按主页类（voiceType=home）筛选未解锁专辑语音。\n输入角色 ID（1-28，逗号分隔，如 1,3）；留空扫描全部 28 名角色：',
          '',
        );
        if (rawIds === null) return;
        const characterIds = parseAlbumCharacterIdsInput(rawIds);
        if (!characterIds) {
          showToast('角色 ID 格式无效，请输入 1-28 的整数（如 1,3）或留空', { variant: 'warn' });
          return;
        }
        const skipAudio = window.confirm(
          '是否仅导出主页类清单 JSON（跳过音频核验，几秒完成）？\n\n点「确定」= 仅导出清单 JSON\n点「取消」= 同时核验并补采主页类音频',
        );

        directCollectBusy = true;
        directCollectAbort = new AbortController();
        const aSignal = directCollectAbort.signal;
        const aStats = {
          uploadedImages: 0,
          uploadedStories: 0,
          uploadedWhispers: 0,
          uploadedVoiceJson: 0,
          upsertedCatalog: 0,
          skipped: 0,
          failed: 0,
        };
        directCollectPanel.reset(
          `${skipAudio ? '导出' : '采集'}主页类专辑语音（${characterIds.length} 名角色）...`,
        );
        directCollectPanel.appendLog('info', `目标网关：${activeCfg.url}`);

        try {
          const aRes = await syncAlbumVoicesToGateway({
            characterIds,
            lockedOnly: true,
            homeOnly: true,
            skipAudio,
            assetMap: activeMap,
            requireFn: capturedRequireFn as never,
            apiClient,
            cfg: activeCfg,
            signal: aSignal,
            onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
            onProgress: (msg, done = 0, total = 1) => {
              directCollectPanel.setProgress(Math.round((done / Math.max(1, total)) * 100), msg);
            },
            onSummaryChange: (s) => {
              aStats.skipped = s.skippedTracks + s.missingInAssetMap;
              aStats.failed = s.failedTracks + s.failedCharacters;
              directCollectPanel.setStats({ ...aStats });
            },
          });

          if (aSignal.aborted) {
            directCollectPanel.setRunningState(false, '已停止');
            directCollectPanel.appendLog('warn', '已停止主页类专辑语音扫描（已上传部分会保留）。');
          } else {
            if (aRes.items.length > 0) {
              triggerTextDownload(
                `sczh-album-home-voices-${Date.now()}.json`,
                JSON.stringify(
                  {
                    generatedAt: new Date().toISOString(),
                    lockedOnly: true,
                    homeOnly: true,
                    skipAudio,
                    count: aRes.items.length,
                    items: aRes.items,
                  },
                  null,
                  2,
                ),
                'application/json; charset=utf-8',
              );
              directCollectPanel.appendLog('ok', `已导出主页类清单 JSON（共 ${aRes.items.length} 条）`);
            }
            directCollectPanel.setProgress(
              100,
              skipAudio ? `清单导出完成：${aRes.items.length} 条` : `主页类完成：新传 +${aRes.uploadedTracks}`,
            );
            directCollectPanel.setRunningState(false, '已完成');
            const msg = skipAudio
              ? `主页类清单完成（${aRes.checkedCharacters} 角色）：共 ${aRes.items.length} 条｜失败角色 ${aRes.failedCharacters}`
              : `主页类完成（${aRes.checkedCharacters} 角色）：新传 +${aRes.uploadedTracks}｜原已在R2 ${aRes.r2HitTracks}｜网关补档 ${aRes.fallbackArchivedTracks}｜清单缺失 ${aRes.missingInAssetMap}｜失败 ${aRes.failedTracks}`;
            directCollectPanel.appendLog('ok', msg);
            showToast(msg, { variant: 'info' });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          directCollectPanel.setRunningState(false, aSignal.aborted ? '已停止' : '出错');
          directCollectPanel.appendLog('err', `专辑语音采集失败：${msg}`);
          showToast(`专辑语音采集失败：${msg}`, { variant: 'warn' });
        } finally {
          directCollectBusy = false;
          directCollectAbort = null;
        }
      };

      directCollectPanel.show({
        onAbort: () => directCollectAbort?.abort(),
        onCollectAllWhispers: () => {
          void runFullWhisperSweep();
        },
        onCollectAlbumVoices: () => {
          void runAlbumVoiceSweep();
        },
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

        const radar = !signal.aborted ? (lastRadarResult ?? (await runStoryRadarScan())) : null;

        const cardRes = await syncRecentOfficialCardsToGateway({
          assetMap,
          requireFn: capturedRequireFn as never,
          apiClient: ensureApiClient(),
          rawScenarioLoad: rawScenarioLoadFn,
          scenarioModule: rawScenarioModule,
          radarNewEntries: radar?.newSinceBaseline,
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
          if (radar && (rawScenarioLoadFn || assetMap)) {
            const hasNewDelta = radar.newSinceBaseline.length > 0;
            const candidates = (
              hasNewDelta ? radar.newSinceBaseline : radar.uncoveredStories
            ).map((x) => x.path);
            const radarLimit = hasNewDelta ? 80 : 25;
            if (candidates.length > 0) {
              if (hasNewDelta) {
                const breakdown = Object.entries(radar.newByCategory)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join('｜');
                directCollectPanel.appendLog(
                  'info',
                  `开始全量直采本次雷达新增剧情（共 ${candidates.length} 话${breakdown ? `：${breakdown}` : ''}）...`,
                );
              } else {
                directCollectPanel.appendLog(
                  'info',
                  `开始直采雷达未覆盖候选剧情（最多 ${radarLimit} 话 / 共 ${candidates.length} 话）...`,
                );
              }
              const radarRes = await syncOfficialStoriesToGateway({
                paths: candidates,
                assetMap,
                requireFn: capturedRequireFn as never,
                rawScenarioLoad: rawScenarioLoadFn,
                scenarioModule: rawScenarioModule,
                cfg,
                limit: radarLimit,
                existingStoryPaths: cardRes.catalogSnapshot?.loaded
                  ? cardRes.catalogSnapshot.existingStoryPaths
                  : undefined,
                signal,
                onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
                onProgress: (msg, done = 0, total = 1) => {
                  const pct = 68 + Math.round((done / Math.max(1, total)) * 30);
                  directCollectPanel.setProgress(pct, msg);
                },
              });
              radarUploaded = radarRes.uploaded;
              liveStats.uploadedStories = curUploaded + cardRes.uploadedStories + radarUploaded;
              liveStats.upsertedCatalog = cardRes.upsertedCatalogEntries + radarRes.upsertedCatalogEntries;
              liveStats.skipped += radarRes.skipped;
              liveStats.failed += radarRes.failed;
              syncStats();
            } else {
              directCollectPanel.appendLog('info', '雷达暂无待补采的新剧情。');
            }
          }
        }

        if (!signal.aborted) {
          const vjSkippedBase = liveStats.skipped;
          const vjFailedBase = liveStats.failed;
          try {
            const vjRes = await syncStaticVoiceJsonsToGateway({
              assetMap,
              requireFn: capturedRequireFn as never,
              scenarioModule: rawScenarioModule,
              cfg,
              signal,
              onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
              onProgress: (msg) => directCollectPanel.setProgress(72, msg),
              onSummaryChange: (s) => {
                liveStats.uploadedVoiceJson = s.uploaded;
                liveStats.skipped = vjSkippedBase + s.skipped;
                liveStats.failed = vjFailedBase + s.failed;
                syncStats();
              },
            });
            liveStats.uploadedVoiceJson = vjRes.uploaded;
            liveStats.skipped = vjSkippedBase + vjRes.skipped;
            liveStats.failed = vjFailedBase + vjRes.failed;
            syncStats();
          } catch (vjErr) {
            directCollectPanel.appendLog('err', `语音JSON扫描异常：${vjErr instanceof Error ? vjErr.message : String(vjErr)}`);
          }
        }

        if (!signal.aborted) {
          const baseSkipped = liveStats.skipped;
          const baseFailed = liveStats.failed;
          const whisperRes = await syncWhisperVoicesToGateway({
            assetMap,
            requireFn: capturedRequireFn as never,
            apiClient: ensureApiClient(),
            cfg,
            signal,
            onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
            onProgress: (msg, done = 0, total = 1) => {
              const pct = 75 + Math.round((done / Math.max(1, total)) * 23);
              directCollectPanel.setProgress(pct, msg);
            },
            onSummaryChange: (s) => {
              liveStats.uploadedWhispers = s.uploadedTracks;
              liveStats.skipped = baseSkipped + s.skippedTracks;
              liveStats.failed = baseFailed + s.failedTracks;
              syncStats();
            },
          });
          liveStats.uploadedWhispers = whisperRes.uploadedTracks;
          liveStats.skipped = baseSkipped + whisperRes.skippedTracks;
          liveStats.failed = baseFailed + whisperRes.failedTracks;
          syncStats();
        }

        if (signal.aborted) {
          directCollectPanel.setRunningState(false, '已停止');
          directCollectPanel.appendLog('warn', '用户已手动停止本次一键直采。');
        } else {
          directCollectPanel.setProgress(100, '一键直采全部完成！');
          directCollectPanel.setRunningState(false, '已完成');
          const summaryMsg = `一键直采完成：卡图 +${liveStats.uploadedImages}｜剧情 +${liveStats.uploadedStories}｜耳语 +${liveStats.uploadedWhispers}｜语音JSON +${liveStats.uploadedVoiceJson}｜目录 +${liveStats.upsertedCatalog}｜跳过 ${liveStats.skipped}`;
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
