import { getPageWindow, installRequireCapture, type WebpackRequire } from '../boot';
import { DataRepository, MemoryCache, parseKeyValueCsv } from '../data';
import { installApiQueueInterceptor, registerApiResponseObserver } from '../hooks/api-queue';
import { isShinyColorsGameRequire, locateAllModules } from '../locator';
import { ADMIN_VERSION, APP_NAME } from '../meta';
import { DirectCollectPanel } from '../ui/direct-collect-panel';
import { showToast } from '../ui/toast';
import {
  parseAlbumCharacterIdsInput,
  pushStorySnapshotToGateway,
  readAssetGatewayConfig,
  recordObservedOfficialCardsFromApi,
  syncAlbumVoicesToGateway,
  syncOfficialStoriesToGateway,
  syncRecentOfficialCardsToGateway,
  syncStaticVoiceJsonsToGateway,
  syncWhisperVoicesToGateway,
  writeAssetGatewayConfig,
  type ApiClientLike,
  type CollectLogLevel,
  type RawScenarioLoader,
  type ScenarioModuleLike,
} from './asset-collector';
import {
  syncOfficialAnnouncesToGateway,
  type NoticeSyncMode,
  type NoticeSyncSummary,
} from './notice-collector';
import {
  mountGameNoticeSyncListener,
  mountNoticeSiteSyncBridge,
  type NoticeSyncProgressState,
} from './notice-sync-bridge';
import {
  MypageCommentStore,
  compactMypageCommentText,
  normalizeMypageCommentText,
} from './mypage-comment-collector';
import { triggerTextDownload, type CapturedStorySnapshot } from './story-editor';
import {
  formatRadarSummaryText,
  readStoryRadarBaseline,
  readStoryRadarFlag,
  scanRadarDiff,
  toggleStoryRadarFlag,
  writeStoryRadarBaseline,
  type StoryRadarScanResult,
} from './story-radar';

interface SczhRuntimeBridge {
  require?: WebpackRequire | null;
  appBundle?: string | null;
  moduleHints?: Record<string, readonly number[]> | undefined;
  rawScenarioModule?: ScenarioModuleLike | null;
  rawScenarioLoad?: RawScenarioLoader | null;
  getStoryIndexKeys?: () => Promise<string[]>;
  getLastStory?: () => CapturedStorySnapshot | null;
}

const BRIDGE_KEY = '__sczhRuntimeBridge';

function readBridge(): SczhRuntimeBridge | null {
  try {
    const win = getPageWindow() as unknown as Record<string, unknown>;
    const bridge = win[BRIDGE_KEY];
    return bridge && typeof bridge === 'object' ? (bridge as SczhRuntimeBridge) : null;
  } catch {
    return null;
  }
}

async function bootstrapAdmin(): Promise<void> {
  // Host branching BEFORE any game hook/storage runs: on the Notice Archive site,
  // mount ONLY the lightweight cross-tab sync bridge (zero API/webpack hooks).
  if (location.hostname !== 'shinycolors.enza.fun') {
    console.info(`[${APP_NAME}-admin] v${ADMIN_VERSION} notice-site sync bridge loaded`);
    mountNoticeSiteSyncBridge(ADMIN_VERSION);
    return;
  }

  console.info(`[${APP_NAME}-admin] v${ADMIN_VERSION} loaded`);

  const directCollectPanel = new DirectCollectPanel();
  const mypageStore = new MypageCommentStore();
  let directCollectBusy = false;
  let directCollectAbort: AbortController | null = null;
  let lastRadarResult: StoryRadarScanResult | null = null;

  let capturedRequireFn: WebpackRequire | null = null;
  let capturedAppBundle: string | null = null;
  let capturedExtraHints: Record<string, readonly number[]> | undefined;
  let cachedAssetMap: { getUrls?: () => unknown[]; getQueryString?: (urlOrPath: string) => string } | null = null;
  let cachedApiClient: ApiClientLike | null = null;
  let rawScenarioModule: ScenarioModuleLike | null = null;
  let rawScenarioLoadFn: RawScenarioLoader | null = null;
  let bridgeGetStoryIndexKeys: (() => Promise<string[]>) | null = null;
  let bridgeGetLastStory: (() => CapturedStorySnapshot | null) | null = null;
  let fallbackRepo: DataRepository | null = null;

  const syncMypageBadge = (): void => {
    const stats = mypageStore.getStats();
    directCollectPanel.setMypageStats(stats.total, stats.characters);
  };

  const onPassiveApiResponse = (_method: string, reqPath: string, body: unknown): void => {
    try {
      recordObservedOfficialCardsFromApi(reqPath, body);
    } catch {
      // Non-fatal
    }
    try {
      const res = mypageStore.ingestPayload(reqPath, body);
      if (res.added > 0 || res.updated > 0) {
        const stats = mypageStore.getStats();
        directCollectPanel.setMypageStats(stats.total, stats.characters);
        if (res.added > 0) {
          const charTag =
            res.characterIds.length > 0 ? `角色 #${res.characterIds.map((id) => id.padStart(3, '0')).join(',#')}｜` : '';
          directCollectPanel.appendLog(
            'ok',
            `被动捕获主页气泡 +${res.added} 条（${charTag}累计 ${stats.total} 条 / ${stats.characters} 角色）`,
          );
        }
      }
    } catch {
      // Non-fatal
    }
  };

  // Register passive API observer immediately at document-start so main script's API hook
  // forwards raw untranslated Japanese payloads before router translation mutates them.
  try {
    const pageWin = getPageWindow();
    registerApiResponseObserver(pageWin, onPassiveApiResponse);
    // A shared guard works immediately in admin-only mode and is upgraded by main if it starts later.
    installApiQueueInterceptor(pageWin);
  } catch {
    // Non-fatal
  }

  void mypageStore.hydrate().then(() => {
    syncMypageBadge();
  });

  const syncFromBridge = (): boolean => {
    const b = readBridge();
    if (!b?.require) return false;
    capturedRequireFn = b.require;
    if (b.appBundle) capturedAppBundle = b.appBundle;
    if (b.moduleHints) capturedExtraHints = b.moduleHints;
    if (b.rawScenarioModule) rawScenarioModule = b.rawScenarioModule;
    if (b.rawScenarioLoad) rawScenarioLoadFn = b.rawScenarioLoad;
    if (b.getStoryIndexKeys) bridgeGetStoryIndexKeys = b.getStoryIndexKeys;
    if (b.getLastStory) bridgeGetLastStory = b.getLastStory;
    return true;
  };

  const ensureAssetMap = () => {
    syncFromBridge();
    if (!capturedRequireFn) return null;
    if (!cachedAssetMap) {
      const located = locateAllModules(capturedRequireFn, {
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
    syncFromBridge();
    if (!capturedRequireFn) return cachedApiClient;
    if (!cachedApiClient) {
      const located = locateAllModules(capturedRequireFn, {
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

  const ensureScenarioRaw = (): void => {
    syncFromBridge();
    if (rawScenarioLoadFn || !capturedRequireFn) return;
    const located = locateAllModules(capturedRequireFn, {
      appBundle: capturedAppBundle,
      extraHints: capturedExtraHints,
      names: ['SCENARIO'],
    });
    const mod = located.SCENARIO?.value as ScenarioModuleLike | null;
    if (mod && typeof mod.load === 'function') {
      rawScenarioModule = mod;
      rawScenarioLoadFn = mod.load.bind(mod);
    }
  };

  const getStoryIndexKeys = async (): Promise<Set<string>> => {
    syncFromBridge();
    if (bridgeGetStoryIndexKeys) {
      return new Set(await bridgeGetStoryIndexKeys());
    }
    if (!fallbackRepo) fallbackRepo = new DataRepository();
    const index = await fallbackRepo.getStoryIndex();
    return new Set(index.keys());
  };

  const runStoryRadarScan = async (): Promise<StoryRadarScanResult | null> => {
    const assetMap = ensureAssetMap();
    if (!assetMap || typeof assetMap.getUrls !== 'function') return null;
    const urls = assetMap.getUrls();
    if (!Array.isArray(urls) || urls.length === 0) return null;

    const storyIndexKeys = await getStoryIndexKeys();
    const baseline = readStoryRadarBaseline();
    const result = scanRadarDiff({ urls, storyIndexKeys, baseline });
    if (!baseline && result.allPaths.length > 0) {
      writeStoryRadarBaseline(result.allPaths, result.scannedAt);
    }
    lastRadarResult = result;
    return result;
  };

  const configureGateway = (): void => {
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
        : '网关地址已更新（未配置 ADMIN_TOKEN，仅只读）',
      { variant: 'info' },
    );
  };

  const runFullWhisperSweep = async (): Promise<void> => {
    if (directCollectBusy) {
      directCollectPanel.show();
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
    directCollectPanel.show(panelCallbacks);
    directCollectPanel.reset('全量检索并补采全部 S 卡耳语语音...');
    directCollectPanel.appendLog('info', `目标网关：${activeCfg.url}`);

    try {
      const wRes = await syncWhisperVoicesToGateway({
        assetMap: activeMap,
        requireFn: capturedRequireFn,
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

  const runAlbumVoiceSweep = async (): Promise<void> => {
    if (directCollectBusy) {
      directCollectPanel.show();
      return;
    }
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
    directCollectPanel.show(panelCallbacks);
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
        requireFn: capturedRequireFn,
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

  const exportUntranslatedMypageCsv = async (): Promise<void> => {
    await mypageStore.hydrate();
    syncMypageBadge();
    const stats = mypageStore.getStats();
    if (stats.total === 0) {
      showToast(
        '暂未捕获主页气泡：请在游戏内打开任意 P 卡详情、叶月 S 卡详情或偶像之路页面后再导出',
        { variant: 'warn' },
      );
      return;
    }

    try {
      // Explicit export only: load translation files, never query the game API.
      // Use the strict text loader instead of getKeyValueMap (which hides loading errors).
      const repo = new DataRepository({ cache: new MemoryCache() });
      const [typeText, commStory] = await Promise.all([
        repo.loadTextByManifest('data/type-text.csv'),
        repo.loadTextByManifest('data/comm-story.csv'),
      ]);
      if (!typeText || !commStory) throw new Error('无法读取完整汉化词库，请检查数据源后重试');
      const typeTextMap = parseKeyValueCsv(typeText);
      const commStoryMap = parseKeyValueCsv(commStory);
      if (!typeTextMap.size || !commStoryMap.size) throw new Error('汉化词库为空或格式异常，请检查数据源后重试');
      const existingExact = new Set<string>();
      const existingCompact = new Set<string>();
      for (const map of [typeTextMap, commStoryMap]) {
        for (const [k, v] of map) {
          if (!v || !v.trim()) continue;
          const norm = normalizeMypageCommentText(k);
          if (!norm) continue;
          existingExact.add(norm);
          const compact = compactMypageCommentText(norm);
          if (compact) existingCompact.add(compact);
        }
      }

      const res = mypageStore.exportUntranslatedCsv(existingExact, existingCompact);
      if (!res.csv || res.untranslatedCount === 0) {
        const msg = `已捕获 ${res.totalCaptured} 条（${stats.characters} 角色 / 唯一 ${res.uniqueComments} 条），当前汉化库已全部覆盖！`;
        directCollectPanel.appendLog('info', msg);
        showToast(msg, { variant: 'info' });
        return;
      }

      const filename = `sczh-untranslated-mypage-comments-${Date.now()}.csv`;
      triggerTextDownload(filename, res.csv);
      const msg = `已导出未翻主页气泡 CSV：${res.untranslatedCount} 条（共捕获 ${res.totalCaptured} 条，已翻 ${res.alreadyTranslated} 条）`;
      directCollectPanel.appendLog('ok', msg);
      showToast(msg, { variant: 'info' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`导出未翻主页气泡失败：${msg}`, { variant: 'warn' });
    }
  };

  const exportAllMypageJson = async (): Promise<void> => {
    await mypageStore.hydrate();
    syncMypageBadge();
    const records = mypageStore.exportAllRecords();
    if (records.length === 0) {
      showToast(
        '暂未捕获主页气泡：请在游戏内打开任意 P 卡详情、叶月 S 卡详情或偶像之路页面后再导出',
        { variant: 'warn' },
      );
      return;
    }
    const stats = mypageStore.getStats();
    const filename = `sczh-mypage-comments-${Date.now()}.json`;
    triggerTextDownload(
      filename,
      mypageStore.exportJson(),
      'application/json; charset=utf-8',
    );
    const msg = `已导出完整主页气泡 JSON：${records.length} 条（${stats.characters} 名角色，含动作字段）`;
    directCollectPanel.appendLog('ok', msg);
    showToast(msg, { variant: 'info' });
  };

  const clearMypageCache = async (): Promise<void> => {
    await mypageStore.hydrate();
    const stats = mypageStore.getStats();
    if (stats.total === 0) {
      showToast('已捕获主页气泡缓存本为空', { variant: 'info' });
      return;
    }
    if (!window.confirm(`确定清空已缓存的 ${stats.total} 条主页气泡（${stats.characters} 名角色）吗？`)) {
      return;
    }
    await mypageStore.clear();
    syncMypageBadge();
    directCollectPanel.appendLog('info', '已清空被动捕获的主页气泡本地缓存。');
    showToast('已清空主页气泡本地缓存', { variant: 'info' });
  };

  const runNoticeSync = async (
    mode: NoticeSyncMode = 'incremental',
    remoteOpts?: {
      requestId: string;
      publishState: (state: NoticeSyncProgressState) => void;
    },
  ): Promise<void> => {
    const remoteLogs: Array<{ time: string; level: CollectLogLevel; text: string }> = [];
    const nowTime = () => {
      const d = new Date();
      const p = (n: number) => String(n).padStart(2, '0');
      return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    };
    let lastPct = 0;
    let lastLabel = '准备采集游戏内公告...';
    let lastSummary: NoticeSyncSummary | undefined;
    let lastPushAt = 0;

    const pushRemote = (
      status: NoticeSyncProgressState['status'],
      force = false,
      error?: string,
    ) => {
      if (!remoteOpts) return;
      const now = Date.now();
      if (!force && now - lastPushAt < 300) return;
      lastPushAt = now;
      remoteOpts.publishState({
        requestId: remoteOpts.requestId,
        status,
        mode,
        pct: lastPct,
        label: lastLabel,
        summary: lastSummary,
        logs: remoteLogs.slice(-80),
        error,
        ts: now,
      });
    };

    const emitLog = (level: CollectLogLevel, text: string) => {
      directCollectPanel.appendLog(level, text);
      if (remoteOpts) {
        remoteLogs.push({ time: nowTime(), level, text });
        if (remoteLogs.length > 120) remoteLogs.shift();
        pushRemote('running', false);
      }
    };

    if (directCollectBusy) {
      directCollectPanel.show(panelCallbacks);
      if (remoteOpts) {
        pushRemote('error', true, '游戏页当前正在执行其他采集任务，请稍后再试');
      }
      return;
    }

    const cfg = readAssetGatewayConfig();
    if (!cfg.token) {
      const errMsg = '请先在游戏页维护者菜单点击「配置自有资源网关」填入 ADMIN_TOKEN';
      showToast(errMsg, { variant: 'warn' });
      pushRemote('error', true, errMsg);
      return;
    }

    const apiClient = ensureApiClient();
    const assetMap = ensureAssetMap();
    if (!apiClient || !capturedRequireFn) {
      const errMsg = '游戏 API_CLIENT 尚未就绪，请先进入游戏主页后再同步公告';
      showToast(errMsg, { variant: 'warn' });
      pushRemote('error', true, errMsg);
      return;
    }

    directCollectBusy = true;
    directCollectAbort = new AbortController();
    const signal = directCollectAbort.signal;

    directCollectPanel.show(panelCallbacks);
    directCollectPanel.reset(
      mode === 'full' ? '准备全量采集游戏内历史公告...' : '准备增量采集游戏内最新公告...',
    );
    pushRemote('running', true);

    try {
      const res = await syncOfficialAnnouncesToGateway({
        apiClient,
        assetMap,
        requireFn: capturedRequireFn,
        cfg,
        mode,
        signal,
        onLog: emitLog,
        onProgress: (label, pct) => {
          lastLabel = label;
          lastPct = pct;
          directCollectPanel.setProgress(pct, label);
          pushRemote('running', false);
        },
        onSummaryChange: (s) => {
          lastSummary = s;
          directCollectPanel.setStats({
            uploadedImages: s.uploadedBanners + s.uploadedInlineImages,
            uploadedStories: s.archivedNotices + s.updatedNotices,
            uploadedWhispers: 0,
            uploadedVoiceJson: 0,
            upsertedCatalog: s.upsertedCatalog,
            skipped: s.skippedNotices,
            failed: s.failedNotices,
          });
          pushRemote('running', false);
        },
      });
      lastSummary = res;

      if (signal.aborted) {
        lastLabel = '已停止公告同步';
        directCollectPanel.setRunningState(false, '已停止');
        emitLog('warn', '公告采集已手动停止（已完成批次已写入 R2）。');
        pushRemote('aborted', true);
      } else {
        lastPct = 100;
        lastLabel = '公告同步完成！';
        directCollectPanel.setProgress(100, lastLabel);
        directCollectPanel.setRunningState(false, '已完成');
        const msg = `公告同步完成：新增 +${res.archivedNotices}｜更新 ${res.updatedNotices}｜配图 +${res.uploadedBanners + res.uploadedInlineImages}｜跳过 ${res.skippedNotices}｜失败 ${res.failedNotices}`;
        emitLog('ok', msg);
        showToast(msg, { variant: 'info' });
        pushRemote('done', true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      lastLabel = `公告同步失败：${msg}`;
      directCollectPanel.setRunningState(false, signal.aborted ? '已停止' : '出错');
      emitLog('err', lastLabel);
      showToast(lastLabel, { variant: 'warn' });
      pushRemote(signal.aborted ? 'aborted' : 'error', true, msg);
    } finally {
      directCollectBusy = false;
      directCollectAbort = null;
    }
  };

  const panelCallbacks = {
    onAbort: () => directCollectAbort?.abort(),
    onCollectAllWhispers: () => {
      void runFullWhisperSweep();
    },
    onCollectAlbumVoices: () => {
      void runAlbumVoiceSweep();
    },
    onCollectNotices: () => {
      const full = window.confirm(
        '是否执行「全量历史公告」采集？\n\n点「确定」= 翻完官服全部历史页（首次建库推荐）；\n点「取消」= 仅增量采集最新未入库或有更新的公告。',
      );
      void runNoticeSync(full ? 'full' : 'incremental');
    },
    onExportUntranslatedMypage: () => {
      void exportUntranslatedMypageCsv();
    },
    onExportMypageJson: () => {
      void exportAllMypageJson();
    },
    onClearMypageCache: () => {
      void clearMypageCache();
    },
  };

  // Listen for cross-tab sync commands from the Notice Archive website
  mountGameNoticeSyncListener({
    adminVersion: ADMIN_VERSION,
    getStatus: () => {
      const cfg = readAssetGatewayConfig();
      return {
        ready: Boolean(ensureApiClient() && capturedRequireFn),
        busy: directCollectBusy,
        hasToken: Boolean(cfg.token),
        gatewayUrl: cfg.url,
      };
    },
    onStart: (requestId, mode, publishState) => {
      void runNoticeSync(mode, { requestId, publishState });
    },
    onAbort: () => {
      directCollectAbort?.abort();
    },
  });

  const runOneClickDirectCollect = async (): Promise<void> => {
    if (directCollectBusy) {
      directCollectPanel.show(panelCallbacks);
      return;
    }
    const cfg = readAssetGatewayConfig();
    if (!cfg.token) {
      showToast('请先点击「配置自有资源网关」填入 ADMIN_TOKEN', { variant: 'warn' });
      return;
    }
    const assetMap = ensureAssetMap();
    ensureScenarioRaw();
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

    directCollectPanel.show(panelCallbacks);
    directCollectPanel.reset('准备启动一键直采...');
    directCollectPanel.appendLog('info', `目标网关：${cfg.url}`);

    try {
      let curUploaded = 0;
      const snap = bridgeGetLastStory?.() ?? null;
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
        requireFn: capturedRequireFn,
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
      if (!signal.aborted && radar && (rawScenarioLoadFn || assetMap)) {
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
            requireFn: capturedRequireFn,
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

      if (!signal.aborted) {
        const vjSkippedBase = liveStats.skipped;
        const vjFailedBase = liveStats.failed;
        try {
          const vjRes = await syncStaticVoiceJsonsToGateway({
            assetMap,
            requireFn: capturedRequireFn,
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
          directCollectPanel.appendLog(
            'err',
            `语音JSON扫描异常：${vjErr instanceof Error ? vjErr.message : String(vjErr)}`,
          );
        }
      }

      if (!signal.aborted) {
        const baseSkipped = liveStats.skipped;
        const baseFailed = liveStats.failed;
        const whisperRes = await syncWhisperVoicesToGateway({
          assetMap,
          requireFn: capturedRequireFn,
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
  };

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand(`打开维护者采集面板 (v${ADMIN_VERSION})`, () => {
      directCollectPanel.show(panelCallbacks);
    });
    GM_registerMenuCommand('一键直采（卡图 + 剧情 + 语音JSON + 耳语 + 目录）', () => {
      void runOneClickDirectCollect();
    });
    GM_registerMenuCommand('采集游戏公告（增量同步到 R2）', () => {
      void runNoticeSync('incremental');
    });
    GM_registerMenuCommand('采集游戏公告（全量历史同步到 R2）', () => {
      void runNoticeSync('full');
    });
    GM_registerMenuCommand('全量采耳语', () => {
      void runFullWhisperSweep();
    });
    GM_registerMenuCommand('采专辑语音（主页类）', () => {
      void runAlbumVoiceSweep();
    });
    GM_registerMenuCommand('扫描游戏新剧情（雷达）', () => {
      void (async () => {
        const res = await runStoryRadarScan();
        if (!res) {
          showToast('游戏资源清单尚未就绪，请进入游戏主页后再扫描', { variant: 'warn' });
          return;
        }
        const summary = formatRadarSummaryText(res);
        if (summary && res.newSinceBaseline.length > 0) {
          void navigator.clipboard?.writeText(summary);
        }
        showToast(
          res.hasBaseline
            ? `雷达扫描完成：新增 ${res.newSinceBaseline.length} 话，汉化未覆盖 ${res.uncoveredStories.length} 话`
            : `首次扫描已建基线（共 ${res.totalGameStories} 话，汉化未覆盖 ${res.uncoveredStories.length} 话）`,
          { variant: 'info' },
        );
      })();
    });
    GM_registerMenuCommand('切换启动自动雷达扫描', () => {
      const next = toggleStoryRadarFlag();
      showToast(
        next ? '新剧情雷达已开启（启动后自动只读扫描）' : '新剧情雷达已关闭',
        { variant: 'info' },
      );
    });
    GM_registerMenuCommand('导出未翻主页气泡 CSV（被动捕获）', () => {
      void exportUntranslatedMypageCsv();
    });
    GM_registerMenuCommand('导出已捕获主页气泡 JSON（含动作）', () => {
      void exportAllMypageJson();
    });
    GM_registerMenuCommand('清空已捕获主页气泡缓存', () => {
      void clearMypageCache();
    });
    GM_registerMenuCommand('配置自有资源网关', configureGateway);
  }

  // Prefer attaching to main script's read-only runtime bridge (avoids duplicate Function.prototype.call proxy).
  // Fall back to standalone require capture only if main script is not installed after 3s.
  let attached = syncFromBridge();
  if (!attached) {
    for (let i = 0; i < 12; i += 1) {
      await new Promise((r) => setTimeout(r, 250));
      if (syncFromBridge()) {
        attached = true;
        break;
      }
    }
  }
  if (!attached) {
    const reqHandle = installRequireCapture({
      timeoutMs: 30_000,
      validateRequire: isShinyColorsGameRequire,
    });
    const reqRes = await reqHandle.promise;
    capturedRequireFn = reqRes.require;
    capturedAppBundle = reqRes.appBundle;
    ensureScenarioRaw();
  }

  if (readStoryRadarFlag() && capturedRequireFn) {
    setTimeout(() => {
      void runStoryRadarScan().catch(() => undefined);
    }, 2500);
  }
}

void bootstrapAdmin();
