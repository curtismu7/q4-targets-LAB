import { useState } from "react";
import { Chip } from "../components/Bits.jsx";
import { visible } from "../safeText";
import Result from "./Result.jsx";
import { RunError, Select, Switch } from "./fields.jsx";
import useRunner from "./useRunner.js";

const PRESETS = [
  { id: "agree", label: "Both permit", req: { agent: "booking-agent", tool: "read-itinerary", dataClass: "internal", region: "us" } },
  { id: "disagree", label: "Native denies, OPA-style permits", req: { agent: "support-agent", tool: "refund-ticket", dataClass: "restricted", region: "us" } },
  { id: "reverse", label: "Native permits, OPA-style denies", req: { agent: "ops-agent", tool: "export-passenger-list", dataClass: "internal", region: "eu" } },
  { id: "both-deny", label: "Both deny", req: { agent: "ops-agent", tool: "export-passenger-list", dataClass: "restricted", region: "eu" } },
];
const DEFAULT = PRESETS[1].req;

function RuleList({ title, rules, testId }) {
  return (
    <div data-testid={testId}>
      <h3 className="panel__sub">{title}</h3>
      <ul className="rules">{rules.map((r) => <li key={r.id}><Chip tone={r.effect === "permit" ? "ok" : "deny"}>{r.effect}</Chip> <span className="mono">{r.id}</span> {visible(r.says)}</li>)}</ul>
    </div>
  );
}

// Target 3: the same request decided by two engines, and one stated rule for a disagreement.
export default function Opa({ lab }) {
  const fx = lab.targets.fixtures.opa;
  const { go, error, pending } = useRunner(lab, "opa");
  const [req, setReq] = useState(DEFAULT);
  const [opaUp, setOpaUp] = useState(true);
  const set = (k) => (v) => setReq((r) => ({ ...r, [k]: v }));
  const r = lab.results.opa;
  const eng = r && r.engines;
  return (
    <div className="scenario" data-testid="scenario-opa">
      <div className="btn-row" role="group" aria-label="Presets">
        {PRESETS.map((p) => <button key={p.id} type="button" onClick={() => setReq(p.req)} data-testid={`opa-preset-${p.id}`}>{p.label}</button>)}
      </div>
      <div className="form-row">
        <Select label="Agent" value={req.agent} onChange={set("agent")} options={fx.agents} testId="opa-agent" />
        <Select label="Tool" value={req.tool} onChange={set("tool")} options={fx.tools} testId="opa-tool" />
        <Select label="Data class" value={req.dataClass} onChange={set("dataClass")} options={fx.dataClasses} testId="opa-class" />
        <Select label="Region" value={req.region} onChange={set("region")} options={fx.regions} testId="opa-region" />
      </div>
      <Switch label="The OPA-style engine is reachable" checked={opaUp} onChange={setOpaUp} testId="opa-up" />
      <div className="btn-row"><button type="button" className="primary" disabled={pending} onClick={() => go({ ...req, opaUp }, { primary: true })} data-testid="run-opa">Decide with both engines</button></div>
      <RunError error={error} testId="opa-error" />
      {eng && (
        <div className="scroll" tabIndex={0} role="region" aria-label="Table, scrolls sideways"><table className="tbl" data-testid="opa-compare"><caption>The same request, two engines, one combining rule</caption>
          <thead><tr><th>Engine</th><th>Decision</th><th>Rules that matched</th><th>Why</th></tr></thead>
          <tbody>
            <tr><td>Native policy (lab rule list)</td><td><Chip tone={eng.native.decision === "permit" ? "ok" : "deny"}>{eng.native.decision}</Chip></td><td className="mono">{eng.native.matched.join(", ") || "none"}</td><td>{visible(eng.native.reason)}</td></tr>
            <tr><td>OPA-style engine (lab rule list, not Rego)</td><td><Chip tone={eng.opa.decision === "permit" ? "ok" : "deny"}>{eng.opa.decision === "unreachable" ? "unreachable" : eng.opa.decision}</Chip></td><td className="mono">{eng.opa.matched.join(", ") || "none"}</td><td>{visible(eng.opa.reason)}</td></tr>
            <tr><th scope="row">Final: deny wins (the lab's own rule)</th><td><Chip tone={r.final === "permit" ? "ok" : "deny"}>{r.final}</Chip></td><td colSpan="2">{r.agree ? "The engines agree." : "The engines disagree, or one could not be reached."}</td></tr>
          </tbody></table></div>
      )}
      <Result result={r} id="opa" />
      <div className="cols">
        <RuleList title="Native rule list (lab-invented)" rules={fx.rules.native} testId="opa-native-rules" />
        <RuleList title="OPA-style rule list (lab-invented, not Rego)" rules={fx.rules.opa} testId="opa-opa-rules" />
      </div>
    </div>
  );
}
