import {
  type BilingualConfig,
  type BilingualMode,
  type BilingualStore,
  computeInBoxLayout,
  DEFAULT_BILINGUAL_CONFIG,
} from '../core/bilingual';
import { APP_NAME } from '../meta';
import { showToast } from './toast';

export interface BilingualPanelOptions {
  onBeforeShow?: () => void;
}

const MODE_CARDS: ReadonlyArray<{
  mode: BilingualMode;
  title: string;
  shortTitle: string;
  tag: string;
  desc: string;
}> = [
  {
    mode: 'off',
    title: '关闭双语',
    shortTitle: '关闭双语',
    tag: '默认',
    desc: '仅中文译文，保持原版对话框',
  },
  {
    mode: 'in-box',
    title: '方案 3 · 框内双层',
    shortTitle: '方案 3 双层',
    tag: '原生一体',
    desc: '上层小号日文 + 下层主号中文',
  },
  {
    mode: 'float-jp',
    title: '方案 4A · 悬浮日文条',
    shortTitle: '方案 4A 悬浮',
    tag: '划词复制',
    desc: '框内大字中文，框顶毛玻璃日文',
  },
  {
    mode: 'bottom-cn',
    title: '方案 4B · 底部字幕',
    shortTitle: '方案 4B 底部',
    tag: '双语录屏',
    desc: '框内日文 + 画布底部描边中文',
  },
];

export function formatBilingualModeLabel(mode: BilingualMode): string {
  switch (mode) {
    case 'in-box':
      return '方案 3';
    case 'float-jp':
      return '方案 4A';
    case 'bottom-cn':
      return '方案 4B';
    case 'off':
    default:
      return '已关闭';
  }
}

const PREVIEW_SAMPLES = {
  normal: {
    jp: '……と、こんな感じかな\nもし何かあったらなんでも相談してくれ',
    cn: '……大致就是这些内容了，\n要是有什么问题，随时找我商量。',
  },
  long: {
    jp: '次のライブは普段より規模も大きくて、プレッシャーも相当かかると思うけど\n美琴ならきっとステージの上で最高のパフォーマンスを見せてくれるって信じてるよ',
    cn: '下次演出的规模比平时大得多，身上的压力肯定也会相当沉重，\n不过我相信美琴一定能在舞台上展现出最棒的演出表现的。',
  },
} as const;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export class BilingualSettingsPanel {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private visible = false;
  private previewLong = false;
  private keydownHandler: ((ev: KeyboardEvent) => void) | null = null;

  constructor(
    private readonly store: BilingualStore,
    private readonly options: BilingualPanelOptions = {},
  ) {}

  toggle(): void {
    if (this.visible) this.hide();
    else this.show();
  }

  show(): void {
    if (typeof document === 'undefined') return;
    this.options.onBeforeShow?.();
    if (!this.host) this.mount();
    this.visible = true;
    if (this.host) this.host.style.display = 'block';
    this.render();
  }

  hide(): void {
    this.visible = false;
    if (this.host) this.host.style.display = 'none';
  }

  isVisible(): boolean {
    return this.visible;
  }

  destroy(): void {
    if (this.keydownHandler && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keydownHandler);
      this.keydownHandler = null;
    }
    this.host?.remove();
    this.host = null;
    this.shadow = null;
  }

  private mount(): void {
    const host = document.createElement('div');
    host.id = 'sczh-bilingual-panel-host';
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

    if (typeof window !== 'undefined' && !this.keydownHandler) {
      this.keydownHandler = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape' && this.visible) {
          this.hide();
        }
      };
      window.addEventListener('keydown', this.keydownHandler);
    }
  }

  private renderPreviewHtml(cfg: BilingualConfig): string {
    const sample = this.previewLong ? PREVIEW_SAMPLES.long : PREVIEW_SAMPLES.normal;
    const jpHtml = escapeHtml(sample.jp).replace(/\n/g, '<br/>');
    const cnHtml = escapeHtml(sample.cn).replace(/\n/g, '<br/>');

    if (cfg.mode === 'off') {
      return `
        <div class="pv-stage">
          <div class="pv-box">
            <div class="pv-name">✦ 制作人</div>
            <div class="pv-cn-main">${cnHtml}</div>
          </div>
        </div>
      `;
    }

    if (cfg.mode === 'in-box') {
      const layout = computeInBoxLayout({
        jp: sample.jp,
        cn: sample.cn,
        baseFontSize: 15,
        baseLineHeight: 20,
        maxWidth: 420,
        maxHeight: 68,
        jpScale: cfg.inBoxJpScale,
        cnScale: cfg.inBoxCnScale,
      });
      return `
        <div class="pv-stage">
          <div class="pv-box">
            <div class="pv-name">✦ 制作人</div>
            <div class="pv-inbox-jp" style="font-size:${layout.jpFontSize}px;line-height:${layout.jpLineHeight}px;">${escapeHtml(layout.jpText).replace(/\n/g, '<br/>')}</div>
            <div class="pv-inbox-cn" style="font-size:${layout.cnFontSize}px;line-height:${layout.cnLineHeight}px;margin-top:4px;">${escapeHtml(layout.cnText).replace(/\n/g, '<br/>')}</div>
          </div>
        </div>
      `;
    }

    if (cfg.mode === 'float-jp') {
      const miniJpSize = Math.max(10, Math.round(cfg.floatJpFontSize * 0.72));
      return `
        <div class="pv-stage">
          <div class="pv-float-bar" style="background:rgba(15,23,42,${cfg.overlayOpacity.toFixed(2)});font-size:${miniJpSize}px;">
            <span class="pv-jp-badge">JP</span>
            <span class="pv-float-text">${jpHtml}</span>
            ${cfg.showCopyButton ? '<span class="pv-copy-pill">复制</span>' : ''}
          </div>
          <div class="pv-box">
            <div class="pv-name">✦ 制作人</div>
            <div class="pv-cn-main">${cnHtml}</div>
          </div>
        </div>
      `;
    }

    const miniSubSize = Math.max(11, Math.round(cfg.bottomCnFontSize * 0.62));
    return `
      <div class="pv-stage pv-stage-4b">
        <div class="pv-box">
          <div class="pv-name">✦ 制作人</div>
          <div class="pv-jp-orig">${jpHtml}</div>
        </div>
        <div class="pv-bottom-sub" style="background:rgba(12,16,26,${cfg.overlayOpacity.toFixed(2)});font-size:${miniSubSize}px;">
          ${cnHtml}
        </div>
      </div>
    `;
  }

  private renderModeControlsHtml(cfg: BilingualConfig): string {
    if (cfg.mode === 'off') {
      return `<div class="off-hint">选择上方任意双语方案后，将在此显示对应字号、透明度与打字速度调节项。</div>`;
    }

    const modeTitle =
      cfg.mode === 'in-box'
        ? '方案 3 · 框内双层参数'
        : cfg.mode === 'float-jp'
          ? '方案 4A · 悬浮日文条参数'
          : '方案 4B · 底部字幕参数';

    const sliders: string[] = [];
    if (cfg.mode === 'in-box') {
      sliders.push(`
        <div class="slider-row">
          <span>日文字号比例</span>
          <input type="range" id="bi-jp-scale" min="50" max="85" step="1" value="${Math.round(cfg.inBoxJpScale * 100)}" />
          <span class="val" id="bi-jp-scale-val">${Math.round(cfg.inBoxJpScale * 100)}%</span>
        </div>
        <div class="slider-row">
          <span>中文字号比例</span>
          <input type="range" id="bi-cn-scale" min="75" max="105" step="1" value="${Math.round(cfg.inBoxCnScale * 100)}" />
          <span class="val" id="bi-cn-scale-val">${Math.round(cfg.inBoxCnScale * 100)}%</span>
        </div>
      `);
    } else if (cfg.mode === 'float-jp') {
      sliders.push(`
        <div class="slider-row">
          <span>悬浮日文字号</span>
          <input type="range" id="bi-float-jp-size" min="12" max="24" step="1" value="${cfg.floatJpFontSize}" />
          <span class="val" id="bi-float-jp-val">${cfg.floatJpFontSize}px</span>
        </div>
        <div class="slider-row">
          <span>字幕背景透明度</span>
          <input type="range" id="bi-opacity" min="45" max="98" step="1" value="${Math.round(cfg.overlayOpacity * 100)}" />
          <span class="val" id="bi-opacity-val">${Math.round(cfg.overlayOpacity * 100)}%</span>
        </div>
      `);
    } else {
      sliders.push(`
        <div class="slider-row">
          <span>底部中文字号</span>
          <input type="range" id="bi-bottom-cn-size" min="16" max="34" step="1" value="${cfg.bottomCnFontSize}" />
          <span class="val" id="bi-bottom-cn-val">${cfg.bottomCnFontSize}px</span>
        </div>
        <div class="slider-row">
          <span>字幕背景透明度</span>
          <input type="range" id="bi-opacity" min="45" max="98" step="1" value="${Math.round(cfg.overlayOpacity * 100)}" />
          <span class="val" id="bi-opacity-val">${Math.round(cfg.overlayOpacity * 100)}%</span>
        </div>
      `);
    }

    sliders.push(`
      <div class="slider-row" style="${cfg.syncDurationToMain ? 'opacity:0.52;' : ''}">
        <span>自定义打字速度</span>
        <input type="range" id="bi-cps" min="5" max="60" step="1" value="${cfg.typewriterCps}" ${cfg.syncDurationToMain ? 'disabled' : ''} />
        <span class="val" id="bi-cps-val">${cfg.syncDurationToMain ? '等比例' : `${cfg.typewriterCps}字/秒`}</span>
      </div>
    `);

    const checks: string[] = [
      `
        <label class="chk">
          <input type="checkbox" id="bi-sync-duration" ${cfg.syncDurationToMain ? 'checked' : ''} />
          按主台词时长等比例缩放次字幕速度
        </label>
      `,
    ];

    if (cfg.mode === 'float-jp') {
      checks.push(`
        <label class="chk">
          <input type="checkbox" id="bi-show-copy" ${cfg.showCopyButton ? 'checked' : ''} />
          悬浮日文条显示“复制”按钮
        </label>
      `);
    } else if (cfg.mode === 'bottom-cn') {
      checks.push(`
        <label class="chk">
          <input type="checkbox" id="bi-outside" ${cfg.bottomOutsideCanvas ? 'checked' : ''} />
          底部字幕优先置于画布外侧
        </label>
      `);
    }

    return `
      <div class="controls">
        <div class="controls-hdr"><span>${modeTitle}</span></div>
        ${sliders.join('')}
        <div class="checks">${checks.join('')}</div>
      </div>
    `;
  }

  private render(): void {
    if (!this.shadow) return;
    const cfg = this.store.getConfig();

    const cardsHtml = MODE_CARDS.map((card) => {
      const active = cfg.mode === card.mode;
      return `
        <button type="button" class="mode-card ${active ? 'active' : ''}" data-mode="${card.mode}">
          <div class="mode-top">
            <span class="mode-title full-title">${card.title}</span>
            <span class="mode-title short-title">${card.shortTitle}</span>
            <span class="mode-tag">${card.tag}</span>
          </div>
          <div class="mode-desc">${card.desc}</div>
        </button>
      `;
    }).join('');

    this.shadow.innerHTML = `
      <style>
        .card {
          box-sizing: border-box;
          width: 470px;
          max-width: calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
          max-height: calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          overflow-y: auto;
          overscroll-behavior: contain;
          background: rgba(15, 23, 42, 0.96); color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 12px;
          padding: 13px 15px; font: 12px/1.45 system-ui, -apple-system, sans-serif;
          box-shadow: 0 18px 44px rgba(0, 0, 0, 0.58); text-align: left;
        }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
        .title-wrap { display: flex; align-items: baseline; gap: 7px; flex-wrap: wrap; }
        .title { font-weight: 700; font-size: 14px; color: #38bdf8; }
        .subtitle { font-size: 11px; color: #94a3b8; }
        .mode-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 10px; }
        .mode-card {
          text-align: left; padding: 8px 9px; border-radius: 9px; cursor: pointer;
          background: rgba(30, 41, 59, 0.82); border: 1px solid #334155; color: #e2e8f0;
          transition: border-color 0.14s, background 0.14s;
        }
        .mode-card:hover { background: rgba(51, 65, 85, 0.85); border-color: #64748b; }
        .mode-card.active {
          background: rgba(2, 132, 199, 0.24); border-color: #38bdf8;
          box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
        }
        .mode-top { display: flex; justify-content: space-between; align-items: center; gap: 5px; margin-bottom: 3px; }
        .mode-title { font-weight: 700; font-size: 12px; color: #f8fafc; }
        .short-title { display: none; }
        .mode-tag {
          font-size: 10px; padding: 1px 6px; border-radius: 99px;
          background: rgba(56, 189, 248, 0.2); color: #7dd3fc; white-space: nowrap;
        }
        .mode-desc { font-size: 11px; color: #94a3b8; line-height: 1.35; }
        .pv-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; }
        .sec-title { font-size: 11px; font-weight: 700; color: #94a3b8; letter-spacing: 0.4px; }
        .pv-stage {
          background: linear-gradient(135deg, #334155 0%, #1e293b 100%);
          border: 1px solid #334155; border-radius: 8px; padding: 9px 9px 7px;
          margin-bottom: 10px; overflow: hidden;
        }
        .pv-stage-4b { padding-bottom: 0; }
        .pv-box {
          background: linear-gradient(180deg, #f2f9fc 0%, #e4f1f7 100%);
          color: #30343c; border-radius: 7px; padding: 6px 10px 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.22);
        }
        .pv-name {
          font-size: 10.5px; font-weight: 700; color: #475569;
          border-bottom: 1px dotted #94a3b8; padding-bottom: 2px; margin-bottom: 4px;
        }
        .pv-cn-main { font-size: 12.5px; line-height: 1.4; color: #2d323a; font-weight: 600; }
        .pv-jp-orig { font-size: 11.5px; line-height: 1.4; color: #334155; }
        .pv-inbox-jp { color: #5c6f82; }
        .pv-inbox-cn { color: #2d323a; font-weight: 600; }
        .pv-float-bar {
          display: flex; align-items: center; gap: 6px; padding: 4px 8px;
          border-radius: 6px; border: 1px solid rgba(255,255,255,0.22);
          color: #f8fafc; margin-bottom: 5px; line-height: 1.35;
        }
        .pv-jp-badge {
          background: #38bdf8; color: #0f172a; font-size: 9px; font-weight: 800;
          padding: 2px 4px; border-radius: 3px; flex: 0 0 auto;
        }
        .pv-float-text { flex: 1 1 auto; }
        .pv-copy-pill {
          background: rgba(51,65,85,0.85); color: #e2e8f0; border: 1px solid rgba(148,163,184,0.45);
          font-size: 9px; padding: 1px 5px; border-radius: 4px; flex: 0 0 auto;
        }
        .pv-bottom-sub {
          margin: 7px -9px 0; padding: 6px 10px; text-align: center;
          border-top: 2px solid rgba(56, 189, 248, 0.55); color: #ffffff;
          font-weight: 600; line-height: 1.35;
          text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.95);
        }
        .off-hint {
          background: rgba(30, 41, 59, 0.45); border: 1px dashed rgba(71, 85, 105, 0.55);
          border-radius: 8px; padding: 8px 10px; margin-bottom: 10px;
          font-size: 11px; color: #94a3b8;
        }
        .controls {
          background: rgba(30, 41, 59, 0.5); border: 1px solid rgba(71, 85, 105, 0.45);
          border-radius: 9px; padding: 9px 11px; margin-bottom: 10px;
        }
        .controls-hdr {
          font-size: 10.5px; font-weight: 700; color: #38bdf8; margin-bottom: 7px;
        }
        .slider-row {
          display: grid; grid-template-columns: 118px 1fr 56px; align-items: center;
          gap: 8px; margin-bottom: 7px; font-size: 11.5px; color: #cbd5e1;
        }
        .slider-row:last-child { margin-bottom: 0; }
        .val { text-align: right; font-family: ui-monospace, monospace; color: #7dd3fc; font-size: 11px; }
        input[type="range"] { width: 100%; accent-color: #38bdf8; cursor: pointer; }
        .checks {
          display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 8px;
          padding-top: 7px; border-top: 1px solid rgba(71,85,105,0.4);
        }
        .chk { display: flex; align-items: center; gap: 5px; font-size: 11.5px; color: #e2e8f0; cursor: pointer; }
        .footer { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
        button.btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 4px 10px; cursor: pointer; font-size: 11.5px;
        }
        button.btn:hover { background: #334155; }
        button.mini { padding: 2px 8px; font-size: 10.5px; }

        @media (max-width: 520px) {
          .card { padding: 11px 12px; }
          .subtitle { display: none; }
          .mode-grid { gap: 6px; }
          .mode-card { padding: 7px 8px; }
          .mode-tag { display: none; }
          .slider-row { grid-template-columns: 102px 1fr 50px; gap: 6px; font-size: 11px; }
        }

        @media (max-height: 500px) {
          .card {
            padding: 9px 11px;
            max-height: calc(100dvh - 14px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          }
          .hdr { margin-bottom: 7px; }
          .subtitle { display: none; }
          .mode-grid { grid-template-columns: repeat(4, 1fr); gap: 5px; margin-bottom: 7px; }
          .mode-card { padding: 6px 5px; text-align: center; }
          .mode-top { justify-content: center; margin-bottom: 0; }
          .full-title, .mode-tag, .mode-desc { display: none; }
          .short-title { display: inline; font-size: 11px; }
          .pv-hdr, #bi-preview-wrap { display: none; }
          .controls { padding: 7px 9px; margin-bottom: 7px; }
          .controls-hdr { margin-bottom: 5px; }
          .slider-row { margin-bottom: 5px; }
          .checks { margin-top: 6px; padding-top: 5px; gap: 6px 12px; }
        }
      </style>
      <div class="card">
        <div class="hdr">
          <div class="title-wrap">
            <span class="title">${APP_NAME} · 双语字幕</span>
            <span class="subtitle">实时生效 · 不污染履历</span>
          </div>
          <button type="button" class="btn" id="bi-close">关闭</button>
        </div>

        <div class="mode-grid">${cardsHtml}</div>

        <div class="pv-hdr">
          <span class="sec-title">实时效果预览</span>
          <button type="button" class="btn mini" id="bi-toggle-sample">
            ${this.previewLong ? '常规句预览' : '42 字长句预览'}
          </button>
        </div>
        <div id="bi-preview-wrap">${this.renderPreviewHtml(cfg)}</div>

        ${this.renderModeControlsHtml(cfg)}

        <div class="footer">
          <button type="button" class="btn" id="bi-reset">恢复默认</button>
          <span style="font-size:11px;color:#94a3b8;">本会话已缓存 ${this.store.size()} 条双语</span>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  private refreshPreviewOnly(): void {
    if (!this.shadow) return;
    const wrap = this.shadow.getElementById('bi-preview-wrap');
    if (wrap) {
      wrap.innerHTML = this.renderPreviewHtml(this.store.getConfig());
    }
  }

  private bindEvents(): void {
    if (!this.shadow) return;

    this.shadow.getElementById('bi-close')?.addEventListener('click', () => this.hide());

    this.shadow.getElementById('bi-toggle-sample')?.addEventListener('click', () => {
      this.previewLong = !this.previewLong;
      this.render();
    });

    this.shadow.querySelectorAll<HTMLButtonElement>('.mode-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode as BilingualMode;
        this.store.updateConfig({ mode });
        this.render();
      });
    });

    const bindSlider = (
      inputId: string,
      valId: string,
      suffix: string,
      apply: (num: number) => Partial<BilingualConfig>,
    ) => {
      const input = this.shadow!.getElementById(inputId) as HTMLInputElement | null;
      const valEl = this.shadow!.getElementById(valId);
      input?.addEventListener('input', () => {
        const num = Number(input.value);
        if (valEl) valEl.textContent = `${num}${suffix}`;
        this.store.updateConfig(apply(num));
        this.refreshPreviewOnly();
      });
    };

    bindSlider('bi-cps', 'bi-cps-val', '字/秒', (n) => ({ typewriterCps: n }));
    bindSlider('bi-jp-scale', 'bi-jp-scale-val', '%', (n) => ({ inBoxJpScale: n / 100 }));
    bindSlider('bi-cn-scale', 'bi-cn-scale-val', '%', (n) => ({ inBoxCnScale: n / 100 }));
    bindSlider('bi-float-jp-size', 'bi-float-jp-val', 'px', (n) => ({ floatJpFontSize: n }));
    bindSlider('bi-bottom-cn-size', 'bi-bottom-cn-val', 'px', (n) => ({ bottomCnFontSize: n }));
    bindSlider('bi-opacity', 'bi-opacity-val', '%', (n) => ({ overlayOpacity: n / 100 }));

    const syncDurChk = this.shadow.getElementById('bi-sync-duration') as HTMLInputElement | null;
    syncDurChk?.addEventListener('change', () => {
      this.store.updateConfig({ syncDurationToMain: syncDurChk.checked });
      this.render();
    });

    const copyChk = this.shadow.getElementById('bi-show-copy') as HTMLInputElement | null;
    copyChk?.addEventListener('change', () => {
      this.store.updateConfig({ showCopyButton: copyChk.checked });
      this.refreshPreviewOnly();
    });

    const outsideChk = this.shadow.getElementById('bi-outside') as HTMLInputElement | null;
    outsideChk?.addEventListener('change', () => {
      this.store.updateConfig({ bottomOutsideCanvas: outsideChk.checked });
      this.refreshPreviewOnly();
    });

    this.shadow.getElementById('bi-reset')?.addEventListener('click', () => {
      this.store.updateConfig({ ...DEFAULT_BILINGUAL_CONFIG });
      this.render();
      showToast('双语字幕设置已恢复默认', { variant: 'info' });
    });
  }
}
