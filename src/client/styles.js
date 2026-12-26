/**
 * Component styles. Every color, radius, focus ring, elevation and motion
 * curve resolves from DSH theme tokens, so switching to any light/dark theme
 * recolors the sidebar navigation, launcher, cards and controls in place.
 */
export const STYLES = `
.dsa-footer-anchor { display: none; }

.dsa-nav-host { grid-column: 2; grid-row: 2; min-width: 0; margin-bottom: 8px; }
.dsa-nav, .dsa-modal-root, .dsa-modal-root * { box-sizing: border-box; }
.dsa-nav {
  display: flex; flex-direction: column; gap: 2px; min-width: 0;
  color: var(--dsw-alias-label-primary); font-family: inherit;
}
.dsa-nav button { font-family: inherit; }

/* ── Sidebar tabs ───────────────────────────────────────────── */
.dsa-tabs-wrap {
  display: flex; align-items: center; gap: 2px; min-width: 0;
  padding: 0 3px 4px; margin: 0 0 2px;
}
.dsa-tabs {
  position: relative; flex: 1 1 auto; display: flex; align-items: center; gap: 2px; min-width: 0;
  overflow-x: auto; overflow-y: hidden;
  scrollbar-width: none; -ms-overflow-style: none;
  overscroll-behavior-x: contain;
}
.dsa-tabs::-webkit-scrollbar { display: none; }
.dsa-tabs-pager {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 22px; height: 30px; padding: 0; border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
  transition: color 120ms ease, background-color 120ms ease;
}
.dsa-tabs-pager:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dsa-tabs-pager:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
.dsa-tab {
  position: relative; flex: none; display: inline-flex; align-items: center; justify-content: center;
  height: 30px; padding: 0 9px 2px; border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 12.5px; line-height: 18px; font-weight: 500;
  white-space: nowrap; cursor: pointer;
  transition: color 120ms ease, background-color 120ms ease;
}
.dsa-tab:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dsa-tab[aria-selected='true'] { color: var(--dsw-alias-brand-primary); }
.dsa-tab[aria-selected='true']::after {
  content: ''; position: absolute; left: 9px; right: 9px; bottom: 1px; height: 2px;
  border-radius: 2px; background: var(--dsw-alias-brand-primary);
}
.dsa-tab:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}

/* ── Sidebar rows (same paint inset and geometry as DSH's own launchers) ── */
.dsa-section-label {
  display: flex; align-items: center; gap: 5px;
  padding: 4px 12px 2px; margin: 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px; line-height: 16px; font-weight: 500; letter-spacing: .02em;
}
.dsa-section-label svg { flex: none; }
.dsa-row {
  position: relative; display: flex; align-items: center;
  border-inline: var(--dsh-sidebar-paint-inset, 3px) solid transparent;
  border-radius: var(--dsw-radius-md);
  background-clip: padding-box;
  transition: background-color 120ms ease;
}
.dsa-row:hover { background-color: var(--dsw-alias-interactive-bg-hover); }
.dsa-row-main {
  display: flex; align-items: center; gap: var(--dsh-sidebar-label-gap, 10px);
  width: 100%; min-width: 0; min-height: 32px; margin: 0;
  padding: 5px calc(var(--dsh-sidebar-row-padding, 10px) - var(--dsh-sidebar-paint-inset, 3px));
  padding-right: 33px; border: 0; border-radius: var(--dsw-radius-md);
  background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; line-height: 22px; text-align: left; cursor: pointer;
}
.dsa-row-main:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px;
}
.dsa-row-glyph { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; }
.dsa-row-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsa-row-trailing {
  flex: none; display: inline-flex; align-items: center; justify-content: flex-end;
  margin-left: auto; min-width: 0;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
  font-size: 12px; line-height: 18px;
}
.dsa-row[data-active='true'] { background-color: var(--dsw-alias-interactive-bg-hover); }
.dsa-row[data-active='true'] .dsa-row-title { font-weight: 500; }
.dsa-row-pin {
  position: absolute; right: 0; top: 2px;
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; padding: 0; border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-tertiary);
  cursor: pointer; opacity: 0;
  transition: opacity 120ms ease, background-color 120ms ease, color 120ms ease;
}
.dsa-row-pin:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dsa-row-pin:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: -2px; opacity: 1;
}
.dsa-row[data-pinned='true'] .dsa-row-pin { opacity: .72; color: var(--dsw-alias-label-secondary); }
@media (hover: hover) {
  .dsa-row:hover .dsa-row-pin, .dsa-row:focus-within .dsa-row-pin { opacity: 1; }
  .dsa-row[data-pinned='true'] .dsa-row-pin:hover { color: var(--dsw-alias-label-primary); }
}
.dsa-nav-divider { height: .5px; margin: 5px 10px; background: var(--dsw-alias-border-l1); flex: none; }
.dsa-row-empty {
  margin: 4px 10px 5px; padding: 9px 10px; border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px; line-height: 18px; text-align: center;
}
.dsa-row[data-more='true'] .dsa-row-main { padding-right: calc(var(--dsh-sidebar-row-padding, 10px) - var(--dsh-sidebar-paint-inset, 3px)); }

/* Collapsed rail */
.dsa-rail { display: flex; flex-direction: column; align-items: center; gap: 12px; min-width: 0; }
.dsa-rail .dsa-row { width: 36px; justify-content: center; border-inline: 0; }
.dsa-rail .dsa-row:hover { background: transparent; }
.dsa-rail .dsa-row-main {
  width: 36px; height: 36px; min-height: 36px; padding: 0; justify-content: center;
  border-inline: 0; gap: 0;
}
.dsa-rail .dsa-row-main:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dsa-rail .dsa-row-glyph { width: 18px; height: 18px; }
.dsa-rail .dsa-row-trailing { position: absolute; top: 5px; right: 5px; margin-left: 0; }
.dsa-rail .dsa-nav-divider { width: 20px; margin: 0 auto; }
.dsa-rail .dsa-row-empty { display: none; }

/* ── Launcher shell: a Start-menu style surface anchored beside the sidebar ── */
.dsa-launcher-root {
  position: fixed; inset: 0; z-index: 1000;
  display: flex; align-items: flex-end; justify-content: flex-start;
  font-family: inherit; color: var(--dsw-alias-label-primary);
  pointer-events: none;
}
.dsa-launcher-mask {
  position: absolute; inset: var(--dsh-frame-chrome-top, 0px) 0 0;
  pointer-events: auto;
  background: color-mix(in srgb, var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, .24)) 38%, transparent);
  animation: dsa-fade-in var(--ds-transition-duration, .2s) var(--ds-ease-in-out, ease);
}
.dsa-launcher {
  position: relative; z-index: 1; pointer-events: auto;
  display: flex; flex-direction: column;
  width: min(720px, calc(100vw - 24px));
  max-height: min(720px, calc(100vh - 32px));
  margin-bottom: 16px;
  margin-left: max(12px, min(calc(var(--dsa-anchor-right, 284px) + 8px), calc(100vw - 736px)));
  overflow: hidden; border: 0; outline: none;
  border-radius: var(--dsw-radius-panel, 28px);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #fff));
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 0 0 .5px var(--dsw-alias-border-l1), var(--dsw-elevation-prominent);
  transform-origin: bottom left;
  animation: dsa-launcher-in var(--ds-transition-duration, .2s) var(--ds-ease-in-out, ease);
}
.dsa-launcher[data-mode='organize'] { height: min(700px, calc(100vh - 32px)); }
.dsa-launcher:focus { outline: none; }

.dsa-launcher-head {
  flex: none; display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
  padding: 24px 24px 14px;
}
.dsa-launcher-heading { display: flex; align-items: center; gap: 12px; min-width: 0; }
.dsa-launcher-mark {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 40px; height: 40px; border-radius: 13px;
  background: var(--dsw-alias-label-primary);
  color: var(--dsw-alias-label-primary-foreground, #fff);
}
.dsa-launcher-heading-text { min-width: 0; }
.dsa-launcher-title {
  margin: 0; font-size: 20px; line-height: 27px; font-weight: 650; letter-spacing: -.01em;
  color: var(--dsw-alias-label-primary);
}
.dsa-launcher-desc {
  margin: 1px 0 0; max-width: 390px; font-size: 12.5px; line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.dsa-head-actions { flex: none; display: flex; align-items: center; gap: 8px; min-width: 0; }
.dsa-icon-btn {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; padding: 0; border: 0; border-radius: var(--dsw-radius-md);
  background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}
.dsa-icon-btn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }

.dsa-search { position: relative; display: flex; align-items: center; width: 212px; max-width: 100%; }
.dsa-search-icon { position: absolute; left: 10px; display: inline-flex; pointer-events: none; color: var(--dsw-alias-label-tertiary); }
.dsa-search-input {
  width: 100%; height: 36px; padding: 0 30px 0 32px;
  border: .5px solid transparent; border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 13px; line-height: 20px; outline: none;
  transition: background-color 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
}
.dsa-search-input::placeholder { color: var(--dsw-alias-label-tertiary); }
.dsa-search-input::-webkit-search-cancel-button, .dsa-search-input::-webkit-search-decoration { -webkit-appearance: none; appearance: none; }
.dsa-search-input:hover { background: var(--dsw-alias-interactive-bg-active, var(--dsw-alias-interactive-bg-hover)); }
.dsa-search-input:focus { background: var(--dsw-alias-bg-layer-1); border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent); }
.dsa-search-clear {
  position: absolute; right: 4px; display: inline-flex; align-items: center; justify-content: center;
  width: 26px; height: 26px; padding: 0; border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-tertiary); cursor: pointer;
}
.dsa-search-clear:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }

.dsa-launcher-body {
  flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--dsw-alias-scrollbar-bg-l2, var(--dsw-alias-border-l2)) transparent;
}

/* ── Launch view: category pills and app-style tiles ───────── */
.dsa-browse-pane { padding-bottom: 8px; }
.dsa-filter-row {
  display: flex; align-items: center; flex-wrap: wrap; gap: 4px;
  padding: 2px 24px 10px;
}
.dsa-filter-pill {
  display: inline-flex; align-items: center; gap: 6px;
  height: 30px; max-width: 180px; padding: 0 12px; border: 0; border-radius: 999px;
  background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 12.5px; line-height: 18px; font-weight: 500;
  white-space: nowrap; cursor: pointer;
  transition: color 120ms ease, background-color 120ms ease;
}
.dsa-filter-pill > span:first-child { overflow: hidden; text-overflow: ellipsis; }
.dsa-filter-pill:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dsa-filter-pill[aria-pressed='true'] {
  background: var(--dsw-alias-interactive-bg-active, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-label-primary); font-weight: 600;
}
.dsa-filter-count { color: inherit; opacity: .62; font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; }

.dsa-tile-grid { display: grid; align-items: stretch; }
.dsa-tile-grid-browse {
  grid-template-columns: repeat(auto-fill, minmax(122px, 1fr));
  gap: 6px; padding: 4px 16px 12px;
}
.dsa-launch-tile {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 9px;
  min-width: 0; min-height: 106px; padding: 15px 10px 12px;
  border: .5px solid transparent; border-radius: var(--dsw-radius-lg, 16px);
  background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; text-align: center; cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, transform 120ms ease;
}
.dsa-launch-tile:hover { background: var(--dsw-alias-interactive-bg-hover); transform: translateY(-1px); }
.dsa-launch-tile:active { transform: translateY(0); }
.dsa-launch-tile[data-active='true'] {
  background: color-mix(in srgb, var(--dsw-alias-interactive-bg-hover) 72%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 46%, transparent);
}
.dsa-launch-tile-icon {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 46px; height: 46px; border-radius: 14px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  transition: background-color 120ms ease, transform 120ms ease;
}
.dsa-launch-tile:hover .dsa-launch-tile-icon {
  background: var(--dsw-alias-interactive-bg-active, var(--dsw-alias-interactive-bg-hover));
  transform: scale(1.035);
}
.dsa-launch-tile-name {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
  max-width: 100%; min-width: 0; font-size: 12.5px; line-height: 17px; font-weight: 500;
  overflow-wrap: anywhere;
}
.dsa-launch-tile-pin { position: absolute; top: 9px; right: 9px; display: inline-flex; color: var(--dsw-alias-label-tertiary); }

/* ── Organize view ─────────────────────────────────────────── */
.dsa-organize-pane { padding-bottom: 4px; }
.dsa-group-section {
  position: sticky; top: 0; z-index: 2;
  padding: 2px 24px 10px; margin-bottom: 4px;
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #fff));
}
.dsa-group-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.dsa-group-heading { min-width: 0; }
.dsa-group-title { margin: 0; font-size: 13px; line-height: 20px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.dsa-group-hint { margin: 2px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.dsa-new-tab-btn { flex: none; }
.dsa-group-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; min-width: 0; }
.dsa-group-all {
  display: inline-flex; align-items: center; gap: 6px;
  height: 38px; padding: 0 12px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md);
  background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 13px; line-height: 20px; font-weight: 500; white-space: nowrap; cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
}
.dsa-group-all:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dsa-group-all[aria-pressed='true'] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1)));
  color: var(--dsw-alias-label-primary);
  box-shadow: inset 0 0 0 .5px var(--dsw-alias-brand-primary);
}
.dsa-group-card {
  position: relative; display: inline-flex; align-items: center; max-width: 100%; height: 38px;
  border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1));
  transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease, transform 140ms ease;
}
.dsa-group-card[data-active='true'] {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1)));
  box-shadow: inset 0 0 0 .5px var(--dsw-alias-brand-primary);
}
.dsa-group-card[data-drop='true'] {
  border-color: var(--dsw-alias-brand-primary); border-style: dashed;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, var(--dsw-alias-bg-layer-1));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);
}
.dsa-group-drop-label {
  position: absolute; inset: 0; z-index: 1;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: inherit;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1)));
  color: var(--dsw-alias-brand-primary);
  font-size: 13px; line-height: 20px; font-weight: 500; white-space: nowrap;
  pointer-events: none; opacity: 0; visibility: hidden;
}
.dsa-group-card[data-drop='true'] .dsa-group-drop-label { opacity: 1; visibility: visible; }
.dsa-group-main {
  display: inline-flex; align-items: center; gap: 6px; height: 100%; min-width: 0;
  padding: 0 5px 0 3px; border: 0; border-radius: var(--dsw-radius-md);
  background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 13px; line-height: 20px; font-weight: 500; white-space: nowrap; cursor: pointer;
}
.dsa-group-card[data-active='true'] .dsa-group-main { color: var(--dsw-alias-label-primary); font-weight: 600; }
.dsa-group-card[data-drop='true'] .dsa-group-main { color: var(--dsw-alias-brand-primary); }
.dsa-group-name { overflow: hidden; text-overflow: ellipsis; max-width: 150px; }
.dsa-group-count {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  min-width: 19px; height: 19px; padding: 0 5px; border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary);
  font-size: 11px; line-height: 16px; font-weight: 500; font-variant-numeric: tabular-nums;
}
.dsa-group-card[data-active='true'] .dsa-group-count,
.dsa-group-all[aria-pressed='true'] .dsa-group-count { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); color: var(--dsw-alias-label-primary); }
.dsa-group-tools { display: inline-flex; align-items: center; gap: 1px; padding-right: 4px; }
.dsa-tip-wrap { display: inline-flex; }
.dsa-group-tool {
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 30px; padding: 0; border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}
.dsa-group-tool:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dsa-group-tool[data-danger='true']:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover-danger); color: var(--dsw-alias-state-error-primary); }
.dsa-group-tool:disabled { opacity: .32; cursor: not-allowed; }
.dsa-group-grip {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  width: 16px; height: 30px; padding: 0; border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-tertiary); cursor: grab;
  transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
}
.dsa-group-grip:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dsa-group-grip:active:not(:disabled) { cursor: grabbing; }
.dsa-group-grip:disabled { opacity: .3; cursor: default; }
.dsa-group-card[data-tab-dragging='true'] { opacity: .45; }
.dsa-group-card[data-tab-drop='before']::before,
.dsa-group-card[data-tab-drop='after']::after {
  content: ''; position: absolute; top: 4px; bottom: 4px; width: 2px; border-radius: 2px;
  background: var(--dsw-alias-brand-primary); pointer-events: none;
}
.dsa-group-card[data-tab-drop='before']::before { left: -5px; }
.dsa-group-card[data-tab-drop='after']::after { right: -5px; }

.dsa-category-editor {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  margin-top: 10px; padding: 10px 12px; border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-interactive-bg-hover);
}
.dsa-editor-label { font-size: 12.5px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-primary); white-space: nowrap; }
.dsa-input {
  flex: 1 1 160px; min-width: 0; max-width: 280px; height: 32px; padding: 0 10px;
  border: .5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 13px; line-height: 20px; outline: none;
}
.dsa-input::placeholder { color: var(--dsw-alias-label-tertiary); }
.dsa-input:focus { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent); }
.dsa-input[aria-invalid='true'] { border-color: var(--dsw-alias-state-error-primary); }
.dsa-editor-error { flex-basis: 100%; margin: 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dsa-editor-actions { display: flex; align-items: center; gap: 6px; margin-left: auto; }
.dsa-delete-confirm {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  margin-top: 10px; padding: 10px 12px; border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-interactive-bg-hover-danger);
  color: var(--dsw-alias-label-primary); font-size: 12.5px; line-height: 18px;
}
.dsa-delete-confirm > svg { flex: none; color: var(--dsw-alias-state-error-primary); }
.dsa-delete-confirm-text { flex: 1 1 240px; min-width: 0; }
.dsa-delete-confirm-actions { display: flex; align-items: center; gap: 6px; margin-left: auto; }

.dsa-list-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 4px 14px; padding: 4px 24px 9px; }
.dsa-list-title { display: flex; align-items: center; gap: 6px; min-width: 0; margin: 0; font-size: 13px; line-height: 20px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.dsa-list-title-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsa-list-count { color: var(--dsw-alias-label-tertiary); font-weight: 500; font-variant-numeric: tabular-nums; }
.dsa-drag-hint { display: flex; align-items: flex-start; gap: 6px; margin: 0; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
.dsa-drag-hint > svg { flex: none; margin-top: 2px; }

.dsa-tile-grid-organize {
  grid-template-columns: repeat(auto-fill, minmax(208px, 1fr));
  gap: 10px; padding: 2px 20px 16px 24px;
}
.dsa-manage-tile {
  position: relative; display: flex; flex-direction: column; gap: 10px;
  min-width: 0; min-height: 106px; padding: 12px 12px 11px 7px;
  border: .5px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-lg, 16px);
  background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-primary); cursor: grab;
  transition: background-color 120ms ease, border-color 120ms ease, box-shadow 140ms ease, opacity 120ms ease;
}
.dsa-manage-tile:hover { background: var(--dsw-alias-card-fill-hover, var(--dsw-alias-bg-layer-1)); border-color: var(--dsw-alias-border-l2); }
.dsa-manage-tile:focus-within { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, var(--dsw-alias-border-l2)); }
.dsa-manage-tile[data-dragging='true'] { opacity: .42; cursor: grabbing; }
.dsa-manage-tile[data-pinned='true'] {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 4%, var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1)));
}
.dsa-manage-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.dsa-card-grip { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 32px; color: var(--dsw-alias-label-tertiary); opacity: .55; cursor: grab; }
.dsa-manage-tile:hover .dsa-card-grip { opacity: 1; }
.dsa-card-icon {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 36px; height: 36px; border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
}
.dsa-manage-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13.5px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-primary); }
.dsa-manage-controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; padding-left: 16px; }
.dsa-select-wrap { position: relative; display: inline-flex; align-items: center; flex: 0 1 116px; min-width: 0; max-width: 116px; }
.dsa-select {
  appearance: none; -webkit-appearance: none;
  width: 100%; min-width: 0; height: 28px; padding: 0 23px 0 8px;
  border: 0; border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 12px; line-height: 18px; font-weight: 500;
  text-overflow: ellipsis; cursor: pointer; outline: none;
  transition: background-color 120ms ease, color 120ms ease;
}
.dsa-select:hover { background: var(--dsw-alias-interactive-bg-active, var(--dsw-alias-interactive-bg-hover)); color: var(--dsw-alias-label-primary); }
.dsa-select option { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.dsa-select-chevron { position: absolute; right: 7px; display: inline-flex; pointer-events: none; color: var(--dsw-alias-label-tertiary); }
.dsa-pin-toggle {
  flex: none; display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 2px;
  border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-tertiary);
  font: inherit; font-size: 11.5px; line-height: 18px; font-weight: 500; white-space: nowrap; cursor: pointer;
  transition: color 120ms ease;
}
.dsa-pin-toggle:hover { color: var(--dsw-alias-label-primary); }
.dsa-pin-toggle[aria-checked='true'] { color: var(--dsw-alias-label-primary); }
.dsa-switch-track {
  position: relative; display: inline-flex; align-items: center; flex: none;
  width: 36px; height: 20px; padding: 2px; border-radius: 999px;
  background: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  transition: background-color 120ms ease;
}
.dsa-pin-toggle[aria-checked='true'] .dsa-switch-track { background: var(--dsw-alias-brand-primary); }
.dsa-switch-thumb {
  display: block; width: 16px; height: 16px; border-radius: 50%;
  background: var(--dsw-alias-switch-thumb, var(--dsw-alias-label-primary-foreground, #fff));
  transition: transform 120ms ease, background-color 120ms ease;
}
.dsa-pin-toggle[aria-checked='true'] .dsa-switch-thumb { transform: translateX(16px); background: var(--dsw-alias-label-primary-foreground, #fff); }

.dsa-fallback-glyph {
  display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px;
  border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-interactive-bg-active, var(--dsw-alias-interactive-bg-hover));
  font-size: 12px; font-weight: 600; line-height: 1;
}
.dsa-launch-tile-icon .dsa-fallback-glyph { width: 24px; height: 24px; background: transparent; font-size: 14px; }
.dsa-card-icon .dsa-fallback-glyph { background: transparent; }

.dsa-list-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
  min-height: 196px; margin: 2px 24px 12px; padding: 24px;
  border: .5px dashed var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg, 16px);
  color: var(--dsw-alias-label-tertiary); font-size: 13px; line-height: 20px; text-align: center;
}
.dsa-list-empty-icon { display: inline-flex; margin-bottom: 4px; opacity: .7; }
.dsa-list-empty strong { color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 20px; font-weight: 500; }
.dsa-list-empty .dsa-btn { margin-top: 8px; }

/* ── Shared buttons ─────────────────────────────────────────── */
.dsa-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  height: 32px; padding: 0 12px; border: 0; border-radius: var(--dsw-radius-sm);
  background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 13px; line-height: 20px; font-weight: 500;
  white-space: nowrap; cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
}
.dsa-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dsa-btn:disabled { opacity: .4; cursor: not-allowed; }
.dsa-btn[data-size='md'] { height: 36px; padding: 0 14px; border-radius: var(--dsw-radius-md); font-size: 14px; line-height: 22px; }
.dsa-btn[data-variant='primary'] { background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary)); color: var(--dsw-alias-label-primary-foreground, #fff); }
.dsa-btn[data-variant='primary']:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-brand-primary)); }
.dsa-btn[data-variant='outline'] { box-shadow: inset 0 0 0 var(--dsh-hairline-width, .5px) var(--dsw-alias-border-l3); }
.dsa-btn[data-variant='ghost'] { padding: 0 8px; color: var(--dsw-alias-label-secondary); }
.dsa-btn[data-variant='ghost']:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
.dsa-btn[data-variant='danger'] { color: var(--dsw-alias-state-error-primary); }
.dsa-btn[data-variant='danger']:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover-danger); }
.dsa-btn[data-size='sm'] { height: 28px; padding: 0 10px; font-size: 12px; line-height: 18px; }

.dsa-group-main:focus-visible, .dsa-group-all:focus-visible, .dsa-group-tool:focus-visible, .dsa-filter-pill:focus-visible,
.dsa-group-grip:focus-visible,
.dsa-launch-tile:focus-visible, .dsa-pin-toggle:focus-visible, .dsa-select:focus-visible, .dsa-search-clear:focus-visible,
.dsa-icon-btn:focus-visible, .dsa-btn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dsa-input:focus-visible, .dsa-search-input:focus-visible { outline: none; }

/* ── Footer, save state, reset confirmation, toast ──────────── */
.dsa-launcher-footer {
  flex: none; display: flex; align-items: center; justify-content: space-between; gap: 16px;
  padding: 14px 24px 18px; border-top: .5px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #fff));
}
.dsa-footer-info { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dsa-summary { margin: 0; font-size: 12.5px; line-height: 18px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.dsa-save-row { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; min-height: 20px; font-size: 11.5px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
.dsa-save-row[data-status='error'] { color: var(--dsw-alias-state-error-primary); }
.dsa-save-row[data-status='saved'] .dsa-save-icon, .dsa-save-row[data-status='local'] .dsa-save-icon { color: var(--dsw-alias-state-success-primary); }
.dsa-save-icon { display: inline-flex; align-items: center; }
.dsa-retry-btn { height: 22px; padding: 0 7px; font-size: 11.5px; border-radius: var(--dsw-radius-xs); text-decoration: underline; text-underline-offset: 2px; }
.dsa-footer-actions { flex: none; display: flex; align-items: center; gap: 8px; }
.dsa-organize-btn, .dsa-create-plugin-btn { background: var(--dsw-alias-card-fill, transparent); }
.dsa-confirm-bar {
  flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  padding: 10px 24px; border-top: .5px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary); font-size: 12.5px; line-height: 18px;
}
.dsa-confirm-bar > svg { flex: none; color: var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-secondary)); }
.dsa-confirm-text { flex: 1 1 240px; min-width: 0; }
.dsa-confirm-actions { display: flex; align-items: center; gap: 6px; margin-left: auto; }
.dsa-toast {
  position: absolute; left: 50%; bottom: 84px; z-index: 3; transform: translateX(-50%);
  max-width: calc(100% - 48px); padding: 8px 14px; border-radius: 999px;
  background: var(--dsw-alias-toast-bg, var(--dsw-alias-label-primary));
  color: var(--dsw-alias-toast-label, var(--dsw-alias-label-primary-foreground, #fff));
  box-shadow: var(--dsw-elevation-panel);
  font-size: 12.5px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  pointer-events: none; animation: dsa-toast-in 160ms ease-out;
}
.dsa-spinner {
  display: inline-block; width: 12px; height: 12px; border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l3); border-top-color: var(--dsw-alias-brand-primary);
  animation: dsa-spin 700ms linear infinite;
}
.dsa-sr-only {
  position: absolute !important; width: 1px !important; height: 1px !important;
  padding: 0 !important; margin: -1px !important; overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important; white-space: nowrap !important; border: 0 !important;
}

@keyframes dsa-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes dsa-launcher-in { from { opacity: 0; transform: translateY(12px) scale(.985); } to { opacity: 1; transform: none; } }
@keyframes dsa-toast-in { from { opacity: 0; transform: translate(-50%, 4px); } to { opacity: 1; transform: translate(-50%, 0); } }
@keyframes dsa-spin { to { transform: rotate(360deg); } }

@media (max-width: 680px) {
  .dsa-launcher {
    width: calc(100vw - 24px); margin-left: 12px; margin-bottom: 12px;
    max-height: calc(100vh - 24px); border-radius: var(--dsw-radius-xl, 20px);
  }
  .dsa-launcher[data-mode='organize'] { height: calc(100vh - 24px); }
  .dsa-launcher-head { padding: 18px 18px 12px; flex-wrap: wrap; gap: 12px; }
  .dsa-head-actions { flex: 1 1 100%; gap: 6px; }
  .dsa-search { flex: 1 1 auto; width: auto; }
  .dsa-filter-row { padding: 2px 18px 8px; }
  .dsa-tile-grid-browse { grid-template-columns: repeat(auto-fill, minmax(108px, 1fr)); padding: 4px 10px 12px; }
  .dsa-group-section { padding: 2px 18px 10px; }
  .dsa-list-head { padding: 4px 18px 9px; }
  .dsa-tile-grid-organize { padding: 2px 14px 14px 18px; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); }
  .dsa-list-empty { margin: 2px 18px 12px; }
  .dsa-launcher-footer { padding: 12px 18px 16px; flex-wrap: wrap; gap: 10px; }
  .dsa-confirm-bar { padding: 10px 18px; }
  .dsa-toast { bottom: 98px; }
}
@media (max-width: 470px) {
  .dsa-launcher-title { font-size: 18px; line-height: 25px; }
  .dsa-launcher-mark { width: 36px; height: 36px; border-radius: 12px; }
  .dsa-launcher-footer { align-items: stretch; flex-direction: column; }
  .dsa-footer-actions { justify-content: flex-end; }
  .dsa-group-head { flex-wrap: wrap; }
  .dsa-group-head .dsa-new-tab-btn { width: 100%; }
  .dsa-tile-grid-organize { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .dsa-launcher-mask, .dsa-launcher, .dsa-toast, .dsa-spinner { animation: none; }
  .dsa-tab, .dsa-tabs-pager, .dsa-row, .dsa-row-pin, .dsa-launch-tile, .dsa-launch-tile-icon, .dsa-group-card, .dsa-group-all, .dsa-group-tool,
  .dsa-group-grip,
  .dsa-filter-pill, .dsa-manage-tile, .dsa-card-grip, .dsa-switch-track, .dsa-switch-thumb, .dsa-pin-toggle, .dsa-icon-btn, .dsa-btn, .dsa-search-input { transition: none; }
}
`;
