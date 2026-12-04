import { getPageWindow } from '../boot/page-window';

export const BGM_BACKGROUND_STORAGE_KEY = 'sczh:bgmBackground';

export interface BackgroundBgmOptions {
  doc?: Document;
  win?: Window;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  initialEnabled?: boolean;
}

const VISIBILITY_EVENTS = ['visibilitychange', 'webkitvisibilitychange', 'pagehide', 'freeze'] as const;
const BLUR_EVENTS = ['blur', 'focusout'] as const;

type PropertyBackup = {
  key: string;
  hadOwn: boolean;
  ownDesc?: PropertyDescriptor;
};

function findDescriptor(obj: object, prop: string): PropertyDescriptor | undefined {
  let cur: object | null = obj;
  while (cur) {
    const desc = Object.getOwnPropertyDescriptor(cur, prop);
    if (desc) return desc;
    cur = Object.getPrototypeOf(cur);
  }
  return undefined;
}

function isInteractiveFormTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as Partial<HTMLElement>;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
    return true;
  }
  if (el.isContentEditable) return true;
  return false;
}

export function shouldBlockBlurEvent(
  event: Event,
  win: Window | null,
  doc: Document | null,
): boolean {
  const target = event.target;
  if (!target) return true;
  if (isInteractiveFormTarget(target)) return false;
  if (target === win || target === doc) return true;
  if (doc && (target === doc.body || target === doc.documentElement)) return true;
  return false;
}

/**
 * Keeps game BGM playing when switching browser tabs or backgrounding the app.
 * Installs lightweight capture listeners + visibility property proxies once at document-start,
 * delegating transparently to native browser behavior whenever disabled (default: off).
 */
export class BackgroundBgmController {
  private readonly doc: Document | null;
  private readonly win: Window | null;
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  private enabled: boolean;
  private installed = false;
  private listeners = new Set<(enabled: boolean) => void>();
  private propertyBackups: PropertyBackup[] = [];
  private originalHasFocus: (() => boolean) | null = null;
  private hadOwnHasFocus = false;
  private visibilityHandler: ((ev: Event) => void) | null = null;
  private blurHandler: ((ev: Event) => void) | null = null;

  constructor(options: BackgroundBgmOptions = {}) {
    this.doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
    this.win = options.win ?? (typeof window !== 'undefined' ? getPageWindow() : null);
    this.storage =
      options.storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    this.enabled =
      typeof options.initialEnabled === 'boolean'
        ? options.initialEnabled
        : this.readPersisted();
  }

  private readPersisted(): boolean {
    try {
      return this.storage?.getItem(BGM_BACKGROUND_STORAGE_KEY) === 'on';
    } catch {
      return false;
    }
  }

  private persist(next: boolean): void {
    try {
      this.storage?.setItem(BGM_BACKGROUND_STORAGE_KEY, next ? 'on' : 'off');
    } catch {
      // Ignore storage restrictions
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(next: boolean): boolean {
    const normalized = Boolean(next);
    if (this.enabled === normalized) return this.enabled;
    this.enabled = normalized;
    this.persist(normalized);
    this.emit();
    return this.enabled;
  }

  toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  subscribe(listener: (enabled: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) {
      try {
        fn(this.enabled);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  install(): void {
    if (this.installed) return;
    this.installed = true;

    const doc = this.doc;
    const win = this.win;

    if (doc) {
      this.patchDocGetter(doc, 'hidden', false);
      this.patchDocGetter(doc, 'visibilityState', 'visible');
      if ('webkitHidden' in doc) {
        this.patchDocGetter(doc, 'webkitHidden', false);
      }
      if ('webkitVisibilityState' in doc) {
        this.patchDocGetter(doc, 'webkitVisibilityState', 'visible');
      }

      if (typeof doc.hasFocus === 'function') {
        this.hadOwnHasFocus = Object.prototype.hasOwnProperty.call(doc, 'hasFocus');
        this.originalHasFocus = doc.hasFocus;
        const origHasFocus = doc.hasFocus;
        try {
          Object.defineProperty(doc, 'hasFocus', {
            configurable: true,
            writable: true,
            value: () => (this.enabled ? true : origHasFocus.call(doc)),
          });
        } catch {
          // Ignore non-configurable environments
        }
      }
    }

    this.visibilityHandler = (ev: Event) => {
      if (!this.enabled) return;
      ev.stopImmediatePropagation();
    };

    this.blurHandler = (ev: Event) => {
      if (!this.enabled) return;
      if (shouldBlockBlurEvent(ev, win, doc)) {
        ev.stopImmediatePropagation();
      }
    };

    if (win) {
      for (const evt of VISIBILITY_EVENTS) {
        win.addEventListener(evt, this.visibilityHandler, true);
      }
      for (const evt of BLUR_EVENTS) {
        win.addEventListener(evt, this.blurHandler, true);
      }
    }
    if (doc) {
      for (const evt of VISIBILITY_EVENTS) {
        doc.addEventListener(evt, this.visibilityHandler, true);
      }
      for (const evt of BLUR_EVENTS) {
        doc.addEventListener(evt, this.blurHandler, true);
      }
    }
  }

  uninstall(): void {
    if (!this.installed) return;
    this.installed = false;

    const doc = this.doc;
    const win = this.win;

    if (win && this.visibilityHandler && this.blurHandler) {
      for (const evt of VISIBILITY_EVENTS) {
        win.removeEventListener(evt, this.visibilityHandler, true);
      }
      for (const evt of BLUR_EVENTS) {
        win.removeEventListener(evt, this.blurHandler, true);
      }
    }
    if (doc && this.visibilityHandler && this.blurHandler) {
      for (const evt of VISIBILITY_EVENTS) {
        doc.removeEventListener(evt, this.visibilityHandler, true);
      }
      for (const evt of BLUR_EVENTS) {
        doc.removeEventListener(evt, this.blurHandler, true);
      }
    }
    this.visibilityHandler = null;
    this.blurHandler = null;

    if (doc) {
      for (const backup of this.propertyBackups.splice(0)) {
        try {
          if (backup.hadOwn && backup.ownDesc) {
            Object.defineProperty(doc, backup.key, backup.ownDesc);
          } else {
            delete (doc as unknown as Record<string, unknown>)[backup.key];
          }
        } catch {
          // Ignore restore errors
        }
      }
      if (this.originalHasFocus) {
        try {
          if (this.hadOwnHasFocus) {
            Object.defineProperty(doc, 'hasFocus', {
              configurable: true,
              writable: true,
              value: this.originalHasFocus,
            });
          } else {
            delete (doc as unknown as Record<string, unknown>).hasFocus;
          }
        } catch {
          // Ignore restore errors
        }
        this.originalHasFocus = null;
      }
    }
  }

  private patchDocGetter<T>(doc: Document, key: string, spoofedValue: T): void {
    const hadOwn = Object.prototype.hasOwnProperty.call(doc, key);
    const ownDesc = hadOwn ? Object.getOwnPropertyDescriptor(doc, key) : undefined;
    const resolvedDesc = findDescriptor(doc, key);
    const origGetter = resolvedDesc?.get;
    const fallbackValue =
      resolvedDesc && 'value' in resolvedDesc ? (resolvedDesc.value as T) : spoofedValue;

    try {
      Object.defineProperty(doc, key, {
        configurable: true,
        enumerable: resolvedDesc?.enumerable ?? true,
        get: () => {
          if (this.enabled) return spoofedValue;
          if (origGetter) return origGetter.call(doc);
          return fallbackValue;
        },
      });
      this.propertyBackups.push({ key, hadOwn, ownDesc });
    } catch {
      // Ignore non-configurable property
    }
  }
}
