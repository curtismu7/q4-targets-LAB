// Target 3: Open Policy Agent as an alternate policy engine beside native policy. The deck's target: an alternate engine alongside native policy.
// Everything below is the lab's own mechanics: two small invented rule lists (the "OPA" list is OPA-style, NOT Rego and not OPA), and a stated rule for a
// disagreement: a deny from either engine wins. An engine that cannot be reached counts as a deny.
import { boolean, makeResult, onlyFields, oneOf, step } from './common.js';

export const AGENTS = Object.freeze(['booking-agent', 'support-agent', 'ops-agent']);
export const TOOLS = Object.freeze(['read-itinerary', 'refund-ticket', 'export-passenger-list']);
export const DATA_CLASSES = Object.freeze(['public', 'internal', 'restricted']);
export const REGIONS = Object.freeze(['eu', 'us']);

// A rule: { id, effect, says, test(request) }. The text in `says` is what the page prints.
export const NATIVE_RULES = Object.freeze([
  { id: 'N1', effect: 'permit', says: 'booking-agent and support-agent may read-itinerary', test: (r) => ['booking-agent', 'support-agent'].includes(r.agent) && r.tool === 'read-itinerary' },
  { id: 'N2', effect: 'permit', says: 'support-agent may refund-ticket unless the data is restricted', test: (r) => r.agent === 'support-agent' && r.tool === 'refund-ticket' && r.dataClass !== 'restricted' },
  { id: 'N3', effect: 'permit', says: 'ops-agent may use any tool', test: (r) => r.agent === 'ops-agent' },
  { id: 'N4', effect: 'deny', says: 'nobody exports the passenger list from restricted data', test: (r) => r.tool === 'export-passenger-list' && r.dataClass === 'restricted' },
]);
export const OPA_RULES = Object.freeze([
  { id: 'O1', effect: 'permit', says: 'anyone may read-itinerary', test: (r) => r.tool === 'read-itinerary' },
  { id: 'O2', effect: 'permit', says: 'support-agent and ops-agent may refund-ticket', test: (r) => ['support-agent', 'ops-agent'].includes(r.agent) && r.tool === 'refund-ticket' },
  { id: 'O3', effect: 'deny', says: 'restricted data in the eu never leaves through export-passenger-list', test: (r) => r.tool === 'export-passenger-list' && r.dataClass === 'restricted' && r.region === 'eu' },
]);

// Deny wins inside an engine too; no rule matching at all is a deny (default deny).
export function decide(rules, req) {
  const matched = rules.filter((r) => r.test(req));
  const denied = matched.find((r) => r.effect === 'deny');
  if (denied) return { decision: 'deny', matched: matched.map((r) => r.id), reason: `${denied.id}: ${denied.says}` };
  const permitted = matched.find((r) => r.effect === 'permit');
  if (permitted) return { decision: 'permit', matched: matched.map((r) => r.id), reason: `${permitted.id}: ${permitted.says}` };
  return { decision: 'deny', matched: [], reason: 'no rule matched, so the default is deny' };
}

export const validate = (body) => {
  const b = onlyFields(body, ['agent', 'tool', 'dataClass', 'region', 'opaUp'], 'opa');
  return {
    agent: oneOf(b.agent, AGENTS, 'agent'), tool: oneOf(b.tool, TOOLS, 'tool'), dataClass: oneOf(b.dataClass, DATA_CLASSES, 'dataClass'), region: oneOf(b.region, REGIONS, 'region'),
    opaUp: b.opaUp === undefined ? true : boolean(b.opaUp, 'opaUp'),
  };
};

export function run(_session, input) {
  const req = { agent: input.agent, tool: input.tool, dataClass: input.dataClass, region: input.region };
  const native = decide(NATIVE_RULES, req);
  const opa = input.opaUp ? decide(OPA_RULES, req) : { decision: 'unreachable', matched: [], reason: 'the OPA stand-in did not answer' };
  const nativeDeny = native.decision === 'deny'; const opaDeny = opa.decision === 'deny' || opa.decision === 'unreachable';
  const final = nativeDeny || opaDeny ? 'deny' : 'permit';
  const agree = opa.decision !== 'unreachable' && native.decision === opa.decision;
  const rule = opa.decision === 'unreachable' ? 'An engine that cannot be reached counts as a deny (the lab\'s own choice).' : agree ? 'Both engines gave the same answer.' : 'The engines disagree. The stated rule: a deny from either engine wins.';
  const steps = [
    step('request', 'Request', 'info', `${req.agent} wants ${req.tool} on ${req.dataClass} data in the ${req.region} region.`),
    step('native', 'Native policy (lab rule list)', nativeDeny ? 'fail' : 'pass', `${native.decision.toUpperCase()}. ${native.reason}.`),
    step('opa', 'OPA-style engine (lab rule list, not Rego)', opa.decision === 'permit' ? 'pass' : 'fail', `${opa.decision === 'unreachable' ? 'UNREACHABLE' : opa.decision.toUpperCase()}. ${opa.reason}.`),
    step('combine', 'Combine: deny wins', final === 'permit' ? 'pass' : 'fail', `${rule} Final: ${final.toUpperCase()}.`),
  ];
  const events = [
    { layer: 'agent', step: 'request', actor: req.agent, outcome: 'info', message: `${req.agent} asked for ${req.tool} (${req.dataClass}, ${req.region}).`, detail: req },
    { layer: 'privilege', step: 'native-policy', actor: 'native-policy', outcome: nativeDeny ? 'refused' : 'allowed', message: `Native policy: ${native.decision}.`, detail: { matched: native.matched } },
    { layer: 'privilege', step: 'opa-policy', actor: 'opa-style-engine', outcome: opa.decision === 'permit' ? 'allowed' : 'refused', message: `OPA-style engine: ${opa.decision}.`, detail: { matched: opa.matched } },
    { layer: 'privilege', step: 'combine', actor: 'lab-combiner', outcome: final === 'permit' ? 'allowed' : 'refused', message: `Combined decision: ${final} (deny wins).`, detail: { agree } },
  ];
  const word = final === 'permit' ? 'ALLOWED' : 'REFUSED';
  return makeResult({
    target: 'opa', verdict: final === 'permit' ? 'allowed' : 'refused', word,
    headline: `${word}. ${agree ? 'The engines agree.' : opa.decision === 'unreachable' ? 'The OPA stand-in is unreachable, which counts as a deny.' : `The engines disagree (native ${native.decision}, OPA-style ${opa.decision}); deny wins.`}`,
    steps, request: req, response: { final, agree, native: { decision: native.decision, matched: native.matched }, opa: { decision: opa.decision, matched: opa.matched }, combiningRule: 'deny wins (lab-invented)' },
    events, extra: { engines: { native, opa }, agree, final },
  });
}

export const rulesView = () => ({ native: NATIVE_RULES.map(({ id, effect, says }) => ({ id, effect, says })), opa: OPA_RULES.map(({ id, effect, says }) => ({ id, effect, says })) });

export const meta = {
  id: 'opa', number: 3, title: 'Open Policy Agent as an alternate engine',
  deck: 'An alternate policy engine alongside native policy.',
  idea: 'This preview shows one request decided by two rule lists, a native one and an OPA-style one, and what the lab does when they disagree.',
  labInvented: ['Both rule lists (the OPA side is OPA-style, not Rego and not OPA)', '"Deny wins" as the combining rule', 'An unreachable engine counts as a deny', 'The three agents, three tools and two regions'],
};
