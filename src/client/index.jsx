import { AppbarRoot, findPanelNav } from './ui/AppbarRoot.jsx';
import { UI_LOCALES } from './locales.js';
import { createPanelSource } from './panels.js';
import { createPersistence } from './persistence.js';

export const NS = 'dsh-appbar';

/** Browser services needed before the navigation can register. */
export const inject = ['slots', 'layout', 'locale', 'uiWorkspace'];

/**
 * Client entry: publish copy, then take over the sidebar's panel list by
 * contributing to its official footer-action slot and following the live
 * `sidebar.panellist` registrations. The Host half owns persistence.
 */
export function apply(ctx) {
  const t = ctx && ctx.locale && typeof ctx.locale.bind === 'function'
    ? ctx.locale.bind(NS)
    : key => key;

  let localeDispose = null;
  try { localeDispose = ctx.locale.register(NS, UI_LOCALES); } catch { localeDispose = null; }
  if (typeof localeDispose === 'function' && typeof ctx.effect === 'function') {
    ctx.effect(() => localeDispose, 'dsh-appbar: locale');
  }

  const panelSource = createPanelSource(ctx);
  const persistence = createPersistence();
  const selectPanel = (id) => {
    try { ctx.layout.selectPanel(id); } catch { /* layout unavailable during teardown */ }
  };
  const getWorkspace = () => {
    try {
      if (ctx.uiWorkspace && typeof ctx.uiWorkspace.startSession === 'function') return ctx.uiWorkspace;
    } catch { /* optional lookup below */ }
    try {
      if (typeof ctx.get === 'function') {
        const value = ctx.get('uiWorkspace');
        if (value && typeof value.startSession === 'function') return value;
      }
    } catch { /* service unavailable */ }
    return null;
  };
  // Mirrors DSH's built-in “创建你的插件” More-menu action: open a fresh
  // conversation in Creator mode with the sidebar starter prompt.
  const startCreatorPlugin = () => {
    const workspace = getWorkspace();
    if (!workspace) return false;
    try {
      workspace.startSession(undefined, {
        agentPreset: 'cordis',
        prompt: t('createPluginPrompt'),
        whenDraftExists: 'append',
      });
      return true;
    } catch {
      return false;
    }
  };

  const register = () => ctx.slots.register({
    name: 'sidebar.footer.action',
    id: 'dsh-appbar',
    order: 100,
    locale: NS,
    label: () => t('appName'),
    inject: () => ({ panelSource, persistence, selectPanel, startCreatorPlugin }),
  }, AppbarRoot);

  const install = () => ctx.slots.inject('sidebar.footer.action', register);
  if (typeof ctx.effect === 'function') {
    ctx.effect(install, 'dsh-appbar: sidebar navigation');
  } else {
    install();
  }
}

export { AppbarRoot, findPanelNav };
