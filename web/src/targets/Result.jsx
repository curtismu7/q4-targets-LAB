import GatewayTrace from "../gateway-trace/GatewayTrace.jsx";
import { Chip, toneOf } from "../components/Bits.jsx";
import { visible } from "../safeText";

const BASIS = "This is the lab's own mock, not a gateway: the URL, the status code and every decision below are computed here. UNVERIFIED: nothing here ran against a product.";

// One result of one run: the verdict (a word and a shape), then the shared panel (rule 25): the exact request, the exact response and the numbered decisions between them,
// each marked checked because the lab's mock computed it. Everything on a result is the lab's mock; the panel's note and the line under it say so.
export default function Result({ result, id }) {
  if (!result) return null;
  return (
    <div className="result" data-testid={`result-${id}`}>
      <p className="rverdict" data-tone={toneOf(result.verdict)} data-testid={`verdict-${id}`}>
        <Chip tone={toneOf(result.verdict)} testId={`verdict-word-${id}`}>{visible(result.word)}</Chip>
        <span className="rverdict__line" data-testid={`headline-${id}`}>{visible(result.headline)}</span>
      </p>
      {result.trace && (
        <GatewayTrace
          exchanges={[{ step: 1, title: `${visible(result.word)}: the lab's mock decided`, status: result.trace.response?.status, trace: result.trace }]}
          source="mock" title="What the lab's mock decided (simulated)" basisNote={BASIS} hot={["error", "ok", "decision", "final", "code", "rule"]}
        />
      )}
      <p className="muted" data-testid={`mock-line-${id}`}>Mock result {visible(result.runId)}. Every rule, name and number here is this lab's own. UNVERIFIED: nothing here ran against a product.</p>
    </div>
  );
}
