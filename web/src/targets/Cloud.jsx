import { useState } from "react";
import { Chip } from "../components/Bits.jsx";
import { visible } from "../safeText";
import Result from "./Result.jsx";
import { RunError, Segmented, Select } from "./fields.jsx";
import useRunner from "./useRunner.js";

// Target 4: the same action tried in a baseline view and a target view over twelve invented instances.
export default function Cloud({ lab }) {
  const fx = lab.targets.fixtures.cloud;
  const { go, error, pending } = useRunner(lab, "cloud");
  const [view, setView] = useState("baseline");
  const [instance, setInstance] = useState("c-baggage-eu-01");
  const [action, setAction] = useState("quarantine");
  const groups = Object.entries(fx.providers).map(([p, label]) => ({ label, options: fx.fleet.filter((f) => f.provider === p).map((f) => f.id) }));
  const cfg = fx.views[view];
  return (
    <div className="scenario" data-testid="scenario-cloud">
      <Segmented label="Coverage view" value={view} onChange={setView} testId="cloud-view" options={[{ value: "baseline", label: "Baseline" }, { value: "target", label: "Target" }]} />
      <div className="form-row">
        <Select label="Agent instance" value={instance} onChange={setInstance} groups={groups} testId="cloud-instance" />
        <Select label="Action on the control ladder" value={action} onChange={setAction} options={fx.ladder.map((l) => ({ value: l.action, label: `${l.label} (depth ${l.depth})` }))} testId="cloud-action" />
      </div>
      <div className="btn-row"><button type="button" className="primary" disabled={pending} onClick={() => go({ view, instance, action }, { primary: true })} data-testid="run-cloud">Check this action</button></div>
      <RunError error={error} testId="cloud-error" />
      <Result result={lab.results.cloud} id="cloud" />
      <div className="scroll" tabIndex={0} role="region" aria-label="Table, scrolls sideways"><table className="tbl" data-testid="cloud-inventory"><caption>Inventory in the {view} view (invented providers and instances)</caption>
        <thead><tr><th>Provider</th><th>Control depth</th><th>Seen as</th><th>Instances</th></tr></thead>
        <tbody>{Object.entries(fx.providers).map(([p, label]) => {
          const c = cfg[p]; const members = fx.fleet.filter((f) => f.provider === p);
          return <tr key={p}><td>{visible(label)}</td><td>{c.depth} of {fx.ladder.length}</td><td><Chip tone={c.granularity === "instance" ? "ok" : "wait"}>{c.granularity === "instance" ? "each instance" : "a count only"}</Chip></td>
            <td>{c.granularity === "instance" ? members.map((m) => <span key={m.id} className="mono inst">{visible(m.id)} ({m.risk})</span>) : `${members.length} agents, not itemised`}</td></tr>;
        })}</tbody>
      </table></div>
    </div>
  );
}
