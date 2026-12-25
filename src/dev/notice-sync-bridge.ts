import { getPageWindow } from '../boot/page-window';
import type { CollectLogLevel } from './asset-collector';
import type { NoticeSyncMode, NoticeSyncSummary } from './notice-collector';

export const NOTICE_SYNC_CHANNEL = 'sczh-notice-sync-v1';
export const GM_NOTICE_CMD_KEY = 'sczh:noticeSync:cmd';
export const GM_NOTICE_STATE_KEY = 'sczh:noticeSync:state';
export const GM_NOTICE_PONG_KEY = 'sczh:noticeSync:pong';
const CMD_TTL_MS = 60_000;

export interface NoticeSyncCommand {
  requestId: string;
  action: 'ping' | 'start' | 'abort';
  mode?: NoticeSyncMode;
  ts: number;
}

export interface NoticeSyncPong {
  pongId: string;
  ready: boolean;
  busy: boolean;
  hasToken: boolean;
  gatewayUrl: string;
  adminVersion: string;
  ts: number;
}

export interface NoticeSyncProgressState {
  requestId: string;
  status: 'running' | 'done' | 'aborted' | 'error';
  mode: NoticeSyncMode;
  pct: number;
  label: string;
  summary?: NoticeSyncSummary;
  logs: Array<{ time: string; level: CollectLogLevel; text: string }>;
  error?: string;
  ts: number;
}

export function isFreshNoticeSyncCommand(
  cmd: unknown,
  nowMs = Date.now(),
): cmd is NoticeSyncCommand {
  if (!cmd || typeof cmd !== 'object') return false;
  const c = cmd as Partial<NoticeSyncCommand>;
  if (typeof c.requestId !== 'string' || !c.requestId.trim()) return false;
  if (c.action !== 'ping' && c.action !== 'start' && c.action !== 'abort') return false;
  if (typeof c.ts !== 'number' || !Number.isFinite(c.ts)) return false;
  return Math.abs(nowMs - c.ts) <= CMD_TTL_MS;
}

function hasGmStorage(): boolean {
  return typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
}

function subscribeGmKey(key: string, onRemoteChange: (val: unknown) => void): () => void {
  if (!hasGmStorage()) return () => undefined;
  if (typeof GM_addValueChangeListener === 'function') {
    const id = GM_addValueChangeListener(key, (_name, _oldVal, newVal, remote) => {
      if (!remote) return;
      onRemoteChange(newVal);
    });
    return () => {
      if (typeof GM_removeValueChangeListener === 'function') {
        GM_removeValueChangeListener(id);
      }
    };
  }

  // Fallback polling for userscript managers without GM_addValueChangeListener
  let lastSerialized = JSON.stringify(GM_getValue(key, null) ?? null);
  const timer = setInterval(() => {
    const cur = GM_getValue(key, null) ?? null;
    const ser = JSON.stringify(cur);
    if (ser !== lastSerialized) {
      lastSerialized = ser;
      onRemoteChange(cur);
    }
  }, 1000);
  return () => clearInterval(timer);
}

/**
 * Mounted ONLY on the Notice Archive website (never installs game hooks).
 * Bridges `window.postMessage` <-> `GM_setValue` / `GM_addValueChangeListener`
 * so both Violentmonkey (`inject-into: page`) and Tampermonkey (sandbox) work cleanly.
 */
export function mountNoticeSiteSyncBridge(adminVersion: string): () => void {
  const pageWin = getPageWindow();
  const canBridge = hasGmStorage();

  const postToPage = (kind: string, payload: unknown) => {
    try {
      pageWin.postMessage({ channel: NOTICE_SYNC_CHANNEL, from: 'admin-script', kind, payload }, '*');
    } catch {
      // Ignore postMessage errors
    }
  };

  try {
    (pageWin as unknown as Record<string, unknown>).__sczhNoticeSyncBridge = {
      available: canBridge,
      adminVersion,
    };
  } catch {
    // Ignore non-writable window property
  }

  const onMessage = (ev: MessageEvent) => {
    if (ev.source !== pageWin) return;
    const data = ev.data as {
      channel?: string;
      from?: string;
      kind?: string;
      requestId?: string;
      mode?: NoticeSyncMode;
    } | null;
    if (!data || data.channel !== NOTICE_SYNC_CHANNEL || data.from !== 'notice-site') return;

    if (data.kind === 'hello') {
      postToPage('bridge-ready', { available: canBridge, adminVersion });
      return;
    }

    if (!canBridge) {
      postToPage('bridge-error', {
        message: '维护者脚本缺少 GM_setValue 权限，请升级到最新维护者脚本。',
      });
      return;
    }

    const requestId =
      typeof data.requestId === 'string' && data.requestId.trim()
        ? data.requestId.trim()
        : `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (data.kind === 'ping' || data.kind === 'start' || data.kind === 'abort') {
      const cmd: NoticeSyncCommand = {
        requestId,
        action: data.kind,
        mode: data.mode === 'full' ? 'full' : 'incremental',
        ts: Date.now(),
      };
      GM_setValue(GM_NOTICE_CMD_KEY, cmd);
    }
  };

  pageWin.addEventListener('message', onMessage);
  const offPong = subscribeGmKey(GM_NOTICE_PONG_KEY, (val) => {
    if (val && typeof val === 'object') postToPage('pong', val);
  });
  const offState = subscribeGmKey(GM_NOTICE_STATE_KEY, (val) => {
    if (val && typeof val === 'object') postToPage('state', val);
  });

  // Proactively announce availability in case the site loaded before the script
  postToPage('bridge-ready', { available: canBridge, adminVersion });

  return () => {
    pageWin.removeEventListener('message', onMessage);
    offPong();
    offState();
  };
}

export interface GameNoticeSyncListenerOptions {
  adminVersion: string;
  getStatus: () => { ready: boolean; busy: boolean; hasToken: boolean; gatewayUrl: string };
  onStart: (
    requestId: string,
    mode: NoticeSyncMode,
    publishState: (state: NoticeSyncProgressState) => void,
  ) => void;
  onAbort: () => void;
}

/**
 * Mounted on `shinycolors.enza.fun` inside the maintainer script.
 * Receives cross-tab commands from the Notice Archive website via GM storage.
 */
export function mountGameNoticeSyncListener(opts: GameNoticeSyncListenerOptions): () => void {
  if (!hasGmStorage()) return () => undefined;
  const handledIds = new Set<string>();

  const publishState = (state: NoticeSyncProgressState) => {
    try {
      GM_setValue(GM_NOTICE_STATE_KEY, state);
    } catch {
      // Ignore storage write error
    }
  };

  return subscribeGmKey(GM_NOTICE_CMD_KEY, (raw) => {
    if (!isFreshNoticeSyncCommand(raw)) return;
    if (handledIds.has(raw.requestId)) return;
    handledIds.add(raw.requestId);
    if (handledIds.size > 100) {
      const first = handledIds.values().next().value;
      if (first) handledIds.delete(first);
    }

    if (raw.action === 'ping') {
      const st = opts.getStatus();
      const pong: NoticeSyncPong = {
        pongId: raw.requestId,
        ready: st.ready,
        busy: st.busy,
        hasToken: st.hasToken,
        gatewayUrl: st.gatewayUrl,
        adminVersion: opts.adminVersion,
        ts: Date.now(),
      };
      GM_setValue(GM_NOTICE_PONG_KEY, pong);
      return;
    }

    if (raw.action === 'abort') {
      opts.onAbort();
      return;
    }

    if (raw.action === 'start') {
      opts.onStart(raw.requestId, raw.mode === 'full' ? 'full' : 'incremental', publishState);
    }
  });
}
