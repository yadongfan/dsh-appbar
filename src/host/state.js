import { normalizeState } from '../client/model.js';

export const STATE_ROUTE = '/api/dsh-appbar/state';
export const MAX_BODY_BYTES = 64 * 1024;

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function errorMessage(error) {
  return error && typeof error.message === 'string' ? error.message : String(error ?? 'unknown error');
}

/** DSH may pass the plain config or a root-volatile reference exposing get(). */
export function readRawConfig(raw) {
  let value = raw;
  if (value && typeof value.get === 'function') {
    try { value = value.get(); } catch { return {}; }
  }
  return isPlainObject(value) ? value : {};
}

/** Parse the saved layout string; null means this plugin has no saved layout yet. */
export function parseStoredLayout(raw) {
  const config = readRawConfig(raw);
  if (typeof config.layout !== 'string' || config.layout.trim() === '') return null;
  let parsed;
  try { parsed = JSON.parse(config.layout); } catch { return null; }
  if (!isPlainObject(parsed)) return null;
  return normalizeState(parsed);
}

/** Validate the POST body before it can reach the profile configuration. */
export function validateIncoming(body) {
  if (!isPlainObject(body)) return { ok: false, error: 'invalid-body' };
  if (!isPlainObject(body.state)) return { ok: false, error: 'invalid-state' };
  let state;
  try { state = normalizeState(body.state); } catch { return { ok: false, error: 'invalid-state' }; }
  let layout;
  try { layout = JSON.stringify(state); } catch { return { ok: false, error: 'invalid-state' }; }
  if (Buffer.byteLength(layout, 'utf8') > MAX_BODY_BYTES) return { ok: false, error: 'too-large' };
  return { ok: true, state, layout };
}

/**
 * Find this plugin's own profile row. `ctx.fiber.entry` is the normal path;
 * the editor lookup is only a fallback for hosts that do not expose it yet.
 */
export function findOwnEntry(ctx, editor) {
  const direct = ctx && ctx.fiber && ctx.fiber.entry;
  if (direct) return direct;
  if (!editor || typeof editor.entries !== 'function') return null;
  let entries = [];
  try { entries = editor.entries() || []; } catch { entries = []; }
  for (const entry of entries) {
    const names = [
      entry && entry.id,
      entry && entry.name,
      entry && entry.options && entry.options.id,
      entry && entry.options && entry.options.name,
      entry && entry.moduleName,
    ].filter(value => typeof value === 'string');
    // Match the unscoped package name and any scope of it (for example
    // `@scope/dsh-appbar`) without hardcoding the publisher's scope.
    if (names.some(name => name === 'dsh-appbar' || name.endsWith('/dsh-appbar'))) {
      return entry;
    }
  }
  return null;
}

/**
 * HTTP handlers for layout load/save. The route is mounted through
 * `connection.fetch.register`, so DSH's normal authenticated peer protects it.
 */
export function createStateHandlers({ getConfig, getEditor, getEntry }) {
  function get(request) {
    if (request.method !== 'GET') return new Response(null, { status: 405, headers: { allow: 'GET' } });
    return jsonResponse({ ok: true, state: parseStoredLayout(getConfig()) });
  }

  async function post(request) {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    const declared = Number(request.headers && typeof request.headers.get === 'function' ? request.headers.get('content-length') : 0);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'too-large' }, 413);
    }
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ ok: false, error: 'invalid-json' }, 400); }
    const checked = validateIncoming(body);
    if (!checked.ok) return jsonResponse({ ok: false, error: checked.error }, checked.error === 'too-large' ? 413 : 400);

    let editor;
    let entry;
    try {
      editor = getEditor();
      entry = getEntry(editor);
    } catch (error) {
      return jsonResponse({ ok: false, error: errorMessage(error) }, 500);
    }
    if (!editor || typeof editor.edit !== 'function' || !entry) {
      return jsonResponse({ ok: false, error: 'Configuration editor is unavailable in this profile.' }, 503);
    }
    try {
      await editor.edit(entry, current => ({
        ...(isPlainObject(current) ? current : {}),
        layout: checked.layout,
      }));
    } catch (error) {
      return jsonResponse({ ok: false, error: errorMessage(error) }, 500);
    }
    return jsonResponse({ ok: true, state: checked.state });
  }

  async function route(request) {
    if (request.method === 'POST') return post(request);
    if (request.method === 'GET') return get(request);
    return new Response(null, { status: 405, headers: { allow: 'GET, POST' } });
  }

  return { get, post, route };
}
