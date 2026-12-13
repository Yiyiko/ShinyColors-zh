import { attachPanelDrag } from './drag';
import { showToast } from './toast';

export type CollectLogLevel = 'info' | 'ok' | 'skip' | 'warn' | 'err';

export interface CollectProgressStats {
  uploadedImages: number;
  uploadedStories: number;
  uploadedWhispers: number;
  upsertedCatalog: number;
  skipped: number;
  failed: number;
}

export interface DirectCollectPanelCallbacks {
  onAbort?: () => void;
  onCollectWhisperCard?: (supportIdolId: string) => void;
  onScanWhisperCards?: () => void;
}

function nowTimeStr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export class DirectCollectPanel {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private detachDrag: (() => void) | null = null;
  private pos: { left: number; top: number } | null = null;
  private logs: Array<{ time: string; level: CollectLogLevel; text: string }> = [];
  private running = false;
  private onAbortCb: (() => void) | null = null;
  private onCollectWhisperCardCb: ((supportIdolId: string) => void) | null = null;
  private onScanWhisperCardsCb: (() => void) | null = null;

  show(callbacks?: DirectCollectPanelCallbacks): void {
    if (typeof document === 'undefined') return;
    if (callbacks?.onAbort) this.onAbortCb = callbacks.onAbort;
    if (callbacks?.onCollectWhisperCard) {
      this.onCollectWhisperCardCb = callbacks.onCollectWhisperCard;
    }
    if (callbacks?.onScanWhisperCards) {
      this.onScanWhisperCardsCb = callbacks.onScanWhisperCards;
    }
    if (!this.host) this.mount();
    if (this.host) this.host.style.display = 'block';
  }

  setWhisperInput(id: string): void {
    const input = this.shadow?.getElementById('dc-whisper-id') as HTMLInputElement | null;
    if (input) input.value = id;
  }

  hide(): void {
    if (this.host) this.host.style.display = 'none';
  }

  reset(initialLabel = '准备开始一键直采...'): void {
    this.logs = [];
    this.running = true;
    this.show();
    this.setProgress(0, initialLabel);
    this.setStats({
      uploadedImages: 0,
      uploadedStories: 0,
      uploadedWhispers: 0,
      upsertedCatalog: 0,
      skipped: 0,
      failed: 0,
    });
    this.setRunningState(true);
    const logEl = this.shadow?.getElementById('dc-log');
    if (logEl) logEl.innerHTML = '';
  }

  setProgress(pct: number, label: string): void {
    if (!this.shadow) return;
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const bar = this.shadow.getElementById('dc-bar') as HTMLElement | null;
    const pctEl = this.shadow.getElementById('dc-pct');
    const lblEl = this.shadow.getElementById('dc-label');
    if (bar) bar.style.width = `${clamped}%`;
    if (pctEl) pctEl.textContent = `${clamped}%`;
    if (lblEl) lblEl.textContent = label;
  }

  setStats(stats: CollectProgressStats): void {
    if (!this.shadow) return;
    const set = (id: string, val: string) => {
      const el = this.shadow?.getElementById(id);
      if (el) el.textContent = val;
    };
    set('dc-img', `+${stats.uploadedImages}`);
    set('dc-story', `+${stats.uploadedStories}`);
    set('dc-whisper', `+${stats.uploadedWhispers}`);
    set('dc-cat', `+${stats.upsertedCatalog}`);
    set('dc-skip', `${stats.skipped} / ${stats.failed}`);
  }

  setRunningState(isRunning: boolean, finalStatus?: string): void {
    this.running = isRunning;
    if (!this.shadow) return;
    const stopBtn = this.shadow.getElementById('dc-stop') as HTMLButtonElement | null;
    const whisperRunBtn = this.shadow.getElementById('dc-whisper-run') as HTMLButtonElement | null;
    const whisperScanBtn = this.shadow.getElementById('dc-whisper-scan') as HTMLButtonElement | null;
    const badge = this.shadow.getElementById('dc-state');
    if (stopBtn) {
      stopBtn.disabled = !isRunning;
      stopBtn.textContent = isRunning ? '停止采集' : '已结束';
    }
    if (whisperRunBtn) whisperRunBtn.disabled = isRunning;
    if (whisperScanBtn) whisperScanBtn.disabled = isRunning;
    if (badge) {
      badge.textContent = finalStatus ?? (isRunning ? '采集中' : '已完成');
      badge.style.background = isRunning
        ? 'rgba(56, 189, 248, 0.2)'
        : 'rgba(16, 185, 129, 0.22)';
      badge.style.color = isRunning ? '#7dd3fc' : '#6ee7b7';
    }
  }

  appendLog(level: CollectLogLevel, text: string): void {
    const entry = { time: nowTimeStr(), level, text };
    this.logs.push(entry);
    if (this.logs.length > 300) this.logs.shift();

    const logEl = this.shadow?.getElementById('dc-log');
    if (!logEl) return;

    const row = document.createElement('div');
    row.className = `log-row lv-${level}`;
    const tag =
      level === 'ok'
        ? 'OK'
        : level === 'skip'
          ? 'SKIP'
          : level === 'warn'
            ? 'WARN'
            : level === 'err'
              ? 'ERR'
              : 'INFO';
    row.innerHTML = `<span class="t">${entry.time}</span><span class="lv">${tag}</span><span class="msg">${escapeHtml(text)}</span>`;
    logEl.appendChild(row);
    while (logEl.childElementCount > 300) {
      logEl.firstElementChild?.remove();
    }
    logEl.scrollTop = logEl.scrollHeight;
  }

  getPlainLogs(): string {
    return this.logs.map((l) => `[${l.time}] [${l.level.toUpperCase()}] ${l.text}`).join('\n');
  }

  destroy(): void {
    this.detachDrag?.();
    this.detachDrag = null;
    this.host?.remove();
    this.host = null;
    this.shadow = null;
  }

  private mount(): void {
    const host = document.createElement('div');
    host.id = 'sczh-direct-collect-host';
    host.style.position = 'fixed';
    host.style.top = '56px';
    host.style.left = '50%';
    host.style.transform = 'translateX(-50%)';
    host.style.zIndex = '2147483647';
    host.style.display = 'none';
    const shadow = host.attachShadow({ mode: 'open' });
    (document.body ?? document.documentElement).appendChild(host);
    this.host = host;
    this.shadow = shadow;

    shadow.innerHTML = `
      <style>
        .card {
          box-sizing: border-box;
          width: 470px;
          max-width: calc(100vw - 16px);
          background: rgba(10, 17, 32, 0.97);
          color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.5);
          border-radius: 13px;
          padding: 12px 14px;
          font: 12px/1.45 system-ui, -apple-system, sans-serif;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
          text-align: left;
        }
        .hdr {
          display: flex; align-items: center; justify-content: space-between;
          gap: 8px; padding-bottom: 8px; margin-bottom: 9px;
          border-bottom: 1px solid rgba(71, 85, 105, 0.45);
        }
        .hdr-left { display: flex; align-items: center; gap: 7px; min-width: 0; }
        .grip { color: #64748b; font-size: 13px; letter-spacing: -1px; }
        .title { font-weight: 700; font-size: 13.5px; color: #38bdf8; }
        .state {
          font-size: 10px; font-weight: 600; padding: 1px 7px; border-radius: 99px;
          background: rgba(56, 189, 248, 0.2); color: #7dd3fc;
        }
        .prog-head {
          display: flex; justify-content: space-between; align-items: center;
          gap: 8px; font-size: 11.5px; margin-bottom: 5px;
        }
        #dc-label { color: #cbd5e1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #dc-pct { font-family: ui-monospace, monospace; font-weight: 700; color: #38bdf8; flex: 0 0 auto; }
        .track {
          height: 7px; border-radius: 99px; background: rgba(51, 65, 85, 0.85);
          overflow: hidden; margin-bottom: 10px;
        }
        #dc-bar {
          height: 100%; width: 0%; border-radius: 99px;
          background: linear-gradient(90deg, #0ea5e9, #38bdf8, #34d399);
          transition: width 0.2s ease;
        }
        .stats {
          display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; margin-bottom: 9px;
        }
        .stat {
          background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(71, 85, 105, 0.45);
          border-radius: 8px; padding: 5px 6px; text-align: center;
        }
        .stat-k { font-size: 9.5px; color: #94a3b8; }
        .stat-v { font-family: ui-monospace, monospace; font-size: 12.5px; font-weight: 700; color: #f8fafc; margin-top: 1px; }
        .whisper-bar {
          display: flex; align-items: center; gap: 6px; margin-bottom: 9px;
          padding: 6px 8px; border-radius: 8px;
          background: rgba(30, 41, 59, 0.56); border: 1px solid rgba(168, 85, 247, 0.35);
        }
        .whisper-input {
          flex: 1; min-width: 0; background: rgba(2, 6, 23, 0.85); color: #f8fafc;
          border: 1px solid rgba(71, 85, 105, 0.7); border-radius: 6px;
          padding: 4px 8px; font: 11.5px ui-monospace, SFMono-Regular, Consolas, monospace;
          outline: none;
        }
        .whisper-input:focus { border-color: #c084fc; }
        .btn-whisper {
          border-color: rgba(192, 132, 252, 0.5); background: rgba(147, 51, 234, 0.22); color: #e9d5ff;
          flex: 0 0 auto; padding: 4px 9px; font-size: 11px;
        }
        .btn-whisper:hover:not(:disabled) { background: rgba(147, 51, 234, 0.36); }
        #dc-log {
          height: 220px; overflow-y: auto; overscroll-behavior: contain;
          background: rgba(2, 6, 23, 0.86); border: 1px solid rgba(51, 65, 85, 0.65);
          border-radius: 8px; padding: 7px 9px;
          font: 11px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
        }
        .log-row { display: flex; gap: 6px; align-items: baseline; margin-bottom: 2px; word-break: break-all; }
        .log-row .t { color: #64748b; flex: 0 0 auto; }
        .log-row .lv {
          flex: 0 0 36px; text-align: center; font-size: 9.5px; font-weight: 700;
          border-radius: 4px; padding: 0 3px;
        }
        .lv-info .lv { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; }
        .lv-ok .lv { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
        .lv-skip .lv { background: rgba(148, 163, 184, 0.18); color: #cbd5e1; }
        .lv-warn .lv { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
        .lv-err .lv { background: rgba(239, 68, 68, 0.22); color: #fca5a5; }
        .lv-ok .msg { color: #d1fae5; }
        .lv-warn .msg { color: #fde68a; }
        .lv-err .msg { color: #fecaca; }
        .lv-skip .msg { color: #94a3b8; }
        .btns { display: flex; justify-content: flex-end; gap: 7px; margin-top: 10px; }
        .btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 7px; padding: 5px 11px; cursor: pointer; font-size: 11.5px; font-weight: 600;
        }
        .btn:hover:not(:disabled) { background: #334155; }
        .btn:disabled { opacity: 0.45; cursor: not-allowed; }
        .btn-stop { border-color: rgba(244, 63, 94, 0.55); background: rgba(225, 29, 72, 0.2); color: #fda4af; }
        .btn-stop:hover:not(:disabled) { background: rgba(225, 29, 72, 0.34); }
      </style>
      <div class="card">
        <div class="hdr" id="dc-drag-hdr" title="按住此处可拖动窗口">
          <div class="hdr-left">
            <span class="grip">⋮⋮</span>
            <span class="title">一键直采 · 实时进度</span>
            <span class="state" id="dc-state">采集中</span>
          </div>
          <button type="button" class="btn" id="dc-close">隐藏</button>
        </div>

        <div class="prog-head">
          <span id="dc-label">准备中...</span>
          <span id="dc-pct">0%</span>
        </div>
        <div class="track"><div id="dc-bar"></div></div>

        <div class="stats">
          <div class="stat"><div class="stat-k">新传卡图</div><div class="stat-v" id="dc-img">+0</div></div>
          <div class="stat"><div class="stat-k">新传剧情</div><div class="stat-v" id="dc-story">+0</div></div>
          <div class="stat"><div class="stat-k">新传耳语</div><div class="stat-v" id="dc-whisper">+0</div></div>
          <div class="stat"><div class="stat-k">登记目录</div><div class="stat-v" id="dc-cat">+0</div></div>
          <div class="stat"><div class="stat-k">跳过 / 失败</div><div class="stat-v" id="dc-skip">0 / 0</div></div>
        </div>

        <div class="whisper-bar">
          <input
            type="text"
            class="whisper-input"
            id="dc-whisper-id"
            placeholder="S 卡耳语 ID（如 2040120190）"
            inputmode="numeric"
            spellcheck="false"
          />
          <button type="button" class="btn btn-whisper" id="dc-whisper-run">定向采耳语</button>
          <button type="button" class="btn" id="dc-whisper-scan" style="padding:4px 8px;font-size:11px;flex:0 0 auto">检测耳语卡</button>
        </div>

        <div id="dc-log"></div>

        <div class="btns">
          <button type="button" class="btn" id="dc-copy">复制日志</button>
          <button type="button" class="btn btn-stop" id="dc-stop">停止采集</button>
        </div>
      </div>
    `;

    const hdr = shadow.getElementById('dc-drag-hdr');
    if (hdr) {
      this.detachDrag = attachPanelDrag({
        host,
        handle: hdr,
        positionRef: this.pos,
        onPositionChange: (p) => {
          this.pos = p;
        },
      });
    }

    shadow.getElementById('dc-close')?.addEventListener('click', () => this.hide());
    shadow.getElementById('dc-copy')?.addEventListener('click', () => {
      const txt = this.getPlainLogs();
      if (!txt) {
        showToast('暂无采集日志可复制', { variant: 'info' });
        return;
      }
      void navigator.clipboard?.writeText(txt);
      showToast('已复制一键直采日志到剪贴板', { variant: 'info' });
    });
    shadow.getElementById('dc-stop')?.addEventListener('click', () => {
      if (!this.running) return;
      this.appendLog('warn', '收到停止请求，正在中止当前采集...');
      this.onAbortCb?.();
    });
    const runWhisperInput = () => {
      if (this.running) return;
      const input = shadow.getElementById('dc-whisper-id') as HTMLInputElement | null;
      const val = (input?.value || '').trim();
      this.onCollectWhisperCardCb?.(val);
    };
    shadow.getElementById('dc-whisper-run')?.addEventListener('click', runWhisperInput);
    shadow.getElementById('dc-whisper-id')?.addEventListener('keydown', (ev) => {
      if ((ev as KeyboardEvent).key === 'Enter') runWhisperInput();
    });
    shadow.getElementById('dc-whisper-scan')?.addEventListener('click', () => {
      if (this.running) return;
      this.onScanWhisperCardsCb?.();
    });
  }
}
