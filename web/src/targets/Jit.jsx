import { useState } from "react";
import { Chip } from "../components/Bits.jsx";
import { visible } from "../safeText";
import Result from "./Result.jsx";
import { RunError, Select } from "./fields.jsx";
import { announce } from "./announce.js";
import useRunner from "./useRunner.js";

const GRANT = { peer: "fares-agent", capability: "quote-fare" };

// Target 1: the grant timeline is the point: a grant is live until its end, then gone. The lab clock moves only when the viewer moves it.
export default function Jit({ lab }) {
  const fx = lab.targets.fixtures.jit;
  const state = lab.state?.jit;
  const { go, error, pending } = useRunner(lab, "jit");
  const [peer, setPeer] = useState(GRANT.peer);
  const [capability, setCapability] = useState(GRANT.capability);
  const [ttl, setTtl] = useState(60);
  const [secs, setSecs] = useState(45);
  const [log, setLog] = useState([]);
  const caps = fx.peers[peer].capabilities;
  const note = (r) => { if (r?.ok && r.result) setLog((l) => [...l.slice(-11), { word: r.result.word, headline: r.result.headline, verdict: r.result.verdict }]); return r; };
  const act = async (body) => note(await go(body));
  const story = async () => {
    const steps = [
      { action: "grant", ...GRANT, ttlSec: 60 }, { action: "call", ...GRANT }, { action: "advance", ms: 45000 },
      { action: "call", ...GRANT }, { action: "advance", ms: 15000 }, { action: "call", ...GRANT },
    ];
    let last;
    for (const s of steps) { last = note(await go(s)); if (!last?.ok) break; }
    return last;
  };
  const ttlOk = Number.isInteger(Number(ttl)) && ttl >= 1 && ttl <= fx.ttlSec.max;
  const secsOk = Number.isInteger(Number(secs)) && secs >= 0 && secs <= 3600;
  return (
    <div className="scenario" data-testid="scenario-jit">
      <div className="clockbar" data-testid="jit-clock"><strong>Lab clock</strong> <span className="mono">{state?.clockMs ?? 0} ms</span> <span className="muted">(it moves only when you move it)</span></div>
      <div className="form-row">
        <Select label="Peer agent" value={peer} onChange={(v) => { setPeer(v); setCapability(fx.peers[v].capabilities[0]); }} options={Object.keys(fx.peers)} testId="jit-peer" />
        <Select label="Capability on its AgentCard" value={capability} onChange={setCapability} options={caps} testId="jit-capability" />
        <label>Grant length (seconds, 1 to {fx.ttlSec.max})<input type="number" min="1" max={fx.ttlSec.max} step="1" value={ttl} onChange={(e) => setTtl(e.target.value === "" ? "" : Number(e.target.value))} data-testid="jit-ttl" /></label>
      </div>
      <div className="btn-row">
        <button type="button" disabled={pending || !ttlOk} onClick={() => act({ action: "grant", peer, capability, ttlSec: Number(ttl) })} data-testid="jit-grant">Grant</button>
        <button type="button" disabled={pending} onClick={() => act({ action: "call", peer, capability })} data-testid="jit-call">Call it</button>
        <label className="inline">Move the clock by <input type="number" min="0" max="3600" step="1" value={secs} onChange={(e) => setSecs(e.target.value === "" ? "" : Number(e.target.value))} data-testid="jit-secs" aria-label="Seconds to move the lab clock" /> s</label>
        <button type="button" disabled={pending || !secsOk} onClick={() => act({ action: "advance", ms: Number(secs) * 1000 })} data-testid="jit-advance">Move the clock</button>
        <button type="button" className="primary" disabled={pending} onClick={() => announce(story)} data-testid="run-jit">Run the story</button>
      </div>
      <p className="muted">The story: grant fares-agent "quote-fare" for 60 s, call, wait 45 s, call, wait 15 s, call. The last call lands at exactly the end of the grant and is refused.</p>
      <RunError error={error} testId="jit-error" />
      <h3 className="panel__sub">Grants</h3>
      {state?.grants?.length ? (
        <div className="scroll" tabIndex={0} role="region" aria-label="Table, scrolls sideways"><table className="tbl" data-testid="jit-grants"><caption className="sr-only">Grants issued in this workspace</caption>
          <thead><tr><th>Grant</th><th>Peer and capability</th><th>Length</th><th>Issued</th><th>Ends</th><th>Now</th></tr></thead>
          <tbody>{state.grants.map((g) => (
            <tr key={g.id} data-testid={`jit-grant-${g.id}`}><td className="mono">{visible(g.id)}</td><td>{visible(g.peer)} "{visible(g.capability)}"</td><td>{g.ttlSec} s</td><td>{g.issuedAtMs} ms</td><td>{g.expiresAtMs} ms</td>
              <td><Chip tone={g.status === "live" ? "ok" : g.status === "expired" ? "deny" : "neutral"}>{g.status}{g.status === "live" ? `, ${g.remainingMs} ms left` : ""}</Chip></td></tr>))}</tbody>
        </table></div>
      ) : <p className="muted" data-testid="jit-no-grants">No grant yet. A call with no grant is refused.</p>}
      {log.length > 0 && (
        <>
          <h3 className="panel__sub">What you did, in order</h3>
          <ol className="steps" data-testid="jit-log">{log.map((l, i) => <li key={i} className="steps__item"><span className="steps__head"><Chip tone={l.verdict === "allowed" ? "ok" : l.verdict === "refused" ? "deny" : "info"}>{visible(l.word)}</Chip></span><span className="steps__say">{visible(l.headline)}</span></li>)}</ol>
        </>
      )}
      <Result result={lab.results.jit} id="jit" />
    </div>
  );
}
