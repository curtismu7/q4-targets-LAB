import { useState } from "react";
import { Chip } from "../components/Bits.jsx";
import { visible } from "../safeText";
import Result from "./Result.jsx";
import { RunError } from "./fields.jsx";
import { announce } from "./announce.js";
import useRunner from "./useRunner.js";

const MAX = 2000;

// Target 6: one endpoint, two operations. "Send both" sends the query and the mutation one after the other and shows both verdicts.
export default function Graphql({ lab }) {
  const fx = lab.targets.fixtures.graphql;
  const { go, error, pending } = useRunner(lab, "graphql");
  const [doc, setDoc] = useState(fx.samples.query);
  const [pair, setPair] = useState(null);
  const [pairError, setPairError] = useState("");
  const both = async () => {
    setPairError("");
    const q = await lab.run("graphql", { document: fx.samples.query });
    if (!q.ok) { setPairError(q.message); return q; }
    const m = await lab.run("graphql", { document: fx.samples.mutation });
    if (!m.ok) { setPairError(m.message); return m; }
    setPair({ query: q.result, mutation: m.result });
    return m;
  };
  const summary = pair ? `Query: ${pair.query.word}. Mutation: ${pair.mutation.word}.` : null;
  return (
    <div className="scenario" data-testid="scenario-graphql">
      <p className="muted">Both requests go to the same endpoint, <span className="mono">POST /graphql</span> on a <span className="mono">.example</span> host.</p>
      <div className="btn-row"><button type="button" className="primary" disabled={pending} onClick={() => announce(both)} data-testid="run-graphql">Send the query and the mutation</button></div>
      <RunError error={pairError} testId="graphql-pair-error" />
      {pair && (
        <div data-testid="graphql-pair">
          <p className="rverdict" data-tone="info"><Chip tone="info" testId="verdict-word-graphql">{summary}</Chip></p>
          <div className="cols">
            <div><h3 className="panel__sub">The query</h3><Result result={pair.query} id="graphql-query" /></div>
            <div><h3 className="panel__sub">The mutation</h3><Result result={pair.mutation} id="graphql-mutation" /></div>
          </div>
        </div>
      )}
      <h3 className="panel__sub">Or send your own document</h3>
      <div className="btn-row" role="group" aria-label="Samples">
        {[["query", "Query sample"], ["mutation", "Mutation sample"], ["both", "Two operations"]].map(([k, label]) => <button key={k} type="button" onClick={() => setDoc(fx.samples[k])} data-testid={`graphql-sample-${k}`}>{label}</button>)}
      </div>
      <label>GraphQL document ({doc.length} of {MAX} characters)
        <textarea rows="6" maxLength={MAX} value={doc} onChange={(e) => setDoc(e.target.value)} spellCheck="false" data-testid="graphql-doc" />
      </label>
      <div className="btn-row"><button type="button" disabled={pending || doc.length === 0} onClick={() => go({ document: doc })} data-testid="send-graphql">Send this document</button></div>
      <RunError error={error} testId="graphql-error" />
      <Result result={lab.results.graphql} id="graphql-doc" />
      <p className="muted">Allowed top-level query fields (lab-invented): {fx.allowedFields.map((f) => <span key={f} className="mono inst">{f}</span>)}. The reader is a toy, not a GraphQL parser.</p>
    </div>
  );
}
