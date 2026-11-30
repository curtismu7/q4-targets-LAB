// One viewer action announces one run (final UI standard 3.16): a setup write is a step, not a run. The Story host listens for these two events.
export const RUN_START = "q4t:run-start";
export const RUN_END = "q4t:run-end";
export const OPEN_CARD = "q4t:open-card";
export async function announce(fn) {
  window.dispatchEvent(new CustomEvent(RUN_START));
  let ok = true;
  try { const r = await fn(); if (r && r.ok === false) ok = false; return r; } catch (e) { ok = false; throw e; } finally { window.dispatchEvent(new CustomEvent(RUN_END, { detail: { ok } })); }
}
