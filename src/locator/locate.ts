import type { WebpackRequire } from '../boot/capture-require';
import {
  matchesFactoryHints,
  MODULE_SIGNATURES,
  SIGNATURE_MAP,
  type ModuleName,
  type ModuleSignature,
} from './signatures';

export type LocateSource =
  | 'ezg-boot'
  | 'session-cache'
  | 'hint'
  | 'loaded-cache'
  | 'factory-scan'
  | 'not-found';

export interface LocateResult<T = unknown> {
  name: ModuleName;
  id: string | null;
  value: T | null;
  source: LocateSource;
}

export interface LocateOptions {
  appBundle?: string | null;
  ezgFallback?: Record<string, unknown> | null;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  extraHints?: Partial<Record<ModuleName, number[]>>;
  /** Optional subset of modules to locate (avoids scanning unused modules during startup). */
  names?: readonly ModuleName[];
}

const GAME_PROBE_NAMES: readonly ModuleName[] = ['AOBA', 'SCENARIO', 'PHRASE', 'API_CLIENT'];

/**
 * Verifies that a captured webpack `require` belongs to the ShinyColors game bundle
 * (`app-<hash>.js`) rather than an unrelated outer platform bundle such as `webpackChunkezpf`.
 * Uses O(1) hint-ID checks first, then a side-effect-free factory source scan if IDs drifted.
 */
export function isShinyColorsGameRequire(req: WebpackRequire | null | undefined): boolean {
  if (!req || typeof req !== 'function') return false;
  const modules = req.m;
  if (!modules || typeof modules !== 'object') return false;

  const sigs = GAME_PROBE_NAMES.map((name) => SIGNATURE_MAP.get(name)).filter(
    (s): s is ModuleSignature => Boolean(s),
  );

  // Fast O(1) check against known module hint IDs
  for (const sig of sigs) {
    for (const id of sig.hintIds) {
      const factory = modules[id] ?? modules[String(id)];
      if (factory && matchesFactoryHints(factory, sig.factoryHints)) {
        return true;
      }
    }
  }

  // Fallback side-effect-free scan across module factories (fast for tiny non-game bundles like ezpf)
  for (const id of Object.keys(modules)) {
    const factory = modules[id];
    if (typeof factory !== 'function') continue;
    let src: string;
    try {
      src = Function.prototype.toString.call(factory);
    } catch {
      continue;
    }
    for (const sig of sigs) {
      if (matchesFactorySourceHints(src, sig.factoryHints)) {
        return true;
      }
    }
  }

  return false;
}

function getDefaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Fallback to sessionStorage
  }
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
  } catch {
    // Ignore restricted storage
  }
  return null;
}

function matchesFactorySourceHints(src: string, hints: readonly (string | RegExp)[]): boolean {
  return hints.every((hint) => (typeof hint === 'string' ? src.includes(hint) : hint.test(src)));
}

function getCacheKey(appBundle?: string | null): string {
  return `sczh:mod-ids:${appBundle || 'unknown'}`;
}

function readCache(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  appBundle?: string | null,
): Record<string, string> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(getCacheKey(appBundle));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeCache(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  appBundle: string | null | undefined,
  map: Record<string, string>,
): void {
  if (!storage) return;
  try {
    storage.setItem(getCacheKey(appBundle), JSON.stringify(map));
  } catch {
    // Ignore quota / security errors
  }
}

function safeRequire(req: WebpackRequire, id: string | number): unknown {
  try {
    return req(id);
  } catch {
    return null;
  }
}

function tryIdWithFactoryGuard(
  req: WebpackRequire,
  id: string | number,
  sig: ModuleSignature,
): unknown | null {
  const key = String(id);
  // If already instantiated in webpack module cache, inspecting exports has zero side effects.
  const cached = req.c?.[key] ?? req.c?.[id];
  if (cached && sig.matchExports(cached.exports)) {
    return cached.exports;
  }
  const factory = req.m?.[key] ?? req.m?.[id];
  if (!factory) return null;
  if (!matchesFactoryHints(factory, sig.factoryHints)) return null;
  const loaded = safeRequire(req, id);
  return sig.matchExports(loaded) ? loaded : null;
}

export function locateModule<T = unknown>(
  req: WebpackRequire | null,
  name: ModuleName,
  options: LocateOptions = {},
): LocateResult<T> {
  const sig = SIGNATURE_MAP.get(name);
  if (!sig) {
    return { name, id: null, value: null, source: 'not-found' };
  }

  if (name === 'AOBA' && options.ezgFallback && sig.matchExports(options.ezgFallback)) {
    return {
      name,
      id: 'window.ezg',
      value: sig.extract(options.ezgFallback) as T,
      source: 'ezg-boot',
    };
  }

  if (!req) {
    return { name, id: null, value: null, source: 'not-found' };
  }

  const storage =
    options.storage !== undefined ? options.storage : getDefaultStorage();

  const cache = readCache(storage, options.appBundle);

  // 1. Try cached module ID for current app bundle
  const cachedId = cache[name];
  if (cachedId) {
    const mod = tryIdWithFactoryGuard(req, cachedId, sig);
    if (mod) {
      return { name, id: cachedId, value: sig.extract(mod) as T, source: 'session-cache' };
    }
  }

  // 2. Try hint IDs (extraHints + built-in hintIds)
  const hintIds = [...(options.extraHints?.[name] ?? []), ...sig.hintIds];
  for (const id of hintIds) {
    const mod = tryIdWithFactoryGuard(req, id, sig);
    if (mod) {
      const strId = String(id);
      cache[name] = strId;
      writeCache(storage, options.appBundle, cache);
      return { name, id: strId, value: sig.extract(mod) as T, source: 'hint' };
    }
  }

  // 3. Scan already-loaded webpack cache `req.c` (zero side effects)
  if (req.c) {
    for (const id of Object.keys(req.c)) {
      const entry = req.c[id];
      if (entry && sig.matchExports(entry.exports)) {
        cache[name] = id;
        writeCache(storage, options.appBundle, cache);
        return { name, id, value: sig.extract(entry.exports) as T, source: 'loaded-cache' };
      }
    }
  }

  // 4. Full scan of `req.m` gated strictly by `factoryHints`
  if (req.m) {
    for (const id of Object.keys(req.m)) {
      const factory = req.m[id];
      if (!matchesFactoryHints(factory, sig.factoryHints)) continue;
      const loaded = safeRequire(req, id);
      if (sig.matchExports(loaded)) {
        cache[name] = id;
        writeCache(storage, options.appBundle, cache);
        return { name, id, value: sig.extract(loaded) as T, source: 'factory-scan' };
      }
    }
  }

  return { name, id: null, value: null, source: 'not-found' };
}

function locateFastStages<T = unknown>(
  req: WebpackRequire | null,
  sig: ModuleSignature,
  options: LocateOptions,
  cache: Record<string, string>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
): LocateResult<T> | null {
  const name = sig.name;
  if (name === 'AOBA' && options.ezgFallback && sig.matchExports(options.ezgFallback)) {
    return {
      name,
      id: 'window.ezg',
      value: sig.extract(options.ezgFallback) as T,
      source: 'ezg-boot',
    };
  }

  if (!req) {
    return { name, id: null, value: null, source: 'not-found' };
  }

  // 1. Cached module ID for current app bundle
  const cachedId = cache[name];
  if (cachedId) {
    const mod = tryIdWithFactoryGuard(req, cachedId, sig);
    if (mod) {
      return { name, id: cachedId, value: sig.extract(mod) as T, source: 'session-cache' };
    }
  }

  // 2. Hint IDs
  const hintIds = [...(options.extraHints?.[name] ?? []), ...sig.hintIds];
  for (const id of hintIds) {
    const mod = tryIdWithFactoryGuard(req, id, sig);
    if (mod) {
      const strId = String(id);
      cache[name] = strId;
      writeCache(storage, options.appBundle, cache);
      return { name, id: strId, value: sig.extract(mod) as T, source: 'hint' };
    }
  }

  // 3. Already-loaded webpack cache `req.c`
  if (req.c) {
    for (const id of Object.keys(req.c)) {
      const entry = req.c[id];
      if (entry && sig.matchExports(entry.exports)) {
        cache[name] = id;
        writeCache(storage, options.appBundle, cache);
        return { name, id, value: sig.extract(entry.exports) as T, source: 'loaded-cache' };
      }
    }
  }

  return null;
}

export function locateAllModules(
  req: WebpackRequire | null,
  options: LocateOptions = {},
): Record<ModuleName, LocateResult> {
  const results = {} as Record<ModuleName, LocateResult>;
  const targetSet = options.names ? new Set<ModuleName>(options.names) : null;
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage();
  const cache = readCache(storage, options.appBundle);
  const unresolved: ModuleSignature[] = [];

  for (const sig of MODULE_SIGNATURES) {
    if (targetSet && !targetSet.has(sig.name)) {
      results[sig.name] = { name: sig.name, id: null, value: null, source: 'not-found' };
      continue;
    }
    const fast = locateFastStages(req, sig, options, cache, storage);
    if (fast) {
      results[sig.name] = fast;
    } else {
      unresolved.push(sig);
    }
  }

  // Single-pass factory scan across `req.m` so each webpack factory is stringified at most once
  if (req?.m && unresolved.length > 0) {
    const pending = new Set<ModuleSignature>(unresolved);
    let cacheDirty = false;
    for (const id of Object.keys(req.m)) {
      if (pending.size === 0) break;
      const factory = req.m[id];
      if (typeof factory !== 'function') continue;
      let src: string;
      try {
        src = Function.prototype.toString.call(factory);
      } catch {
        continue;
      }
      for (const sig of Array.from(pending)) {
        if (!matchesFactorySourceHints(src, sig.factoryHints)) continue;
        const loaded = safeRequire(req, id);
        if (sig.matchExports(loaded)) {
          cache[sig.name] = id;
          cacheDirty = true;
          results[sig.name] = {
            name: sig.name,
            id,
            value: sig.extract(loaded),
            source: 'factory-scan',
          };
          pending.delete(sig);
        }
      }
    }
    if (cacheDirty) {
      writeCache(storage, options.appBundle, cache);
    }
    for (const sig of pending) {
      results[sig.name] = { name: sig.name, id: null, value: null, source: 'not-found' };
    }
  } else {
    for (const sig of unresolved) {
      results[sig.name] = { name: sig.name, id: null, value: null, source: 'not-found' };
    }
  }

  return results;
}
