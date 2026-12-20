/** Shared queue interceptor for the main and admin userscripts, regardless of load order. */
export type ApiResponseObserver = (method: string, path: string, body: unknown) => void;
type ApiTranslator = (method: string, path: string, body: unknown) => Promise<void>;
type PushProto = { push: typeof Array.prototype.push };

interface QueueHookState {
  translator?: ApiTranslator;
  onAttached?: () => void;
  attached: boolean;
}

interface ApiPageGlobals {
  Array?: { prototype: PushProto };
  __sczhApiObservers?: ApiResponseObserver[];
  __sczhApiHookInstalled?: boolean;
  __sczhApiQueueHook?: QueueHookState;
}

function notifyObservers(page: ApiPageGlobals, method: string, path: string, body: unknown): void {
  try {
    const observers = page.__sczhApiObservers;
    if (!Array.isArray(observers)) return;
    for (const observer of observers) {
      try {
        observer(method, path, body);
      } catch {
        // Observers must never interrupt the original API response or translation.
      }
    }
  } catch {
    // Ignore inaccessible bridge properties in userscript sandboxes.
  }
}

function isApiQueueItem(item: unknown): item is Record<string, unknown> {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return typeof rec.resolve === 'function' && typeof rec.path === 'string' &&
    typeof rec.method === 'string' && 'options' in rec;
}

export function installApiQueueInterceptor(
  page: ApiPageGlobals,
  options: {
    translator?: ApiTranslator;
    targetArrayProto?: PushProto;
    detachGlobalOnFirstQueue?: boolean;
    onAttached?: () => void;
  } = {},
): { alreadyInstalled: boolean; attached: boolean } {
  const shared = !options.targetArrayProto;
  const current = shared ? page.__sczhApiQueueHook : undefined;
  if (current) {
    // Admin may have already attached to the actual queue before the main script starts.
    // Upgrade that same interceptor instead of installing another prototype wrapper.
    const alreadyInstalled = Boolean(current.translator);
    if (options.translator && !current.translator) {
      current.translator = options.translator;
      current.onAttached = options.onAttached;
      page.__sczhApiHookInstalled = true;
    }
    return { alreadyInstalled, attached: current.attached };
  }

  const proto = options.targetArrayProto ?? page.Array?.prototype ?? Array.prototype;
  const originPush = proto.push;
  const state: QueueHookState = {
    translator: options.translator,
    onAttached: options.onAttached,
    attached: false,
  };
  const wrapped = new WeakSet<object>();

  const wrapItem = (rec: Record<string, unknown>): void => {
    if (wrapped.has(rec)) return;
    const resolve = rec.resolve as (res: unknown) => unknown;
    const method = rec.method as string;
    const path = rec.path as string;
    rec.resolve = function (this: unknown, res: unknown) {
      try {
        const body = (res as { body?: unknown } | null)?.body;
        if (body) {
          notifyObservers(page, method, path, body);
          if (state.translator) {
            // Main script retains its original async translate-before-resolve behavior.
            return state.translator(method, path, body).then(
              () => resolve.call(this, res),
              () => resolve.call(this, res),
            );
          }
        }
      } catch {
        // Any synchronous hook failure must also fail open.
      }
      // Admin-only mode keeps the original synchronous return value/this binding.
      return resolve.call(this, res);
    };
    wrapped.add(rec);
  };

  const wrapIfQueueItem = (item: unknown): boolean => {
    try {
      if (!isApiQueueItem(item)) return false;
      wrapItem(item);
      return true;
    } catch {
      return false;
    }
  };

  const instancePush = function (this: unknown[], item?: unknown) {
    if (arguments.length === 1) {
      wrapIfQueueItem(item);
      return originPush.call(this, item);
    }
    for (const candidate of arguments) wrapIfQueueItem(candidate);
    return originPush.apply(this, arguments as unknown as unknown[]);
  };

  proto.push = function (this: unknown[], item?: unknown) {
    let found = false;
    if (arguments.length === 1) {
      found = wrapIfQueueItem(item);
    } else {
      for (const candidate of arguments) {
        if (wrapIfQueueItem(candidate)) found = true;
      }
    }
    if (found && (options.detachGlobalOnFirstQueue ?? true) && Array.isArray(this)) {
      try {
        Object.defineProperty(this, 'push', { configurable: true, writable: true, value: instancePush });
        proto.push = originPush;
        state.attached = true;
        state.onAttached?.();
      } catch {
        // Retain the global guard if the singleton queue is non-extensible.
      }
    }
    if (arguments.length === 1) return originPush.call(this, item);
    return originPush.apply(this, arguments as unknown as unknown[]);
  };

  if (shared) {
    page.__sczhApiQueueHook = state;
    if (options.translator) page.__sczhApiHookInstalled = true;
  }
  return { alreadyInstalled: false, attached: false };
}

export function registerApiResponseObserver(page: ApiPageGlobals, observer: ApiResponseObserver): void {
  const observers = page.__sczhApiObservers;
  if (Array.isArray(observers)) observers.push(observer);
  else page.__sczhApiObservers = [observer];
}
