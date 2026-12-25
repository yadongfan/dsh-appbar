import test from 'node:test';
import assert from 'node:assert/strict';
import { createPanelSource, readPanels, resolvePanelLabel } from '../src/client/panels.js';

test('readPanels sorts live entries, drops duplicate ids and tolerates broken labels', () => {
  const entries = [
    { options: { id: 'docs', label: ' 演示文稿 ', order: 20 } },
    { options: { id: 'plugins', label: () => '插件', order: 0 } },
    { options: { id: 'docs', label: '重复项', order: 30 } },
    { options: { id: 'broken', label: () => { throw new Error('bad label'); }, order: 10 } },
    { options: { id: '', label: '忽略', order: 5 } },
  ];
  assert.deepEqual(readPanels({ entriesOfSlot: name => (name === 'sidebar.panellist' ? entries : []) }), [
    { id: 'plugins', label: '插件', order: 0 },
    { id: 'broken', label: 'broken', order: 10 },
    { id: 'docs', label: '演示文稿', order: 20 },
  ]);
  assert.deepEqual(readPanels({ entries: () => entries }).map(panel => panel.id), ['plugins', 'broken', 'docs']);
  assert.deepEqual(readPanels(null), []);
  assert.equal(resolvePanelLabel(' 标签 ', 'fallback'), '标签');
  assert.equal(resolvePanelLabel('   ', 'fallback'), 'fallback');
});

test('createPanelSource follows both slot and locale changes and releases every subscription', () => {
  const listeners = { 'sidebar.panellist': new Set(), locale: new Set() };
  const removed = [];
  const ctx = {
    slots: {
      entriesOfSlot: () => [{ options: { id: 'plugins', label: '插件', order: 0 } }],
      subscribe: (name, fn) => {
        listeners[name].add(fn);
        return () => { removed.push(name); listeners[name].delete(fn); };
      },
    },
    locale: {
      subscribe: fn => {
        listeners.locale.add(fn);
        return () => { removed.push('locale'); listeners.locale.delete(fn); };
      },
    },
  };
  const source = createPanelSource(ctx);
  let notifications = 0;
  const dispose = source.subscribe(() => { notifications += 1; });
  for (const listener of [...listeners['sidebar.panellist']]) listener();
  for (const listener of [...listeners.locale]) listener();
  assert.equal(notifications, 2);
  assert.deepEqual(source.read(), [{ id: 'plugins', label: '插件', order: 0 }]);
  dispose();
  assert.equal(listeners['sidebar.panellist'].size, 0);
  assert.equal(listeners.locale.size, 0);
  assert.deepEqual(removed.sort(), ['locale', 'sidebar.panellist']);
});

test('createPanelSource tolerates unavailable or faulty services', () => {
  const source = createPanelSource({
    slots: {
      entriesOfSlot: () => { throw new Error('slots unavailable'); },
      subscribe: () => { throw new Error('subscribe failed'); },
    },
    locale: { subscribe: () => { throw new Error('locale unavailable'); } },
  });
  assert.deepEqual(source.read(), []);
  const dispose = source.subscribe(() => {});
  assert.equal(typeof dispose, 'function');
  assert.doesNotThrow(dispose);
  assert.deepEqual(createPanelSource(null).read(), []);
});
