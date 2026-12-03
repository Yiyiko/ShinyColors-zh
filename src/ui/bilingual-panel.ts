import {
  type BilingualConfig,
  type BilingualMode,
  type BilingualStore,
  computeInBoxLayout,
  DEFAULT_BILINGUAL_CONFIG,
} from '../core/bilingual';
import { APP_NAME } from '../meta';
import { showToast } from './toast';

const MODE_CARDS: ReadonlyArray<{
  mode: BilingualMode;
  title: string;
  tag: string;
  desc: string;
}> = [
  {
    mode: 'off',
    title: '关闭双语',
    tag: '默认',
    desc: '仅显示中文译文，保持原版简洁对话框。',
  },
  {
    mode: 'in-box',
    title: '方案 3 · 框内双层',
    tag: '原生一体',
    desc: '上层小号灰蓝日文 + 下层主号深色中文，自动缩字 0 溢出。',
  },
  {
    mode: 'float-jp',
    title: '方案 4A · 悬浮日文条',
    tag: '划词复制',
    desc: '白框内保留完整大字中文，框顶悬浮毛玻璃日文条，可复制查词。',
  },
  {
    mode: 'bottom-cn',
    title: '方案 4B · 底部番剧字幕',
    tag: '双语录屏',
    desc: '白框保留原版日文，画布底部居中大字描边中文字幕，零遮挡。',
  },
];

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

  constructor(private readonly store: BilingualStore) {}

  toggle(): void {
    if (this.visible) this.hide();
    else this.show();
  }

  show(): void {
    if (typeof document === 'undefined') return;
    if (!this.host) this.mount();
    this.visible = true;
    if (this.host) this.host.style.display = 'block';
    this.render();
  }

  hide(): void {
    this.visible = false;
    if (this.host) this.host.style.display = 'none';
  }

  destroy(): void {
    this.host?.remove();
    this.host = null;
    this.shadow = null;
  }

  private mount(): void {
    const host = document.createElement('div');
    host.id = 'sczh-bilingual-panel-host';
    host.style.position = 'fixed';
    host.style.top = '20px';
    host.style.left = '50%';
    host.style.transform = 'translateX(-50%)';
    host.style.zIndex = '2147483647';
    host.style.display = 'none';
    const shadow = host.attachShadow({ mode: 'open' });
    (document.body ?? document.documentElement).appendChild(host);
    this.host = host;
    this.shadow = shadow;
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

    // bottom-cn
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

  private render(): void {
    if (!this.shadow) return;
    const cfg = this.store.getConfig();

    const cardsHtml = MODE_CARDS.map((card) => {
      const active = cfg.mode === card.mode;
      return `
        <button type="button" class="mode-card ${active ? 'active' : ''}" data-mode="${card.mode}">
          <div class="mode-top">
            <span class="mode-title">${card.title}</span>
            <span class="mode-tag">${card.tag}</span>
          </div>
          <div class="mode-desc">${card.desc}</div>
        </button>
      `;
    }).join('');

    this.shadow.innerHTML = `
      <style>
        .card {
          width: 500px; max-width: 94vw; max-height: 88vh; overflow-y: auto;
          background: rgba(15, 23, 42, 0.96); color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 12px;
          padding: 14px 16px; font: 12px/1.5 system-ui, -apple-system, sans-serif;
          box-shadow: 0 18px 44px rgba(0, 0, 0, 0.58); text-align: left;
        }
        .hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
        .title { font-weight: 700; font-size: 14px; color: #38bdf8; }
        .note {
          background: rgba(56, 189, 248, 0.11); border: 1px solid rgba(56, 189, 248, 0.25);
          border-radius: 8px; padding: 7px 10px; font-size: 11px; color: #bae6fd; margin-bottom: 10px;
        }
        .mode-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
        .mode-card {
          text-align: left; padding: 9px 10px; border-radius: 9px; cursor: pointer;
          background: rgba(30, 41, 59, 0.82); border: 1px solid #334155; color: #e2e8f0;
          transition: border-color 0.14s, background 0.14s;
        }
        .mode-card:hover { background: rgba(51, 65, 85, 0.85); border-color: #64748b; }
        .mode-card.active {
          background: rgba(2, 132, 199, 0.24); border-color: #38bdf8;
          box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
        }
        .mode-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 4px; }
        .mode-title { font-weight: 700; font-size: 12px; color: #f8fafc; }
        .mode-tag {
          font-size: 10px; padding: 1px 6px; border-radius: 99px;
          background: rgba(56, 189, 248, 0.2); color: #7dd3fc; white-space: nowrap;
        }
        .mode-desc { font-size: 11px; color: #94a3b8; line-height: 1.4; }
        .pv-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
        .sec-title { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.4px; }
        .pv-stage {
          background: linear-gradient(135deg, #334155 0%, #1e293b 100%);
          border: 1px solid #334155; border-radius: 9px; padding: 10px 10px 8px;
          margin-bottom: 12px; overflow: hidden;
        }
        .pv-stage-4b { padding-bottom: 0; }
        .pv-box {
          background: linear-gradient(180deg, #f2f9fc 0%, #e4f1f7 100%);
          color: #30343c; border-radius: 8px; padding: 7px 11px 9px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.22);
        }
        .pv-name {
          font-size: 11px; font-weight: 700; color: #475569;
          border-bottom: 1px dotted #94a3b8; padding-bottom: 3px; margin-bottom: 5px;
        }
        .pv-cn-main { font-size: 13px; line-height: 1.42; color: #2d323a; font-weight: 600; }
        .pv-jp-orig { font-size: 12px; line-height: 1.42; color: #334155; }
        .pv-inbox-jp { color: #5c6f82; }
        .pv-inbox-cn { color: #2d323a; font-weight: 600; }
        .pv-float-bar {
          display: flex; align-items: center; gap: 6px; padding: 5px 8px;
          border-radius: 7px; border: 1px solid rgba(255,255,255,0.22);
          color: #f8fafc; margin-bottom: 6px; line-height: 1.35;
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
          margin: 8px -10px 0; padding: 7px 12px; text-align: center;
          border-top: 2px solid rgba(56, 189, 248, 0.55); color: #ffffff;
          font-weight: 600; line-height: 1.38;
          text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.95);
        }
        .controls {
          background: rgba(30, 41, 59, 0.5); border: 1px solid rgba(71, 85, 105, 0.45);
          border-radius: 9px; padding: 10px 12px; margin-bottom: 10px;
        }
        .slider-row {
          display: grid; grid-template-columns: 145px 1fr 62px; align-items: center;
          gap: 8px; margin-bottom: 7px; font-size: 11px; color: #cbd5e1;
        }
        .slider-row:last-child { margin-bottom: 0; }
        .val { text-align: right; font-family: ui-monospace, monospace; color: #7dd3fc; }
        input[type="range"] { width: 100%; accent-color: #38bdf8; cursor: pointer; }
        .checks { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(71,85,105,0.4); }
        .chk { display: flex; align-items: center; gap: 5px; font-size: 11px; color: #e2e8f0; cursor: pointer; }
        .footer { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; }
        button.btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 5px 11px; cursor: pointer; font-size: 12px;
        }
        button.btn:hover { background: #334155; }
        button.mini { padding: 2px 8px; font-size: 11px; }
      </style>
      <div class="card">
        <div class="hdr">
          <div class="title">${APP_NAME} · 双语字幕设置</div>
          <button type="button" class="btn" id="bi-close">关闭</button>
        </div>
        <div class="note">
          全部设置<b>即时保存并实时生效</b>（无需刷新页面），且不污染游戏内置文本履历（Log）。隐藏对话框或退出剧情时字幕自动消失。
        </div>

        <div class="mode-grid">${cardsHtml}</div>

        <div class="pv-hdr">
          <span class="sec-title">实时效果预览</span>
          <button type="button" class="btn mini" id="bi-toggle-sample">
            ${this.previewLong ? '切换为常规句预览' : '切换为 42 字超长句预览'}
          </button>
        </div>
        <div id="bi-preview-wrap">${this.renderPreviewHtml(cfg)}</div>

        <div class="controls">
          <div class="slider-row" style="${cfg.syncDurationToMain ? 'opacity:0.55;' : ''}">
            <span>自定义打字速度（慢→快）</span>
            <input type="range" id="bi-cps" min="5" max="60" step="1" value="${cfg.typewriterCps}" ${cfg.syncDurationToMain ? 'disabled' : ''} />
            <span class="val" id="bi-cps-val">${cfg.syncDurationToMain ? '等比例' : `${cfg.typewriterCps}字/秒`}</span>
          </div>
          <div class="slider-row">
            <span>方案 3 · 日文字号比例</span>
            <input type="range" id="bi-jp-scale" min="50" max="85" step="1" value="${Math.round(cfg.inBoxJpScale * 100)}" />
            <span class="val" id="bi-jp-scale-val">${Math.round(cfg.inBoxJpScale * 100)}%</span>
          </div>
          <div class="slider-row">
            <span>方案 3 · 中文字号比例</span>
            <input type="range" id="bi-cn-scale" min="75" max="105" step="1" value="${Math.round(cfg.inBoxCnScale * 100)}" />
            <span class="val" id="bi-cn-scale-val">${Math.round(cfg.inBoxCnScale * 100)}%</span>
          </div>
          <div class="slider-row">
            <span>方案 4A · 悬浮日文字号</span>
            <input type="range" id="bi-float-jp-size" min="12" max="24" step="1" value="${cfg.floatJpFontSize}" />
            <span class="val" id="bi-float-jp-val">${cfg.floatJpFontSize}px</span>
          </div>
          <div class="slider-row">
            <span>方案 4B · 底部中文字号</span>
            <input type="range" id="bi-bottom-cn-size" min="16" max="34" step="1" value="${cfg.bottomCnFontSize}" />
            <span class="val" id="bi-bottom-cn-val">${cfg.bottomCnFontSize}px</span>
          </div>
          <div class="slider-row">
            <span>方案 4 · 字幕背景透明度</span>
            <input type="range" id="bi-opacity" min="45" max="98" step="1" value="${Math.round(cfg.overlayOpacity * 100)}" />
            <span class="val" id="bi-opacity-val">${Math.round(cfg.overlayOpacity * 100)}%</span>
          </div>
          <div class="checks">
            <label class="chk">
              <input type="checkbox" id="bi-sync-duration" ${cfg.syncDurationToMain ? 'checked' : ''} />
              按主台词时长等比例缩放日文打印时间（关闭后用上方自定义速度）
            </label>
            <label class="chk">
              <input type="checkbox" id="bi-show-copy" ${cfg.showCopyButton ? 'checked' : ''} />
              悬浮日文条显示“复制”按钮
            </label>
            <label class="chk">
              <input type="checkbox" id="bi-outside" ${cfg.bottomOutsideCanvas ? 'checked' : ''} />
              底部字幕优先置于画布外侧
            </label>
          </div>
        </div>

        <div class="footer">
          <button type="button" class="btn" id="bi-reset">恢复默认</button>
          <span style="font-size:11px;color:#94a3b8;">当前会话已缓存 ${this.store.size()} 条双语对照</span>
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
