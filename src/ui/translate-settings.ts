import { APP_NAME } from '../meta';
import {
  getMtPreset,
  MT_PRESETS,
  type MtConfig,
  type MtProviderId,
  type RuntimeTranslator,
} from '../translate';
import { showToast } from './toast';

export interface TranslatePanelOptions {
  onBeforeShow?: () => void;
  onConfigChange?: () => void;
}

export function formatMtSummaryLabel(cfg: MtConfig): string {
  if (!cfg.enabled) return '已关闭';
  switch (cfg.provider) {
    case 'free-google':
      return '免费保底';
    case 'zhipu':
      return '智谱';
    case 'siliconflow':
      return '硅基流动';
    case 'gemini':
      return 'Gemini';
    case 'deepseek':
      return 'DeepSeek';
    case 'openrouter':
      return 'OpenRouter';
    case 'opencode-go':
      return 'OpenCode';
    case 'ollama':
      return 'Ollama';
    case 'caiyun':
      return '彩云';
    case 'openai-compat':
    default:
      return '自定义 AI';
  }
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export class TranslateSettingsPanel {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private visible = false;
  private keydownHandler: ((ev: KeyboardEvent) => void) | null = null;

  constructor(
    private readonly translator: RuntimeTranslator,
    private readonly options: TranslatePanelOptions = {},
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
    host.id = 'sczh-mt-settings-host';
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

  private render(): void {
    if (!this.shadow) return;
    const cfg = this.translator.getConfig();
    const currentPreset = getMtPreset(cfg.provider);
    const isFree = cfg.provider === 'free-google';
    const openAdvanced =
      cfg.provider === 'openai-compat' ||
      cfg.provider === 'ollama' ||
      Boolean(cfg.customPrompt.trim()) ||
      (Boolean(cfg.baseUrl) && cfg.baseUrl !== currentPreset.defaultBaseUrl);

    const presetOptions = MT_PRESETS.map(
      (p) =>
        `<option value="${p.id}" ${p.id === cfg.provider ? 'selected' : ''}>${escapeAttr(p.label)}</option>`,
    ).join('');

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
          border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 12px;
          padding: 13px 15px; font: 12px/1.45 system-ui, -apple-system, sans-serif;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55); text-align: left;
        }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 9px; }
        .title { font-weight: 700; font-size: 14px; color: #38bdf8; }
        .note {
          background: rgba(56, 189, 248, 0.11); border: 1px solid rgba(56, 189, 248, 0.25);
          border-radius: 7px; padding: 6px 9px; font-size: 11px; color: #bae6fd; margin-bottom: 9px;
        }
        .row { margin-bottom: 8px; }
        .row label { display: block; font-size: 11px; color: #94a3b8; margin-bottom: 3px; }
        .checks { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 9px; }
        .chk { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: #f1f5f9; cursor: pointer; }
        input[type="text"], input[type="password"], select, textarea {
          width: 100%; box-sizing: border-box; background: #0f172a; color: #f8fafc;
          border: 1px solid #334155; border-radius: 6px; padding: 6px 8px;
          font: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace;
        }
        textarea { min-height: 48px; resize: vertical; font-family: system-ui, sans-serif; }
        .hint { font-size: 11px; color: #94a3b8; margin-top: 4px; }
        .key-wrap { display: flex; gap: 6px; }
        .key-wrap input { flex: 1; min-width: 0; }
        .hidden { display: none !important; }
        details.adv {
          background: rgba(30, 41, 59, 0.45);
          border: 1px dashed rgba(148, 163, 184, 0.3);
          border-radius: 8px;
          padding: 6px 10px;
          margin-bottom: 10px;
        }
        details.adv summary {
          cursor: pointer;
          font-size: 11px;
          color: #94a3b8;
          user-select: none;
          list-style: none;
        }
        details.adv summary::-webkit-details-marker { display: none; }
        details.adv[open] summary { color: #7dd3fc; margin-bottom: 8px; }
        .btns { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
        button {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 5px 11px; cursor: pointer; font-size: 11.5px;
        }
        button:hover { background: #334155; }
        button.primary { background: #0284c7; border-color: #0ea5e9; color: #fff; font-weight: 600; }
        button.primary:hover { background: #0369a1; }
        .status { margin-top: 9px; padding: 7px 9px; border-radius: 6px; font-size: 11px; display: none; word-break: break-all; white-space: pre-line; }
        .status.ok { display: block; background: rgba(34, 197, 94, 0.14); border: 1px solid rgba(34, 197, 94, 0.4); color: #bbf7d0; }
        .status.err { display: block; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.4); color: #fecaca; }
        .status.info { display: block; background: rgba(148, 163, 184, 0.14); border: 1px solid rgba(148, 163, 184, 0.35); color: #e2e8f0; }

        @media (max-width: 460px) {
          .card { padding: 11px 12px; }
          .checks { grid-template-columns: 1fr; }
        }
        @media (max-height: 500px) {
          .card {
            padding: 9px 11px;
            max-height: calc(100dvh - 14px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          }
          .note { padding: 4px 8px; margin-bottom: 7px; font-size: 10.5px; }
          .row { margin-bottom: 6px; }
        }
      </style>
      <div class="card">
        <div class="hdr">
          <div class="title">${APP_NAME} · 实时机翻设置</div>
          <button type="button" id="mt-close">关闭</button>
        </div>
        <div class="note">
          优先级：<b>社区人工 &gt; 本地人工 &gt; 离线 AI &gt; 实时机翻</b>（默认关闭防卡顿；Key 仅存本机，译文缓存于 IndexedDB）。
        </div>
        <div class="checks">
          <label class="chk"><input type="checkbox" id="mt-enabled" ${cfg.enabled ? 'checked' : ''} /> 启用实时机翻</label>
          <label class="chk"><input type="checkbox" id="mt-fallback" ${cfg.fallbackToFree ? 'checked' : ''} /> 失败时自动免费保底</label>
          <label class="chk"><input type="checkbox" id="mt-stories" ${cfg.translateStories ? 'checked' : ''} /> 未翻剧情自动机翻</label>
          <label class="chk"><input type="checkbox" id="mt-voices" ${cfg.translateVoices ? 'checked' : ''} /> 未翻语音自动机翻</label>
        </div>
        <div class="row">
          <label for="mt-provider">翻译引擎预设</label>
          <select id="mt-provider">${presetOptions}</select>
          <div class="hint" id="mt-hint">${escapeAttr(currentPreset.hint)}</div>
        </div>
        <div class="row ${isFree || !currentPreset.requiresKey ? 'hidden' : ''}" id="mt-key-row">
          <label for="mt-key">API Key / Token（仅保存在本机浏览器）</label>
          <div class="key-wrap">
            <input type="password" id="mt-key" value="${escapeAttr(cfg.apiKey)}" placeholder="sk-... / AIza... / Token" />
            <button type="button" id="mt-toggle-key">显示</button>
          </div>
        </div>
        <div class="row ${isFree ? 'hidden' : ''}" id="mt-model-row">
          <label for="mt-model">模型名称（Model）</label>
          <input type="text" id="mt-model" value="${escapeAttr(cfg.model)}" />
        </div>
        <details class="adv ${isFree ? 'hidden' : ''}" id="mt-advanced" ${openAdvanced ? 'open' : ''}>
          <summary>▸ 高级选项（Endpoint 接口地址 / 自定义系统提示词）</summary>
          <div class="row">
            <label for="mt-url">API 接口地址（Endpoint）</label>
            <input type="text" id="mt-url" value="${escapeAttr(cfg.baseUrl)}" />
          </div>
          <div class="row" style="margin-bottom:0;">
            <label for="mt-prompt">自定义系统提示词（留空使用内置 283 术语提示词）</label>
            <textarea id="mt-prompt" placeholder="留空即可获得内置 283 角色译名与口癖提示词">${escapeAttr(cfg.customPrompt)}</textarea>
          </div>
        </details>
        <div class="btns">
          <button type="button" class="primary" id="mt-save">保存设置</button>
          <button type="button" id="mt-test">测试连接</button>
          <button type="button" id="mt-clear-cache">清空机翻缓存</button>
        </div>
        <div class="status" id="mt-status"></div>
      </div>
    `;

    const q = <T extends HTMLElement>(id: string): T => this.shadow!.getElementById(id) as T;
    const providerEl = q<HTMLSelectElement>('mt-provider');
    const urlEl = q<HTMLInputElement>('mt-url');
    const modelEl = q<HTMLInputElement>('mt-model');
    const keyEl = q<HTMLInputElement>('mt-key');
    const hintEl = q<HTMLDivElement>('mt-hint');
    const promptEl = q<HTMLTextAreaElement>('mt-prompt');
    const statusEl = q<HTMLDivElement>('mt-status');
    const keyRow = q<HTMLDivElement>('mt-key-row');
    const modelRow = q<HTMLDivElement>('mt-model-row');
    const advEl = q<HTMLDetailsElement>('mt-advanced');

    const syncPresetVisibility = (providerId: MtProviderId) => {
      const preset = getMtPreset(providerId);
      const freeMode = providerId === 'free-google';
      keyRow.classList.toggle('hidden', freeMode || !preset.requiresKey);
      modelRow.classList.toggle('hidden', freeMode);
      advEl.classList.toggle('hidden', freeMode);
      advEl.open = providerId === 'openai-compat' || providerId === 'ollama';
    };

    const readForm = (): MtConfig => {
      const provider = providerEl.value as MtProviderId;
      const preset = getMtPreset(provider);
      return {
        enabled: q<HTMLInputElement>('mt-enabled').checked,
        fallbackToFree: q<HTMLInputElement>('mt-fallback').checked,
        translateStories: q<HTMLInputElement>('mt-stories').checked,
        translateVoices: q<HTMLInputElement>('mt-voices').checked,
        provider,
        baseUrl: urlEl.value.trim() || preset.defaultBaseUrl,
        model: modelEl.value.trim() || preset.defaultModel,
        apiKey: keyEl.value.trim(),
        timeoutMs: cfg.timeoutMs,
        customPrompt: promptEl.value,
      };
    };

    const setStatus = (cls: 'ok' | 'err' | 'info', msg: string) => {
      statusEl.className = `status ${cls}`;
      statusEl.textContent = msg;
    };

    providerEl.addEventListener('change', () => {
      const providerId = providerEl.value as MtProviderId;
      const preset = getMtPreset(providerId);
      urlEl.value = preset.defaultBaseUrl;
      modelEl.value = preset.defaultModel;
      hintEl.textContent = preset.hint;
      syncPresetVisibility(providerId);
    });

    q<HTMLButtonElement>('mt-toggle-key').addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      if (keyEl.type === 'password') {
        keyEl.type = 'text';
        btn.textContent = '隐藏';
      } else {
        keyEl.type = 'password';
        btn.textContent = '显示';
      }
    });

    q<HTMLButtonElement>('mt-close').addEventListener('click', () => this.hide());

    q<HTMLButtonElement>('mt-save').addEventListener('click', () => {
      const next = readForm();
      this.translator.updateConfig(next);
      this.options.onConfigChange?.();
      setStatus(
        'ok',
        next.enabled
          ? `已启用并保存：${getMtPreset(next.provider).label}（建议点「测试连接」验证连通性）`
          : '已保存（当前实时机翻为关闭状态）。',
      );
      showToast('实时机翻设置已保存', { variant: 'info' });
    });

    q<HTMLButtonElement>('mt-test').addEventListener('click', async () => {
      const next = readForm();
      this.translator.updateConfig(next);
      this.options.onConfigChange?.();
      setStatus('info', '正在发送测试台词，请稍候...');
      const res = await this.translator.testConnection();
      if (res.ok) {
        const tag = res.usedFallback ? '（已自动降级至免费保底）' : '';
        setStatus(
          'ok',
          `连接成功 [${res.engineLabel}]${tag} · ${res.elapsedMs}ms\n示例译文：${res.sampleOutput}`,
        );
      } else {
        setStatus('err', `测试失败 (${res.elapsedMs}ms)：${res.error}`);
      }
    });

    q<HTMLButtonElement>('mt-clear-cache').addEventListener('click', async () => {
      await this.translator.clearCache();
      setStatus('ok', '已清空所有本地机翻缓存，重新进入剧情将重新翻译。');
      showToast('机翻缓存已清空', { variant: 'info' });
    });
  }
}
