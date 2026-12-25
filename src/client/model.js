/**
 * Pure state model for plugin navigation.
 *
 * A layout always has at least one category. The first category is the default
 * bucket: plugins without an explicit assignment live there and a fresh layout
 * names it “常用”. `assignments` maps a plugin id to one non-default tab id,
 * and `pinned` holds plugin ids that stay visible in the sidebar everywhere.
 * The module is free of React and DOM so the client bundle and tests share it.
 */

export const STATE_VERSION = 2;
export const DEFAULT_TAB_ID = 'common';
export const DEFAULT_TAB_NAME = '常用';
export const MAX_TABS = 12;
export const MAX_TAB_NAME = 16;
export const MAX_PLUGIN_ID = 160;
export const ALL_FILTER = 'all';

const TAB_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_PINNED = 256;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const RESERVED_TAB_IDS = new Set([ALL_FILTER, ...RESERVED_KEYS]);

function isTabId(value) {
  return typeof value === 'string' && TAB_ID_RE.test(value) && !RESERVED_TAB_IDS.has(value);
}

function isPluginId(value) {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= MAX_PLUGIN_ID
    && !RESERVED_KEYS.has(value);
}

/** A fresh layout: one default category, no pinned plugins. */
export function defaultState() {
  return {
    version: STATE_VERSION,
    tabs: [{ id: DEFAULT_TAB_ID, name: DEFAULT_TAB_NAME }],
    assignments: {},
    pinned: [],
  };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function collapseName(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/** Structural equality for two normalized layouts (used to skip no-op saves). */
export function statesEqual(a, b) {
  if (a === b) return true;
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  if (a.version !== b.version) return false;
  if (!Array.isArray(a.tabs) || !Array.isArray(b.tabs) || a.tabs.length !== b.tabs.length) return false;
  for (let i = 0; i < a.tabs.length; i += 1) {
    if (a.tabs[i].id !== b.tabs[i].id || a.tabs[i].name !== b.tabs[i].name) return false;
  }
  if (!Array.isArray(a.pinned) || !Array.isArray(b.pinned) || a.pinned.length !== b.pinned.length) return false;
  for (let i = 0; i < a.pinned.length; i += 1) {
    if (a.pinned[i] !== b.pinned[i]) return false;
  }
  const aKeys = Object.keys(a.assignments ?? {});
  const bKeys = Object.keys(b.assignments ?? {});
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (!Object.prototype.hasOwnProperty.call(b.assignments ?? {}, key) || a.assignments[key] !== b.assignments[key]) return false;
  }
  return true;
}

/**
 * Validate a category name.
 * @param {unknown} raw
 * @param {readonly {id:string,name:string}[]} tabs
 * @param {string|null} exceptId
 * @returns {{ok:true,value:string}|{ok:false,error:'empty'|'too_long'|'duplicate'}}
 */
export function validateTabName(raw, tabs, exceptId = null) {
  const value = collapseName(raw);
  if (value.length === 0) return { ok: false, error: 'empty' };
  if (Array.from(value).length > MAX_TAB_NAME) return { ok: false, error: 'too_long' };
  const folded = value.toLocaleLowerCase();
  const duplicate = (tabs ?? []).some(tab => tab.id !== exceptId && tab.name.toLocaleLowerCase() === folded);
  if (duplicate) return { ok: false, error: 'duplicate' };
  return { ok: true, value };
}

function normalizeTabList(source) {
  const tabs = [];
  const tabIds = new Set();
  if (!Array.isArray(source)) return tabs;
  for (const candidate of source) {
    if (!isPlainObject(candidate)) continue;
    const id = typeof candidate.id === 'string' ? candidate.id.trim() : '';
    if (!isTabId(id) || tabIds.has(id)) continue;
    const checked = validateTabName(candidate.name, tabs);
    if (!checked.ok) continue;
    tabs.push({ id, name: checked.value });
    tabIds.add(id);
  }
  return tabs;
}

function uniqueTabId(preferred, tabs) {
  const taken = new Set(tabs.map(tab => tab.id));
  if (!taken.has(preferred)) return preferred;
  for (let i = 1; i < 1000; i += 1) {
    const next = `${preferred}_${i}`;
    if (!taken.has(next)) return next;
  }
  return `tab_${Date.now().toString(36)}`;
}

/**
 * Coerce untrusted persisted data into a complete, safe state object.
 *
 * Version 1 had no default category and displayed unsorted plugins under an
 * implicit “未分类” tab. It migrates to a real first category named “常用”;
 * previously unsorted plugins naturally resolve there. Unknown plugin ids are
 * kept so temporary plugin load failures never erase a category or pin choice.
 */
export function normalizeState(raw) {
  let source = raw;
  if (typeof source === 'string') {
    try { source = JSON.parse(source); } catch { return defaultState(); }
  }
  if (!isPlainObject(source)) return defaultState();

  const legacy = source.version !== STATE_VERSION;
  if (Array.isArray(source.tabs) && source.tabs.length > MAX_TABS * 2) {
    // Bound work on hostile input before validation; legitimate layouts are tiny.
    source = { ...source, tabs: source.tabs.slice(0, MAX_TABS * 2) };
  }
  let tabs = normalizeTabList(source.tabs);

  if (legacy) {
    const namedDefault = tabs.find(tab => tab.name === DEFAULT_TAB_NAME);
    if (namedDefault) {
      tabs = [namedDefault, ...tabs.filter(tab => tab !== namedDefault)].slice(0, MAX_TABS);
    } else {
      if (tabs.length >= MAX_TABS) tabs = tabs.slice(0, MAX_TABS - 1);
      tabs = [{ id: uniqueTabId(DEFAULT_TAB_ID, tabs), name: DEFAULT_TAB_NAME }, ...tabs];
    }
  } else if (tabs.length === 0) {
    tabs = [{ id: DEFAULT_TAB_ID, name: DEFAULT_TAB_NAME }];
  } else if (tabs.length > MAX_TABS) {
    tabs = tabs.slice(0, MAX_TABS);
  }

  const fallbackId = tabs[0].id;
  const tabIds = new Set(tabs.map(tab => tab.id));
  const assignments = {};
  if (isPlainObject(source.assignments)) {
    for (const [pluginId, tabId] of Object.entries(source.assignments)) {
      if (!isPluginId(pluginId)) continue;
      if (typeof tabId !== 'string' || !tabIds.has(tabId)) continue;
      // Assignments to the default bucket are represented by absence.
      if (tabId === fallbackId) continue;
      assignments[pluginId] = tabId;
    }
  }

  const pinned = [];
  const pinnedSet = new Set();
  if (Array.isArray(source.pinned)) {
    for (const candidate of source.pinned) {
      if (pinned.length >= MAX_PINNED) break;
      if (!isPluginId(candidate)) continue;
      if (pinnedSet.has(candidate)) continue;
      pinned.push(candidate);
      pinnedSet.add(candidate);
    }
  }

  return { version: STATE_VERSION, tabs, assignments, pinned };
}

/** Deterministic-friendly tab id generator; injectable so tests stay stable. */
export function makeTabId() {
  const random = Math.random().toString(36).slice(2, 8);
  return `tab_${Date.now().toString(36)}_${random}`;
}

/**
 * @returns {{ok:true,state:object,tab:{id:string,name:string}}|{ok:false,error:string}}
 */
export function createTab(state, rawName, makeId = makeTabId) {
  const current = normalizeState(state);
  if (current.tabs.length >= MAX_TABS) return { ok: false, error: 'limit' };
  const checked = validateTabName(rawName, current.tabs);
  if (!checked.ok) return { ok: false, error: checked.error };
  let id = '';
  try { id = String(makeId()); } catch { id = ''; }
  if (!isTabId(id) || current.tabs.some(tab => tab.id === id)) id = makeTabId();
  if (!isTabId(id) || current.tabs.some(tab => tab.id === id)) return { ok: false, error: 'id' };
  const tab = { id, name: checked.value };
  return { ok: true, state: { ...current, tabs: [...current.tabs, tab] }, tab };
}

export function renameTab(state, tabId, rawName) {
  const current = normalizeState(state);
  const index = current.tabs.findIndex(tab => tab.id === tabId);
  if (index < 0) return { ok: false, error: 'missing' };
  const checked = validateTabName(rawName, current.tabs, tabId);
  if (!checked.ok) return { ok: false, error: checked.error };
  if (current.tabs[index].name === checked.value) return { ok: true, state: current };
  const tabs = current.tabs.map(tab => (tab.id === tabId ? { ...tab, name: checked.value } : tab));
  return { ok: true, state: { ...current, tabs } };
}

/**
 * Move a category to a new position in the tab order. The first category is
 * the default bucket, so when the move changes the first category the
 * assignments are rewritten to keep every known plugin in the same category.
 * Pass the live `panels` list so plugins that relied on the implicit default
 * bucket are preserved as explicit assignments to the old default category.
 *
 * @returns {{ok:true,state:object,moved:boolean,tab?:object}|{ok:false,error:'missing'}}
 */
export function moveTab(state, tabId, toIndex, panels = []) {
  const current = normalizeState(state);
  const fromIndex = current.tabs.findIndex(tab => tab.id === tabId);
  if (fromIndex < 0) return { ok: false, error: 'missing' };
  const requested = Math.trunc(Number(toIndex));
  const safeIndex = Number.isFinite(requested) ? requested : fromIndex;
  const targetIndex = Math.max(0, Math.min(current.tabs.length - 1, safeIndex));
  if (targetIndex === fromIndex) return { ok: true, state: current, moved: false };

  const tabs = current.tabs.slice();
  const [moved] = tabs.splice(fromIndex, 1);
  tabs.splice(targetIndex, 0, moved);

  let assignments = current.assignments;
  const oldDefault = current.tabs[0].id;
  const newDefault = tabs[0].id;
  if (oldDefault !== newDefault) {
    const known = new Set(Object.keys(current.assignments));
    if (Array.isArray(panels)) {
      for (const panel of panels) {
        if (panel && typeof panel.id === 'string' && panel.id.length > 0) known.add(panel.id);
      }
    }
    const nextAssignments = {};
    for (const pluginId of known) {
      const effective = tabIdOf(current, pluginId);
      // Assignments to the new default bucket are represented by absence.
      if (effective !== newDefault) nextAssignments[pluginId] = effective;
    }
    assignments = nextAssignments;
  }

  return { ok: true, state: { ...current, tabs, assignments }, moved: true, tab: moved };
}

/**
 * Delete a category and move its plugins to the first remaining category.
 * The last category cannot be removed, so a layout always has a home.
 * `panels` lets the caller include plugins that live in the implicit default
 * bucket; without it, only explicit assignments can be counted as moved.
 */
export function deleteTab(state, tabId, panels = []) {
  const current = normalizeState(state);
  const tab = current.tabs.find(candidate => candidate.id === tabId);
  if (!tab) return { ok: false, error: 'missing' };
  if (current.tabs.length <= 1) return { ok: false, error: 'last' };

  const remaining = current.tabs.filter(candidate => candidate.id !== tabId);
  const fallback = remaining[0];

  const movedIds = new Set();
  if (Array.isArray(panels) && panels.length > 0) {
    for (const panel of panels) {
      if (panel && typeof panel.id === 'string' && tabIdOf(current, panel.id) === tabId) movedIds.add(panel.id);
    }
  } else {
    for (const [pluginId, assigned] of Object.entries(current.assignments)) {
      if (assigned === tabId) movedIds.add(pluginId);
    }
  }

  const assignments = {};
  for (const [pluginId, assigned] of Object.entries(current.assignments)) {
    if (assigned === tabId || assigned === fallback.id) continue;
    assignments[pluginId] = assigned;
  }

  return {
    ok: true,
    state: { ...current, tabs: remaining, assignments },
    tab,
    moved: movedIds.size,
    fallback,
  };
}

/**
 * Put one panel into a category. `null` / `undefined` selects the default
 * bucket (the first category); assigning there clears the explicit override.
 */
export function assignPlugin(state, pluginId, tabId) {
  const current = normalizeState(state);
  if (!isPluginId(pluginId)) return { ok: false, error: 'plugin' };
  const fallbackId = current.tabs[0].id;
  const requested = tabId === null || tabId === undefined ? fallbackId : String(tabId);
  if (!current.tabs.some(tab => tab.id === requested)) return { ok: false, error: 'missing' };
  const normalized = requested === fallbackId ? null : requested;
  const existing = Object.prototype.hasOwnProperty.call(current.assignments, pluginId)
    ? current.assignments[pluginId]
    : null;
  if (existing === normalized) return { ok: true, state: current };
  const assignments = { ...current.assignments };
  if (normalized === null) delete assignments[pluginId];
  else assignments[pluginId] = normalized;
  return { ok: true, state: { ...current, assignments } };
}

export function setPinned(state, pluginId, pinned) {
  const current = normalizeState(state);
  if (!isPluginId(pluginId)) return { ok: false, error: 'plugin' };
  const isPinned = current.pinned.includes(pluginId);
  const want = pinned === true;
  if (isPinned === want) return { ok: true, state: current };
  let nextPinned;
  if (want) {
    if (current.pinned.length >= MAX_PINNED) return { ok: false, error: 'limit' };
    nextPinned = [...current.pinned, pluginId];
  } else {
    nextPinned = current.pinned.filter(id => id !== pluginId);
  }
  return { ok: true, state: { ...current, pinned: nextPinned } };
}

/** Effective category: a living explicit tab id, or the default first tab. */
export function tabIdOf(state, pluginId) {
  const assigned = state.assignments[pluginId];
  if (typeof assigned === 'string' && state.tabs.some(tab => tab.id === assigned)) return assigned;
  return state.tabs[0]?.id ?? DEFAULT_TAB_ID;
}

/** Panels in a category, keeping the sidebar's registration/order sequence. */
export function panelsInTab(panels, state, tabId) {
  if (tabId === ALL_FILTER) return panels.slice();
  return panels.filter(panel => tabIdOf(state, panel.id) === tabId);
}

/** Pinned panels in registration order. */
export function pinnedPanels(panels, state) {
  const pinned = new Set(state.pinned);
  return panels.filter(panel => pinned.has(panel.id));
}

/**
 * Tabs shown in the sidebar. Every category stays visible, including empty
 * ones, so a freshly created tab has a home and an empty-state explanation.
 */
export function sidebarTabs(state, panels) {
  const counts = countByTab(state, panels);
  return state.tabs.map(tab => ({
    id: tab.id,
    name: tab.name,
    count: counts[tab.id] ?? 0,
  }));
}

/** Counts of panels by effective category. */
export function countByTab(state, panels) {
  const counts = { [ALL_FILTER]: panels.length };
  for (const tab of state.tabs) counts[tab.id] = 0;
  for (const panel of panels) {
    const tabId = tabIdOf(state, panel.id);
    counts[tabId] = (counts[tabId] ?? 0) + 1;
  }
  return counts;
}

/** Pick a valid active tab after load or after a category disappears. */
export function resolveActiveTab(tabs, requested) {
  if (tabs.length === 0) return null;
  if (requested && tabs.some(tab => tab.id === requested)) return requested;
  return tabs[0].id;
}

/** Summary used by the launcher footer. */
export function summarize(state, panels) {
  const pinned = new Set(state.pinned);
  return {
    plugins: panels.length,
    pinned: panels.filter(panel => pinned.has(panel.id)).length,
    tabs: state.tabs.length,
  };
}
