import Schema from '@deepseek-ai/schemastery';
import { STATE_ROUTE, createStateHandlers, findOwnEntry } from './src/host/state.js';

/**
 * Host-side configuration. `layout` is the normalized JSON layout shown in the
 * sidebar; the root `.volatile()` marker lets configEditor.update replace it
 * in place without restarting the plugin or its open Client UI.
 */
export const Config = Schema.object({
  layout: Schema.string().default(''),
}).volatile();

export const inject = [];

/**
 * Register GET/POST `/api/dsh-appbar/state` on DSH's authenticated
 * connection.fetch surface. The browser Client half only talks to this route;
 * the Host owns validation and persistence through DSH's configEditor.
 */
export function apply(ctx, config) {
  const getConfig = () => config;
  const getEditor = () => {
    try { return typeof ctx.get === 'function' ? ctx.get('configEditor') : undefined; } catch { return undefined; }
  };
  const getEntry = editor => findOwnEntry(ctx, editor);
  const handlers = createStateHandlers({ getConfig, getEditor, getEntry });

  const registerRoutes = (scope) => {
    const connection = (typeof scope.get === 'function' ? scope.get('connection') : undefined)
      ?? scope.connection;
    if (!connection || !connection.fetch || typeof connection.fetch.register !== 'function') return;
    const register = () => connection.fetch.register({
      path: STATE_ROUTE,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: handlers.route,
    });
    if (typeof scope.effect === 'function') {
      scope.effect(register, 'dsh-appbar: state route');
    } else {
      void register();
    }
  };

  if (typeof ctx.inject === 'function') {
    ctx.inject(['connection'], scope => registerRoutes(scope));
  } else {
    registerRoutes(ctx);
  }
}
