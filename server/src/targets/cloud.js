// Target 4: deeper cloud agent coverage. The deck's target: inventory individual instances and extend provider control depth.
// Everything below is the lab's own mechanics: twelve invented agent instances on three invented providers, an invented control ladder, and invented depths
// for a "baseline" and a "target" view. Nothing is stored or deleted: a verdict is all there is. No real provider is named or modelled.
import { makeResult, onlyFields, oneOf, step } from './common.js';

export const LADDER = Object.freeze([
  Object.freeze({ action: 'inspect', depth: 1, label: 'Inspect (see it)' }),
  Object.freeze({ action: 'review', depth: 2, label: 'Review permissions' }),
  Object.freeze({ action: 'quarantine', depth: 3, label: 'Quarantine' }),
  Object.freeze({ action: 'delete', depth: 4, label: 'Delete' }),
]);
export const ACTIONS = Object.freeze(LADDER.map((l) => l.action));
export const PROVIDERS = Object.freeze({
  'provider-a': Object.freeze({ label: 'Provider A (invented)' }),
  'provider-b': Object.freeze({ label: 'Provider B (invented)' }),
  'provider-c': Object.freeze({ label: 'Provider C (invented)' }),
});
export const PROVIDER_IDS = Object.freeze(Object.keys(PROVIDERS));
// The invented fleet: twelve instances, four per provider.
export const FLEET = Object.freeze([
  ['a-booking-eu-01', 'provider-a', 'high'], ['a-booking-us-02', 'provider-a', 'medium'], ['a-support-eu-03', 'provider-a', 'low'], ['a-fares-us-04', 'provider-a', 'low'],
  ['b-loyalty-eu-01', 'provider-b', 'medium'], ['b-loyalty-us-02', 'provider-b', 'low'], ['b-crew-eu-03', 'provider-b', 'high'], ['b-ops-us-04', 'provider-b', 'medium'],
  ['c-baggage-eu-01', 'provider-c', 'low'], ['c-baggage-us-02', 'provider-c', 'medium'], ['c-gate-eu-03', 'provider-c', 'high'], ['c-gate-us-04', 'provider-c', 'low'],
].map(([id, provider, risk]) => Object.freeze({ id, provider, risk })));
export const INSTANCE_IDS = Object.freeze(FLEET.map((f) => f.id));
// Depth and granularity per view. 'provider' granularity means the lab sees only a count for that provider, not each instance.
export const VIEWS = Object.freeze({
  baseline: Object.freeze({ 'provider-a': { depth: 4, granularity: 'instance' }, 'provider-b': { depth: 2, granularity: 'instance' }, 'provider-c': { depth: 1, granularity: 'provider' } }),
  target: Object.freeze({ 'provider-a': { depth: 4, granularity: 'instance' }, 'provider-b': { depth: 3, granularity: 'instance' }, 'provider-c': { depth: 3, granularity: 'instance' } }),
});

export const validate = (body) => {
  const b = onlyFields(body, ['view', 'instance', 'action'], 'cloud');
  return { view: oneOf(b.view, Object.keys(VIEWS), 'view'), instance: oneOf(b.instance, INSTANCE_IDS, 'instance'), action: oneOf(b.action, ACTIONS, 'action') };
};

export function inventory(view) {
  const v = VIEWS[view];
  return PROVIDER_IDS.map((p) => {
    const members = FLEET.filter((f) => f.provider === p);
    return { provider: p, label: PROVIDERS[p].label, depth: v[p].depth, granularity: v[p].granularity, count: members.length, instances: v[p].granularity === 'instance' ? members.map((m) => ({ id: m.id, risk: m.risk })) : [] };
  });
}

export function run(_session, input) {
  const inst = FLEET.find((f) => f.id === input.instance);
  const cfg = VIEWS[input.view][inst.provider];
  const need = LADDER.find((l) => l.action === input.action).depth;
  const itemised = cfg.granularity === 'instance';
  let allowed = false; let code = null; let reason;
  if (!itemised) { code = 'instance_not_inventoried'; reason = `${PROVIDERS[inst.provider].label} is seen only as a count in this view, so ${inst.id} cannot be acted on by itself.`; }
  else if (cfg.depth < need) { code = 'depth_insufficient'; reason = `${input.action} needs depth ${need}; ${PROVIDERS[inst.provider].label} reaches depth ${cfg.depth} in this view.`; }
  else { allowed = true; reason = `${input.action} needs depth ${need}; ${PROVIDERS[inst.provider].label} reaches depth ${cfg.depth}. The verdict is all there is: nothing is changed.`; }
  const steps = [
    step('view', 'Coverage view', 'info', input.view === 'baseline' ? 'Baseline: invented depths, standing in for "what coverage looks like before the target".' : 'Target: the same providers with the invented extra depth and per-instance inventory the target describes.'),
    step('inventory', `Inventory of ${inst.id}`, itemised ? 'pass' : 'fail', itemised ? `${inst.id} is listed individually (risk: ${inst.risk}).` : `${PROVIDERS[inst.provider].label} shows only "${FLEET.filter((f) => f.provider === inst.provider).length} agents", not each one.`),
    step('depth', `Control depth for ${input.action}`, !itemised ? 'skipped' : allowed ? 'pass' : 'fail', reason),
  ];
  const events = [
    { layer: 'agent', step: 'request', actor: 'admin', outcome: 'info', message: `An admin asked to ${input.action} ${inst.id} in the ${input.view} view.`, detail: { instance: inst.id, action: input.action } },
    { layer: 'privilege', step: 'coverage-check', actor: 'lab-coverage', outcome: allowed ? 'allowed' : 'refused', message: allowed ? `${input.action} would be allowed on ${inst.id}.` : `${input.action} was refused: ${code}.`, detail: { code } },
  ];
  const word = allowed ? 'ALLOWED' : 'REFUSED';
  return makeResult({
    target: 'cloud', verdict: allowed ? 'allowed' : 'refused', word, headline: `${word}: ${input.action} on ${inst.id}. ${reason}`, steps,
    request: { view: input.view, instance: inst.id, action: input.action }, response: allowed ? { ok: true, instance: inst.id, action: input.action, changed: false } : { ok: false, error: code, message: reason },
    events, extra: { code, inventory: inventory(input.view) },
  });
}

export const meta = {
  id: 'cloud', number: 4, title: 'Deeper cloud agent coverage',
  deck: 'Inventory individual instances and extend provider control depth.',
  idea: 'In this preview\'s invented baseline, some providers are seen only as a count and some allow few actions. The target view sees each instance and reaches more of the control ladder. Flip the view and try the same action.',
  labInvented: ['The three providers, the twelve instances and their risk labels', 'The four-step control ladder and its depth numbers', 'The baseline and target depths and which provider is seen only as a count', 'The codes instance_not_inventoried and depth_insufficient'],
};
