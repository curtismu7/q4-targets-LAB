// The "What the lab's mock decided" trace for one run (rule 25), built from a target's result with the vendored gatewayTrace.js (mockTrace). The lab's own mock computed
// every decision, so every basis is `checked`. The host is .example; the Authorization line is a labelled lab mock, never a credential. The HTTP status is the lab's own
// choice (200 for a verdict that lets the call through, 403 for a refusal); the page says so, and no product is claimed to answer that way.
import { mockTrace } from './gatewayTrace.js';

const MOCK = 'a lab mock value, not a credential';
export const traceUrl = (id) => `https://gateway.lab.example/preview/${id}`;

export function traceFor(result) {
  const status = result.verdict === 'refused' ? 403 : 200;
  return mockTrace({
    url: traceUrl(result.target), authorization: `Bearer MOCK-caller (${MOCK})`, requestHeaders: { accept: null },
    rpc: result.request, status, body: result.response,
    decisions: result.steps.map((s) => ({ id: s.id, label: s.label, outcome: s.outcome, evidence: s.evidence })),
  });
}
