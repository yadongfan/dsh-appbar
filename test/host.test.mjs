import test from 'node:test';
import assert from 'node:assert/strict';
import { Config, apply } from '../index.js';
import {
  MAX_BODY_BYTES, STATE_ROUTE, createStateHandlers, findOwnEntry, parseStoredLayout, readRawConfig, validateIncoming,
} from '../src/host/state.js';
import { defaultState } from '../src/client/model.js';

function jsonRequest(method, value) {
  return new Request('http://localhost/api/dsh-appbar/state', {
    method,
    headers: { 'content-type': 'application/json' },
    body: value === undefined ? undefined : JSON.stringify(value),
  });
}

function harness({ withEditor = true, failEdit = false } = {}) {
  let raw = { layout: '' };
  const entry = { id: 'dsh-appbar', name: '@acme/dsh-appbar' };
  const config = { get: () => raw };
  let edits = 0;
  let fail = failEdit;
  const editor = withEditor ? {
    entries: () => [entry],
    edit: async (target, change) => {
      edits += 1;
      if (fail) throw new Error('profile is locked');
      assert.equal(target, entry);
      raw = change(raw, {});
    },
  } : undefined;
  const handlers = createStateHandlers({
    getConfig: () => config,
    getEditor: () => editor,
    getEntry: e => entry,
  });
  return { handlers, config, editor, entry, getEdits: () => edits, setFail: value => { fail = value; }, getRaw: () => raw };
}

test('Config accepts an empty or saved layout and exposes live values via get()', () => {
  const empty = Config({});
  assert.equal(typeof empty.get, 'function');
  assert.deepEqual(empty.get(), { layout: '' });
  const saved = Config({ layout: '{"version":2}' });
  assert.equal(saved.get().layout, '{"version":2}');
  assert.throws(() => Config({ layout: 42 }), /expected string/i);
});

test('readRawConfig and parseStoredLayout handle plain, volatile and corrupted values', () => {
  assert.deepEqual(readRawConfig({ layout: '' }), { layout: '' });
  assert.deepEqual(readRawConfig({ get: () => ({ layout: 'x' }) }), { layout: 'x' });
  assert.deepEqual(readRawConfig({ get: () => { throw new Error('nope'); } }), {});
  assert.deepEqual(readRawConfig(null), {});
  assert.equal(parseStoredLayout({ layout: '' }), null);
  assert.equal(parseStoredLayout({ layout: '{broken' }), null);
  assert.equal(parseStoredLayout({ layout: '[]' }), null);
  const defaultWithPin = defaultState();
  defaultWithPin.pinned = ['a'];
  assert.deepEqual(parseStoredLayout({ layout: '{"tabs":[{"id":"bad id","name":"x"}],"pinned":["a","a"]}' }), defaultWithPin);
  assert.deepEqual(parseStoredLayout({ get: () => ({ layout: JSON.stringify({ tabs: [{ id: 'tab_a', name: ' 工作台 ' }] }) }) }), {
    version: 2,
    tabs: [{ id: 'common', name: '常用' }, { id: 'tab_a', name: '工作台' }],
    assignments: {},
    pinned: [],
  });
});

test('validateIncoming rejects malformed or over-sized bodies and normalizes valid ones', () => {
  assert.deepEqual(validateIncoming(null), { ok: false, error: 'invalid-body' });
  assert.deepEqual(validateIncoming({ state: [] }), { ok: false, error: 'invalid-state' });
  assert.deepEqual(validateIncoming({ state: 'x' }), { ok: false, error: 'invalid-state' });
  const good = validateIncoming({ state: { tabs: [{ id: 'tab_a', name: ' 工作台 ', extra: true }], assignments: { docs: 'tab_a' }, pinned: ['docs', 'docs'] } });
  assert.equal(good.ok, true);
  assert.deepEqual(good.state, {
    version: 2,
    tabs: [{ id: 'common', name: '常用' }, { id: 'tab_a', name: '工作台' }],
    assignments: { docs: 'tab_a' },
    pinned: ['docs'],
  });
  assert.deepEqual(JSON.parse(good.layout), good.state);
  const huge = { state: { pinned: Array.from({ length: 5000 }, (_, i) => `plugin-${i}-${'x'.repeat(30)}`) } };
  assert.equal(validateIncoming(huge).ok, true); // normalize clamps pin count before the size check
  const key = i => `plugin_${String(i).padStart(4, '0')}`.padEnd(150, 'x');
  const absurd = {
    state: {
      tabs: [{ id: 'tab_a', name: 'A' }],
      assignments: Object.fromEntries(Array.from({ length: 500 }, (_, i) => [key(i), 'tab_a'])),
      pinned: [],
    },
  };
  const checkedAbsurd = validateIncoming(absurd);
  assert.equal(checkedAbsurd.ok, false);
  assert.equal(checkedAbsurd.error, 'too-large');
});

test('validateIncoming enforces the size limit in UTF-8 bytes', () => {
  const state = {
    version: 2,
    tabs: [{ id: 'common', name: '常用' }],
    assignments: {},
    pinned: Array.from({ length: 200 }, (_, i) => `${String(i).padStart(3, '0')}${'钉'.repeat(150)}`),
  };
  const layout = JSON.stringify(state);
  assert.ok(layout.length < MAX_BODY_BYTES);
  assert.ok(Buffer.byteLength(layout, 'utf8') > MAX_BODY_BYTES);
  assert.deepEqual(validateIncoming({ state }), { ok: false, error: 'too-large' });
});

test('findOwnEntry prefers ctx.fiber.entry and falls back to the profile ledger', () => {
  const direct = { id: 'direct' };
  assert.equal(findOwnEntry({ fiber: { entry: direct } }, null), direct);
  const other = { id: 'other', name: 'other-plugin' };
  const mine = { id: 'row-uuid', name: '@acme/dsh-appbar' };
  const editor = { entries: () => [other, mine] };
  assert.equal(findOwnEntry({}, editor), mine);
  assert.equal(findOwnEntry({}, { entries: () => [other] }), null);
  const optionsEntry = { id: 'x', options: { id: 'dsh-appbar' } };
  assert.equal(findOwnEntry({}, { entries: () => [optionsEntry] }), optionsEntry);
  const unscoped = { id: 'y', name: 'dsh-appbar' };
  assert.equal(findOwnEntry({}, { entries: () => [other, unscoped] }), unscoped);
});

test('GET returns null before first save, then returns the persisted layout', async () => {
  const h = harness();
  const initial = await h.handlers.route(jsonRequest('GET'));
  assert.equal(initial.status, 200);
  assert.deepEqual(await initial.json(), { ok: true, state: null });

  const state = {
    version: 2,
    tabs: [{ id: 'common', name: '常用' }, { id: 'tab_a', name: '工作台' }],
    assignments: { docs: 'tab_a' },
    pinned: ['calendar'],
  };
  const saved = await h.handlers.route(jsonRequest('POST', { state }));
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), { ok: true, state });
  assert.equal(typeof h.getRaw().layout, 'string');
  assert.deepEqual(JSON.parse(h.getRaw().layout), state);

  const loaded = await h.handlers.route(jsonRequest('GET'));
  assert.deepEqual(await loaded.json(), { ok: true, state });
  assert.equal(h.getEdits(), 1);
});

test('POST validates JSON and reports missing editor or rejected profile edits', async () => {
  const h = harness();
  const invalid = await h.handlers.post(new Request('http://localhost/x', { method: 'POST', body: '{oops' }));
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error, 'invalid-json');

  const badBody = await h.handlers.post(jsonRequest('POST', { state: 'not-object' }));
  assert.equal(badBody.status, 400);
  assert.equal((await badBody.json()).error, 'invalid-state');

  const tooBig = await h.handlers.post({
    method: 'POST',
    headers: { get: name => (name === 'content-length' ? String(MAX_BODY_BYTES + 1) : null) },
    json: async () => ({ state: {} }),
  });
  assert.equal(tooBig.status, 413);

  const noEditor = harness({ withEditor: false });
  const unavailable = await noEditor.handlers.post(jsonRequest('POST', { state: defaultState() }));
  assert.equal(unavailable.status, 503);
  assert.match((await unavailable.json()).error, /unavailable/i);

  const failing = harness({ failEdit: true });
  const failed = await failing.handlers.post(jsonRequest('POST', { state: defaultState() }));
  assert.equal(failed.status, 500);
  assert.equal((await failed.json()).error, 'profile is locked');
  assert.equal(failing.getRaw().layout, '');
});

test('GET rejects unsupported methods directly', async () => {
  const h = harness();
  const response = await h.handlers.get({ method: 'POST' });
  assert.equal(response.status, 405);
});

test('host apply registers one authenticated GET/POST route on connection.fetch', async () => {
  let registered = null;
  let disposed = false;
  const connection = {
    fetch: {
      register: route => {
        registered = route;
        return async () => { disposed = true; };
      },
    },
  };
  let raw = { layout: '' };
  const entry = { id: 'dsh-appbar' };
  const effects = [];
  const scope = {
    connection,
    get: name => (name === 'connection' ? connection : undefined),
    effect: (fn, label) => { effects.push(label); const dispose = fn(); return dispose; },
  };
  const ctx = {
    fiber: { entry },
    get: name => (name === 'configEditor' ? {
      entries: () => [entry],
      edit: async (_entry, change) => { raw = change(raw, {}); },
    } : undefined),
    inject: (deps, callback) => { assert.deepEqual(deps, ['connection']); callback(scope); },
  };
  const config = { get: () => raw };
  apply(ctx, config);

  assert.ok(registered);
  assert.equal(registered.path, STATE_ROUTE);
  assert.deepEqual(registered.methods, ['GET', 'POST']);
  assert.equal(registered.requestBody, 'buffered');
  assert.equal(typeof registered.fetch, 'function');
  assert.ok(effects.includes('dsh-appbar: state route'));

  const state = { version: 2, tabs: [{ id: 'common', name: '常用' }], assignments: {}, pinned: ['calendar'] };
  const saved = await registered.fetch(jsonRequest('POST', { state }));
  assert.equal(saved.status, 200);
  assert.deepEqual(JSON.parse(raw.layout), state);
  const got = await registered.fetch(jsonRequest('GET'));
  assert.deepEqual(await got.json(), { ok: true, state });
  assert.equal(disposed, false);
});
