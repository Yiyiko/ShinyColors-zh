import { APP_VERSION } from '../meta';
import type { BilingualSettingsPanel } from './bilingual-panel';
import type { DiagnosticsPanel } from './diagnostics-panel';
import { showToast } from './toast';
import type { TranslateSettingsPanel } from './translate-settings';

export interface MenuActions {
  panel: DiagnosticsPanel;
  mtPanel?: TranslateSettingsPanel;
  bilingualPanel?: BilingualSettingsPanel;
  onToggleBgmBackground?: () => boolean;
}

/**
 * Registers a concise 4-item userscript menu so Violentmonkey/Tampermonkey stays clean.
 * Translator & data tools (CSV import/export, custom data source, cache clear, floating entry, master toggle)
 * live inside the Control & Diagnostics Panel so mobile/menu-less users can also access them.
 */
export function registerUserscriptMenus(actions: MenuActions): void {
  if (typeof GM_registerMenuCommand !== 'function') return;

  GM_registerMenuCommand(`打开控制与诊断面板 (v${APP_VERSION})`, () => {
    actions.panel.toggle();
  });

  if (actions.bilingualPanel) {
    GM_registerMenuCommand('双语字幕设置', () => {
      actions.bilingualPanel?.toggle();
    });
  }

  if (actions.mtPanel) {
    GM_registerMenuCommand('实时机翻设置', () => {
      actions.mtPanel?.toggle();
    });
  }

  if (actions.onToggleBgmBackground) {
    GM_registerMenuCommand('切换 BGM 后台播放', () => {
      const next = actions.onToggleBgmBackground?.();
      showToast(`BGM 后台播放已${next ? '开启（切后台不断音）' : '关闭'}`, { variant: 'info' });
    });
  }
}
