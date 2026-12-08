import type { BilingualStore } from '../core/bilingual';
import type { DataRepository } from '../data/repository';
import type { StoryEditorStore } from '../dev/story-editor';
import type { LocateResult, ModuleName } from '../locator';
import type { RuntimeTranslator } from '../translate';
import type { BilingualOverlay } from '../ui/bilingual-overlay';
import type { DiagnosticsStore, HookStatus } from '../ui/diagnostics-panel';

export interface HookInstallResult {
  name: string;
  status: HookStatus;
  detail?: string;
}

export interface HookContext {
  modules: Record<ModuleName, LocateResult>;
  repo: DataRepository;
  diag: DiagnosticsStore;
  editor: StoryEditorStore;
  translator?: RuntimeTranslator;
  bilingual?: BilingualStore;
  bilingualOverlay?: BilingualOverlay;
  showStoryHints?: boolean | (() => boolean);
}
