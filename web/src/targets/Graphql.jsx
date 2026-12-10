import { useState } from "react";
import { visible } from "../safeText";
import Result from "./Result.jsx";
import { RunError } from "./fields.jsx";
import useRunner from "./useRunner.js";

const MAX = 2000;

// Target 6: field-level access, three NARROWING layers (application policy, access-policy rule, agent key). The card edits
// each layer's allowed-root-fields and denied-fields lists. The agent key layer is the lab's assumption (the 1.14.0 console
// wording did not show it). A deny anywhere refuses the WHOLE document, naming the field and the deciding layer.
export default function Graphql({ lab }) {
  const fx = lab.targets.fixtures.graphql;
  const { go, error, pending } = useRunner(lab, "graphql");
  const [doc, setDoc] = useState(fx.samples.query);
  // Three editable layers. The card's starting values match server DEFAULT_LAYERS; each post sends all of them (Reset restores).
  const [appAllow, setAppAllow] = useState(fx.defaultLayers.application.allow.join(", "));
  const [appDeny, setAppDeny] = useState(fx.defaultLayers.application.deny.join(", "));
  const [ruleAllow, setRuleAllow] = useState(fx.defaultLayers.accessRule.allow.join(", "));
  const [ruleDeny, setRuleDeny] = useState(fx.defaultLayers.accessRule.deny.join(", "));
  const [keyId, setKeyId] = useState(fx.defaultLayers.agentKeyId);
  const [keyAllow, setKeyAllow] = useState(fx.defaultLayers.agentKey.allow.join(", "));
  const [keyDeny, setKeyDeny] = useState(fx.defaultLayers.agentKey.deny.join(", "));
  const listFromInput = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
  const chooseKey = (id) => {
    const key = fx.agentKeys.find((k) => k.id === id);
    setKeyId(id);
    setKeyAllow(key.allow.join(", "));
    setKeyDeny(key.deny.join(", "));
  };
  const layers = () => ({
    application: { allow: listFromInput(appAllow), deny: listFromInput(appDeny) },
    accessRule: { allow: listFromInput(ruleAllow), deny: listFromInput(ruleDeny) },
    agentKeyId: keyId,
    agentKey: { allow: listFromInput(keyAllow), deny: listFromInput(keyDeny) },
  });
  const result = lab.results.graphql;
  return (
    <div className="scenario" data-testid="scenario-graphql">
      <p className="muted">Every GraphQL request goes to one endpoint, <span className="mono">POST /graphql</span>. A rule that only sees the endpoint treats a read and a write the same. The 1.14.0 release notes describe <strong>field-level access</strong>: allowed-root-fields, denied-fields, narrowing layers.</p>
      <p className="muted">The three layers below each <strong>narrow</strong> the application policy (a layer can never widen it). A deny anywhere <strong>refuses the whole document</strong>, naming the field and the layer. The <strong>agent key</strong> layer is this lab's assumption (the console wording did not show it).</p>

      <fieldset className="stack">
        <legend className="panel__sub">Application policy</legend>
        <label>Allowed-root-fields (comma-separated, e.g. <span className="mono">query:myBookings</span>; empty = all)
          <input value={appAllow} onChange={(e) => setAppAllow(e.target.value)} spellCheck="false" data-testid="graphql-app-allow" /></label>
        <label>Denied-fields (comma-separated bare names or dotted paths)
          <input value={appDeny} onChange={(e) => setAppDeny(e.target.value)} spellCheck="false" data-testid="graphql-app-deny" /></label>
      </fieldset>
      <fieldset className="stack">
        <legend className="panel__sub">Matched access-policy rule (narrows the application)</legend>
        <label>Allowed-root-fields
          <input value={ruleAllow} onChange={(e) => setRuleAllow(e.target.value)} spellCheck="false" data-testid="graphql-rule-allow" /></label>
        <label>Denied-fields
          <input value={ruleDeny} onChange={(e) => setRuleDeny(e.target.value)} spellCheck="false" data-testid="graphql-rule-deny" /></label>
      </fieldset>
      <fieldset className="stack">
        <legend className="panel__sub">Agent key (this lab's assumption)</legend>
        <label>Key
          <select value={keyId} onChange={(e) => chooseKey(e.target.value)} data-testid="graphql-key">
            {fx.agentKeys.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </label>
        <label>Allowed-root-fields
          <input value={keyAllow} onChange={(e) => setKeyAllow(e.target.value)} spellCheck="false" data-testid="graphql-key-allow" /></label>
        <label>Denied-fields
          <input value={keyDeny} onChange={(e) => setKeyDeny(e.target.value)} spellCheck="false" data-testid="graphql-key-deny" /></label>
      </fieldset>

      <div className="btn-row" role="group" aria-label="Samples">
        {[["query", "Allowed query"], ["beyondBaseline", "Many fields"], ["forbidden", "Field a key denies"], ["mutation", "Mutation (just a field)"], ["both", "Two operations (refused)"]].map(([k, label]) => <button key={k} type="button" onClick={() => setDoc(fx.samples[k])} data-testid={`graphql-sample-${k}`}>{label}</button>)}
      </div>
      <label>GraphQL document ({doc.length} of {MAX} characters)
        <textarea rows="6" maxLength={MAX} value={doc} onChange={(e) => setDoc(e.target.value)} spellCheck="false" data-testid="graphql-doc" />
      </label>
      <div className="btn-row">
        <button type="button" className="primary" disabled={pending || doc.length === 0} onClick={() => go({ document: doc, layers: layers() }, { primary: true })} data-testid="run-graphql">Run it through the three layers</button>
      </div>
      <RunError error={error} testId="graphql-error" />
      <Result result={result} id="graphql" />
      {result?.response?.decisions && (
        <div className="scroll graphql-decisions">
          <table className="tbl" data-testid="graphql-decisions">
            <caption>Per-field decision (path · shown · returnability or deciding layer)</caption>
            <thead><tr><th>Field path</th><th>Shown</th><th>Returnable / deciding layer</th></tr></thead>
            <tbody>{result.response.decisions.map((d) => <tr key={d.path}><td className="mono">{visible(d.path)}</td><td>{d.shown ? "yes" : (d.returnable ? "no — whole document refused" : "no")}</td><td>{d.returnable ? (d.shown ? "yes" : "returnable") : visible({ application: "application policy", accessRule: "access-policy rule", agentKey: "agent key" }[d.decidedBy] || d.decidedBy)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <p className="muted">This lab's invented booking has these fields: {fx.fieldNames.map((f) => <span key={f} className="mono inst">{f}</span>)}. The reader is a toy, not a GraphQL parser; aliases, fragments, subscriptions and unreadable text are refused.</p>
      <p className="muted" data-testid="graphql-key-assumption">The agent key layer is this lab's assumption, not something the console wording showed.</p>
    </div>
  );
}
