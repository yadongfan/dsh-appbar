import test from 'node:test';
import assert from 'node:assert/strict';
import { createPersistence, LOCAL_STORAGE_KEY, STATE_ROUTE } from '../src/client/persistence.js';
import { defaultState } from '../src/client/model.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    dump: () => Object.fromEntries(data),
  };
}

function response(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return payload; },
  };
}

const state = {
  version: 2,
  tabs: [{ id: 'common', name: '常用' }, { id: 'tab_a', name: '工作台' }],
  assignments: { calendar: 'tab_a' },
  pinned: ['docs'],
};

test('host mode loads preloaded state and posts normalized layout to the same-origin route', async () => {
  const calls = [];
  const persistence = createPersistence({
    baseURI: 'http://127.0.0.1:2425/',
    storage: memoryStorage(),
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (init.method === 'GET') return response(200, { ok: true, state });
      const body = JSON.parse(init.body);
      return response(200, { ok: true, state: body.state });
    },
  });
  const loaded = await persistence.load();
  assert.equal(loaded.mode, 'host');
  assert.deepEqual(loaded.state, state);
  assert.equal(calls[0].url, 'http://127.0.0.1:2425/api/dsh-appbar/state');
  assert.equal(calls[0].init.credentials, 'same-origin');
  assert.equal(calls[0].init.cache, 'no-store');

  const next = { ...state, tabs: [...state.tabs, { id: 'bad id', name: 'oops' }], pinned: ['docs', 'docs', 7] };
  const saved = await persistence.save(next);
  assert.equal(saved.ok, true);
  assert.equal(saved.mode, 'host');
  assert.deepEqual(saved.state, state);
  assert.equal(calls[1].url, 'http://127.0.0.1:2425/api/dsh-appbar/state');
  assert.equal(calls[1].init.method, 'POST');
  assert.equal(calls[1].init.headers['content-type'], 'application/json');
  assert.equal(calls[1].init.credentials, 'same-origin');
  assert.deepEqual(JSON.parse(calls[1].init.body), { state });
  assert.equal(persistence.getMode(), 'host');
});

test('host loader treats a fresh profile (state null) as the default layout', async () => {
  const persistence = createPersistence({
    storage: memoryStorage({ [LOCAL_STORAGE_KEY]: JSON.stringify(state) }),
    fetch: async () => response(200, { ok: true, state: null }),
  });
  const loaded = await persistence.load();
  assert.equal(loaded.mode, 'host');
  assert.deepEqual(loaded.state, defaultState());
});

test('host save failure is reported and does not silently claim success', async () => {
  let mode = 'ok';
  const persistence = createPersistence({
    storage: memoryStorage(),
    fetch: async (url, init) => {
      if (mode === 'ok') return response(200, { ok: true, state: defaultState() });
      if (mode === 'http') return response(503, { ok: false, error: 'editor unavailable' });
      throw new Error('network down');
    },
  });
  await persistence.load();
  mode = 'http';
  let saved = await persistence.save(state);
  assert.deepEqual(saved, { ok: false, mode: 'host', error: 'editor unavailable' });
  mode = 'throw';
  saved = await persistence.save(state);
  assert.equal(saved.ok, false);
  assert.match(saved.error, /network down/);
});

test('when the Host route is unavailable, layout falls back to localStorage and says so', async () => {
  const storage = memoryStorage();
  const persistence = createPersistence({
    storage,
    fetch: async () => response(404, { ok: false, error: 'not found' }),
  });
  const loaded = await persistence.load();
  assert.equal(loaded.mode, 'local');
  assert.deepEqual(loaded.state, defaultState());
  assert.match(loaded.reason, /not found/);

  const saved = await persistence.save(state);
  assert.deepEqual(saved, { ok: true, mode: 'local' });
  assert.deepEqual(JSON.parse(storage.dump()[LOCAL_STORAGE_KEY]), state);

  const second = createPersistence({ storage, fetch: async () => response(404, { ok: false, error: 'not found' }) });
  const reloaded = await second.load();
  assert.equal(reloaded.mode, 'local');
  assert.deepEqual(reloaded.state, state);
});

test('transient Host failures keep Host mode and never silently use browser storage', async () => {
  const storage = memoryStorage({ [LOCAL_STORAGE_KEY]: JSON.stringify(state) });
  for (const [fetchImpl, pattern] of [
    [async () => { throw new Error('offline'); }, /offline/],
    [async () => response(503, { ok: false, error: 'temporarily unavailable' }), /temporarily unavailable/],
    [async () => response(200, { ok: false, error: 'unexpected response' }), /unexpected response/],
  ]) {
    const persistence = createPersistence({ storage, fetch: fetchImpl });
    await assert.rejects(() => persistence.load(), pattern);
    assert.equal(persistence.getMode(), 'host');
  }

  const calls = [];
  const persistence = createPersistence({
    storage,
    fetch: async (url, init) => {
      calls.push(init.method);
      if (init.method === 'GET') throw new Error('offline');
      return response(503, { ok: false, error: 'editor offline' });
    },
  });
  await assert.rejects(() => persistence.load(), /offline/);
  const saved = await persistence.save(defaultState());
  assert.deepEqual(saved, { ok: false, mode: 'host', error: 'editor offline' });
  assert.deepEqual(calls, ['GET', 'POST']);
  assert.deepEqual(JSON.parse(storage.dump()[LOCAL_STORAGE_KEY]), state);
});

test('invalid stored browser data is ignored; missing or failing storage is reported only on write', async () => {
  const invalid = createPersistence({ storage: memoryStorage({ [LOCAL_STORAGE_KEY]: '{broken' }), fetch: null });
  assert.deepEqual((await invalid.load()).state, defaultState());
  const unavailable = createPersistence({ storage: null, fetch: null });
  assert.deepEqual((await unavailable.load()).state, defaultState());
  const result = await unavailable.save(state);
  assert.equal(result.ok, false);
  assert.equal(result.mode, 'local');
  assert.ok(STATE_ROUTE.endsWith('/api/dsh-appbar/state'));
});

test('a saved version 1 browser layout is migrated to a real 常用 category', async () => {
  const legacy = { version: 1, tabs: [{ id: 'tab_a', name: '工作台' }], assignments: { calendar: 'tab_a' }, pinned: ['docs'] };
  const persistence = createPersistence({
    storage: memoryStorage({ [LOCAL_STORAGE_KEY]: JSON.stringify(legacy) }),
    fetch: async () => response(404, { ok: false, error: 'not found' }),
  });
  const loaded = await persistence.load();
  assert.equal(loaded.mode, 'local');
  assert.equal(loaded.state.version, 2);
  assert.deepEqual(loaded.state.tabs, [{ id: 'common', name: '常用' }, { id: 'tab_a', name: '工作台' }]);
  assert.deepEqual(loaded.state.assignments, { calendar: 'tab_a' });
});

test('a fresh host layout defaults to 常用', async () => {
  const persistence = createPersistence({
    storage: null,
    fetch: async () => response(200, { ok: true, state: null }),
  });
  const loaded = await persistence.load();
  assert.equal(loaded.mode, 'host');
  assert.equal(loaded.state.tabs[0].name, '常用');
  assert.equal(Object.keys(loaded.state.assignments).length, 0);
});
