export { ApiRouter, installApiHook, registerDefaultApiRoutes } from './api';
export {
  BackgroundBgmController,
  BGM_BACKGROUND_STORAGE_KEY,
  shouldBlockBlurEvent,
  type BackgroundBgmOptions,
} from './background-bgm';
export { installFontHook } from './font';
export { installPhraseHook } from './phrase';
export { installResourceHook } from './resource';
export {
  installStoryHook,
  readStoryHintsFlag,
  STORY_HINTS_STORAGE_KEY,
  toggleStoryHintsFlag,
} from './story';
export { installTextHook } from './text';
export type { HookContext, HookInstallResult } from './types';
