import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_FILTER, MAX_TABS, MAX_TAB_NAME,
  countByTab, panelsInTab, summarize, tabIdOf,
} from '../model.js';
import {
  AlertIcon, CheckIcon, ChevronDownIcon, FolderIcon, GripIcon, MoreIcon, PencilIcon, PinIcon, PlusIcon,
  ResetIcon, SearchIcon, TrashIcon, XIcon,
} from '../icons.jsx';

export const PLUGIN_MIME = 'application/x-dsh-appbar-plugin';
export const TAB_MIME = 'application/x-dsh-appbar-tab';
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function firstGlyph(label) {
  return Array.from(String(label ?? '').trim())[0]?.toUpperCase() ?? '?';
}

function errorKey(code) {
  switch (code) {
    case 'empty': return 'errorEmpty';
    case 'too_long': return 'errorTooLong';
    case 'duplicate': return 'errorDuplicate';
    case 'limit': return 'tabLimit';
    case 'last': return 'cannotDeleteLast';
    default: return 'errorEmpty';
  }
}

function hasDragType(event, type) {
  const types = event.dataTransfer && event.dataTransfer.types;
  if (!types) return false;
  for (let i = 0; i < types.length; i += 1) {
    if (types[i] === type) return true;
  }
  return false;
}

function tabDropPosition(event, card) {
  let position = 'before';
  try {
    const rect = card && typeof card.getBoundingClientRect === 'function' ? card.getBoundingClientRect() : null;
    if (rect && rect.width > 0) position = event.clientX >= rect.left + rect.width / 2 ? 'after' : 'before';
  } catch { /* fall back to before */ }
  return position;
}

function PluginGlyph({ panel, renderFactorySlot, size = 20 }) {
  if (typeof renderFactorySlot === 'function') {
    try {
      const icon = renderFactorySlot('sidebar.panel.icon', { id: panel.id, size, active: false });
      if (icon !== null && icon !== undefined && icon !== false) return icon;
    } catch {
      // Fall through to the initial glyph below.
    }
  }
  return <span className="dsa-fallback-glyph" aria-hidden="true">{firstGlyph(panel.label)}</span>;
}

function SaveState({ t, status, onRetry }) {
  if (status === 'saving') {
    return (
      <div className="dsa-save-row" data-status="saving">
        <span className="dsa-spinner" aria-hidden="true" />
        <span>{t('saving')}</span>
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="dsa-save-row" data-status="error">
        <span className="dsa-save-icon" aria-hidden="true"><AlertIcon size={13} /></span>
        <span>{t('saveError')}</span>
        <button type="button" className="dsa-btn dsa-retry-btn" data-variant="ghost" onClick={onRetry}>{t('retry')}</button>
      </div>
    );
  }
  return (
    <div className="dsa-save-row" data-status={status}>
      <span className="dsa-save-icon" aria-hidden="true"><CheckIcon size={12} /></span>
      <span>{status === 'local' ? t('localSaved') : t('saved')}</span>
    </div>
  );
}

/**
 * The “More” launcher. It opens like a Start menu: the first screen is a grid
 * of plugins where one click opens that plugin. Organizing categories is a
 * deliberate second mode, so naming, drag-and-drop and always-shown controls
 * never crowd the everyday launch action.
 */
export function AppbarModal({
  t, panels, state, activePanelId = null, renderFactorySlot, saveStatus, onClose, onRetrySave,
  onLaunch, onAssign, onCreateTab, onRenameTab, onDeleteTab, onMoveTab, onTogglePin, onReset,
  onCreatePlugin, anchorRight = 0,
}) {
  const [mode, setMode] = useState('browse');
  const [filter, setFilter] = useState(ALL_FILTER);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState(null);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draggingId, setDraggingId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [draggingTabId, setDraggingTabId] = useState(null);
  const [tabDrop, setTabDrop] = useState(null);
  const [toast, setToast] = useState(null);

  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const searchRef = useRef(null);
  const newTabBtnRef = useRef(null);
  const organizeBtnRef = useRef(null);
  const allChipRef = useRef(null);
  const chipRefs = useRef(new Map());
  const gripRefs = useRef(new Map());
  const toastTimerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const counts = useMemo(() => countByTab(state, panels), [state, panels]);
  const pinnedSet = useMemo(() => new Set(state.pinned), [state.pinned]);
  const summary = useMemo(() => summarize(state, panels), [state, panels]);
  const filterExists = filter === ALL_FILTER || state.tabs.some(tab => tab.id === filter);
  const activeFilter = filterExists ? filter : ALL_FILTER;
  const activeTab = activeFilter === ALL_FILTER ? null : state.tabs.find(tab => tab.id === activeFilter) ?? null;
  const filterName = activeFilter === ALL_FILTER ? t('allOption') : (activeTab?.name ?? t('allOption'));

  const list = useMemo(() => {
    const base = panelsInTab(panels, state, activeFilter);
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return base;
    return base.filter(panel => String(panel.label ?? '').toLocaleLowerCase().includes(needle)
      || panel.id.toLocaleLowerCase().includes(needle));
  }, [panels, state, activeFilter, query]);

  function showToast(text) {
    const id = `${Date.now()}_${Math.random()}`;
    setToast({ id, text });
    if (toastTimerRef.current) globalThis.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = globalThis.setTimeout(() => {
      setToast(current => (current && current.id === id ? null : current));
    }, 2600);
  }

  function focusLater(target) {
    globalThis.setTimeout(() => {
      try { if (target && target.isConnected !== false && typeof target.focus === 'function') target.focus({ preventScroll: true }); } catch { /* element gone */ }
    }, 0);
  }

  function focusChipLater(tabId, fallback = newTabBtnRef.current) {
    globalThis.setTimeout(() => {
      const target = (tabId && chipRefs.current.get(tabId)) || fallback;
      try { if (target && target.isConnected !== false) target.focus({ preventScroll: true }); } catch { /* element gone */ }
    }, 0);
  }

  function focusGripLater(tabId) {
    globalThis.setTimeout(() => {
      const target = gripRefs.current.get(tabId);
      try { if (target && target.isConnected !== false) target.focus({ preventScroll: true }); } catch { /* element gone */ }
    }, 0);
  }

  function clearTransient() {
    setEditor(null);
    setPendingDelete(null);
    setConfirmReset(false);
    setNameDraft('');
    setNameError('');
    setDraggingId(null);
    setDropTarget(null);
    setDraggingTabId(null);
    setTabDrop(null);
  }

  function switchMode(next) {
    clearTransient();
    setMode(next);
    if (next === 'browse') focusLater(organizeBtnRef.current);
  }

  // Mount: focus the dialog, lock background scrolling, restore focus on close.
  useEffect(() => {
    const previous = typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.focus === 'function'
      ? document.activeElement
      : null;
    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    try { dialogRef.current?.focus({ preventScroll: true }); } catch { /* jsdom */ }
    return () => {
      document.body.style.overflow = bodyOverflow;
      if (toastTimerRef.current) globalThis.clearTimeout(toastTimerRef.current);
      try {
        if (previous && previous.isConnected !== false) previous.focus({ preventScroll: true });
      } catch { /* previously focused element was removed */ }
    };
  }, []);

  // Focus and select the name when an inline category editor opens.
  useEffect(() => {
    if (!editor) return;
    const input = inputRef.current;
    if (!input) return;
    try {
      input.focus({ preventScroll: true });
      if (editor.mode === 'rename') input.select();
    } catch { /* jsdom */ }
  }, [editor]);

  // If the selected category disappears (for example after a delete), show everything.
  useEffect(() => {
    if (!filterExists) setFilter(ALL_FILTER);
  }, [filterExists]);

  function cancelEditor() {
    const modeAtOpen = editor?.mode;
    const tabId = editor?.tabId;
    setEditor(null);
    setNameDraft('');
    setNameError('');
    if (modeAtOpen === 'create') focusLater(newTabBtnRef.current);
    else if (modeAtOpen === 'rename' && tabId) focusChipLater(tabId);
  }

  function openCreate() {
    if (state.tabs.length >= MAX_TABS) {
      showToast(t('tabLimit', { count: MAX_TABS }));
      return;
    }
    setPendingDelete(null);
    setConfirmReset(false);
    setEditor({ mode: 'create' });
    setNameDraft('');
    setNameError('');
  }

  function openRename(tab) {
    setPendingDelete(null);
    setConfirmReset(false);
    setEditor({ mode: 'rename', tabId: tab.id });
    setNameDraft(tab.name);
    setNameError('');
  }

  function submitEditor(event) {
    event.preventDefault();
    if (!editor) return;
    const wasCreate = editor.mode === 'create';
    const res = wasCreate ? onCreateTab(nameDraft) : onRenameTab(editor.tabId, nameDraft);
    if (!res || res.ok !== true) {
      setNameError(t(errorKey(res && res.error), { count: res && res.error === 'limit' ? MAX_TABS : MAX_TAB_NAME }));
      return;
    }
    const tabId = wasCreate ? res.tab.id : editor.tabId;
    const newName = wasCreate ? res.tab.name : (res.state?.tabs.find(tab => tab.id === tabId)?.name ?? nameDraft.trim());
    setEditor(null);
    setNameDraft('');
    setNameError('');
    showToast(t(wasCreate ? 'toastCreated' : 'toastRenamed', { name: newName }));
    focusChipLater(tabId);
  }

  function askDelete(tab) {
    if (state.tabs.length <= 1) {
      showToast(t('cannotDeleteLast'));
      return;
    }
    const fallback = state.tabs.find(candidate => candidate.id !== tab.id);
    setEditor(null);
    setNameDraft('');
    setNameError('');
    setConfirmReset(false);
    setPendingDelete({
      tabId: tab.id,
      name: tab.name,
      count: counts[tab.id] ?? 0,
      fallback: fallback?.name ?? '',
    });
  }

  function cancelDelete() {
    const tabId = pendingDelete?.tabId;
    setPendingDelete(null);
    if (tabId) focusChipLater(tabId);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    const res = onDeleteTab(target.tabId);
    setPendingDelete(null);
    if (res && res.ok === true) {
      const fallback = res.fallback?.name ?? target.fallback;
      showToast(res.moved > 0
        ? t('toastDeleted', { name: target.name, count: res.moved, fallback })
        : t('toastDeletedEmpty', { name: target.name }));
      if (activeFilter === target.tabId) setFilter(ALL_FILTER);
      focusLater(allChipRef.current);
    } else if (res && res.error === 'last') {
      showToast(t('cannotDeleteLast'));
    }
  }

  function confirmResetNow() {
    setConfirmReset(false);
    setEditor(null);
    setPendingDelete(null);
    setNameDraft('');
    setNameError('');
    setFilter(ALL_FILTER);
    setQuery('');
    setMode('browse');
    onReset();
    showToast(t('toastReset'));
    focusLater(searchRef.current);
  }

  function assign(pluginId, value) {
    const panel = panels.find(candidate => candidate.id === pluginId);
    const previous = tabIdOf(state, pluginId);
    const res = onAssign(pluginId, value);
    if (res && res.ok === true && panel && previous !== value) {
      showToast(t('toastAssigned', { plugin: panel.label, tab: state.tabs.find(tab => tab.id === value)?.name ?? '' }));
    }
    return res;
  }

  function togglePin(pluginId, next) {
    const panel = panels.find(candidate => candidate.id === pluginId);
    const res = onTogglePin(pluginId, next);
    if (res && res.ok === true && panel) {
      showToast(t(next ? 'toastPinned' : 'toastUnpinned', { name: panel.label }));
    }
    return res;
  }

  function moveTabTo(tabId, toIndex) {
    const tab = state.tabs.find(candidate => candidate.id === tabId);
    const res = typeof onMoveTab === 'function' ? onMoveTab(tabId, toIndex) : { ok: false, error: 'unavailable' };
    if (res && res.ok === true && res.moved === true && tab) {
      showToast(t('toastTabMoved', { name: tab.name }));
    }
    return res;
  }

  function createPlugin() {
    let ok = false;
    try {
      ok = typeof onCreatePlugin === 'function' ? onCreatePlugin() : false;
    } catch {
      ok = false;
    }
    if (ok === false) {
      showToast(t('createPluginUnavailable'));
      return;
    }
    onCloseRef.current?.();
  }

  function clearFilters() {
    setQuery('');
    setFilter(ALL_FILTER);
    focusLater(searchRef.current);
  }

  // ── Drag and drop: organizer tiles -> category cards, category cards -> reorder ──
  function canDrop(event) {
    if (draggingId) return true;
    if (hasDragType(event, TAB_MIME)) return false;
    return hasDragType(event, PLUGIN_MIME) || hasDragType(event, 'text/plain');
  }

  function startDrag(event, panel) {
    setDraggingId(panel.id);
    setDropTarget(null);
    setDraggingTabId(null);
    setTabDrop(null);
    try {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData(PLUGIN_MIME, panel.id);
      event.dataTransfer.setData('text/plain', panel.id);
    } catch { /* older browser without transfer data */ }
  }

  function finishDrag() {
    setDraggingId(null);
    setDropTarget(null);
  }

  function canDropTab(event) {
    if (state.tabs.length <= 1) return false;
    if (draggingTabId) return true;
    return hasDragType(event, TAB_MIME);
  }

  function startTabDrag(event, tab) {
    if (state.tabs.length <= 1) {
      event.preventDefault();
      return;
    }
    setDraggingId(null);
    setDropTarget(null);
    setDraggingTabId(tab.id);
    setTabDrop(null);
    try {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData(TAB_MIME, tab.id);
      event.dataTransfer.setData('text/plain', tab.id);
    } catch { /* older browser without transfer data */ }
  }

  function finishTabDrag() {
    setDraggingTabId(null);
    setTabDrop(null);
  }

  function onChipDragOver(event, tabId) {
    if (!canDrop(event)) return;
    event.preventDefault();
    try { event.dataTransfer.dropEffect = 'move'; } catch { /* read-only transfer */ }
    if (dropTarget !== tabId) setDropTarget(tabId);
  }

  function onChipDragLeave(event, tabId) {
    const next = event.relatedTarget;
    if (next && event.currentTarget && typeof event.currentTarget.contains === 'function' && event.currentTarget.contains(next)) return;
    setDropTarget(current => (current === tabId ? null : current));
  }

  function onChipDrop(event, tabId) {
    if (!canDrop(event)) return;
    event.preventDefault();
    let pluginId = '';
    try {
      pluginId = (event.dataTransfer && (event.dataTransfer.getData(PLUGIN_MIME) || event.dataTransfer.getData('text/plain'))) || '';
    } catch { pluginId = ''; }
    if (!pluginId) pluginId = draggingId || '';
    setDraggingId(null);
    setDropTarget(null);
    if (!pluginId || !panels.some(panel => panel.id === pluginId)) return;
    assign(pluginId, tabId);
  }

  function onCardDragOver(event, tab) {
    if (canDropTab(event)) {
      event.preventDefault();
      try { event.dataTransfer.dropEffect = 'move'; } catch { /* read-only transfer */ }
      const position = tabDropPosition(event, event.currentTarget);
      if (!tabDrop || tabDrop.tabId !== tab.id || tabDrop.position !== position) {
        setTabDrop({ tabId: tab.id, position });
      }
      return;
    }
    onChipDragOver(event, tab.id);
  }

  function onCardDragLeave(event, tab) {
    const next = event.relatedTarget;
    if (next && event.currentTarget && typeof event.currentTarget.contains === 'function' && event.currentTarget.contains(next)) return;
    setTabDrop(current => (current && current.tabId === tab.id ? null : current));
    onChipDragLeave(event, tab.id);
  }

  function onCardDrop(event, tab) {
    if (canDropTab(event)) {
      event.preventDefault();
      let dragged = draggingTabId || '';
      if (!dragged) {
        try { dragged = (event.dataTransfer && event.dataTransfer.getData(TAB_MIME)) || ''; } catch { dragged = ''; }
      }
      const fromIndex = state.tabs.findIndex(candidate => candidate.id === dragged);
      const targetIndex = state.tabs.findIndex(candidate => candidate.id === tab.id);
      const position = (tabDrop && tabDrop.tabId === tab.id)
        ? tabDrop.position
        : tabDropPosition(event, event.currentTarget);
      setDraggingTabId(null);
      setTabDrop(null);
      setDropTarget(null);
      if (fromIndex < 0 || targetIndex < 0 || fromIndex === targetIndex) return;
      const toIndex = position === 'before'
        ? (fromIndex < targetIndex ? targetIndex - 1 : targetIndex)
        : (fromIndex < targetIndex ? targetIndex : targetIndex + 1);
      if (toIndex === fromIndex) return;
      moveTabTo(dragged, toIndex);
      return;
    }
    onChipDrop(event, tab.id);
  }

  function onTabHandleKeyDown(event, tab, index) {
    let delta = 0;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') delta = -1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') delta = 1;
    if (!delta) return;
    event.preventDefault();
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= state.tabs.length) return;
    const res = moveTabTo(tab.id, nextIndex);
    if (res && res.ok === true) focusGripLater(tab.id);
  }

  // ── Keyboard: Escape closes/backs out, Tab is trapped in the dialog ──
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        if (editor) {
          event.preventDefault();
          event.stopPropagation();
          cancelEditor();
          return;
        }
        if (pendingDelete) {
          event.preventDefault();
          event.stopPropagation();
          cancelDelete();
          return;
        }
        if (confirmReset) {
          event.preventDefault();
          event.stopPropagation();
          setConfirmReset(false);
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const nodes = Array.from(dialog.querySelectorAll(FOCUSABLE)).filter(node => node.getAttribute('aria-hidden') !== 'true');
      if (nodes.length === 0) {
        event.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const inside = dialog.contains(document.activeElement);
      if (event.shiftKey) {
        if (!inside || document.activeElement === first || document.activeElement === dialog) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || document.activeElement === last || document.activeElement === dialog) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => { document.removeEventListener('keydown', onKeyDown, true); };
  }, [editor, pendingDelete, confirmReset]);

  const dialogStyle = anchorRight > 0 ? { '--dsa-anchor-right': `${Math.round(anchorRight)}px` } : undefined;
  const searchBox = (
    <div className="dsa-search">
      <span className="dsa-search-icon" aria-hidden="true"><SearchIcon size={15} /></span>
      <input
        ref={searchRef}
        className="dsa-search-input"
        type="search"
        value={query}
        placeholder={t('searchPlaceholder')}
        aria-label={t('searchLabel')}
        autoComplete="off"
        onChange={(event) => {
          const value = event.target.value;
          setQuery(value);
          // In launch mode typing searches the whole library, never just one group.
          if (mode === 'browse' && value.trim() && activeFilter !== ALL_FILTER) setFilter(ALL_FILTER);
        }}
      />
      {query ? (
        <button
          type="button"
          className="dsa-search-clear"
          aria-label={t('clearSearch')}
          title={t('clearSearch')}
          onClick={() => { setQuery(''); focusLater(searchRef.current); }}
        >
          <XIcon size={13} />
        </button>
      ) : null}
    </div>
  );

  const emptyState = (() => {
    if (panels.length === 0) {
      return (
        <div className="dsa-list-empty">
          <span className="dsa-list-empty-icon" aria-hidden="true"><MoreIcon size={24} /></span>
          <strong>{t('emptyNoPlugins')}</strong>
        </div>
      );
    }
    if (query.trim()) {
      return (
        <div className="dsa-list-empty">
          <span className="dsa-list-empty-icon" aria-hidden="true"><SearchIcon size={24} /></span>
          <strong>{t('noResults')}</strong>
          <span>{t('noResultsHint')}</span>
          <button type="button" className="dsa-btn" data-size="sm" data-variant="ghost" onClick={clearFilters}>{t('clearFilter')}</button>
        </div>
      );
    }
    if (activeFilter !== ALL_FILTER) {
      return (
        <div className="dsa-list-empty">
          <span className="dsa-list-empty-icon" aria-hidden="true"><FolderIcon size={24} /></span>
          <strong>{t('emptyTab', { name: filterName })}</strong>
          {mode === 'browse' ? (
            <>
              <span>{t('emptyTabHint')}</span>
              <button type="button" className="dsa-btn" data-size="md" data-variant="outline" onClick={() => switchMode('organize')}>
                <FolderIcon size={15} />
                <span>{t('goOrganize')}</span>
              </button>
            </>
          ) : null}
        </div>
      );
    }
    return (
      <div className="dsa-list-empty">
        <span className="dsa-list-empty-icon" aria-hidden="true"><MoreIcon size={24} /></span>
        <strong>{t('noResults')}</strong>
      </div>
    );
  })();

  return (
    <div
      className="dsa-modal-root dsa-launcher-root"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dsa-modal-mask dsa-launcher-mask" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} />
      <section
        ref={dialogRef}
        className="dsa-launcher"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dsa-launcher-title"
        aria-describedby="dsa-launcher-desc"
        data-mode={mode}
        tabIndex={-1}
        style={dialogStyle}
      >
        <header className="dsa-launcher-head">
          <div className="dsa-launcher-heading">
            <span className="dsa-launcher-mark" aria-hidden="true">
              {mode === 'browse' ? <MoreIcon size={19} /> : <FolderIcon size={19} />}
            </span>
            <div className="dsa-launcher-heading-text">
              <h2 id="dsa-launcher-title" className="dsa-launcher-title">
                {mode === 'browse' ? t('launcherTitle') : t('organizeTitle')}
              </h2>
              <p id="dsa-launcher-desc" className="dsa-launcher-desc">
                {mode === 'browse' ? t('browseDesc') : t('organizeDesc')}
              </p>
            </div>
          </div>
          <div className="dsa-head-actions">
            {searchBox}
            <button type="button" className="dsa-icon-btn dsa-launcher-close" aria-label={t('close')} title={t('close')} onClick={onClose}>
              <XIcon size={18} />
            </button>
          </div>
        </header>

        <div className="dsa-launcher-body">
          {mode === 'browse' ? (
            <div className="dsa-browse-pane">
              <div className="dsa-filter-row" role="group" aria-label={t('tabGroupLabel')}>
                <button
                  type="button"
                  className="dsa-filter-pill"
                  aria-pressed={activeFilter === ALL_FILTER}
                  title={t('allCountAria', { count: counts[ALL_FILTER] ?? 0 })}
                  onClick={() => setFilter(ALL_FILTER)}
                >
                  <span>{t('allOption')}</span>
                  <span className="dsa-filter-count">{counts[ALL_FILTER] ?? 0}</span>
                </button>
                {state.tabs.map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    className="dsa-filter-pill"
                    aria-pressed={activeFilter === tab.id}
                    title={t('tabCountAria', { name: tab.name, count: counts[tab.id] ?? 0 })}
                    onClick={() => setFilter(tab.id)}
                  >
                    <span>{tab.name}</span>
                    <span className="dsa-filter-count">{counts[tab.id] ?? 0}</span>
                  </button>
                ))}
              </div>

              {list.length === 0 ? emptyState : (
                <div className="dsa-tile-grid dsa-tile-grid-browse" role="group" aria-label={t('pluginListLabel')}>
                  {list.map(panel => {
                    const pinned = pinnedSet.has(panel.id);
                    const active = activePanelId === panel.id;
                    return (
                      <button
                        key={panel.id}
                        type="button"
                        className="dsa-launch-tile"
                        data-pinned={pinned ? 'true' : 'false'}
                        data-active={active ? 'true' : 'false'}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onLaunch(panel.id)}
                      >
                        <span className="dsa-launch-tile-icon" aria-hidden="true">
                          <PluginGlyph panel={panel} renderFactorySlot={renderFactorySlot} size={24} />
                        </span>
                        <span className="dsa-launch-tile-name" title={panel.label}>{panel.label}</span>
                        {pinned ? <span className="dsa-launch-tile-pin" aria-hidden="true"><PinIcon size={11} filled /></span> : null}
                        {pinned ? <span className="dsa-sr-only">{t('pinnedTag')}</span> : null}
                        {active ? <span className="dsa-sr-only">{t('currentPluginTag')}</span> : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="dsa-organize-pane">
              <section className="dsa-group-section" aria-label={t('groupSectionLabel')}>
                <div className="dsa-group-head">
                  <div className="dsa-group-heading">
                    <h3 className="dsa-group-title">{t('groupSectionLabel')}</h3>
                    <p className="dsa-group-hint">{t('organizeGroupsHint')}</p>
                  </div>
                  <button
                    ref={newTabBtnRef}
                    type="button"
                    className="dsa-btn dsa-new-tab-btn"
                    data-variant="primary"
                    data-size="md"
                    disabled={state.tabs.length >= MAX_TABS}
                    title={state.tabs.length >= MAX_TABS ? t('tabLimit', { count: MAX_TABS }) : undefined}
                    onClick={openCreate}
                  >
                    <PlusIcon size={16} />
                    <span>{t('newTab')}</span>
                  </button>
                </div>

                <div className="dsa-group-strip" role="group" aria-label={t('tabGroupLabel')}>
                  <button
                    ref={allChipRef}
                    type="button"
                    className="dsa-group-all"
                    aria-pressed={activeFilter === ALL_FILTER}
                    title={t('allCountAria', { count: counts[ALL_FILTER] ?? 0 })}
                    onClick={() => { setFilter(ALL_FILTER); setPendingDelete(null); }}
                  >
                    <span>{t('allOption')}</span>
                    <span className="dsa-group-count">{counts[ALL_FILTER] ?? 0}</span>
                  </button>
                  {state.tabs.map((tab, index) => {
                    const selected = activeFilter === tab.id;
                    const isDrop = dropTarget === tab.id;
                    const isTabDrag = draggingTabId === tab.id;
                    const tabDropHere = tabDrop && tabDrop.tabId === tab.id;
                    const only = state.tabs.length <= 1;
                    const count = counts[tab.id] ?? 0;
                    return (
                      <div
                        key={tab.id}
                        className="dsa-group-card"
                        data-tab-id={tab.id}
                        data-active={selected ? 'true' : 'false'}
                        data-drop={isDrop ? 'true' : 'false'}
                        data-tab-dragging={isTabDrag ? 'true' : 'false'}
                        data-tab-drop={tabDropHere ? tabDrop.position : undefined}
                        draggable={!only}
                        onDragStart={(event) => startTabDrag(event, tab)}
                        onDragEnd={finishTabDrag}
                        onDragOver={(event) => onCardDragOver(event, tab)}
                        onDragLeave={(event) => onCardDragLeave(event, tab)}
                        onDrop={(event) => onCardDrop(event, tab)}
                      >
                        <button
                          ref={node => {
                            if (node) gripRefs.current.set(tab.id, node);
                            else gripRefs.current.delete(tab.id);
                          }}
                          type="button"
                          className="dsa-group-grip"
                          draggable={!only}
                          disabled={only}
                          aria-label={t('reorderTab', { name: tab.name })}
                          title={only ? t('cannotReorderAlone') : t('reorderTab', { name: tab.name })}
                          onKeyDown={(event) => onTabHandleKeyDown(event, tab, index)}
                        >
                          <GripIcon size={13} />
                        </button>
                        <button
                          ref={node => {
                            if (node) chipRefs.current.set(tab.id, node);
                            else chipRefs.current.delete(tab.id);
                          }}
                          type="button"
                          className="dsa-group-main"
                          aria-pressed={selected}
                          title={isDrop ? t('dropHere') : t('tabCountAria', { name: tab.name, count })}
                          onClick={() => { setFilter(tab.id); setPendingDelete(null); }}
                        >
                          <span className="dsa-group-name">{tab.name}</span>
                          <span className="dsa-group-count">{count}</span>
                        </button>
                        {/* Layout-neutral drop hint: the card keeps its name and width so
                            the pointer never falls off the target and re-triggers dragover. */}
                        <span className="dsa-group-drop-label" aria-hidden="true">{t('dropHere')}</span>
                        <span className="dsa-group-tools">
                          <button
                            type="button"
                            className="dsa-group-tool"
                            aria-label={t('editTab', { name: tab.name })}
                            title={t('editTab', { name: tab.name })}
                            onClick={() => openRename(tab)}
                          >
                            <PencilIcon size={13} />
                          </button>
                          <span className="dsa-tip-wrap" title={only ? t('cannotDeleteLast') : undefined}>
                            <button
                              type="button"
                              className="dsa-group-tool"
                              data-danger="true"
                              disabled={only}
                              aria-label={t('deleteTab', { name: tab.name })}
                              title={only ? t('cannotDeleteLast') : t('deleteTab', { name: tab.name })}
                              onClick={() => askDelete(tab)}
                            >
                              <TrashIcon size={13} />
                            </button>
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>

                {editor ? (
                  <form className="dsa-category-editor" onSubmit={submitEditor} noValidate>
                    <label className="dsa-editor-label" htmlFor="dsa-tab-name">
                      {editor.mode === 'create' ? t('newTab') : t('renameTabTitle')}
                    </label>
                    <input
                      ref={inputRef}
                      id="dsa-tab-name"
                      className="dsa-input"
                      type="text"
                      value={nameDraft}
                      maxLength={MAX_TAB_NAME}
                      placeholder={editor.mode === 'create' ? t('tabNamePlaceholder') : t('renamePlaceholder')}
                      aria-invalid={nameError ? 'true' : undefined}
                      aria-describedby={nameError ? 'dsa-tab-name-error' : undefined}
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(event) => {
                        setNameDraft(event.target.value);
                        if (nameError) setNameError('');
                      }}
                    />
                    <div className="dsa-editor-actions">
                      <button type="button" className="dsa-btn" data-size="sm" data-variant="ghost" onClick={cancelEditor}>{t('cancel')}</button>
                      <button type="submit" className="dsa-btn" data-size="sm" data-variant="primary">
                        {editor.mode === 'create' ? t('create') : t('save')}
                      </button>
                    </div>
                    {nameError ? <p id="dsa-tab-name-error" className="dsa-editor-error" role="alert">{nameError}</p> : null}
                  </form>
                ) : null}

                {pendingDelete ? (
                  <div className="dsa-delete-confirm" role="alertdialog" aria-modal="false" aria-label={t('delete')}>
                    <AlertIcon size={15} />
                    <span className="dsa-delete-confirm-text">
                      {pendingDelete.count > 0
                        ? t('deleteConfirm', { name: pendingDelete.name, count: pendingDelete.count, fallback: pendingDelete.fallback })
                        : t('deleteConfirmEmpty', { name: pendingDelete.name })}
                    </span>
                    <div className="dsa-delete-confirm-actions">
                      <button type="button" className="dsa-btn" data-size="sm" data-variant="ghost" onClick={cancelDelete}>{t('cancel')}</button>
                      <button type="button" className="dsa-btn" data-size="sm" data-variant="danger" onClick={confirmDelete}>{t('deleteAction')}</button>
                    </div>
                  </div>
                ) : null}
              </section>

              <div className="dsa-list-head">
                <h3 className="dsa-list-title">
                  <span className="dsa-list-title-name">{filterName}</span>
                  <span className="dsa-list-count">{list.length}</span>
                </h3>
                <p className="dsa-drag-hint">
                  <GripIcon size={13} />
                  <span>{t('dropHint')}</span>
                </p>
              </div>

              {list.length === 0 ? emptyState : (
                <div className="dsa-tile-grid dsa-tile-grid-organize" role="group" aria-label={t('pluginListLabel')}>
                  {list.map(panel => {
                    const pinned = pinnedSet.has(panel.id);
                    return (
                      <div
                        key={panel.id}
                        className="dsa-manage-tile"
                        data-pinned={pinned ? 'true' : 'false'}
                        data-dragging={draggingId === panel.id ? 'true' : 'false'}
                        draggable
                        onDragStart={(event) => startDrag(event, panel)}
                        onDragEnd={finishDrag}
                      >
                        <div className="dsa-manage-head">
                          <span className="dsa-card-grip" aria-hidden="true" title={t('dragHandle', { name: panel.label })}>
                            <GripIcon size={15} />
                          </span>
                          <span className="dsa-card-icon" aria-hidden="true">
                            <PluginGlyph panel={panel} renderFactorySlot={renderFactorySlot} size={20} />
                          </span>
                          <span className="dsa-manage-name" title={panel.label}>{panel.label}</span>
                        </div>
                        <div className="dsa-manage-controls">
                          <span className="dsa-select-wrap">
                            <select
                              className="dsa-select"
                              value={tabIdOf(state, panel.id)}
                              aria-label={t('categorySelectLabel', { name: panel.label })}
                              onChange={(event) => assign(panel.id, event.target.value)}
                            >
                              {state.tabs.map(tab => <option key={tab.id} value={tab.id}>{tab.name}</option>)}
                            </select>
                            <span className="dsa-select-chevron" aria-hidden="true"><ChevronDownIcon size={11} /></span>
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={pinned}
                            aria-label={t('pinnedToggleAria', { name: panel.label })}
                            title={t('pinHint')}
                            className="dsa-pin-toggle"
                            onClick={() => togglePin(panel.id, !pinned)}
                          >
                            <span className="dsa-pin-toggle-label">{t('pinnedShort')}</span>
                            <span className="dsa-switch-track" aria-hidden="true"><span className="dsa-switch-thumb" /></span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {confirmReset ? (
          <div className="dsa-confirm-bar" role="alertdialog" aria-modal="false" aria-label={t('reset')}>
            <AlertIcon size={15} />
            <span className="dsa-confirm-text">{t('resetConfirm')}</span>
            <div className="dsa-confirm-actions">
              <button type="button" className="dsa-btn" data-size="sm" data-variant="ghost" onClick={() => setConfirmReset(false)}>{t('resetCancel')}</button>
              <button type="button" className="dsa-btn" data-size="sm" data-variant="danger" onClick={confirmResetNow}>{t('resetAction')}</button>
            </div>
          </div>
        ) : null}

        <footer className="dsa-launcher-footer">
          <div className="dsa-footer-info">
            <p className="dsa-summary">{t('summary', summary)}</p>
            <SaveState t={t} status={saveStatus} onRetry={onRetrySave} />
          </div>
          <div className="dsa-footer-actions">
            {mode === 'browse' ? (
              <>
                <button
                  type="button"
                  className="dsa-btn dsa-create-plugin-btn"
                  data-size="md"
                  data-variant="outline"
                  title={t('createPluginHint')}
                  onClick={createPlugin}
                >
                  <PlusIcon size={15} />
                  <span>{t('createPluginAction')}</span>
                </button>
                <button
                  ref={organizeBtnRef}
                  type="button"
                  className="dsa-btn dsa-organize-btn"
                  data-size="md"
                  data-variant="outline"
                  onClick={() => switchMode('organize')}
                >
                  <FolderIcon size={16} />
                  <span>{t('organizeAction')}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="dsa-btn"
                  data-variant="ghost"
                  onClick={() => { setEditor(null); setNameDraft(''); setNameError(''); setPendingDelete(null); setConfirmReset(true); }}
                >
                  <ResetIcon size={14} />
                  <span>{t('reset')}</span>
                </button>
                <button
                  type="button"
                  className="dsa-btn"
                  data-size="md"
                  data-variant="primary"
                  onClick={() => switchMode('browse')}
                >
                  <CheckIcon size={15} />
                  <span>{t('doneOrganizing')}</span>
                </button>
              </>
            )}
          </div>
        </footer>

        {toast ? <div className="dsa-toast" role="status" aria-live="polite">{toast.text}</div> : null}
      </section>
    </div>
  );
}
