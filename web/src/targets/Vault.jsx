import { useState } from "react";
import { Chip } from "../components/Bits.jsx";
import { visible } from "../safeText";
import Result from "./Result.jsx";
import { RunError, Select, Switch } from "./fields.jsx";
import useRunner from "./useRunner.js";

// Target 2: a credential fetched at request time and held nowhere. The page shows a short fingerprint, never the value.
export default function Vault({ lab }) {
  const fx = lab.targets.fixtures.vault;
  const state = lab.state?.vault;
  const { go, error, pending } = useRunner(lab, "vault");
  const [backend, setBackend] = useState(fx.backends[0]);
  const up = state ? state.vaultUp : true;
  return (
    <div className="scenario" data-testid="scenario-vault">
      <div className="form-row">
        <Select label="Backend the agent wants to call" value={backend} onChange={setBackend} options={fx.backends} testId="vault-backend" />
        <Switch label="The stand-in vault is reachable" checked={up} onChange={(v) => go({ action: "vault", up: v })} testId="vault-up" />
      </div>
      <div className="btn-row">
        <button type="button" className="primary" disabled={pending} onClick={() => go({ action: "fetch", backend }, { primary: true })} data-testid="run-vault">Fetch and call</button>
      </div>
      <RunError error={error} testId="vault-error" />
      <h3 className="panel__sub">Fetches so far</h3>
      {state?.log?.length ? (
        <div className="scroll" tabIndex={0} role="region" aria-label="Table, scrolls sideways"><table className="tbl" data-testid="vault-log"><caption className="sr-only">Fetches this workspace made from the stand-in vault</caption>
          <thead><tr><th>Fetch</th><th>Backend</th><th>Fingerprint</th><th>Lab time</th><th>Held afterwards</th></tr></thead>
          <tbody>{state.log.map((l) => <tr key={l.n}><td>{l.n}</td><td>{visible(l.backend)}</td><td className="mono">{visible(l.fingerprint)}</td><td>{l.atMs} ms</td><td><Chip tone="ok">none</Chip></td></tr>)}</tbody>
        </table></div>
      ) : <p className="muted" data-testid="vault-no-fetches">No fetch yet. Nothing is held: there is no credential for any backend in this lab.</p>}
      <Result result={lab.results.vault} id="vault" />
    </div>
  );
}
