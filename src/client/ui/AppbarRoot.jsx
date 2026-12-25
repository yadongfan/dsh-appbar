import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  assignPlugin, createTab, defaultState, deleteTab, moveTab, normalizeState, renameTab,
  resolveActiveTab, setPinned, sidebarTabs, statesEqual, tabIdOf,
} from '../model.js';
import { STYLES } from '../styles.js';
import { AppbarNav } from './AppbarNav.jsx';
import { AppbarModal } from './AppbarModal.jsx';

/**
 * Locate DSH's built-in panel <nav> from our footer seat. The only <nav>
 * inside the sidebar root that owns a [aria-haspopup="menu"] launcher is the
 * global panel list; the sidebar shell is the first ancestor containing it.
 */
export function findPanelNav(anchor) {
  if (!anchor || typeof anchor.closest !== 'function') return null;
  let scope = anchor.parentElement;
  while (scope && scope !== document.documentElement) {
    const candidates = Array.from(scope.querySelectorAll('nav')).filter(nav => nav.querySelector('button[aria-haspopup="menu"]'));
    if (candidates.length > 0) return candidates[0];
    scope = scope.parentElement;
  }
  return null;
}

/**
 * Root component registered into `sidebar.footer.action`.
 *
 * DSH offers no slot that rearranges the built-in panel list itself, so this
 * component leaves the sidebar shell (new session, workspaces, settings)
 * untouched: it hides only the built-in panel <nav>, renders its own tabbed
 * list into the same scroll area through a portal, and mounts the manager
 * dialog in the document body. On dispose the original nav returns as-is.
 */
export function AppbarRoot(props) {
  const {
    wide = true, t, usePanelInfo, renderFactorySlot, panelSource, persistence, selectPanel, startCreatorPlugin,
  } = props;
  const tr = typeof t === 'function' ? t : key => key;
  const usePanelInfoSafe = typeof usePanelInfo === 'function' ? usePanelInfo : selector => selector(null);
  const activePanelId = usePanelInfoSafe(info => (info && typeof info === 'object' ? info.activePanelId ?? null : null));

  const anchorRef = useRef(null);
  const configRef = useRef(null);
  const pendingRef = useRef(null);
  const savingRef = useRef(false);
  const aliveRef = useRef(true);

  const [panels, setPanels] = useState(() => {
    try {
      const list = panelSource && typeof panelSource.read === 'function' ? panelSource.read() : [];
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  });
  const [config, setConfig] = useState(null);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [activeTab, setActiveTab] = useState(null);
  const [open, setOpen] = useState(false);
  const [navParent, setNavParent] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  const tabs = useMemo(() => (config ? sidebarTabs(config, panels) : []), [config, panels]);
  const resolvedActiveTab = useMemo(() => resolveActiveTab(tabs, activeTab), [tabs, activeTab]);

  useEffect(() => {
    if (resolvedActiveTab !== activeTab) setActiveTab(resolvedActiveTab);
  }, [resolvedActiveTab, activeTab]);

  // Follow live plugin registration and locale changes.
  useEffect(() => {
    if (!panelSource || typeof panelSource.subscribe !== 'function') return undefined;
    const sync = () => {
      try {
        const list = panelSource.read();
        setPanels(Array.isArray(list) ? list : []);
      } catch { /* keep the last good list */ }
    };
    sync();
    let dispose = null;
    try { dispose = panelSource.subscribe(sync); } catch { dispose = null; }
    return () => { try { if (typeof dispose === 'function') dispose(); } catch { /* already disposed */ } };
  }, [panelSource]);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  async function drain() {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      while (pendingRef.current !== null) {
        const next = pendingRef.current;
        pendingRef.current = null;
        if (aliveRef.current) setSaveStatus('saving');
        let res;
        try {
          res = typeof persistence?.save === 'function' ? await persistence.save(next) : { ok: false, error: 'persistence unavailable' };
        } catch (error) {
          res = { ok: false, error: error && error.message ? error.message : String(error) };
        }
        if (!aliveRef.current) return;
        if (res && res.ok === true) {
          if (pendingRef.current === null) setSaveStatus(res.mode === 'local' ? 'local' : 'saved');
        } else {
          setSaveStatus('error');
        }
      }
    } finally {
      savingRef.current = false;
    }
  }

  function commit(next) {
    configRef.current = next;
    setConfig(next);
    pendingRef.current = next;
    setSaveStatus('saving');
    void drain();
  }

  function retrySave() {
    if (savingRef.current) return;
    const current = configRef.current;
    if (!current) return;
    pendingRef.current = current;
    setSaveStatus('saving');
    void drain();
  }

  // Load the persisted layout once; until then (and if it fails) DSH's own list stays visible.
  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => (typeof persistence?.load === 'function' ? persistence.load() : { state: defaultState(), mode: 'local' }))
      .then(result => {
        if (cancelled) return;
        const next = normalizeState(result && result.state);
        configRef.current = next;
        setConfig(next);
        setSaveStatus(result && result.mode === 'local' ? 'local' : 'saved');
      })
      .catch(() => {
        if (cancelled) return;
        // Keep DSH's native panel list available until persistence recovers.
        setSaveStatus('error');
      });
    return () => { cancelled = true; };
  }, [persistence]);

  const ready = config !== null;
  const enabled = ready && panels.length > 0;

  // Swap the built-in panel list for our portal into the same scroll-area grid cell.
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    const nav = findPanelNav(anchorRef.current);
    const parent = nav && nav.parentElement;
    if (!nav || !parent) return undefined;
    const previousDisplay = nav.style.display;
    nav.style.display = 'none';
    nav.setAttribute('data-dsh-appbar-hidden', 'true');
    setNavParent(parent);
    return () => {
      setNavParent(null);
      if (nav.getAttribute('data-dsh-appbar-hidden') === 'true') {
        nav.style.display = previousDisplay;
        nav.removeAttribute('data-dsh-appbar-hidden');
      }
    };
  }, [enabled]);

  function choosePanel(id) {
    try { if (typeof selectPanel === 'function') selectPanel(id); } catch { /* layout service unavailable */ }
  }

  function quickTogglePin(pluginId, next) {
    const current = configRef.current;
    if (!current) return { ok: false, error: 'not-ready' };
    const res = setPinned(current, pluginId, next);
    if (res.ok && !statesEqual(current, res.state)) commit(res.state);
    if (res.ok) {
      const panel = panels.find(candidate => candidate.id === pluginId);
      setAnnouncement(tr(next ? 'toastPinned' : 'toastUnpinned', { name: panel?.label ?? pluginId }));
    }
    return res;
  }

  function openManager() {
    setAnnouncement('');
    setOpen(true);
  }

  function launchPanel(id) {
    const current = configRef.current;
    if (current) setActiveTab(tabIdOf(current, id));
    choosePanel(id);
    setOpen(false);
    const panel = panels.find(candidate => candidate.id === id);
    setAnnouncement(tr('toastOpened', { name: panel?.label ?? id }));
  }

  // ── Modal mutations: every edit commits and persists immediately ──
  function modalAssign(pluginId, tabId) {
    const current = configRef.current;
    if (!current) return { ok: false, error: 'not-ready' };
    const res = assignPlugin(current, pluginId, tabId);
    if (res.ok && !statesEqual(current, res.state)) commit(res.state);
    return res;
  }

  function modalCreateTab(name) {
    const current = configRef.current;
    if (!current) return { ok: false, error: 'not-ready' };
    const res = createTab(current, name);
    if (res.ok) {
      commit(res.state);
      setActiveTab(res.tab.id);
    }
    return res;
  }

  function modalRenameTab(tabId, name) {
    const current = configRef.current;
    if (!current) return { ok: false, error: 'not-ready' };
    const res = renameTab(current, tabId, name);
    if (res.ok && !statesEqual(current, res.state)) commit(res.state);
    return res;
  }

  function modalDeleteTab(tabId) {
    const current = configRef.current;
    if (!current) return { ok: false, error: 'not-ready' };
    const res = deleteTab(current, tabId, panels);
    if (res.ok) commit(res.state);
    return res;
  }

  function modalMoveTab(tabId, toIndex) {
    const current = configRef.current;
    if (!current) return { ok: false, error: 'not-ready' };
    const res = moveTab(current, tabId, toIndex, panels);
    if (res.ok && !statesEqual(current, res.state)) commit(res.state);
    return res;
  }

  function modalTogglePin(pluginId, next) {
    const current = configRef.current;
    if (!current) return { ok: false, error: 'not-ready' };
    const res = setPinned(current, pluginId, next);
    if (res.ok && !statesEqual(current, res.state)) commit(res.state);
    return res;
  }

  function modalReset() {
    commit(defaultState());
  }

  function modalCreatePlugin() {
    if (typeof startCreatorPlugin !== 'function') return false;
    try {
      return startCreatorPlugin() === true;
    } catch {
      return false;
    }
  }

  let anchorRight = 0;
  if (open && navParent && typeof navParent.getBoundingClientRect === 'function') {
    try { anchorRight = navParent.getBoundingClientRect().right || 0; } catch { anchorRight = 0; }
  }

  return (
    <>
      <span ref={anchorRef} className="dsa-footer-anchor" aria-hidden="true" />
      {enabled && navParent ? createPortal(
        <div className="dsa-nav-host" data-dsh-appbar-nav="">
          <style>{STYLES}</style>
          <AppbarNav
            wide={wide}
            t={tr}
            panels={panels}
            state={config}
            activeTab={resolvedActiveTab}
            activePanelId={activePanelId}
            renderFactorySlot={renderFactorySlot}
            onSelectTab={setActiveTab}
            onSelectPanel={choosePanel}
            onOpenManager={openManager}
            onTogglePin={quickTogglePin}
          />
        </div>,
        navParent,
      ) : null}
      {open && ready && typeof document !== 'undefined' ? createPortal(
        <>
          <style>{STYLES}</style>
          <AppbarModal
            t={tr}
            panels={panels}
            state={config}
            activePanelId={activePanelId}
            renderFactorySlot={renderFactorySlot}
            saveStatus={saveStatus}
            onClose={() => setOpen(false)}
            onRetrySave={retrySave}
            onLaunch={launchPanel}
            onAssign={modalAssign}
            onCreateTab={modalCreateTab}
            onRenameTab={modalRenameTab}
            onDeleteTab={modalDeleteTab}
            onMoveTab={modalMoveTab}
            onTogglePin={modalTogglePin}
            onReset={modalReset}
            onCreatePlugin={modalCreatePlugin}
            anchorRight={anchorRight}
          />
        </>,
        document.body,
      ) : null}
      <span className="dsa-sr-only" role="status" aria-live="polite">{announcement}</span>
    </>
  );
}
