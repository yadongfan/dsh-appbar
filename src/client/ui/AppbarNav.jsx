import { useEffect, useId, useRef, useState } from 'react';
import { panelsInTab, pinnedPanels, sidebarTabs } from '../model.js';
import { ChevronLeftIcon, ChevronRightIcon, MoreIcon, PinIcon } from '../icons.jsx';

function tabName(tab) {
  return tab.name ?? '';
}

function prefersReducedMotion() {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function scrollStripTo(element, left) {
  const max = Math.max(0, element.scrollWidth - element.clientWidth);
  const target = Math.max(0, Math.min(max, left));
  if (typeof element.scrollTo === 'function') {
    try {
      element.scrollTo({ left: target, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      return;
    } catch {
      // Fall through to direct assignment when scrollTo options are unsupported.
    }
  }
  element.scrollLeft = target;
}

/**
 * Category tabs for the sidebar. When the strip is wider than the sidebar, the
 * hidden scrollbar gives no hint that more categories exist, so edge-aware
 * pager buttons appear to page through them. The active tab is always kept in
 * view, including after it is selected programmatically (for example from a
 * launch tile or the organizer).
 */
function CategoryTabs({ tabs, activeTabId, t, onSelectTab }) {
  const scrollerRef = useRef(null);
  const tabRefs = useRef(new Map());
  const [paging, setPaging] = useState({ prev: false, next: false });
  const layoutKey = tabs.map(tab => `${tab.id}\u0001${tabName(tab)}`).join('\u0000');

  function syncPaging() {
    const el = scrollerRef.current;
    if (!el) return;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    const prev = max > 1 && el.scrollLeft > 1;
    const next = max > 1 && el.scrollLeft < max - 1;
    setPaging(current => (current.prev === prev && current.next === next ? current : { prev, next }));
  }

  function page(direction) {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(48, Math.round(el.clientWidth * 0.8)) * direction;
    scrollStripTo(el, el.scrollLeft + step);
  }

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    syncPaging();
    const handleScroll = () => syncPaging();
    el.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(handleScroll);
      observer.observe(el);
      for (const child of Array.from(el.children)) observer.observe(child);
    }
    return () => {
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (observer) observer.disconnect();
    };
    // Re-attach when tabs are added, removed, renamed or reordered.
  }, [layoutKey]);

  useEffect(() => {
    const el = scrollerRef.current;
    const tab = activeTabId === null ? null : tabRefs.current.get(activeTabId);
    if (el && tab) {
      const viewStart = el.scrollLeft;
      const viewEnd = viewStart + el.clientWidth;
      const tabStart = tab.offsetLeft;
      const tabEnd = tabStart + tab.offsetWidth;
      if (tabStart < viewStart || tabEnd > viewEnd) {
        scrollStripTo(el, tabStart < viewStart ? tabStart - 4 : tabEnd - el.clientWidth + 4);
      }
    }
    syncPaging();
  }, [activeTabId, layoutKey]);

  return (
    <div className="dsa-tabs-wrap">
      {paging.prev ? (
        <button
          type="button"
          className="dsa-tabs-pager"
          data-direction="prev"
          aria-label={t('tabsPrev')}
          title={t('tabsPrev')}
          onClick={() => page(-1)}
        >
          <ChevronLeftIcon size={14} />
        </button>
      ) : null}
      <div ref={scrollerRef} className="dsa-tabs" role="tablist" aria-label={t('tabGroupLabel')}>
        {tabs.map(tab => {
          const name = tabName(tab);
          return (
            <button
              key={tab.id}
              ref={(node) => {
                if (node) tabRefs.current.set(tab.id, node);
                else tabRefs.current.delete(tab.id);
              }}
              type="button"
              role="tab"
              className="dsa-tab"
              aria-selected={activeTabId === tab.id}
              title={t('tabCountAria', { name, count: tab.count })}
              onClick={() => onSelectTab(tab.id)}
            >
              {name}
            </button>
          );
        })}
      </div>
      {paging.next ? (
        <button
          type="button"
          className="dsa-tabs-pager"
          data-direction="next"
          aria-label={t('tabsNext')}
          title={t('tabsNext')}
          onClick={() => page(1)}
        >
          <ChevronRightIcon size={14} />
        </button>
      ) : null}
    </div>
  );
}

function PanelGlyph({ id, size, active, renderFactorySlot }) {
  if (typeof renderFactorySlot === 'function') {
    try {
      const icon = renderFactorySlot('sidebar.panel.icon', { id, size, active });
      if (icon !== null && icon !== undefined && icon !== false) return icon;
    } catch {
      // The launcher stays usable even if one icon factory fails.
    }
  }
  return <span className="dsa-fallback-glyph" style={{ width: size, height: size }} aria-hidden="true">{Array.from(id)[0]?.toUpperCase() ?? '?'}</span>;
}

/**
 * Trailing status contributed by a plugin through DSH's own
 * `sidebar.panel.trailing` factory (which renders `sidebar.panellist.trailing`
 * entries for this panel id). SIP's mode label, unread dot and other plugins'
 * counters live there; the native row renders it after the title.
 */
function readTrailing(id, wide, active, renderFactorySlot) {
  if (typeof renderFactorySlot !== 'function') return null;
  try {
    const trailing = renderFactorySlot('sidebar.panel.trailing', { id, wide, active });
    return trailing === null || trailing === undefined || trailing === false ? null : trailing;
  } catch {
    // A broken trailing badge from another plugin must not hide its launcher.
    return null;
  }
}

function SidebarRow({ panel, active, pinned, wide, t, renderFactorySlot, onSelect, onTogglePin }) {
  const icon = <PanelGlyph id={panel.id} size={wide ? 16 : 18} active={active} renderFactorySlot={renderFactorySlot} />;
  const trailingId = useId();
  const trailingContent = readTrailing(panel.id, wide, active, renderFactorySlot);
  const trailing = trailingContent === null ? null : (
    <span id={trailingId} className="dsa-row-trailing">{trailingContent}</span>
  );
  if (!wide) {
    return (
      <div className="dsa-row" data-active={active ? 'true' : 'false'} data-pinned={pinned ? 'true' : 'false'}>
        <button
          type="button"
          className="dsa-row-main"
          aria-label={panel.label}
          aria-describedby={trailing === null ? undefined : trailingId}
          title={panel.label}
          aria-current={active ? 'page' : undefined}
          onClick={() => onSelect(panel.id)}
        >
          <span className="dsa-row-glyph" aria-hidden="true">{icon}</span>
          {trailing}
        </button>
      </div>
    );
  }
  const pinLabel = pinned ? t('unpinQuick', { name: panel.label }) : t('pinQuick', { name: panel.label });
  return (
    <div className="dsa-row" data-active={active ? 'true' : 'false'} data-pinned={pinned ? 'true' : 'false'}>
      <button
        type="button"
        className="dsa-row-main"
        aria-describedby={trailing === null ? undefined : trailingId}
        aria-current={active ? 'page' : undefined}
        onClick={() => onSelect(panel.id)}
      >
        <span className="dsa-row-glyph" aria-hidden="true">{icon}</span>
        <span className="dsa-row-title">{panel.label}</span>
        {trailing}
      </button>
      <button
        type="button"
        className="dsa-row-pin"
        aria-label={pinLabel}
        aria-pressed={pinned}
        title={pinLabel}
        onClick={(event) => { event.stopPropagation(); onTogglePin(panel.id, !pinned); }}
      >
        <PinIcon size={14} filled={pinned} />
      </button>
    </div>
  );
}

function MoreRow({ wide, t, onOpen }) {
  const label = t('manageButtonAria');
  return (
    <div className="dsa-row" data-more="true">
      <button
        type="button"
        className="dsa-row-main"
        aria-label={label}
        title={wide ? undefined : t('more')}
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <span className="dsa-row-glyph" aria-hidden="true"><MoreIcon size={wide ? 16 : 18} /></span>
        {wide ? <span className="dsa-row-title">{t('more')}</span> : null}
      </button>
    </div>
  );
}

/**
 * The launcher list that takes the place of DSH's flat panel rows.
 * Wide: tab strip, pinned section, active-tab rows, then More.
 * Rail: pinned icons + active-tab icons + More.
 */
export function AppbarNav({
  wide, t, panels, state, activeTab, activePanelId, renderFactorySlot,
  onSelectTab, onSelectPanel, onOpenManager, onTogglePin,
}) {
  const tabs = sidebarTabs(state, panels);
  const active = tabs.find(tab => tab.id === activeTab) ?? tabs[0] ?? null;
  const activeRows = active ? panelsInTab(panels, state, active.id) : [];
  const pinned = pinnedPanels(panels, state);
  const pinnedSet = new Set(state.pinned);
  const unpinnedActive = activeRows.filter(panel => !pinnedSet.has(panel.id));
  const activeTabId = active?.id ?? null;

  const rows = (list, isPinnedSection) => list.map(panel => (
    <SidebarRow
      key={`${isPinnedSection ? 'pin' : 'tab'}:${panel.id}`}
      panel={panel}
      active={activePanelId === panel.id}
      pinned={isPinnedSection || pinnedSet.has(panel.id)}
      wide={wide}
      t={t}
      renderFactorySlot={renderFactorySlot}
      onSelect={onSelectPanel}
      onTogglePin={onTogglePin}
    />
  ));

  if (!wide) {
    return (
      <div className="dsa-rail" aria-label={t('appName')}>
        {rows(pinned, true)}
        {pinned.length > 0 && unpinnedActive.length > 0 ? <div className="dsa-nav-divider" role="separator" /> : null}
        {rows(unpinnedActive, false)}
        <MoreRow wide={false} t={t} onOpen={onOpenManager} />
      </div>
    );
  }

  const emptyText = pinned.length > 0 && activeRows.length > 0
    ? t('emptyTabPinnedOnly')
    : t('emptyTab', { name: active ? tabName(active) : '' });

  return (
    <div className="dsa-nav" aria-label={t('appName')}>
      {tabs.length > 0 ? (
        <CategoryTabs tabs={tabs} activeTabId={activeTabId} t={t} onSelectTab={onSelectTab} />
      ) : null}

      {pinned.length > 0 ? (
        <>
          <div className="dsa-section-label">
            <PinIcon size={11} filled />
            <span>{t('pinnedSection')}</span>
          </div>
          {rows(pinned, true)}
          <div className="dsa-nav-divider" role="separator" />
        </>
      ) : null}

      {rows(unpinnedActive, false)}

      {unpinnedActive.length === 0 ? (
        <div className="dsa-row-empty">{emptyText}</div>
      ) : null}

      <MoreRow wide t={t} onOpen={onOpenManager} />
    </div>
  );
}
