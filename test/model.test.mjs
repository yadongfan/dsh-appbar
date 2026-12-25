import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_FILTER, DEFAULT_TAB_ID, DEFAULT_TAB_NAME, MAX_PLUGIN_ID, MAX_TABS, MAX_TAB_NAME, STATE_VERSION,
  assignPlugin, countByTab, createTab, defaultState, deleteTab, makeTabId, moveTab, normalizeState,
  panelsInTab, pinnedPanels, renameTab, resolveActiveTab, setPinned, sidebarTabs, summarize, tabIdOf,
  statesEqual, validateTabName,
} from '../src/client/model.js';

const panels = [
  { id: 'plugins', label: '插件', order: 0 },
  { id: 'calendar', label: '日历', order: 10 },
  { id: 'docs', label: '演示文稿', order: 20 },
  { id: 'cite', label: '引文库', order: 30 },
];

test('fresh state has one immutable category named 常用', () => {
  const a = defaultState();
  const b = defaultState();
  assert.deepEqual(a, {
    version: STATE_VERSION,
    tabs: [{ id: DEFAULT_TAB_ID, name: DEFAULT_TAB_NAME }],
    assignments: {},
    pinned: [],
  });
  assert.equal(DEFAULT_TAB_NAME, '常用');
  assert.deepEqual(tabIdOf(a, 'calendar'), DEFAULT_TAB_ID);
  a.tabs[0].name = 'changed';
  a.tabs.push({ id: 'x', name: 'x' });
  assert.equal(b.tabs[0].name, '常用');
  assert.equal(b.tabs.length, 1);
});

test('validateTabName trims, folds whitespace and rejects empty/too long/duplicate', () => {
  const tabs = [{ id: 'a', name: 'Work' }];
  assert.deepEqual(validateTabName('  My   Tab  ', tabs), { ok: true, value: 'My Tab' });
  assert.equal(validateTabName('   ', tabs).error, 'empty');
  assert.equal(validateTabName('x'.repeat(MAX_TAB_NAME + 1), tabs).error, 'too_long');
  assert.equal(validateTabName('x'.repeat(MAX_TAB_NAME), tabs).ok, true);
  assert.equal(validateTabName(' work ', tabs).error, 'duplicate');
  assert.equal(validateTabName('work', tabs, 'a').ok, true);
  assert.equal(validateTabName('工作台', []).value, '工作台');
});

test('createTab enforces name uniqueness and the category cap', () => {
  let state = defaultState();
  let seq = 0;
  while (state.tabs.length < MAX_TABS) {
    const res = createTab(state, `分类${seq}`, () => `tab_${seq}_${++seq}`);
    assert.equal(res.ok, true);
    state = res.state;
  }
  assert.equal(state.tabs.length, MAX_TABS);
  assert.deepEqual(createTab(state, '再来一个', () => 'tab_more').error, 'limit');
  assert.deepEqual(createTab(defaultState(), '').error, 'empty');
  assert.deepEqual(createTab(defaultState(), '常用').error, 'duplicate');
  const first = createTab(defaultState(), '工作台', () => 'tab_fixed');
  assert.equal(first.ok, true);
  assert.equal(first.tab.id, 'tab_fixed');
  assert.equal(first.state.tabs[0].name, '常用');
  assert.deepEqual(createTab(first.state, '工作台', () => 'tab_other').error, 'duplicate');
  assert.ok(makeTabId().startsWith('tab_'));
});

test('createTab falls back when an injected id collides or is malformed', () => {
  const existing = createTab(defaultState(), 'A', () => 'tab_same').state;
  const res = createTab(existing, 'B', () => 'tab_same');
  assert.equal(res.ok, true);
  assert.notEqual(res.tab.id, 'tab_same');
  const bad = createTab(defaultState(), 'B', () => 'bad id !');
  assert.equal(bad.ok, true);
  assert.match(bad.tab.id, /^tab_/);
  for (const reserved of [ALL_FILTER, '__proto__', 'constructor', 'prototype']) {
    const fallback = createTab(defaultState(), 'B', () => reserved);
    assert.equal(fallback.ok, true);
    assert.notEqual(fallback.tab.id, reserved);
  }
});

test('renameTab can rename any category including the default 常用', () => {
  let state = createTab(defaultState(), '工作台', () => 'tab_a').state;
  state = createTab(state, '开发', () => 'tab_b').state;
  const same = renameTab(state, 'tab_a', '工作台');
  assert.equal(same.ok, true);
  assert.equal(statesEqual(same.state, state), true);
  assert.equal(renameTab(state, 'tab_a', ' 开发 ').error, 'duplicate');
  const renamed = renameTab(state, 'tab_a', ' 效率  工具 ');
  assert.equal(renamed.ok, true);
  assert.equal(renamed.state.tabs.find(tab => tab.id === 'tab_a').name, '效率 工具');
  assert.equal(renamed.state.tabs.find(tab => tab.id === 'tab_b').name, '开发');
  assert.equal(renameTab(state, 'missing', 'x').error, 'missing');

  const renamedDefault = renameTab(state, DEFAULT_TAB_ID, '日常');
  assert.equal(renamedDefault.ok, true);
  assert.equal(renamedDefault.state.tabs[0].name, '日常');
  assert.equal(renamedDefault.state.tabs[0].id, DEFAULT_TAB_ID);
  assert.equal(tabIdOf(renamedDefault.state, 'docs'), DEFAULT_TAB_ID);
  assert.equal(renameTab(renamedDefault.state, DEFAULT_TAB_ID, '工作台').error, 'duplicate');
});

test('assignments use the first category as default and clear overrides when moved back', () => {
  let state = createTab(defaultState(), '工作台', () => 'tab_a').state;
  state = assignPlugin(state, 'calendar', 'tab_a').state;
  assert.equal(tabIdOf(state, 'calendar'), 'tab_a');
  assert.equal(tabIdOf(state, 'docs'), DEFAULT_TAB_ID);
  assert.deepEqual(panelsInTab(panels, state, 'tab_a').map(p => p.id), ['calendar']);
  assert.deepEqual(panelsInTab(panels, state, DEFAULT_TAB_ID).map(p => p.id), ['plugins', 'docs', 'cite']);
  assert.deepEqual(panelsInTab(panels, state, ALL_FILTER).map(p => p.id), panels.map(p => p.id));
  assert.equal(assignPlugin(state, 'calendar', 'missing').error, 'missing');
  const same = assignPlugin(state, 'calendar', 'tab_a');
  assert.equal(statesEqual(same.state, state), true);

  for (const target of [DEFAULT_TAB_ID, null, undefined]) {
    const cleared = assignPlugin(state, 'calendar', target);
    assert.equal(cleared.ok, true);
    assert.equal(tabIdOf(cleared.state, 'calendar'), DEFAULT_TAB_ID);
    assert.equal(Object.hasOwn(cleared.state.assignments, 'calendar'), false);
  }

  const defaultAssigned = assignPlugin(defaultState(), 'calendar', DEFAULT_TAB_ID);
  assert.equal(defaultAssigned.ok, true);
  assert.equal(statesEqual(defaultAssigned.state, defaultState()), true);
});

test('deleteTab moves plugins to the first remaining category and counts them', () => {
  let state = createTab(defaultState(), '工作台', () => 'tab_a').state;
  state = createTab(state, '开发', () => 'tab_b').state;
  state = assignPlugin(state, 'calendar', 'tab_a').state;
  state = assignPlugin(state, 'docs', 'tab_a').state;
  state = assignPlugin(state, 'cite', 'tab_b').state;

  const res = deleteTab(state, 'tab_a', panels);
  assert.equal(res.ok, true);
  assert.equal(res.tab.name, '工作台');
  assert.equal(res.moved, 2);
  assert.equal(res.fallback.id, DEFAULT_TAB_ID);
  assert.deepEqual(res.state.tabs.map(t => t.id), [DEFAULT_TAB_ID, 'tab_b']);
  assert.equal(tabIdOf(res.state, 'calendar'), DEFAULT_TAB_ID);
  assert.equal(tabIdOf(res.state, 'docs'), DEFAULT_TAB_ID);
  assert.equal(tabIdOf(res.state, 'cite'), 'tab_b');
  assert.deepEqual(res.state.assignments, { cite: 'tab_b' });
  assert.equal(deleteTab(state, 'missing', panels).error, 'missing');
});

test('deleting the default category promotes the next one and keeps other assignments', () => {
  let state = createTab(defaultState(), '工作台', () => 'tab_a').state;
  state = createTab(state, '开发', () => 'tab_b').state;
  state = assignPlugin(state, 'calendar', 'tab_a').state;
  state = assignPlugin(state, 'docs', 'tab_b').state;
  assert.equal(tabIdOf(state, 'plugins'), DEFAULT_TAB_ID);
  assert.equal(tabIdOf(state, 'cite'), DEFAULT_TAB_ID);

  const res = deleteTab(state, DEFAULT_TAB_ID, panels);
  assert.equal(res.ok, true);
  assert.equal(res.moved, 2);
  assert.equal(res.fallback.id, 'tab_a');
  assert.deepEqual(res.state.tabs.map(t => t.id), ['tab_a', 'tab_b']);
  assert.equal(res.state.tabs[0].name, '工作台');
  assert.equal(tabIdOf(res.state, 'plugins'), 'tab_a');
  assert.equal(tabIdOf(res.state, 'calendar'), 'tab_a');
  assert.equal(tabIdOf(res.state, 'docs'), 'tab_b');
  assert.deepEqual(res.state.assignments, { docs: 'tab_b' });
});

test('the last category cannot be deleted', () => {
  const only = defaultState();
  const res = deleteTab(only, DEFAULT_TAB_ID, panels);
  assert.deepEqual(res, { ok: false, error: 'last' });
  assert.deepEqual(only, defaultState());
});

test('setPinned is idempotent, deduplicated and keeps registration ordering for display', () => {
  let state = defaultState();
  state = setPinned(state, 'docs', true).state;
  state = setPinned(state, 'calendar', true).state;
  state = setPinned(state, 'docs', true).state;
  assert.deepEqual(state.pinned, ['docs', 'calendar']);
  assert.deepEqual(pinnedPanels(panels, state).map(p => p.id), ['calendar', 'docs']);
  state = setPinned(state, 'docs', false).state;
  assert.deepEqual(state.pinned, ['calendar']);
  const same = setPinned(state, 'missing', false);
  assert.equal(statesEqual(same.state, state), true);
  assert.equal(setPinned(state, '', true).ok, false);
  assert.deepEqual(setPinned(state, 'x'.repeat(MAX_PLUGIN_ID + 1), true), { ok: false, error: 'plugin' });
});

test('normalizeState tolerates corrupt input and enforces the v2 invariants', () => {
  assert.deepEqual(normalizeState(null), defaultState());
  assert.deepEqual(normalizeState('not json'), defaultState());
  assert.deepEqual(normalizeState([]), defaultState());
  assert.deepEqual(normalizeState({ version: 2, tabs: 'oops', assignments: [], pinned: {} }), defaultState());
  assert.deepEqual(normalizeState({ version: 2, tabs: [], assignments: { calendar: 'x' }, pinned: [3] }), defaultState());
  assert.deepEqual(normalizeState({ version: 2, tabs: [{ id: 'bad id', name: '有效' }] }), defaultState());

  const raw = {
    version: STATE_VERSION,
    tabs: [
      { id: 'ok_1', name: '  工作台  ' },
      { id: 'ok_1', name: '重复 id' },
      { id: 'bad id', name: '非法 id' },
      { id: 'ok_2', name: '工作台' },
      { id: 'ok_3', name: '' },
      { id: 'ok_4', name: 'x'.repeat(100) },
      { id: 'ok_5', name: '开发' },
    ],
    assignments: { calendar: 'ok_1', plugins: 'ok_1', docs: 'missing', cite: 'ok_5', '': 'ok_1', bad: 7 },
    pinned: ['calendar', 'calendar', '', 9, 'docs'],
  };
  const state = normalizeState(JSON.stringify(raw));
  assert.equal(state.version, STATE_VERSION);
  assert.deepEqual(state.tabs, [{ id: 'ok_1', name: '工作台' }, { id: 'ok_5', name: '开发' }]);
  // The first living category is the implicit default, so assignments to it are cleared.
  assert.deepEqual(state.assignments, { cite: 'ok_5' });
  assert.deepEqual(state.pinned, ['calendar', 'docs']);
  assert.equal(tabIdOf(state, 'plugins'), 'ok_1');
  assert.equal(tabIdOf(state, 'docs'), 'ok_1');

  const many = normalizeState({ version: STATE_VERSION, tabs: Array.from({ length: MAX_TABS + 5 }, (_, i) => ({ id: `t_${i}`, name: `分类 ${i}` })) });
  assert.equal(many.tabs.length, MAX_TABS);
});

test('version 1 layouts migrate to a real 常用 first category without losing categories or pins', () => {
  const legacy = normalizeState({
    version: 1,
    tabs: [{ id: 'tab_a', name: '工作台' }, { id: 'tab_b', name: '开发' }],
    assignments: { calendar: 'tab_a', docs: 'tab_b', cite: 'tab_missing' },
    pinned: ['calendar', 'voice'],
  });
  assert.equal(legacy.version, STATE_VERSION);
  assert.deepEqual(legacy.tabs, [
    { id: DEFAULT_TAB_ID, name: '常用' },
    { id: 'tab_a', name: '工作台' },
    { id: 'tab_b', name: '开发' },
  ]);
  assert.deepEqual(legacy.assignments, { calendar: 'tab_a', docs: 'tab_b' });
  assert.deepEqual(legacy.pinned, ['calendar', 'voice']);
  assert.equal(tabIdOf(legacy, 'calendar'), 'tab_a');
  assert.equal(tabIdOf(legacy, 'docs'), 'tab_b');
  assert.equal(tabIdOf(legacy, 'cite'), DEFAULT_TAB_ID);
  assert.equal(tabIdOf(legacy, 'plugins'), DEFAULT_TAB_ID);
  assert.deepEqual(panelsInTab(panels, legacy, DEFAULT_TAB_ID).map(p => p.id), ['plugins', 'cite']);

  const emptyLegacy = normalizeState({ version: 1, tabs: [], assignments: {}, pinned: ['docs'] });
  assert.deepEqual(emptyLegacy.tabs, [{ id: DEFAULT_TAB_ID, name: '常用' }]);
  assert.deepEqual(emptyLegacy.pinned, ['docs']);

  const alreadyNamed = normalizeState({
    version: 1,
    tabs: [{ id: 'tab_a', name: '工作台' }, { id: 'tab_common', name: '常用' }],
    assignments: { calendar: 'tab_a', docs: 'tab_common' },
    pinned: [],
  });
  assert.deepEqual(alreadyNamed.tabs.map(t => [t.id, t.name]), [['tab_common', '常用'], ['tab_a', '工作台']]);
  // The moved-to-first category becomes the default bucket.
  assert.deepEqual(alreadyNamed.assignments, { calendar: 'tab_a' });
  assert.equal(tabIdOf(alreadyNamed, 'docs'), 'tab_common');

  const oversized = normalizeState({
    version: 1,
    tabs: Array.from({ length: MAX_TABS * 2 }, (_, i) => ({
      id: `tab_${i}`,
      name: i === MAX_TABS * 2 - 1 ? '常用' : `分类 ${i}`,
    })),
  });
  assert.equal(oversized.tabs.length, MAX_TABS);
  assert.deepEqual(oversized.tabs[0], { id: `tab_${MAX_TABS * 2 - 1}`, name: '常用' });
});

test('normalizeState rejects reserved category ids and enforces plugin id limits in mutations', () => {
  const tabs = ['all', '__proto__', 'constructor', 'prototype', 'safe'].map((id, i) => ({ id, name: `分类${i}` }));
  const normalized = normalizeState({ version: 2, tabs });
  assert.deepEqual(normalized.tabs, [{ id: 'safe', name: '分类4' }]);

  const withTab = createTab(defaultState(), '工作', () => 'tab_a').state;
  const tooLong = 'x'.repeat(MAX_PLUGIN_ID + 1);
  assert.deepEqual(assignPlugin(withTab, tooLong, 'tab_a'), { ok: false, error: 'plugin' });
  assert.deepEqual(assignPlugin(withTab, '__proto__', 'tab_a'), { ok: false, error: 'plugin' });
  assert.equal(assignPlugin(withTab, 'x'.repeat(MAX_PLUGIN_ID), 'tab_a').ok, true);
});

test('sidebarTabs, counts, summary and active-tab fallback follow live panel membership', () => {
  let state = createTab(defaultState(), '工作台', () => 'tab_a').state;
  state = assignPlugin(state, 'calendar', 'tab_a').state;
  assert.deepEqual(sidebarTabs(state, panels).map(t => [t.id, t.name, t.count]), [
    [DEFAULT_TAB_ID, '常用', 3],
    ['tab_a', '工作台', 1],
  ]);
  assert.deepEqual(countByTab(state, panels), { all: 4, common: 3, tab_a: 1 });
  state = assignPlugin(state, 'docs', 'tab_a').state;
  state = setPinned(state, 'calendar', true).state;
  assert.deepEqual(summarize(state, panels), { plugins: 4, pinned: 1, tabs: 2 });

  let empty = createTab(defaultState(), '空分类', () => 'tab_empty').state;
  empty = assignPlugin(empty, 'calendar', 'tab_empty').state;
  empty = assignPlugin(empty, 'calendar', null).state;
  assert.deepEqual(sidebarTabs(empty, panels).map(t => [t.id, t.count]), [[DEFAULT_TAB_ID, 4], ['tab_empty', 0]]);

  const emptyPanels = sidebarTabs(defaultState(), []);
  assert.deepEqual(emptyPanels.map(t => [t.id, t.count]), [[DEFAULT_TAB_ID, 0]]);
});

test('resolveActiveTab keeps a valid selection and falls back to the first tab', () => {
  const tabs = [{ id: 'a' }, { id: 'b' }];
  assert.equal(resolveActiveTab(tabs, 'b'), 'b');
  assert.equal(resolveActiveTab(tabs, 'missing'), 'a');
  assert.equal(resolveActiveTab(tabs, null), 'a');
  assert.equal(resolveActiveTab([], 'a'), null);
});

test('moveTab reorders categories and preserves panel membership when the default bucket changes', () => {
  let state = createTab(defaultState(), '工作台', () => 'tab_a').state;
  state = createTab(state, '资料', () => 'tab_b').state;
  state = assignPlugin(state, 'calendar', 'tab_a').state;

  // Reordering non-first categories leaves the default bucket and assignments alone.
  let res = moveTab(state, 'tab_b', 1, panels);
  assert.equal(res.ok, true);
  assert.equal(res.moved, true);
  assert.deepEqual(res.state.tabs.map(tab => tab.id), ['common', 'tab_b', 'tab_a']);
  assert.deepEqual(res.state.assignments, { calendar: 'tab_a' });

  // Moving a non-default category to the front makes it the real default: plugins that
  // lived implicitly in the old default now get explicit assignments to stay there.
  res = moveTab(state, 'tab_a', 0, panels);
  assert.equal(res.ok, true);
  assert.equal(res.tab.id, 'tab_a');
  assert.deepEqual(res.state.tabs.map(tab => tab.id), ['tab_a', 'common', 'tab_b']);
  assert.equal(tabIdOf(res.state, 'calendar'), 'tab_a');
  for (const id of ['plugins', 'docs', 'cite']) assert.equal(tabIdOf(res.state, id), 'common');
  assert.deepEqual(res.state.assignments, { plugins: 'common', docs: 'common', cite: 'common' });

  // Moving the old default back to the front restores the compact canonical form.
  res = moveTab(res.state, 'common', 0, panels);
  assert.deepEqual(res.state.tabs.map(tab => tab.id), ['common', 'tab_a', 'tab_b']);
  for (const panel of panels) assert.equal(tabIdOf(res.state, panel.id), panel.id === 'calendar' ? 'tab_a' : 'common');
  assert.deepEqual(res.state.assignments, { calendar: 'tab_a' });

  // Same position is a no-op; out-of-range targets are clamped; unknown categories error.
  const same = moveTab(res.state, 'tab_b', 2);
  assert.equal(same.ok, true);
  assert.equal(same.moved, false);
  assert.deepEqual(same.state, res.state);
  assert.deepEqual(moveTab(res.state, 'missing', 0), { ok: false, error: 'missing' });

  const clamped = moveTab(res.state, 'tab_a', 99, panels);
  assert.equal(clamped.moved, true);
  assert.deepEqual(clamped.state.tabs.map(tab => tab.id), ['common', 'tab_b', 'tab_a']);
  for (const panel of panels) assert.equal(tabIdOf(clamped.state, panel.id), panel.id === 'calendar' ? 'tab_a' : 'common');

  const toFront = moveTab(res.state, 'tab_b', -5, panels);
  assert.deepEqual(toFront.state.tabs.map(tab => tab.id), ['tab_b', 'common', 'tab_a']);
  assert.equal(tabIdOf(toFront.state, 'calendar'), 'tab_a');
  for (const id of ['plugins', 'docs', 'cite']) assert.equal(tabIdOf(toFront.state, id), 'common');
  assert.deepEqual(toFront.state.assignments, { calendar: 'tab_a', plugins: 'common', docs: 'common', cite: 'common' });
});
