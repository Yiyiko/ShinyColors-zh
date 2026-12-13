import type { EzgCaptureResult, RequireCaptureResult } from '../boot';
import { readCustomSource, writeCustomSource } from '../data/repository';
import {
  type StoryEditorStore,
  type StoryRadarScanResult,
  triggerTextDownload,
} from '../dev';
import type { LocateResult, ModuleName } from '../locator';
import { APP_NAME, APP_VERSION } from '../meta';
import { showToast } from './toast';

export type HookStatus = 'ok' | 'failed' | 'notFound' | 'pending';

export interface HookDiagEntry {
  status: HookStatus;
  detail?: string;
}

export interface StoryCoverageEntry {
  path: string;
  translator: string;
  isAI: boolean;
  totalLines: number;
  matchedLines: number;
  coveragePct: number;
  updatedAt: string;
}

export interface ResourceVersionMismatch {
  name: string;
  expectedVersion: string;
  actualUrl: string;
}

export interface DiagnosticsSnapshot {
  version: string;
  enabled: boolean;
  boot: {
    require: Omit<RequireCaptureResult, 'require'> & { captured: boolean };
    ezg: Omit<EzgCaptureResult, 'ezg'> & { captured: boolean };
  };
  modules: Partial<Record<ModuleName, { id: string | null; source: string }>>;
  hooks: Record<string, HookDiagEntry>;
  data: {
    source: string;
    version: string;
    upstreamCommit: string;
  };
  lastStory: StoryCoverageEntry | null;
  resourceReplacedCount: number;
  resourceMismatches: ResourceVersionMismatch[];
  errors: Array<{ scope: string; message: string; at: string }>;
}

export interface DiagnosticsPanelActions {
  editor?: StoryEditorStore;
  onBeforeShow?: () => void;
  onClearCache?: () => Promise<void> | void;
  onToggleEnabled?: () => boolean | void;
  onOpenMtSettings?: () => void;
  onOpenBilingualSettings?: () => void;
  onToggleBgmBackground?: () => boolean;
  isBgmBackgroundEnabled?: () => boolean;
  onToggleFloatingEntry?: () => boolean;
  isFloatingEntryVisible?: () => boolean;
  onToggleStoryHints?: () => boolean;
  isStoryHintsEnabled?: () => boolean;
  onToggleStoryRadar?: () => boolean;
  isStoryRadarEnabled?: () => boolean;
  getStoryRadarResult?: () => StoryRadarScanResult | null;
  onScanStoryRadar?: () => Promise<StoryRadarScanResult | null>;
  onUpdateStoryRadarBaseline?: () => StoryRadarScanResult | null;
  exportStoryRadarJson?: () => string | null;
  formatStoryRadarSummary?: () => string | null;
  getBilingualModeLabel?: () => string;
  getMtSummaryLabel?: () => string;
  getUntranslatedVoicesCsv?: () => { count: number; csv: string | null };
  onConfigureAssetGateway?: () => void;
  onPushCurrentStoryToGateway?: () => Promise<void>;
  onSyncOfficialCardsToGateway?: () => Promise<void>;
  onSyncRadarStoriesToGateway?: () => Promise<void>;
}

function pickLocalCsvFile(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.style.display = 'none';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) {
        resolve(null);
        return;
      }
      resolve(await file.text());
    });
    (document.body ?? document.documentElement).appendChild(input);
    input.click();
  });
}

export class DiagnosticsStore {
  private state: DiagnosticsSnapshot;
  private listeners = new Set<() => void>();

  constructor() {
    this.state = {
      version: APP_VERSION,
      enabled: true,
      boot: {
        require: {
          captured: false,
          method: 'timeout',
          chunkVar: null,
          appBundle: null,
          elapsedMs: 0,
        },
        ezg: {
          captured: false,
          method: 'timeout',
          elapsedMs: 0,
        },
      },
      modules: {},
      hooks: {
        story: { status: 'pending' },
        phrase: { status: 'pending' },
        text: { status: 'pending' },
        api: { status: 'pending' },
        resource: { status: 'pending' },
        font: { status: 'pending' },
      },
      data: {
        source: '未加载',
        version: '-',
        upstreamCommit: '-',
      },
      lastStory: null,
      resourceReplacedCount: 0,
      resourceMismatches: [],
      errors: [],
    };
  }

  getSnapshot(): DiagnosticsSnapshot {
    return this.state;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  setEnabled(enabled: boolean): void {
    this.state.enabled = enabled;
    this.emit();
  }

  setRequireBoot(res: RequireCaptureResult): void {
    this.state.boot.require = {
      captured: Boolean(res.require),
      method: res.method,
      chunkVar: res.chunkVar,
      appBundle: res.appBundle,
      elapsedMs: res.elapsedMs,
    };
    this.emit();
  }

  setEzgBoot(res: EzgCaptureResult): void {
    this.state.boot.ezg = {
      captured: Boolean(res.ezg),
      method: res.method,
      elapsedMs: res.elapsedMs,
    };
    this.emit();
  }

  setModules(results: Record<ModuleName, LocateResult>): void {
    const summary: Partial<Record<ModuleName, { id: string | null; source: string }>> = {};
    for (const [name, res] of Object.entries(results) as Array<[ModuleName, LocateResult]>) {
      summary[name] = { id: res.id, source: res.source };
    }
    this.state.modules = summary;
    this.emit();
  }

  setHook(name: string, status: HookStatus, detail?: string): void {
    this.state.hooks[name] = { status, detail };
    this.emit();
  }

  setDataInfo(info: Partial<DiagnosticsSnapshot['data']>): void {
    this.state.data = { ...this.state.data, ...info };
    this.emit();
  }

  setLastStory(entry: StoryCoverageEntry): void {
    this.state.lastStory = entry;
    this.emit();
  }

  recordResourceReplaced(): void {
    this.state.resourceReplacedCount += 1;
    this.emit();
  }

  recordResourceMismatch(item: ResourceVersionMismatch): void {
    if (this.state.resourceMismatches.length >= 20) return;
    if (this.state.resourceMismatches.some((x) => x.name === item.name)) return;
    this.state.resourceMismatches.push(item);
    this.emit();
  }

  recordError(scope: string, err: unknown): void {
    const message = err instanceof Error ? err.message : String(err);
    this.state.errors.push({ scope, message, at: new Date().toISOString() });
    if (this.state.errors.length > 50) {
      this.state.errors.shift();
    }
    this.emit();
  }
}

export class DiagnosticsPanel {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private visible = false;
  private unsubscribe: (() => void) | null = null;
  private keydownHandler: ((ev: KeyboardEvent) => void) | null = null;

  constructor(
    private readonly store: DiagnosticsStore,
    private readonly actions?: DiagnosticsPanelActions,
  ) {}

  toggle(): void {
    if (this.visible) {
      this.hide();
    } else {
      this.show();
    }
  }

  show(): void {
    if (typeof document === 'undefined') return;
    this.actions?.onBeforeShow?.();
    if (!this.host) {
      this.mount();
    }
    this.visible = true;
    if (this.host) {
      this.host.style.display = 'block';
    }
    this.render();
  }

  hide(): void {
    this.visible = false;
    if (this.host) {
      this.host.style.display = 'none';
    }
  }

  isVisible(): boolean {
    return this.visible;
  }

  refresh(): void {
    if (this.visible) this.render();
  }

  destroy(): void {
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.host?.remove();
    this.host = null;
    this.shadow = null;
  }

  private mount(): void {
    const host = document.createElement('div');
    host.id = 'sczh-diagnostics-host';
    host.style.position = 'fixed';
    host.style.top = 'max(12px, env(safe-area-inset-top, 12px))';
    host.style.left = '50%';
    host.style.transform = 'translateX(-50%)';
    host.style.zIndex = '2147483647';
    host.style.display = 'none';
    const shadow = host.attachShadow({ mode: 'open' });
    (document.body ?? document.documentElement).appendChild(host);
    this.host = host;
    this.shadow = shadow;
    this.unsubscribe = this.store.subscribe(() => {
      if (this.visible) this.render();
    });

    if (typeof window !== 'undefined' && !this.keydownHandler) {
      this.keydownHandler = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape' && this.visible) {
          this.hide();
        }
      };
      window.addEventListener('keydown', this.keydownHandler);
    }
  }

  private render(): void {
    if (!this.shadow) return;
    const s = this.store.getSnapshot();
    const badgeColor = (status: string): string => {
      if (status === 'ok' || status === 'true') return '#22c55e';
      if (status === 'failed') return '#ef4444';
      if (status === 'notFound') return '#f59e0b';
      return '#94a3b8';
    };

    const hasProblem =
      s.errors.length > 0 ||
      Object.values(s.hooks).some((entry) => entry.status === 'failed');

    const modRows = Object.entries(s.modules)
      .map(
        ([name, info]) =>
          `<tr><td>${name}</td><td><code>${info?.id ?? '-'}</code></td><td>${info?.source ?? '-'}</td></tr>`,
      )
      .join('');

    const hookPills = Object.entries(s.hooks)
      .map(
        ([name, entry]) =>
          `<span class="pill" title="${entry.detail ?? entry.status}"><span class="dot" style="background:${badgeColor(entry.status)}"></span>${name}</span>`,
      )
      .join('');

    const hookDetailRows = Object.entries(s.hooks)
      .map(
        ([name, entry]) =>
          `<tr><td>${name}</td><td><span class="dot" style="background:${badgeColor(entry.status)}"></span>${entry.status}</td><td>${entry.detail ?? ''}</td></tr>`,
      )
      .join('');

    const storyText = s.lastStory
      ? `${s.lastStory.matchedLines}/${s.lastStory.totalLines} (${s.lastStory.coveragePct}%) · ${s.lastStory.translator || '未知'}${s.lastStory.isAI ? ' [AI]' : ''}`
      : '尚未加载剧情';

    const voiceInfo = this.actions?.getUntranslatedVoicesCsv?.() ?? { count: 0, csv: null };
    const bgmOn = this.actions?.isBgmBackgroundEnabled?.() ?? false;
    const fabVisible = this.actions?.isFloatingEntryVisible?.() ?? false;
    const storyHintsOn = this.actions?.isStoryHintsEnabled?.() ?? false;
    const storyRadarOn = this.actions?.isStoryRadarEnabled?.() ?? false;
    const radarRes = this.actions?.getStoryRadarResult?.() ?? null;
    const radarStatusLine = radarRes
      ? `游戏共 ${radarRes.totalGameStories} 话 · 本次新增 ${radarRes.newSinceBaseline.length} 话 · 汉化未覆盖 ${radarRes.uncoveredStories.length} 话`
      : '未扫描（仅只读内存清单，不调游戏接口）';
    const biLabel = this.actions?.getBilingualModeLabel?.() ?? '设置';
    const mtLabel = this.actions?.getMtSummaryLabel?.() ?? '设置';
    const prevToolsOpen = this.shadow.getElementById('details-tools')?.hasAttribute('open') ?? false;
    const prevTechOpen = this.shadow.getElementById('details-tech')?.hasAttribute('open') ?? false;

    this.shadow.innerHTML = `
      <style>
        .card {
          box-sizing: border-box;
          width: 440px;
          max-width: calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
          max-height: calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          overflow-y: auto;
          overscroll-behavior: contain;
          background: rgba(15, 23, 42, 0.96); color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.42); border-radius: 12px;
          padding: 13px 15px; font: 12px/1.45 system-ui, -apple-system, sans-serif;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55); text-align: left;
        }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
        .title { font-weight: 700; font-size: 14px; color: #38bdf8; }
        .quick-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 10px; }
        .q-tile {
          background: rgba(30, 41, 59, 0.84); border: 1px solid #334155; border-radius: 8px;
          padding: 7px 10px; display: flex; justify-content: space-between; align-items: center;
          gap: 6px; cursor: pointer; color: #f1f5f9; text-align: left;
          font: 12px/1.3 system-ui, -apple-system, sans-serif;
          transition: border-color 0.14s, background 0.14s;
        }
        .q-tile:hover { background: rgba(51, 65, 85, 0.88); border-color: #64748b; }
        .q-tile.active {
          background: rgba(16, 185, 129, 0.15); border-color: rgba(52, 211, 153, 0.55);
        }
        .q-name { font-weight: 600; font-size: 11.5px; }
        .q-val {
          font-size: 10px; padding: 1px 6px; border-radius: 99px; white-space: nowrap;
          background: rgba(56, 189, 248, 0.16); color: #7dd3fc;
        }
        .q-tile.active .q-val { background: rgba(16, 185, 129, 0.24); color: #6ee7b7; }
        .q-val.off { background: rgba(148, 163, 184, 0.16); color: #94a3b8; }
        .summary {
          background: rgba(30, 41, 59, 0.48); border: 1px solid rgba(71, 85, 105, 0.45);
          border-radius: 9px; padding: 9px 11px; margin-bottom: 9px;
        }
        .sum-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 11.5px; margin-bottom: 5px; }
        .sum-row:last-of-type { margin-bottom: 0; }
        .sum-k { color: #94a3b8; flex: 0 0 auto; }
        .sum-v { color: #f1f5f9; font-weight: 600; text-align: right; overflow: hidden; text-overflow: ellipsis; }
        .inline-toggle {
          background: rgba(30, 41, 59, 0.9); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.4);
          border-radius: 99px; padding: 1px 8px; font-size: 10.5px; cursor: pointer; margin-left: 6px;
        }
        .inline-toggle:hover { background: rgba(51, 65, 85, 0.95); }
        .pills {
          display: flex; flex-wrap: wrap; gap: 5px;
          margin-top: 8px; padding-top: 7px; border-top: 1px solid rgba(71, 85, 105, 0.4);
        }
        .pill {
          display: inline-flex; align-items: center; gap: 4px;
          background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(148, 163, 184, 0.24);
          border-radius: 99px; padding: 2px 7px; font-size: 10.5px; color: #cbd5e1;
        }
        .dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; }
        details.tech {
          background: rgba(30, 41, 59, 0.45); border: 1px dashed rgba(148, 163, 184, 0.3);
          border-radius: 8px; padding: 6px 10px; margin-bottom: 8px;
        }
        details.tech summary {
          cursor: pointer; font-size: 11px; color: #94a3b8; user-select: none; list-style: none;
        }
        details.tech summary::-webkit-details-marker { display: none; }
        details.tech[open] summary { color: #7dd3fc; margin-bottom: 7px; }
        .tool-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .tool-toggle { width: 100%; margin-bottom: 7px; }
        .tool-sub { font-weight: 400; font-size: 10.5px; color: #94a3b8; }
        h4 { margin: 8px 0 4px; font-size: 10.5px; text-transform: uppercase; color: #94a3b8; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        td { padding: 3px 4px; border-bottom: 1px solid rgba(148, 163, 184, 0.16); word-break: break-word; }
        code { background: rgba(148, 163, 184, 0.16); padding: 1px 4px; border-radius: 4px; font-family: ui-monospace, monospace; font-size: 10.5px; }
        .muted { color: #94a3b8; font-size: 11px; }
        .btns { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 2px; }
        button.btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 5px 10px; cursor: pointer; font-size: 11.5px;
        }
        button.btn:hover { background: #334155; }
        button.tool-btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 5px 8px; cursor: pointer; font-size: 11px; text-align: left;
        }
        button.tool-btn:hover { background: #334155; }

        @media (max-width: 460px) {
          .card { padding: 11px 12px; }
          .quick-grid, .tool-grid { grid-template-columns: 1fr; }
        }
        @media (max-height: 500px) {
          .card {
            padding: 9px 11px;
            max-height: calc(100dvh - 14px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          }
          .quick-grid { gap: 5px; margin-bottom: 7px; }
          .q-tile { padding: 5px 8px; }
          .summary { padding: 7px 9px; margin-bottom: 7px; }
        }
      </style>
      <div class="card">
        <div class="hdr">
          <div class="title">${APP_NAME} v${s.version}</div>
          <button type="button" class="btn" id="btn-close">关闭</button>
        </div>

        <div class="quick-grid">
          <button type="button" class="q-tile" id="btn-bilingual">
            <span class="q-name">双语字幕</span>
            <span class="q-val">${biLabel} ▸</span>
          </button>
          <button type="button" class="q-tile" id="btn-mt">
            <span class="q-name">实时机翻</span>
            <span class="q-val ${mtLabel === '已关闭' ? 'off' : ''}">${mtLabel} ▸</span>
          </button>
          <button type="button" class="q-tile ${bgmOn ? 'active' : ''}" id="btn-bgm">
            <span class="q-name">BGM 后台播放</span>
            <span class="q-val ${bgmOn ? '' : 'off'}">${bgmOn ? '已开启' : '已关闭'}</span>
          </button>
          <button type="button" class="q-tile ${fabVisible ? 'active' : ''}" id="btn-fab">
            <span class="q-name">页内悬浮入口</span>
            <span class="q-val ${fabVisible ? '' : 'off'}">${fabVisible ? '已显示' : '已隐藏'}</span>
          </button>
        </div>

        <div class="summary">
          <div class="sum-row">
            <span class="sum-k">汉化总开关 / 数据</span>
            <span class="sum-v">
              ${s.enabled ? '已启用' : '已暂停'} · v${s.data.version}
              <button type="button" class="inline-toggle" id="btn-toggle-enabled">${s.enabled ? '停用' : '启用'}</button>
            </span>
          </div>
          <div class="sum-row">
            <span class="sum-k">当前剧情覆盖</span>
            <span class="sum-v">${storyText}</span>
          </div>
          <div class="pills">${hookPills}</div>
        </div>

        <details class="tech" id="details-tools" ${prevToolsOpen ? 'open' : ''}>
          <summary>▸ 译者与数据工具（CSV 导入导出 / 数据源 / 清缓存）</summary>
          <button type="button" class="q-tile tool-toggle ${storyHintsOn ? 'active' : ''}" id="btn-story-hints">
            <span class="q-name">进剧情底部提示弹窗<span class="tool-sub">（预览 / 机翻 / 未翻）</span></span>
            <span class="q-val ${storyHintsOn ? '' : 'off'}">${storyHintsOn ? '已开启' : '已关闭'}</span>
          </button>
          <button type="button" class="q-tile tool-toggle ${storyRadarOn ? 'active' : ''}" id="btn-story-radar">
            <span class="q-name">新剧情雷达<span class="tool-sub">（只读清单，默认关闭）</span></span>
            <span class="q-val ${storyRadarOn ? '' : 'off'}">${storyRadarOn ? '已开启' : '已关闭'}</span>
          </button>
          <div class="muted" style="margin:-2px 0 8px;padding:0 2px">${radarStatusLine}</div>
          <div class="tool-grid">
            <button type="button" class="tool-btn" id="btn-radar-scan">立即扫描游戏新剧情</button>
            <button type="button" class="tool-btn" id="btn-radar-export">导出雷达清单 JSON</button>
            <button type="button" class="tool-btn" id="btn-radar-baseline">更新雷达基线</button>
            <button type="button" class="tool-btn" id="btn-export-story">导出当前剧情原文 CSV</button>
            <button type="button" class="tool-btn" id="btn-import-preview">导入本地剧情 CSV 预览</button>
            <button type="button" class="tool-btn" id="btn-export-untrans">导出未翻剧情清单</button>
            <button type="button" class="tool-btn" id="btn-export-voices">导出未翻语音 CSV (${voiceInfo.count})</button>
            <button type="button" class="tool-btn" id="btn-custom-source">设置自定义数据源 URL</button>
            <button type="button" class="tool-btn" id="btn-clear">清空本地翻译缓存</button>
            <button type="button" class="tool-btn" id="btn-gateway-cfg">配置自有资源网关</button>
            <button type="button" class="tool-btn" id="btn-gateway-story">推送当前剧情到自有源</button>
            <button type="button" class="tool-btn" id="btn-gateway-cards">官服直采最新卡图+剧情</button>
            <button type="button" class="tool-btn" id="btn-gateway-radar-stories">直采雷达新剧情 JSON</button>
          </div>
        </details>

        <details class="tech" id="details-tech" ${prevTechOpen || hasProblem ? 'open' : ''}>
          <summary>▸ 底层运行详情（Boot / 模块 ID / 错误日志 ${s.errors.length}）</summary>
          <div class="muted">主包：<code>${s.boot.require.appBundle ?? '未知'}</code> · 源：<code>${s.data.source}</code> · 上游：<code>${s.data.upstreamCommit}</code></div>
          <h4>Boot 捕获</h4>
          <div>require: <b>${s.boot.require.captured ? 'OK' : 'FAIL'}</b> (${s.boot.require.method}, ${s.boot.require.elapsedMs}ms, chunk=<code>${s.boot.require.chunkVar ?? '-'}</code>)</div>
          <div>ezg: <b>${s.boot.ezg.captured ? 'OK' : 'FAIL'}</b> (${s.boot.ezg.method}, ${s.boot.ezg.elapsedMs}ms)</div>
          <h4>模块定位</h4>
          <table><tbody>${modRows || '<tr><td colspan="3" class="muted">等待定位...</td></tr>'}</tbody></table>
          <h4>Hook 明细</h4>
          <table><tbody>${hookDetailRows}</tbody></table>
          <h4>最近错误 (${s.errors.length})</h4>
          <div class="muted">${s.errors.slice(-3).map((e) => `[${e.scope}] ${e.message}`).join('<br/>') || '无'}</div>
        </details>

        <div class="btns">
          <button type="button" class="btn" id="btn-copy">复制诊断报告</button>
          <button type="button" class="btn" id="btn-copy-voices">复制未翻语音(${voiceInfo.count})</button>
        </div>
      </div>
    `;

    this.shadow.getElementById('btn-close')?.addEventListener('click', () => this.hide());
    this.shadow.getElementById('btn-bilingual')?.addEventListener('click', () => {
      this.actions?.onOpenBilingualSettings?.();
    });
    this.shadow.getElementById('btn-mt')?.addEventListener('click', () => {
      this.actions?.onOpenMtSettings?.();
    });
    this.shadow.getElementById('btn-bgm')?.addEventListener('click', () => {
      const next = this.actions?.onToggleBgmBackground?.();
      if (typeof next === 'boolean') {
        showToast(`BGM 后台播放已${next ? '开启（切后台不断音）' : '关闭'}`, { variant: 'info' });
      }
      this.render();
    });
    this.shadow.getElementById('btn-fab')?.addEventListener('click', () => {
      const next = this.actions?.onToggleFloatingEntry?.();
      if (typeof next === 'boolean') {
        showToast(`页内悬浮入口已${next ? '显示' : '隐藏'}`, { variant: 'info' });
      }
      this.render();
    });
    this.shadow.getElementById('btn-story-hints')?.addEventListener('click', () => {
      const next = this.actions?.onToggleStoryHints?.();
      if (typeof next === 'boolean') {
        showToast(`进剧情底部提示弹窗已${next ? '开启' : '关闭'}`, { variant: 'info' });
      }
      this.render();
    });
    this.shadow.getElementById('btn-story-radar')?.addEventListener('click', () => {
      const next = this.actions?.onToggleStoryRadar?.();
      if (typeof next === 'boolean') {
        showToast(
          next ? '新剧情雷达已开启（启动后自动只读扫描）' : '新剧情雷达已关闭',
          { variant: 'info' },
        );
      }
      this.render();
    });
    this.shadow.getElementById('btn-radar-scan')?.addEventListener('click', async () => {
      const res = await this.actions?.onScanStoryRadar?.();
      if (!res) {
        showToast('游戏资源清单尚未就绪，请进入游戏主页后再扫描', { variant: 'warn' });
        return;
      }
      const summary = this.actions?.formatStoryRadarSummary?.();
      if (summary && res.newSinceBaseline.length > 0) {
        void navigator.clipboard?.writeText(summary);
      }
      showToast(
        res.hasBaseline
          ? `雷达扫描完成：新增 ${res.newSinceBaseline.length} 话，汉化未覆盖 ${res.uncoveredStories.length} 话`
          : `首次扫描已建基线（共 ${res.totalGameStories} 话，汉化未覆盖 ${res.uncoveredStories.length} 话）`,
        { variant: 'info' },
      );
      this.render();
    });
    this.shadow.getElementById('btn-radar-export')?.addEventListener('click', () => {
      const json = this.actions?.exportStoryRadarJson?.();
      if (!json) {
        showToast('请先点击「立即扫描游戏新剧情」后再导出', { variant: 'warn' });
        return;
      }
      triggerTextDownload(
        `sczh-story-radar-${Date.now()}.json`,
        json,
        'application/json;charset=utf-8',
      );
      showToast('已导出新剧情雷达清单 JSON', { variant: 'info' });
    });
    this.shadow.getElementById('btn-radar-baseline')?.addEventListener('click', () => {
      const updated = this.actions?.onUpdateStoryRadarBaseline?.();
      if (!updated) {
        showToast('请先扫描一次后再更新基线', { variant: 'warn' });
        return;
      }
      showToast(`已将当前 ${updated.totalGameStories} 话设为最新雷达基线`, { variant: 'info' });
      this.render();
    });
    this.shadow.getElementById('btn-toggle-enabled')?.addEventListener('click', () => {
      const next = this.actions?.onToggleEnabled?.();
      const label = typeof next === 'boolean' ? (next ? '启用' : '停用') : '已切换';
      showToast(`${APP_NAME} 汉化开关：${label}，刷新页面后生效`, { variant: 'info' });
      this.render();
    });
    this.shadow.getElementById('btn-export-story')?.addEventListener('click', () => {
      const exported = this.actions?.editor?.exportLastStoryCsv();
      if (!exported) {
        showToast('当前尚未加载任何剧情，无法导出 CSV', { variant: 'warn' });
        return;
      }
      triggerTextDownload(exported.filename, exported.content);
      showToast(`已导出：${exported.filename}`, { variant: 'info' });
    });
    this.shadow.getElementById('btn-import-preview')?.addEventListener('click', async () => {
      const text = await pickLocalCsvFile();
      if (!text) return;
      const parsed = this.actions?.editor?.setPreviewCsv(text);
      if (!parsed) {
        showToast('CSV 缺少有效 info 行，无法绑定剧情路径', { variant: 'warn' });
        return;
      }
      showToast(`已载入本地预览（${parsed.infoPath}），重新进入剧情生效`, { variant: 'info' });
    });
    this.shadow.getElementById('btn-export-untrans')?.addEventListener('click', () => {
      const bundle = this.actions?.editor?.exportUntranslatedBundle() ?? {};
      const count = Object.keys(bundle).length;
      if (count === 0) {
        showToast('本次会话暂未记录到未翻译剧情', { variant: 'info' });
        return;
      }
      triggerTextDownload(
        `sczh-untranslated-${Date.now()}.json`,
        JSON.stringify(bundle, null, 2) + '\n',
        'application/json;charset=utf-8',
      );
      showToast(`已导出 ${count} 篇未翻译剧情原文包`, { variant: 'info' });
    });
    this.shadow.getElementById('btn-export-voices')?.addEventListener('click', () => {
      const latest = this.actions?.getUntranslatedVoicesCsv?.();
      if (!latest?.csv || latest.count === 0) {
        showToast('本次会话暂未记录到未翻译主页/培育语音', { variant: 'info' });
        return;
      }
      triggerTextDownload(`sczh-untranslated-voices-${Date.now()}.csv`, latest.csv);
      showToast(`已导出 ${latest.count} 条未翻译语音 CSV`, { variant: 'info' });
    });
    this.shadow.getElementById('btn-custom-source')?.addEventListener('click', () => {
      const current = readCustomSource() ?? '';
      const next = prompt(
        '输入自定义数据源根 URL（例如 http://127.0.0.1:8787/），留空则恢复默认 GitHub Pages / jsDelivr 源：',
        current,
      );
      if (next === null) return;
      writeCustomSource(next);
      showToast(
        next.trim() ? `自定义源已设为：${next.trim()}（刷新生效）` : '已恢复默认数据源（刷新生效）',
        { variant: 'info' },
      );
    });
    this.shadow.getElementById('btn-clear')?.addEventListener('click', async () => {
      await this.actions?.onClearCache?.();
      showToast('本地翻译缓存已清空', { variant: 'info' });
    });
    this.shadow.getElementById('btn-gateway-cfg')?.addEventListener('click', () => {
      this.actions?.onConfigureAssetGateway?.();
    });
    this.shadow.getElementById('btn-gateway-story')?.addEventListener('click', () => {
      void this.actions?.onPushCurrentStoryToGateway?.();
    });
    this.shadow.getElementById('btn-gateway-cards')?.addEventListener('click', () => {
      void this.actions?.onSyncOfficialCardsToGateway?.();
    });
    this.shadow.getElementById('btn-gateway-radar-stories')?.addEventListener('click', () => {
      void this.actions?.onSyncRadarStoriesToGateway?.();
    });
    this.shadow.getElementById('btn-copy')?.addEventListener('click', () => {
      const text = JSON.stringify(this.store.getSnapshot(), null, 2);
      void navigator.clipboard?.writeText(text);
      showToast('诊断报告已复制到剪贴板', { variant: 'info' });
    });
    this.shadow.getElementById('btn-copy-voices')?.addEventListener('click', () => {
      const latest = this.actions?.getUntranslatedVoicesCsv?.();
      if (latest?.csv) {
        void navigator.clipboard?.writeText(latest.csv);
        showToast(`已复制 ${latest.count} 条未翻语音 CSV`, { variant: 'info' });
      } else {
        showToast('当前暂未记录未翻语音', { variant: 'info' });
      }
    });
  }
}
