/**
 * Read live plugin launcher metadata from the sidebar.panellist slot.
 * DSH's sidebar owns the slot; we only project its current winners into
 * `{ id, label, order }` rows and follow slot + locale changes.
 */

export function resolvePanelLabel(label, fallback) {
  try {
    const value = typeof label === 'function' ? label() : label;
    if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  } catch {
    // A broken label thunk from another plugin must not crash this navigation.
  }
  return fallback;
}

export function readPanels(slots) {
  if (!slots) return [];
  let entries = [];
  try {
    if (typeof slots.entriesOfSlot === 'function') entries = slots.entriesOfSlot('sidebar.panellist') ?? [];
    else if (typeof slots.entries === 'function') entries = slots.entries('sidebar.panellist') ?? [];
  } catch {
    entries = [];
  }
  const seen = new Set();
  const rows = [];
  for (const entry of entries) {
    const options = entry?.options ?? {};
    const id = typeof options.id === 'string' ? options.id : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    rows.push({
      id,
      order: Number.isFinite(Number(options.order)) ? Number(options.order) : 0,
      label: resolvePanelLabel(options.label, id),
    });
  }
  rows.sort((a, b) => a.order - b.order);
  return rows;
}

/** Bind a live source for the current DSH client context. */
export function createPanelSource(ctx) {
  const read = () => readPanels(ctx?.slots);
  const subscribe = (listener) => {
    const disposers = [];
    const onChange = () => {
      try { listener(); } catch { /* one UI listener cannot break the slot feed */ }
    };
    try {
      if (typeof ctx?.slots?.subscribe === 'function') {
        disposers.push(ctx.slots.subscribe('sidebar.panellist', onChange));
      }
    } catch { /* slot service unavailable */ }
    try {
      if (typeof ctx?.locale?.subscribe === 'function') {
        disposers.push(ctx.locale.subscribe(onChange));
      }
    } catch { /* locale service unavailable */ }
    return () => {
      for (const dispose of disposers) {
        try { if (typeof dispose === 'function') dispose(); } catch { /* already disposed */ }
      }
    };
  };
  return { read, subscribe };
}
