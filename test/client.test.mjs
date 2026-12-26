import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { zh } from '../src/client/locales.js';
import { DEFAULT_TAB_ID, STATE_VERSION, defaultState } from '../src/client/model.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// React DOM decides browser support when it is first evaluated, so load it only
// after the JSDOM globals exist.
const ReactModule = await import('react');
const React = ReactModule.default ?? ReactModule;
const { act } = ReactModule;
const { createRoot } = await import('react-dom/client');
const ReactDOMModule = await import('react-dom');
const ReactDOM = ReactDOMModule.default ?? ReactDOMModule;
const jsxRuntime = await import('react/jsx-runtime');

// Evaluate the exact shipped client.js through the same loader contract DSH uses.
let definition = null;
dom.window.__ModuleLoader__ = { load(value) { definition = value; } };
vm.runInThisContext(fs.readFileSync(path.join(rootDir, 'client.js'), 'utf8'), { filename: 'client.js' });
assert.ok(definition, 'client.js must register a module');
assert.equal(definition.id, pkg.name);
const clientModule = definition.factory((id) => {
  if (id === 'react') return React;
  if (id === 'react-dom') return ReactDOM;
  if (id === 'react/jsx-runtime') return jsxRuntime;
  throw new Error(`unexpected require: ${id}`);
});
const { AppbarRoot, findPanelNav, inject } = clientModule;

const panels = [
  { id: 'plugins', label: '插件', order: 0 },
  { id: 'calendar', label: '日历', order: 10 },
  { id: 'slides', label: '演示文稿', order: 20 },
  { id: 'cite', label: '引文库', order: 30 },
  { id: 'context', label: '上下文', order: 40 },
  { id: 'voice', label: '语音工作室', order: 50 },
  { id: 'ppt', label: '演示文稿工作台', order: 60 },
  { id: 'email', label: '邮件', order: 70 },
];

const t = (key, params = {}) => String(zh[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
const renderFactorySlot = (name, props) => {
  if (name === 'sidebar.panel.icon') {
    return React.createElement('span', { 'data-icon': props.id, 'data-active': String(props.active), 'data-size': String(props.size) });
  }
  if (name === 'sidebar.panel.trailing' && props.id === 'sip-notify') {
    // Mirrors the DOM shape DSH emits for a trailing entry: the host wraps the
    // factory output in a span, and plugin CSS anchors on these data-slot hooks.
    return React.createElement('span', { 'data-slot-factory': 'sidebar.panel.trailing' },
      React.createElement('span', { 'data-slot': 'sidebar.panellist.trailing' },
        React.createElement('span', {
          className: 'sip-sidebar-badge sip-sidebar-badge-wide',
          'data-trailing': props.id,
          'data-wide': String(props.wide),
          'data-active': String(props.active),
        }, 'AI')));
  }
  return null;
};
const clone = value => (value === null || value === undefined ? value : JSON.parse(JSON.stringify(value)));

function createPanelSource(list = panels) {
  let current = list;
  const listeners = new Set();
  return {
    read: () => current,
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    emit(next) { current = next; for (const listener of [...listeners]) listener(); },
    listeners,
  };
}

function createFakePersistence(initial = null, { failNext = false } = {}) {
  let saved = initial ? clone(initial) : null;
  const calls = [];
  let shouldFail = failNext;
  return {
    async load() { return { state: saved ? clone(saved) : defaultState(), mode: 'host' }; },
    async save(state) {
      if (shouldFail) { shouldFail = false; return { ok: false, mode: 'host', error: 'simulated failure' }; }
      saved = clone(state);
      calls.push(clone(state));
      return { ok: true, mode: 'host', state: clone(saved) };
    },
    calls,
    getSaved: () => clone(saved),
    failNextSave() { shouldFail = true; },
  };
}

function layoutWithWork() {
  return {
    version: STATE_VERSION,
    tabs: [{ id: DEFAULT_TAB_ID, name: '常用' }, { id: 'tab_a', name: '工作台' }],
    assignments: { calendar: 'tab_a' },
    pinned: ['plugins'],
  };
}

function createSidebarDom() {
  const sidebar = document.createElement('div');
  sidebar.id = 'dsh-sidebar';
  const scroll = document.createElement('div');
  scroll.className = 'scrollArea';
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Panels');
  const officialRow = document.createElement('button');
  officialRow.type = 'button';
  officialRow.textContent = '官方插件行';
  const officialMore = document.createElement('button');
  officialMore.type = 'button';
  officialMore.setAttribute('aria-haspopup', 'menu');
  officialMore.textContent = '官方更多';
  nav.append(officialRow, officialMore);
  const region = document.createElement('div');
  region.className = 'regionArea';
  region.textContent = '工作区';
  scroll.append(nav, region);
  const foot = document.createElement('div');
  foot.className = 'footArea';
  const actions = document.createElement('div');
  actions.className = 'footerActions';
  const mount = document.createElement('div');
  mount.id = 'footer-mount';
  actions.append(mount);
  foot.append(actions);
  sidebar.append(scroll, foot);
  document.body.append(sidebar);
  return { sidebar, scroll, nav, region, mount };
}

async function flush() {
  await Promise.resolve();
  await new Promise(resolve => setTimeout(resolve, 0));
  await Promise.resolve();
  await new Promise(resolve => setTimeout(resolve, 0));
}

async function renderApp(options = {}) {
  const sidebar = createSidebarDom();
  const persistence = options.persistence ?? createFakePersistence(options.initial ?? null);
  const panelSource = options.panelSource ?? createPanelSource();
  const active = { current: options.activePanelId ?? null };
  const selected = [];
  const usePanelInfo = selector => selector({ activePanelId: active.current });
  const props = {
    wide: options.wide ?? true,
    t,
    usePanelInfo,
    renderFactorySlot,
    panelSource,
    persistence,
    selectPanel: id => { selected.push(id); active.current = id; if (options.onSelect) options.onSelect(id); },
    startCreatorPlugin: options.startCreatorPlugin,
  };
  const root = createRoot(sidebar.mount);
  await act(async () => {
    root.render(React.createElement(AppbarRoot, props));
    await flush();
  });
  return {
    ...sidebar, root, persistence, panelSource, selected, active, props,
    async rerender(patch = {}) {
      Object.assign(props, patch);
      await act(async () => { root.render(React.createElement(AppbarRoot, props)); await flush(); });
    },
    async cleanup() {
      await act(async () => { root.unmount(); await flush(); });
      sidebar.sidebar.remove();
    },
  };
}

async function click(element) {
  assert.ok(element, 'click target must exist');
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    await flush();
  });
}

async function pressKey(target, key, options = {}) {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options }));
    await flush();
  });
}

function setNativeValue(element, value) {
  const proto = element instanceof window.HTMLSelectElement ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(element, value);
}

async function changeInput(element, value, eventName = 'input') {
  assert.ok(element, 'input target must exist');
  await act(async () => {
    setNativeValue(element, value);
    element.dispatchEvent(new Event(eventName, { bubbles: true }));
    await flush();
  });
}

async function submitForm(form) {
  assert.ok(form, 'form must exist');
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flush();
  });
}

function makeDataTransfer() {
  const store = new Map();
  return {
    effectAllowed: 'none',
    dropEffect: 'none',
    types: [],
    setData(type, value) { store.set(type, String(value)); this.types = [...store.keys()]; },
    getData(type) { return store.get(type) ?? ''; },
  };
}

function byText(selector, text) {
  return Array.from(document.querySelectorAll(selector)).find(el => el.textContent.trim() === text);
}

function buttonByText(root, text) {
  return Array.from(root.querySelectorAll('button')).find(el => el.textContent.trim() === text);
}

function launchTileByName(name) {
  return Array.from(document.querySelectorAll('.dsa-launch-tile')).find(tile => tile.querySelector('.dsa-launch-tile-name')?.textContent === name);
}

function manageTileByName(name) {
  return Array.from(document.querySelectorAll('.dsa-manage-tile')).find(tile => tile.querySelector('.dsa-manage-name')?.textContent === name);
}

function groupCardByName(name) {
  return Array.from(document.querySelectorAll('.dsa-group-card')).find(card => card.querySelector('.dsa-group-name')?.textContent === name);
}

function tabButton(app, name) {
  return Array.from(app.scroll.querySelectorAll('.dsa-tab')).find(tab => tab.textContent === name);
}

function mockTabsLayout(app, layout, tabWidth = 68) {
  const strip = app.scroll.querySelector('.dsa-tabs');
  assert.ok(strip, 'tab strip must exist');
  let scrollLeft = 0;
  Object.defineProperty(strip, 'clientWidth', { configurable: true, get: () => layout.clientWidth });
  Object.defineProperty(strip, 'scrollWidth', { configurable: true, get: () => layout.scrollWidth });
  Object.defineProperty(strip, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value) => {
      const max = Math.max(0, layout.scrollWidth - layout.clientWidth);
      scrollLeft = Math.max(0, Math.min(max, value));
    },
  });
  strip.scrollTo = ({ left }) => {
    strip.scrollLeft = left;
    strip.dispatchEvent(new Event('scroll'));
  };
  Array.from(strip.querySelectorAll('.dsa-tab')).forEach((tab, index) => {
    Object.defineProperty(tab, 'offsetLeft', { configurable: true, get: () => index * tabWidth });
    Object.defineProperty(tab, 'offsetWidth', { configurable: true, get: () => tabWidth });
  });
  return strip;
}

async function notifyResize() {
  await act(async () => {
    window.dispatchEvent(new Event('resize'));
    await flush();
  });
}

async function openLauncher(app) {
  await click(app.scroll.querySelector('.dsa-row[data-more="true"] .dsa-row-main'));
  return document.querySelector('.dsa-launcher');
}

async function enterOrganize() {
  await click(document.querySelector('.dsa-organize-btn'));
  return document.querySelector('.dsa-launcher');
}

async function dragTileToGroup(tile, group) {
  const dataTransfer = makeDataTransfer();
  await act(async () => {
    const start = new Event('dragstart', { bubbles: true, cancelable: true });
    Object.defineProperty(start, 'dataTransfer', { value: dataTransfer });
    tile.dispatchEvent(start);
    await flush();
  });
  await act(async () => {
    const over = new Event('dragover', { bubbles: true, cancelable: true });
    Object.defineProperty(over, 'dataTransfer', { value: dataTransfer });
    group.dispatchEvent(over);
    await flush();
  });
  let drop;
  await act(async () => {
    drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: dataTransfer });
    group.dispatchEvent(drop);
    await flush();
  });
  assert.equal(drop.defaultPrevented, true, 'drop should accept the dragged plugin');
}

async function dragTabToCard(sourceCard, targetCard, position = 'after') {
  const dataTransfer = makeDataTransfer();
  await act(async () => {
    const start = new Event('dragstart', { bubbles: true, cancelable: true });
    Object.defineProperty(start, 'dataTransfer', { value: dataTransfer });
    sourceCard.dispatchEvent(start);
    await flush();
  });
  const originalRect = targetCard.getBoundingClientRect;
  targetCard.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 38, width: 100, height: 38, x: 0, y: 0, toJSON() {} });
  const clientX = position === 'after' ? 90 : 10;
  await act(async () => {
    const over = new Event('dragover', { bubbles: true, cancelable: true });
    Object.defineProperty(over, 'dataTransfer', { value: dataTransfer });
    Object.defineProperty(over, 'clientX', { value: clientX });
    targetCard.dispatchEvent(over);
    await flush();
  });
  let drop;
  await act(async () => {
    drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: dataTransfer });
    Object.defineProperty(drop, 'clientX', { value: clientX });
    targetCard.dispatchEvent(drop);
    await flush();
  });
  await act(async () => {
    const end = new Event('dragend', { bubbles: true, cancelable: true });
    Object.defineProperty(end, 'dataTransfer', { value: dataTransfer });
    sourceCard.dispatchEvent(end);
    await flush();
  });
  targetCard.getBoundingClientRect = originalRect;
  assert.equal(drop.defaultPrevented, true, 'drop should accept the dragged category');
}

test('client entry exports the expected DSH service injection and module surface', () => {
  assert.deepEqual(inject, ['slots', 'layout', 'locale', 'uiWorkspace']);
  assert.equal(typeof AppbarRoot, 'function');
  assert.equal(typeof findPanelNav, 'function');
  assert.equal(typeof clientModule.apply, 'function');
});

test('client entry connects New plugin to the original Creator session flow', () => {
  const calls = [];
  const registered = [];
  const uiWorkspace = {
    startSession(...args) { calls.push(args); },
  };
  const createContext = workspace => ({
    locale: {
      bind: () => t,
      register: () => () => {},
      subscribe: () => () => {},
    },
    layout: { selectPanel: () => {} },
    slots: {
      register(options) { registered.push(options); return () => {}; },
      inject(name, callback) { if (name === 'sidebar.footer.action') callback(); return () => {}; },
    },
    uiWorkspace: workspace,
    effect(fn) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {}; },
    get(name) { return name === 'uiWorkspace' ? workspace : undefined; },
  });

  clientModule.apply(createContext(uiWorkspace));
  const entry = registered.find(candidate => candidate.id === 'dsh-appbar');
  assert.ok(entry, 'the sidebar.footer.action slot must be registered');
  const injected = entry.inject();
  assert.equal(injected.startCreatorPlugin(), true);
  assert.deepEqual(calls, [[undefined, {
    agentPreset: 'cordis',
    prompt: '创建一个带左侧栏入口的 DSH 插件。',
    whenDraftExists: 'append',
  }]]);

  // Missing service or a throwing service reports failure instead of closing over it.
  registered.length = 0;
  clientModule.apply(createContext(undefined));
  assert.equal(registered.find(candidate => candidate.id === 'dsh-appbar').inject().startCreatorPlugin(), false);
  registered.length = 0;
  clientModule.apply(createContext({ startSession() { throw new Error('unavailable'); } }));
  assert.equal(registered.find(candidate => candidate.id === 'dsh-appbar').inject().startCreatorPlugin(), false);
});

test('findPanelNav only finds the DSH panel nav with a More launcher', () => {
  const host = document.createElement('div');
  const footer = document.createElement('span');
  host.append(footer);
  const plain = document.createElement('nav');
  host.append(plain);
  document.body.append(host);
  assert.equal(findPanelNav(footer), null);
  const panelNav = document.createElement('nav');
  const more = document.createElement('button');
  more.setAttribute('aria-haspopup', 'menu');
  panelNav.append(more);
  host.append(panelNav);
  assert.equal(findPanelNav(footer), panelNav);
  host.remove();
});

test('the sidebar starts with 常用, opens as a launch tile menu, and restores DSH on unmount', async () => {
  const app = await renderApp();
  try {
    assert.equal(document.querySelectorAll('nav').length, 1);
    const host = app.scroll.querySelector('.dsa-nav-host');
    assert.ok(host);
    assert.equal(host.parentElement, app.scroll);
    assert.equal(app.region.textContent, '工作区');
    assert.ok(app.region.isConnected);
    assert.equal(app.nav.style.display, 'none');

    let tabs = Array.from(host.querySelectorAll('.dsa-tab'));
    assert.deepEqual(tabs.map(tab => tab.textContent), ['常用']);
    assert.equal(tabs[0].getAttribute('aria-selected'), 'true');
    let rows = Array.from(host.querySelectorAll('.dsa-row:not([data-more])'));
    assert.equal(rows.length, 8);
    assert.ok(rows[0].querySelector('[data-icon="plugins"]'));
    assert.ok(host.querySelector('.dsa-row[data-more="true"]'));

    // A normal sidebar click still selects the official panel.
    await click(rows[1].querySelector('.dsa-row-main'));
    assert.deepEqual(app.selected, ['calendar']);
    await app.rerender();

    const launcher = await openLauncher(app);
    assert.ok(launcher);
    assert.equal(document.querySelector('.dsa-modal-root').parentElement, document.body);
    assert.equal(launcher.querySelector('.dsa-launcher-title').textContent, '插件');
    assert.match(launcher.querySelector('.dsa-launcher-desc').textContent, /点击任意插件即可打开/);
    assert.equal(launcher.querySelectorAll('.dsa-launch-tile').length, 8);
    assert.deepEqual(Array.from(launcher.querySelectorAll('.dsa-filter-pill')).map(el => el.firstElementChild.textContent), ['全部', '常用']);
    assert.equal(launcher.querySelector('.dsa-summary').textContent, '共 8 个插件 · 0 个常驻 · 1 个分类');
    assert.equal(launcher.querySelector('.dsa-save-row').getAttribute('data-status'), 'saved');
    assert.equal(launchTileByName('日历').getAttribute('aria-current'), 'page');
    assert.equal(app.persistence.calls.length, 0, 'opening the launcher must not write config');

    // The primary action opens the plugin and closes the menu, exactly like the left side.
    await click(launchTileByName('日历'));
    assert.equal(document.querySelector('.dsa-modal-root'), null);
    assert.deepEqual(app.selected, ['calendar', 'calendar']);
    assert.equal(document.body.style.overflow, '');
  } finally {
    await app.cleanup();
  }
  assert.equal(app.nav.style.display, '');
  assert.equal(app.nav.getAttribute('data-dsh-appbar-hidden'), null);
});

test('a tile from another category launches once and leaves the sidebar on that plugin’s category', async () => {
  const app = await renderApp({ initial: layoutWithWork() });
  try {
    assert.deepEqual(Array.from(app.scroll.querySelectorAll('.dsa-tab')).map(tab => tab.textContent), ['常用', '工作台']);
    assert.equal(Array.from(app.scroll.querySelectorAll('.dsa-section-label')).length, 1);

    const launcher = await openLauncher(app);
    assert.deepEqual(Array.from(launcher.querySelectorAll('.dsa-filter-pill')).map(el => el.firstElementChild.textContent), ['全部', '常用', '工作台']);
    assert.equal(launcher.querySelectorAll('.dsa-launch-tile').length, 8);
    assert.equal(launchTileByName('插件').getAttribute('data-pinned'), 'true');
    assert.equal(launchTileByName('插件').getAttribute('data-active'), 'false');

    // Filter to 工作台: only 日历 belongs there.
    await click(byText('.dsa-filter-pill', '工作台1'));
    assert.deepEqual(Array.from(launcher.querySelectorAll('.dsa-launch-tile-name')).map(el => el.textContent), ['日历']);
    await click(launchTileByName('日历'));

    assert.deepEqual(app.selected, ['calendar']);
    assert.equal(document.querySelector('.dsa-modal-root'), null);
    assert.equal(tabButton(app, '工作台').getAttribute('aria-selected'), 'true');
    assert.equal(tabButton(app, '常用').getAttribute('aria-selected'), 'false');
    const activeRow = app.scroll.querySelector('.dsa-row[data-active="true"]');
    assert.ok(activeRow);
    assert.equal(activeRow.querySelector('.dsa-row-title').textContent, '日历');
  } finally {
    await app.cleanup();
  }
});

test('overflowing sidebar categories show paging arrows and keep the active tab in view', async () => {
  const manyTabs = Array.from({ length: 10 }, (_, index) => ({
    id: index === 0 ? DEFAULT_TAB_ID : `tab_${index}`,
    name: index === 0 ? '常用' : `分类${index + 1}`,
  }));
  const app = await renderApp({ initial: { version: STATE_VERSION, tabs: manyTabs, assignments: {}, pinned: [] } });
  try {
    const strip = app.scroll.querySelector('.dsa-tabs');
    assert.ok(strip);
    assert.deepEqual(Array.from(strip.querySelectorAll('.dsa-tab')).map(tab => tab.textContent), manyTabs.map(tab => tab.name));
    assert.equal(app.scroll.querySelectorAll('.dsa-tabs-pager').length, 0, 'no arrows are rendered while every tab fits');

    // Simulate a narrow sidebar showing only part of the 10 × 68px tab strip.
    const layout = { clientWidth: 200, scrollWidth: 680 };
    mockTabsLayout(app, layout);
    await notifyResize();

    let prev = app.scroll.querySelector('.dsa-tabs-pager[data-direction="prev"]');
    let next = app.scroll.querySelector('.dsa-tabs-pager[data-direction="next"]');
    assert.equal(prev, null, 'no previous arrow at the start of the strip');
    assert.ok(next, 'the next arrow signals hidden categories on the right');
    assert.equal(next.getAttribute('aria-label'), zh.tabsNext);
    assert.equal(next.getAttribute('title'), zh.tabsNext);
    assert.equal(next.getAttribute('aria-hidden'), null);
    assert.ok(next.querySelector('svg'), 'the pager renders a visible chevron glyph');

    // Paging moves by 80% of the visible strip and reveals the previous arrow.
    await click(next);
    assert.equal(strip.scrollLeft, 160);
    prev = app.scroll.querySelector('.dsa-tabs-pager[data-direction="prev"]');
    next = app.scroll.querySelector('.dsa-tabs-pager[data-direction="next"]');
    assert.ok(prev);
    assert.equal(prev.getAttribute('aria-label'), zh.tabsPrev);
    assert.equal(prev.getAttribute('title'), zh.tabsPrev);
    assert.ok(next);
    assert.equal(tabButton(app, '常用').getAttribute('aria-selected'), 'true', 'paging only scrolls; it does not change the filter');

    // Paging to the end hides the next arrow.
    await click(next);
    assert.equal(strip.scrollLeft, 320);
    await click(app.scroll.querySelector('.dsa-tabs-pager[data-direction="next"]'));
    assert.equal(strip.scrollLeft, 480);
    assert.ok(app.scroll.querySelector('.dsa-tabs-pager[data-direction="prev"]'));
    assert.equal(app.scroll.querySelector('.dsa-tabs-pager[data-direction="next"]'), null);

    // Back to the start, then select the last (previously off-screen) category.
    strip.scrollLeft = 0;
    await act(async () => { strip.dispatchEvent(new Event('scroll')); await flush(); });
    const lastTab = strip.querySelectorAll('.dsa-tab')[manyTabs.length - 1];
    await click(lastTab);
    assert.equal(lastTab.getAttribute('aria-selected'), 'true');
    assert.equal(strip.scrollLeft, 480, 'the selected tab is scrolled into view');
    assert.equal(app.scroll.querySelector('.dsa-tabs-pager[data-direction="next"]'), null);
    assert.ok(app.scroll.querySelector('.dsa-tabs-pager[data-direction="prev"]'));

    // When the sidebar widens enough to fit every category, the arrows disappear.
    layout.clientWidth = 680;
    await notifyResize();
    assert.equal(app.scroll.querySelectorAll('.dsa-tabs-pager').length, 0);
  } finally {
    await app.cleanup();
  }
});

test('browse filters, global search, empty category guidance, Escape and outside click', async () => {
  const initial = layoutWithWork();
  initial.tabs.push({ id: 'tab_empty', name: '空分类' });
  const app = await renderApp({ initial });
  try {
    let launcher = await openLauncher(app);
    assert.deepEqual(Array.from(launcher.querySelectorAll('.dsa-filter-pill')).map(el => el.firstElementChild.textContent), ['全部', '常用', '工作台', '空分类']);

    // An empty category explains what to do and offers a way into organize mode.
    await click(byText('.dsa-filter-pill', '空分类0'));
    assert.equal(launcher.querySelectorAll('.dsa-launch-tile').length, 0);
    assert.match(launcher.querySelector('.dsa-list-empty').textContent, /「空分类」还没有插件/);
    await click(buttonByText(launcher, '去整理分类0') ?? buttonByText(launcher, '去整理分类'));
    assert.equal(launcher.getAttribute('data-mode'), 'organize');
    assert.equal(launcher.querySelector('.dsa-launcher-title').textContent, '整理分类');
    await click(buttonByText(launcher, '完成整理'));
    assert.equal(launcher.getAttribute('data-mode'), 'browse');

    // Search from a filtered view searches the whole library and shows the reset selection.
    await click(byText('.dsa-filter-pill', '常用7'));
    assert.equal(launcher.querySelectorAll('.dsa-launch-tile').length, 7);
    await changeInput(launcher.querySelector('.dsa-search-input'), '日历');
    assert.equal(byText('.dsa-filter-pill', '全部8').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(Array.from(launcher.querySelectorAll('.dsa-launch-tile-name')).map(el => el.textContent), ['日历']);

    await changeInput(launcher.querySelector('.dsa-search-input'), '不存在的插件');
    assert.equal(launcher.querySelectorAll('.dsa-launch-tile').length, 0);
    assert.match(launcher.querySelector('.dsa-list-empty').textContent, /没有找到匹配的插件/);
    await click(buttonByText(launcher, '清除筛选'));
    assert.equal(launcher.querySelectorAll('.dsa-launch-tile').length, 8);
    assert.equal(launcher.querySelector('.dsa-search-input').value, '');

    // Escape closes the launcher.
    await pressKey(document, 'Escape');
    assert.equal(document.querySelector('.dsa-modal-root'), null);
    assert.equal(document.body.style.overflow, '');

    // Clicking the outside mask also closes it.
    launcher = await openLauncher(app);
    // The outside mask listens for mouse-down (a click event alone never reaches it).
    await act(async () => {
      document.querySelector('.dsa-launcher-mask').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.equal(document.querySelector('.dsa-modal-root'), null);
  } finally {
    await app.cleanup();
  }
});

test('organize mode creates a category, supports drag, select, pin, rename and delete, and saves every change', async () => {
  const app = await renderApp();
  try {
    await openLauncher(app);
    let launcher = await enterOrganize();
    assert.equal(launcher.querySelector('.dsa-launcher-title').textContent, '整理分类');
    assert.equal(launcher.querySelectorAll('.dsa-group-card').length, 1);
    let defaultCard = groupCardByName('常用');
    assert.ok(defaultCard);
    assert.equal(defaultCard.querySelector('.dsa-group-tool[data-danger="true"]').disabled, true, 'the last category cannot be deleted');

    // The primary New category button opens an inline, focused editor.
    const newButton = launcher.querySelector('.dsa-new-tab-btn');
    assert.equal(newButton.getAttribute('data-variant'), 'primary');
    await click(newButton);
    let input = launcher.querySelector('#dsa-tab-name');
    assert.ok(input);
    assert.equal(document.activeElement, input);
    assert.equal(launcher.querySelector('.dsa-editor-label').textContent, '新建分类');

    // Empty and duplicate names are rejected inline; the editor stays open.
    await submitForm(launcher.querySelector('.dsa-category-editor'));
    assert.equal(launcher.querySelector('#dsa-tab-name-error').textContent, '请输入分类名称');
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    await changeInput(input, '工作台');
    assert.equal(launcher.querySelector('#dsa-tab-name-error'), null);
    await submitForm(launcher.querySelector('.dsa-category-editor'));
    assert.equal(launcher.querySelector('.dsa-category-editor'), null);
    assert.deepEqual(app.persistence.getSaved().tabs.map(tab => tab.name), ['常用', '工作台']);
    const workId = app.persistence.getSaved().tabs[1].id;
    assert.ok(groupCardByName('工作台'));
    assert.equal(launcher.querySelectorAll('.dsa-manage-tile').length, 8, 'creating a category keeps the current all-plugins view');

    // Drag 插件 onto the new category card.
    await dragTileToGroup(manageTileByName('插件'), groupCardByName('工作台'));
    assert.equal(app.persistence.getSaved().assignments.plugins, workId);
    assert.match(launcher.querySelector('.dsa-toast').textContent, /已将「插件」移到「工作台」/);

    // The native select is the keyboard/touch equivalent for 日历.
    const calendarTile = manageTileByName('日历');
    assert.ok(calendarTile);
    await changeInput(calendarTile.querySelector('.dsa-select'), workId, 'change');
    assert.equal(app.persistence.getSaved().assignments.calendar, workId);

    // Always-show switch is per-plugin and persists immediately.
    const pluginsTile = manageTileByName('插件');
    const pinSwitch = pluginsTile.querySelector('.dsa-pin-toggle');
    assert.equal(pinSwitch.getAttribute('aria-checked'), 'false');
    await click(pinSwitch);
    assert.deepEqual(app.persistence.getSaved().pinned, ['plugins']);
    assert.equal(manageTileByName('插件').getAttribute('data-pinned'), 'true');
    assert.equal(manageTileByName('插件').querySelector('.dsa-pin-toggle').getAttribute('aria-checked'), 'true');
    assert.equal(app.scroll.querySelectorAll('.dsa-row[data-pinned="true"]').length, 1);

    // Rename through the visible pencil action.
    await click(groupCardByName('工作台').querySelector('.dsa-group-tool[aria-label^="重命名分类"]'));
    input = launcher.querySelector('#dsa-tab-name');
    assert.equal(input.value, '工作台');
    await changeInput(input, '效率');
    await submitForm(launcher.querySelector('.dsa-category-editor'));
    assert.equal(app.persistence.getSaved().tabs[1].name, '效率');
    assert.ok(groupCardByName('效率'));
    assert.equal(tabButton(app, '效率') !== undefined, true);

    // Delete via visible trash action: shows where plugins will go, then moves them.
    await click(groupCardByName('效率').querySelector('.dsa-group-tool[data-danger="true"]'));
    let confirm = launcher.querySelector('.dsa-delete-confirm');
    assert.ok(confirm);
    assert.match(confirm.textContent, /删除分类「效率」？其中 2 个插件将移到「常用」/);
    await click(buttonByText(confirm, '确认删除'));
    assert.equal(launcher.querySelector('.dsa-delete-confirm'), null);
    const afterDelete = app.persistence.getSaved();
    assert.deepEqual(afterDelete.tabs.map(tab => tab.name), ['常用']);
    assert.deepEqual(afterDelete.assignments, {});
    assert.deepEqual(afterDelete.pinned, ['plugins']);
    assert.equal(manageTileByName('插件').querySelector('.dsa-select').value, DEFAULT_TAB_ID);
    assert.equal(manageTileByName('日历').querySelector('.dsa-select').value, DEFAULT_TAB_ID);
    assert.match(launcher.querySelector('.dsa-toast').textContent, /已删除分类「效率」，2 个插件移到「常用」/);
    assert.equal(groupCardByName('常用').querySelector('.dsa-group-tool[data-danger="true"]').disabled, true);
  } finally {
    await app.cleanup();
  }
});

test('the default 常用 category is named in the UI label but can be renamed and deleted', async () => {
  const initial = layoutWithWork();
  initial.assignments = { slides: 'tab_a', calendar: 'tab_a' };
  const app = await renderApp({ initial });
  try {
    await openLauncher(app);
    const launcher = await enterOrganize();
    const defaultCard = groupCardByName('常用');
    assert.ok(defaultCard);
    assert.equal(defaultCard.querySelector('.dsa-group-tool[data-danger="true"]').disabled, false);

    // Rename 常用 -> 日常; the selected sidebar tab keeps its id and changes name.
    await click(defaultCard.querySelector('.dsa-group-tool[aria-label^="重命名分类"]'));
    let input = launcher.querySelector('#dsa-tab-name');
    assert.equal(input.value, '常用');
    await changeInput(input, '日常');
    await submitForm(launcher.querySelector('.dsa-category-editor'));
    assert.equal(app.persistence.getSaved().tabs[0].name, '日常');
    assert.ok(tabButton(app, '日常'));
    assert.equal(tabButton(app, '日常').getAttribute('aria-selected'), 'true');

    // The next category becomes the fallback target when the first is deleted.
    await click(groupCardByName('日常').querySelector('.dsa-group-tool[data-danger="true"]'));
    const confirm = launcher.querySelector('.dsa-delete-confirm');
    assert.ok(confirm);
    assert.match(confirm.textContent, /其中 6 个插件将移到「工作台」/);
    await click(buttonByText(confirm, '确认删除'));

    const saved = app.persistence.getSaved();
    assert.deepEqual(saved.tabs, [{ id: 'tab_a', name: '工作台' }]);
    assert.deepEqual(saved.assignments, {});
    assert.equal(saved.pinned.includes('plugins'), true);
    assert.ok(tabButton(app, '工作台'));
    assert.equal(tabButton(app, '工作台').getAttribute('aria-selected'), 'true');
    assert.equal(app.scroll.querySelectorAll('.dsa-tab').length, 1);
    assert.equal(launcher.querySelectorAll('.dsa-manage-tile').length, 8);
    assert.equal(manageTileByName('插件').querySelector('.dsa-select').value, 'tab_a');
  } finally {
    await app.cleanup();
  }
});

test('category validation, rename preserves the active filter, save retry, reset confirmation and Escape back-outs', async () => {
  const app = await renderApp();
  try {
    await openLauncher(app);
    let launcher = await enterOrganize();

    // Create 工作台 then try a duplicate.
    await click(launcher.querySelector('.dsa-new-tab-btn'));
    await changeInput(launcher.querySelector('#dsa-tab-name'), '工作台');
    await submitForm(launcher.querySelector('.dsa-category-editor'));
    await click(launcher.querySelector('.dsa-new-tab-btn'));
    await changeInput(launcher.querySelector('#dsa-tab-name'), '工作台');
    await submitForm(launcher.querySelector('.dsa-category-editor'));
    assert.equal(launcher.querySelector('#dsa-tab-name-error').textContent, '已有同名分类');
    await pressKey(document, 'Escape');
    assert.equal(launcher.querySelector('.dsa-category-editor'), null);
    assert.ok(document.querySelector('.dsa-launcher'), 'Escape inside the editor only backs out of the editor');

    // Filter to 工作台, rename it, and keep that selected category visible.
    await click(groupCardByName('工作台').querySelector('.dsa-group-main'));
    assert.equal(launcher.querySelectorAll('.dsa-manage-tile').length, 0);
    assert.match(launcher.querySelector('.dsa-list-empty').textContent, /「工作台」还没有插件/);
    await click(groupCardByName('工作台').querySelector('.dsa-group-tool[aria-label^="重命名分类"]'));
    await changeInput(launcher.querySelector('#dsa-tab-name'), '效率');
    await submitForm(launcher.querySelector('.dsa-category-editor'));
    assert.ok(groupCardByName('效率'));
    assert.equal(groupCardByName('效率').getAttribute('data-active'), 'true');
    assert.equal(launcher.querySelector('.dsa-list-title-name').textContent, '效率');
    assert.equal(launcher.querySelectorAll('.dsa-manage-tile').length, 0);
    assert.match(launcher.querySelector('.dsa-list-empty').textContent, /「效率」还没有插件/);

    // Renaming to an existing name is rejected and Escape backs out without changing anything.
    await click(groupCardByName('效率').querySelector('.dsa-group-tool[aria-label^="重命名分类"]'));
    await changeInput(launcher.querySelector('#dsa-tab-name'), '常用');
    await submitForm(launcher.querySelector('.dsa-category-editor'));
    assert.equal(launcher.querySelector('#dsa-tab-name-error').textContent, '已有同名分类');
    await pressKey(document, 'Escape');
    assert.ok(groupCardByName('效率'));
    assert.equal(launcher.querySelector('.dsa-list-title-name').textContent, '效率');

    // Delete asks for confirmation and Escape cancels it.
    await click(groupCardByName('效率').querySelector('.dsa-group-tool[data-danger="true"]'));
    assert.ok(launcher.querySelector('.dsa-delete-confirm'));
    await pressKey(document, 'Escape');
    assert.equal(launcher.querySelector('.dsa-delete-confirm'), null);
    assert.ok(groupCardByName('效率'));

    // A save failure is reported; changes stay on screen and Retry commits them.
    await click(groupCardByName('全部') ?? byText('.dsa-group-all', '全部8'));
    app.persistence.failNextSave();
    await click(manageTileByName('插件').querySelector('.dsa-pin-toggle'));
    assert.equal(launcher.querySelector('.dsa-save-row').getAttribute('data-status'), 'error');
    assert.equal(manageTileByName('插件').querySelector('.dsa-pin-toggle').getAttribute('aria-checked'), 'true');
    assert.deepEqual(app.persistence.getSaved().pinned, [], 'the failed save must not claim to have persisted the pin');
    await click(launcher.querySelector('.dsa-retry-btn'));
    assert.equal(launcher.querySelector('.dsa-save-row').getAttribute('data-status'), 'saved');
    assert.deepEqual(app.persistence.getSaved().pinned, ['plugins']);

    // Reset has a confirmation step; Escape keeps the layout, confirming clears categories/pins.
    await click(buttonByText(launcher, '恢复默认'));
    assert.match(launcher.querySelector('.dsa-confirm-bar').textContent, /只保留分类「常用」/);
    await pressKey(document, 'Escape');
    assert.equal(launcher.querySelector('.dsa-confirm-bar'), null);
    assert.deepEqual(app.persistence.getSaved().tabs.map(tab => tab.name), ['常用', '效率']);
    await click(buttonByText(launcher, '恢复默认'));
    await click(buttonByText(launcher.querySelector('.dsa-confirm-bar'), '确认重置'));
    assert.deepEqual(app.persistence.getSaved(), defaultState());
    assert.equal(launcher.getAttribute('data-mode'), 'browse');
    assert.equal(launcher.querySelector('.dsa-launcher-title').textContent, '插件');
    assert.deepEqual(Array.from(launcher.querySelectorAll('.dsa-filter-pill')).map(el => el.firstElementChild.textContent), ['全部', '常用']);
    assert.deepEqual(Array.from(app.scroll.querySelectorAll('.dsa-tab')).map(tab => tab.textContent), ['常用']);

    // With no unsaved popover open, Escape closes the launcher.
    await pressKey(document, 'Escape');
    assert.equal(document.querySelector('.dsa-modal-root'), null);
  } finally {
    await app.cleanup();
  }
});

test('the collapsed rail mirrors pinned + active-category plugins and still opens the launcher', async () => {
  const initial = layoutWithWork();
  initial.pinned = ['plugins', 'slides'];
  const app = await renderApp({ initial, wide: false });
  try {
    const rail = app.scroll.querySelector('.dsa-rail');
    assert.ok(rail);
    assert.equal(rail.querySelectorAll('.dsa-tab').length, 0);
    const rows = Array.from(rail.querySelectorAll('.dsa-row:not([data-more])'));
    assert.deepEqual(rows.map(row => row.querySelector('.dsa-row-main').getAttribute('aria-label') ?? row.querySelector('.dsa-row-title')?.textContent), ['插件', '演示文稿', '引文库', '上下文', '语音工作室', '演示文稿工作台', '邮件']);
    assert.equal(rows[0].getAttribute('data-pinned'), 'true');
    assert.equal(rows[1].getAttribute('data-pinned'), 'true');
    const more = rail.querySelector('.dsa-row[data-more="true"] .dsa-row-main');
    assert.equal(more.getAttribute('aria-haspopup'), 'dialog');
    await click(more);
    const launcher = document.querySelector('.dsa-launcher');
    assert.ok(launcher);
    assert.equal(launcher.querySelector('.dsa-launcher-title').textContent, '插件');
    assert.equal(launcher.querySelectorAll('.dsa-launch-tile').length, 8);
    await click(launchTileByName('语音工作室'));
    assert.deepEqual(app.selected, ['voice']);
    assert.equal(document.querySelector('.dsa-modal-root'), null);
  } finally {
    await app.cleanup();
  }
});

test('plugin trailing badges render after the title (wide) and stay mounted for the collapsed rail', async () => {
  const withSip = [...panels.slice(0, 2), { id: 'sip-notify', label: 'SIP 通话', order: 15 }, ...panels.slice(2)];
  const app = await renderApp({ panelSource: createPanelSource(withSip), activePanelId: 'sip-notify' });
  try {
    const rows = Array.from(app.scroll.querySelectorAll('.dsa-row:not([data-more])'));
    const sipRow = rows.find(row => row.querySelector('.dsa-row-title')?.textContent === 'SIP 通话');
    assert.ok(sipRow, 'SIP row must be rendered');
    const main = sipRow.querySelector('.dsa-row-main');
    const trailing = sipRow.querySelector('.dsa-row-trailing');
    assert.ok(trailing, 'the trailing slot must be rendered inside the row');
    assert.equal(trailing.parentElement, main);
    assert.equal(main.getAttribute('aria-describedby'), trailing.id);
    assert.equal(main.children[1].textContent, 'SIP 通话');
    assert.equal(main.children[2], trailing, 'badge sits after the title, before the pin button');
    // SIP's own badge CSS anchors on a span whose direct child is the factory output.
    assert.ok(trailing.querySelector(':scope > [data-slot-factory="sidebar.panel.trailing"] [data-slot="sidebar.panellist.trailing"] .sip-sidebar-badge.sip-sidebar-badge-wide'));
    const badge = trailing.querySelector('.sip-sidebar-badge');
    assert.equal(badge.getAttribute('data-trailing'), 'sip-notify');
    assert.equal(badge.getAttribute('data-wide'), 'true');
    assert.equal(badge.getAttribute('data-active'), 'true');
    // Plugins without trailing entries get no empty badge wrapper.
    const otherRow = rows.find(row => row.querySelector('.dsa-row-title')?.textContent === '插件');
    assert.equal(otherRow.querySelector('.dsa-row-trailing'), null);
    assert.equal(otherRow.querySelector('.dsa-row-main').getAttribute('aria-describedby'), null);

    await app.rerender({ wide: false });
    const rail = app.scroll.querySelector('.dsa-rail');
    assert.ok(rail);
    const railTrailing = rail.querySelector('.dsa-row .dsa-row-trailing');
    assert.ok(railTrailing, 'collapsed rail keeps the trailing badge mounted');
    assert.equal(railTrailing.closest('.dsa-row-main').querySelector('.dsa-row-glyph').getAttribute('aria-hidden'), 'true');
    const railBadge = railTrailing.querySelector('.sip-sidebar-badge');
    assert.equal(railBadge.getAttribute('data-wide'), 'false');
    assert.equal(railBadge.getAttribute('data-active'), 'true');
  } finally {
    await app.cleanup();
  }
});

test('a throwing trailing factory does not break the launcher rows', async () => {
  const withSip = [...panels.slice(0, 2), { id: 'sip-notify', label: 'SIP 通话', order: 15 }];
  const app = await renderApp({ panelSource: createPanelSource(withSip) });
  try {
    await app.rerender({
      renderFactorySlot(name, props) {
        if (name === 'sidebar.panel.trailing') throw new Error('broken badge');
        return renderFactorySlot(name, props);
      },
    });
    const rows = Array.from(app.scroll.querySelectorAll('.dsa-row:not([data-more])'));
    assert.equal(rows.length, 3);
    assert.ok(rows.every(row => row.querySelector('.dsa-row-glyph')));
  } finally {
    await app.cleanup();
  }
});

test('browse footer shows New plugin before Organize categories and runs the original Creator flow', async () => {
  let calls = 0;
  let result = true;
  const app = await renderApp({
    startCreatorPlugin: () => {
      calls += 1;
      return result;
    },
  });
  try {
    let launcher = await openLauncher(app);
    const footerButtons = Array.from(launcher.querySelectorAll('.dsa-footer-actions > button'));
    assert.deepEqual(footerButtons.map(button => button.textContent.trim()), ['新增插件', '整理分类']);
    const newButton = launcher.querySelector('.dsa-create-plugin-btn');
    assert.equal(newButton.getAttribute('data-variant'), 'outline');
    assert.match(newButton.getAttribute('title'), /创建你的插件/);
    await click(newButton);
    assert.equal(calls, 1);
    assert.equal(document.querySelector('.dsa-modal-root'), null);
    assert.equal(document.body.style.overflow, '');

    // A failed Creator start keeps the launcher open and explains the problem.
    result = false;
    launcher = await openLauncher(app);
    await click(launcher.querySelector('.dsa-create-plugin-btn'));
    assert.equal(calls, 2);
    assert.ok(document.querySelector('.dsa-launcher'));
    assert.match(launcher.querySelector('.dsa-toast').textContent, /暂时无法创建插件/);

    // Organize mode keeps its own footer without a New plugin button.
    await pressKey(document, 'Escape');
    launcher = await openLauncher(app);
    await click(buttonByText(launcher, '整理分类'));
    assert.equal(launcher.getAttribute('data-mode'), 'organize');
    assert.equal(launcher.querySelector('.dsa-create-plugin-btn'), null);
  } finally {
    await app.cleanup();
  }
});

test('dragging a plugin over a category keeps the category label stable and shows a layout-neutral drop hint', async () => {
  const app = await renderApp();
  try {
    await openLauncher(app);
    const launcher = await enterOrganize();
    const tile = manageTileByName('插件');
    const card = groupCardByName('常用');
    const dataTransfer = makeDataTransfer();
    await act(async () => {
      const start = new Event('dragstart', { bubbles: true, cancelable: true });
      Object.defineProperty(start, 'dataTransfer', { value: dataTransfer });
      tile.dispatchEvent(start);
      await flush();
    });
    assert.equal(card.getAttribute('data-drop'), 'false');
    const idleName = card.querySelector('.dsa-group-name').textContent;
    const idleHint = card.querySelector('.dsa-group-drop-label');
    assert.equal(idleHint.textContent, '放到这里', 'the hint is always mounted so showing it adds no DOM nodes');

    await act(async () => {
      const over = new Event('dragover', { bubbles: true, cancelable: true });
      Object.defineProperty(over, 'dataTransfer', { value: dataTransfer });
      card.dispatchEvent(over);
      await flush();
    });
    // The hovered card stays the same node and keeps its name: nothing swaps text
    // or changes width under the pointer (the old label swap caused flicker loops).
    assert.equal(groupCardByName('常用'), card);
    assert.equal(card.getAttribute('data-drop'), 'true');
    assert.equal(card.querySelector('.dsa-group-name').textContent, idleName);
    assert.equal(card.querySelector('.dsa-group-drop-label'), idleHint);
    assert.equal(card.querySelector('.dsa-group-main').textContent.includes('放到这里'), false);

    // Style guard: the drop feedback must not move or resize the hit target.
    const css = fs.readFileSync(path.join(rootDir, 'src', 'client', 'styles.js'), 'utf8');
    const dropRule = css.match(/\.dsa-group-card\[data-drop='true'\]\s*\{[^}]*\}/)?.[0] ?? '';
    assert.ok(dropRule.includes('border-style: dashed'), 'drop state should stay visibly highlighted');
    assert.equal(/transform\s*:/.test(dropRule), false, 'the drop target must not translate while hovered');
    const hintRule = css.match(/\.dsa-group-drop-label\s*\{[^}]*\}/)?.[0] ?? '';
    assert.match(hintRule, /position:\s*absolute/);
    assert.match(hintRule, /pointer-events:\s*none/);

    await act(async () => {
      const leave = new Event('dragleave', { bubbles: true, cancelable: true });
      Object.defineProperty(leave, 'relatedTarget', { value: document.body });
      card.dispatchEvent(leave);
      await flush();
    });
    assert.equal(card.getAttribute('data-drop'), 'false');
    await act(async () => {
      const end = new Event('dragend', { bubbles: true, cancelable: true });
      Object.defineProperty(end, 'dataTransfer', { value: dataTransfer });
      tile.dispatchEvent(end);
      await flush();
    });
    assert.equal(launcher.querySelectorAll('.dsa-manage-tile[data-dragging="true"]').length, 0);
  } finally {
    await app.cleanup();
  }
});

test('organize mode reorders categories by drag and keyboard while keeping plugin membership', async () => {
  const initial = {
    version: STATE_VERSION,
    tabs: [
      { id: DEFAULT_TAB_ID, name: '常用' },
      { id: 'tab_a', name: '工作台' },
      { id: 'tab_b', name: '资料' },
    ],
    assignments: { calendar: 'tab_a', slides: 'tab_b' },
    pinned: ['plugins'],
  };
  const app = await renderApp({ initial });
  try {
    await openLauncher(app);
    const launcher = await enterOrganize();
    assert.deepEqual(
      Array.from(launcher.querySelectorAll('.dsa-group-card .dsa-group-name')).map(el => el.textContent),
      ['常用', '工作台', '资料'],
    );
    const firstGrip = groupCardByName('常用').querySelector('.dsa-group-grip');
    assert.equal(firstGrip.disabled, false);
    assert.match(firstGrip.getAttribute('aria-label'), /调整分类「常用」的顺序/);

    // Drag 资料 before 工作台: non-default reorder keeps assignments untouched.
    await dragTabToCard(groupCardByName('资料'), groupCardByName('工作台'), 'before');
    assert.deepEqual(app.persistence.getSaved().tabs.map(tab => tab.name), ['常用', '资料', '工作台']);
    assert.deepEqual(app.persistence.getSaved().assignments, { calendar: 'tab_a', slides: 'tab_b' });
    assert.match(launcher.querySelector('.dsa-toast').textContent, /已调整分类「资料」的顺序/);
    assert.deepEqual(Array.from(app.scroll.querySelectorAll('.dsa-tab')).map(el => el.textContent), ['常用', '资料', '工作台']);

    // Drag 资料 before 常用: it becomes the new default bucket; every known plugin keeps its category.
    await dragTabToCard(groupCardByName('资料'), groupCardByName('常用'), 'before');
    const saved = app.persistence.getSaved();
    assert.deepEqual(saved.tabs.map(tab => tab.name), ['资料', '常用', '工作台']);
    assert.equal(manageTileByName('日历').querySelector('.dsa-select').value, 'tab_a');
    assert.equal(manageTileByName('演示文稿').querySelector('.dsa-select').value, 'tab_b');
    for (const name of ['插件', '引文库', '上下文', '语音工作室', '演示文稿工作台', '邮件']) {
      assert.equal(manageTileByName(name).querySelector('.dsa-select').value, DEFAULT_TAB_ID, `${name} stays in 常用`);
    }
    assert.deepEqual(saved.assignments, {
      calendar: 'tab_a',
      plugins: DEFAULT_TAB_ID,
      cite: DEFAULT_TAB_ID,
      context: DEFAULT_TAB_ID,
      voice: DEFAULT_TAB_ID,
      ppt: DEFAULT_TAB_ID,
      email: DEFAULT_TAB_ID,
    });

    // Keyboard arrows on the focused grip move a category one step at a time.
    const grip = groupCardByName('常用').querySelector('.dsa-group-grip');
    grip.focus();
    await pressKey(grip, 'ArrowRight');
    assert.deepEqual(app.persistence.getSaved().tabs.map(tab => tab.name), ['资料', '工作台', '常用']);
    assert.equal(manageTileByName('插件').querySelector('.dsa-select').value, DEFAULT_TAB_ID);
    assert.equal(manageTileByName('日历').querySelector('.dsa-select').value, 'tab_a');

    const movedGrip = groupCardByName('常用').querySelector('.dsa-group-grip');
    await pressKey(movedGrip, 'ArrowLeft');
    assert.deepEqual(app.persistence.getSaved().tabs.map(tab => tab.name), ['资料', '常用', '工作台']);

    const callsBefore = app.persistence.calls.length;
    const boundaryGrip = groupCardByName('资料').querySelector('.dsa-group-grip');
    await pressKey(boundaryGrip, 'ArrowLeft');
    assert.equal(app.persistence.calls.length, callsBefore, 'moving the first category left is a no-op');
    assert.deepEqual(app.persistence.getSaved().tabs.map(tab => tab.name), ['资料', '常用', '工作台']);
  } finally {
    await app.cleanup();
  }
});
