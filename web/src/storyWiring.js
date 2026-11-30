// Story wiring: the lab's own glue between the shared Story engine (web/src/story/, vendored) and this page. It turns the script (storyScript.js) into engine
// steps and gives the engine a `host` that reads and drives the page. It never edits the page's own markup; it clicks the page's own buttons with script-made
// events (isTrusted is false, so Play for me is not mistaken for the viewer's own input).
//
// The page announces runs with q4t:run-start and q4t:run-end ({ ok }) from the card's one main button (targets/announce.js): one viewer action is one run, a setup
// write is not. ok is false only when the request itself failed; a refusal is a result, so it is a run that ended ok. This lab has no Real mode: mode is always 'mock'.

import { STEPS } from './storyScript.js';
import { OPEN_CARD, RUN_END, RUN_START } from './targets/announce.js';

export function createHost({ win = window, doc = document, mode = () => 'mock' } = {}) {
  const runs = { starts: 0, ends: 0, lastOk: true };
  const waiters = new Set();   // each is (ok, reason) => void
  const timers = new Set();
  const watchers = new Set();  // onRun subscribers: told when a run starts or ends, so the bar can say whose turn it is
  const onStart = () => { runs.starts += 1; watchers.forEach((f) => f()); };
  const onEnd = (e) => {
    runs.ends += 1; runs.lastOk = e.detail ? e.detail.ok !== false : true;
    for (const w of [...waiters]) w(runs.lastOk);
    watchers.forEach((f) => f());
  };
  // A Reset clears the page: a step waiting for a run is told so (and the run's own end, which follows, finds nobody waiting).
  const onReset = () => { for (const w of [...waiters]) w(false, 'The page was reset. Press Next to carry on, or Exit.'); };
  win.addEventListener(RUN_START, onStart);
  win.addEventListener(RUN_END, onEnd);
  win.addEventListener('q4t:reset', onReset);

  const q = (sel) => doc.querySelector(sel);
  const click = (el) => { if (!el || el.disabled) throw new Error('the button is not available'); el.click(); };
  const frames = (n) => new Promise((resolve) => { const step = () => { if (n <= 0) resolve(); else { n -= 1; (win.requestAnimationFrame || ((f) => setTimeout(f, 16)))(step); } }; step(); });

  return {
    mode,
    query: q,
    mark: () => ({ starts: runs.starts, ends: runs.ends }),
    runStarted: (m) => runs.starts > m.starts,
    runInFlight: () => runs.starts > runs.ends,
    onRun: (cb) => { watchers.add(cb); return () => watchers.delete(cb); },
    waitForRun(m, timeoutMs) {
      return new Promise((resolve) => {
        const finish = (r) => { clearTimeout(t); timers.delete(t); waiters.delete(check); resolve(r); };
        // The run's end fires when the fetch resolves, before React draws: settle a moment so the target the next bubble points at is on the page.
        const done = (ok, reason) => { if (ok) setTimeout(() => finish({ ok: true }), 350); else finish({ ok: false, reason: reason || 'The run failed. Press Next to carry on, or Exit.' }); };
        const check = (ok, reason) => { if (reason || runs.ends > m.ends) done(ok, reason); };
        const t = setTimeout(() => finish({ ok: false, reason: 'The run did not finish in time. Press Next to carry on, or Exit.' }), timeoutMs);
        timers.add(t);
        if (runs.ends > m.ends) { done(runs.lastOk); return; }
        waiters.add(check);
      });
    },
    prefill() {},
    // Play for me presses the card's main run button (a prompt step names it); there is no typed question.
    send(step) { click(q((step.prompt && step.prompt.press) || step.target)); },
    // The intro step of a card opens it before the bubble looks for its target.
    async openCard(id) { win.dispatchEvent(new CustomEvent(OPEN_CARD, { detail: { id } })); await frames(3); },
    assetUrl: () => null,   // no screenshot ships; a slide is text-only
    dispose() { win.removeEventListener(RUN_START, onStart); win.removeEventListener(RUN_END, onEnd); win.removeEventListener('q4t:reset', onReset); timers.forEach(clearTimeout); timers.clear(); waiters.clear(); watchers.clear(); },
  };
}

// The verdict word the page shows for a card, read for the {verdict} in the wording. Nothing is invented: a value the page cannot show is left to the engine's "(unavailable)".
export function readVerdict(id, doc = document) {
  const el = doc.querySelector(`[data-testid="verdict-word-${id}"]`);
  const t = el && el.textContent ? el.textContent.trim() : '';
  return t || undefined;
}

/** The script as engine steps. `captions` is /api/story. */
export function buildSteps({ host, doc = document, script = STEPS }) {
  return script.map((s) => {
    const step = { key: s.key, type: s.type, trigger: s.trigger, modes: s.modes, sampleKey: s.sampleKey, prefer: s.prefer, place: s.place, fixedSecs: s.fixedSecs, frameTimeoutMs: s.frameTimeoutMs };
    if (s.type === 'bubble') step.target = s.target;
    if (s.open) step.before = () => host.openCard(s.open);
    if (s.prompt) step.prompt = s.prompt;
    if (s.live) { const id = s.live.verdict; step.live = () => ({ verdict: readVerdict(id, doc) }); }
    return step;
  });
}
