import { useState } from "react";
import { Chip } from "../components/Bits.jsx";
import { visible } from "../safeText";
import Result from "./Result.jsx";
import { RunError, Select, Switch } from "./fields.jsx";
import useRunner from "./useRunner.js";

// Target 5: device and process context joins the decision. The same request, with and without it.
export default function Edr({ lab }) {
  const fx = lab.targets.fixtures.edr;
  const { go, error, pending } = useRunner(lab, "edr");
  const [device, setDevice] = useState("dev-0102.example");
  const [process, setProcess] = useState("agent-runtime-signed");
  const [useContext, setUseContext] = useState(true);
  return (
    <div className="scenario" data-testid="scenario-edr">
      <div className="form-row">
        <Select label="Device (invented)" value={device} onChange={setDevice} options={fx.devices.map((d) => d.id)} testId="edr-device" />
        <Select label="Process making the call" value={process} onChange={setProcess} options={fx.processes.map((p) => ({ value: p.id, label: p.label }))} testId="edr-process" />
      </div>
      <Switch label="Join device and process context to the decision" checked={useContext} onChange={setUseContext} testId="edr-context" />
      <div className="btn-row"><button type="button" className="primary" disabled={pending} onClick={() => go({ device, process, useContext }, { primary: true })} data-testid="run-edr">Decide</button></div>
      <RunError error={error} testId="edr-error" />
      <Result result={lab.results.edr} id="edr" />
      <div className="scroll" tabIndex={0} role="region" aria-label="Table, scrolls sideways"><table className="tbl" data-testid="edr-devices"><caption>The invented device feed</caption>
        <thead><tr><th>Device</th><th>Managed</th><th>EDR state</th><th>Owner</th></tr></thead>
        <tbody>{fx.devices.map((d) => <tr key={d.id}><td className="mono">{visible(d.id)}</td><td>{d.managed ? "yes" : "no"}</td><td><Chip tone={d.edr === "healthy" ? "ok" : d.edr === "degraded" ? "wait" : "deny"}>{visible(d.edr)}</Chip></td><td>{visible(d.owner)}</td></tr>)}</tbody>
      </table></div>
      <h3 className="panel__sub">Context rules (lab-invented)</h3>
      <ul className="rules" data-testid="edr-rules">{fx.rules.map((r) => <li key={r.id}><span className="mono">{r.id}</span> {visible(r.says)}</li>)}</ul>
    </div>
  );
}
