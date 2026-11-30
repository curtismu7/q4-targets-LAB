import { useCallback, useEffect, useRef, useState } from "react";
import { getInfo, getObservability, getState, getStories, getTargets, postReset, postTarget, setMode } from "../api";

const say = (r, what) => r.body?.message || `${what} failed (HTTP ${r.status})`;

/**
 * The lab's one data hook. It holds the info (source, realAvailable, the banner), the seven cards' words, the story and talk track for the picked vertical,
 * the last result of each target (so a visitor can leave the Targets page and come back to it), the state of the two stateful targets and the record the last
 * run left behind. `switchMode` is the rule 19 toggle: POST /api/mode with exactly { source }, then every piece of data is loaded again. `epoch` goes up on a
 * Reset, a mode switch or a new vertical so a page starts over.
 *
 * The first story load sends NO vertical: the server answers with the configured customer vertical and cast, and the page adopts it.
 */
export default function useLab() {
  const [vertical, setVerticalState] = useState(null);
  const [info, setInfo] = useState(null);
  const [targets, setTargets] = useState(null); // { targets, fixtures }
  const [story, setStory] = useState(null);
  const [error, setError] = useState(null);
  const [modeError, setModeError] = useState(null);
  const [results, setResults] = useState({}); // { [targetId]: last result }
  const [state, setState] = useState(null); // { jit, vault }
  const [obs, setObs] = useState(null);
  const [busy, setBusy] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const seq = useRef(0);
  const gen = useRef(0); // goes up whenever the page starts over (Reset, a new vertical, a mode switch, a forgotten workspace): an older run that answers late is dropped
  const adopted = useRef(-1); // the generation the forgotten-workspace restart created: the run that triggered it keeps its answer
  const stale = (g) => g !== gen.current && !(g + 1 === gen.current && adopted.current === gen.current);

  const load = useCallback(async (v) => {
    const mine = ++seq.current; // a late answer for a vertical or a mode the visitor has left is dropped
    const [i, t, s, st] = await Promise.all([getInfo(), getTargets(), getStories(v || undefined), getState()]);
    if (mine !== seq.current) return;
    const bad = [i, t, s, st].find((r) => !r.ok);
    if (bad) { setError(say(bad, "Loading the lab")); return; }
    setError(null); setInfo(i.body); setTargets(t.body); setStory(s.body); setState(st.body);
    setVerticalState(s.body.vertical);
  }, []);

  useEffect(() => { load(undefined); }, [load]);
  const setVertical = useCallback((v) => { gen.current += 1; setVerticalState(v); setEpoch((n) => n + 1); load(v); }, [load]);

  // Rule 19: the server decides. A 409 (Real not available) is shown as the server worded it; nothing else changes.
  const switchMode = useCallback(async (source) => {
    if (source === info?.source) return { ok: true }; // pressing the mode that is already active changes nothing: no request, no reload
    const r = await setMode(source);
    if (!r.ok) { setModeError(r.body?.message || `The mode did not change (HTTP ${r.status})`); return { ok: false, message: r.body?.message }; }
    gen.current += 1;
    setModeError(null); setResults({}); setObs(null); setEpoch((n) => n + 1);
    await load(vertical);
    return { ok: true };
  }, [load, vertical, info]);

  const refreshObs = useCallback(async () => {
    const r = await getObservability();
    setObs(r.ok ? r.body : { record: { error: r.body?.error || "run_observability_failed", message: r.body?.message || `HTTP ${r.status}` }, streams: [] });
  }, []);

  // A run is data, a refusal included. Only a transport or validation failure (4xx/5xx on the request itself) is returned as { ok: false }.
  const run = useCallback(async (id, body) => {
    setBusy(true);
    const g = gen.current;
    try {
      const r = await postTarget(id, body);
      if (stale(g)) return { ok: true, dropped: true }; // the page started over while this ran
      if (!r.ok) return { ok: false, status: r.status, message: say(r, "The run"), code: r.body?.error };
      setResults((cur) => ({ ...cur, [id]: r.body }));
      if (r.body.state) setState((cur) => ({ ...(cur || {}), [id]: r.body.state }));
      await refreshObs();
      return { ok: true, result: r.body };
    } finally { setBusy(false); }
  }, [refreshObs]);

  const reset = useCallback(async () => {
    gen.current += 1;
    const r = await postReset();
    setResults({}); setObs(null); setEpoch((n) => n + 1);
    await load(vertical);
    return r.ok;
  }, [load, vertical]);

  // The server forgot this tab's workspace and built a fresh one: show defaults again (the page says why).
  const workspaceForgotten = useCallback(() => { gen.current += 1; adopted.current = gen.current; setResults({}); setObs(null); setEpoch((n) => n + 1); load(vertical); }, [load, vertical]);

  return { workspaceForgotten, vertical, setVertical, info, targets, story, source: info?.source || null, error, modeError, results, state, obs, busy, epoch, reload: () => load(vertical), switchMode, run, reset };
}
