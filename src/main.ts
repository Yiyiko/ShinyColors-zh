import { getPageWindow, installEzgCapture, installRequireCapture } from './boot';
import { BilingualStore } from './core';
import { DataRepository } from './data';
import { StoryEditorStore } from './dev/story-editor';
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
    getBilingualModeLabel: () => formatBilingualModeLabel(bilingual.getMode()),
    getMtSummaryLabel: () => formatMtSummaryLabel(translator.getConfig()),
    getUntranslatedVoicesCsv: () => ({
      count: editor.getUntranslatedVoiceCount(),
      csv: editor.exportUntranslatedVoicesCsv(),
    }),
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
  let fontHookStarted = false;
  let fontHookPromise: Promise<unknown> | null = null;
  const manifestPromise = repo
    .getManifest()
    .then((loaded) => {
      diag.setDataInfo({
        source: loaded.source,
        version: loaded.manifest.version,
        upstreamCommit: loaded.manifest.upstreamCommit.slice(0, 8),
      });
      // Kick off hot dictionary/asset map preloads immediately without waiting for app-*.js
      void Promise.allSettled([
        repo.getPhraseMap(),
        repo.getCommonTextMap(),
        repo.getTypeTextMap(),
        repo.getIdolNameMap(),
        repo.getImageMap(),
        repo.getPictureMap(),
      ]);
      // Start font injection & preload in parallel with webpack boot once <head> exists
      if (typeof document !== 'undefined' && document.head) {
        fontHookStarted = true;
        fontHookPromise = installFontHook({
          modules: {} as never,
          repo,
          diag,
          editor,
          translator,
          bilingual,
          bilingualOverlay,
          showStoryHints: () => readStoryHintsFlag(),
        });
      }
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

  // Do NOT block on ezgHandle.promise (which can wait 30s if window.ezg was cleared before defineProperty),
  // and do NOT block hook attachment indefinitely if cold manifest fetch is slow on weak networks.
  // Wait for webpack require (~150-300ms), then give manifestPromise at most 1.2s grace for moduleHints.
  const reqRes = await reqHandle.promise;
  let manifestGraceTimer: ReturnType<typeof setTimeout> | null = null;
  const loadedManifest = await Promise.race([
    manifestPromise.finally(() => {
      if (manifestGraceTimer !== null) {
        clearTimeout(manifestGraceTimer);
        manifestGraceTimer = null;
      }
    }),
    new Promise<null>((resolve) => {
      manifestGraceTimer = setTimeout(() => {
        manifestGraceTimer = null;
        resolve(null);
      }, 1_200);
    }),
  ]);

  const capturedEzg = ezgHandle.getCurrent();
  ezgHandle.cleanup();
  diag.setRequireBoot(reqRes);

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

  // Capture unwrapped official SCENARIO.load and expose a read-only runtime bridge
  // BEFORE installStoryHook wraps it, so the companion admin script can reuse boot state
  // and fetch pure untranslated Japanese scenario JSON (zero tokens/credentials exposed).
  const rawScenarioMod = modules.SCENARIO?.value as
    | { load?: (...args: unknown[]) => Promise<unknown> }
    | null;
  const rawScenarioModule =
    rawScenarioMod && typeof rawScenarioMod.load === 'function' ? rawScenarioMod : null;
  const rawScenarioLoadFn =
    rawScenarioModule && typeof rawScenarioModule.load === 'function'
      ? rawScenarioModule.load.bind(rawScenarioModule)
      : null;

  try {
    (getPageWindow() as unknown as Record<string, unknown>).__sczhRuntimeBridge = {
      require: reqRes.require,
      appBundle: reqRes.appBundle,
      moduleHints: loadedManifest?.manifest.moduleHints,
      rawScenarioModule,
      rawScenarioLoad: rawScenarioLoadFn,
      getStoryIndexKeys: async () => Array.from((await repo.getStoryIndex()).keys()),
      getLastStory: () => editor.getLastStory(),
    };
  } catch {
    // Non-fatal: admin script falls back to standalone boot capture
  }

  // Install remaining feature hooks concurrently; each isolates its own errors
  installStoryHook(hookCtx);
  await Promise.allSettled([
    installPhraseHook(hookCtx),
    installTextHook(hookCtx),
    fontHookStarted && fontHookPromise ? fontHookPromise : installFontHook(hookCtx),
    installResourceHook(hookCtx),
  ]);

  console.info(`[${APP_NAME}] Ready:`, diag.getSnapshot().hooks);
}

void bootstrap();
