import { defaultState, normalizeState } from './model.js';

export const STATE_ROUTE = '/api/dsh-appbar/state';
export const LOCAL_STORAGE_KEY = 'dsh-appbar:state:v1';
const LOCAL_FALLBACK_STATUSES = new Set([404, 405, 501]);

function safeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch { /* storage can be blocked by privacy settings */ }
  return null;
}

function messageOf(error) {
  return error && typeof error.message === 'string' ? error.message : String(error ?? 'unknown error');
}

/**
 * Host-first persistence with a browser-only fallback.
 *
 * GET/POST `/api/dsh-appbar/state` is registered by this bundle's Host half
 * and sits behind DSH's normal authenticated connection. If that route is
 * unavailable (for example an older Host), the same layout still works in
 * this browser through localStorage and says so in the modal footer.
 */
export function createPersistence(options = {}) {
  const fetchImpl = options.fetch !== undefined
    ? options.fetch
    : (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const baseURI = options.baseURI ?? (typeof document !== 'undefined' ? document.baseURI : 'http://localhost/');
  let url = options.url;
  if (!url) {
    try { url = new URL('api/dsh-appbar/state', baseURI).href; } catch { url = STATE_ROUTE; }
  }
  const storage = options.storage !== undefined ? options.storage : safeLocalStorage();
  const key = options.key ?? LOCAL_STORAGE_KEY;
  let mode = 'host';

  function readLocal() {
    if (!storage || typeof storage.getItem !== 'function') return defaultState();
    try {
      const raw = storage.getItem(key);
      if (!raw) return defaultState();
      return normalizeState(raw);
    } catch {
      return defaultState();
    }
  }

  function writeLocal(state) {
    if (!storage || typeof storage.setItem !== 'function') {
      return { ok: false, mode: 'local', error: 'Browser storage is unavailable' };
    }
    try {
      storage.setItem(key, JSON.stringify(state));
      return { ok: true, mode: 'local' };
    } catch (error) {
      return { ok: false, mode: 'local', error: messageOf(error) };
    }
  }

  async function load() {
    if (!fetchImpl) {
      mode = 'local';
      return { state: readLocal(), mode: 'local', reason: 'fetch unavailable' };
    }
    mode = 'host';
    const response = await fetchImpl(url, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    });
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (!response.ok || !payload || payload.ok !== true) {
      const reason = payload && payload.error ? String(payload.error) : `HTTP ${response.status}`;
      // Only a missing/unsupported Host route opts into browser-only storage.
      // A transient network or server failure must remain retryable on the Host.
      if (LOCAL_FALLBACK_STATUSES.has(response.status)) {
        mode = 'local';
        return { state: readLocal(), mode: 'local', reason };
      }
      throw new Error(reason);
    }
    return { state: payload.state == null ? defaultState() : normalizeState(payload.state), mode: 'host' };
  }

  async function save(state) {
    const clean = normalizeState(state);
    if (mode === 'local') return writeLocal(clean);
    if (!fetchImpl) {
      mode = 'local';
      return writeLocal(clean);
    }
    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ state: clean }),
      });
      let payload = null;
      try { payload = await response.json(); } catch { payload = null; }
      if (!response.ok || !payload || payload.ok !== true) {
        throw new Error(payload && payload.error ? String(payload.error) : `HTTP ${response.status}`);
      }
      return { ok: true, mode: 'host', state: payload.state == null ? clean : normalizeState(payload.state) };
    } catch (error) {
      return { ok: false, mode: 'host', error: messageOf(error) };
    }
  }

  return { load, save, getMode: () => mode };
}
