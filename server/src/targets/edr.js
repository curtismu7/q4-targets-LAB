// Target 5: EDR and endpoint-management integration. The deck's target: bring in endpoint inventory and device or process context from existing tools.
// Everything below is the lab's own mechanics: four invented devices, three invented processes and three invented rules. The device feed is a stand-in; no EDR or
// endpoint-management product is modelled. A device with no record is refused (the lab's own choice).
import { boolean, makeResult, onlyFields, oneOf, step } from './common.js';

export const DEVICES = Object.freeze({
  'dev-0101.example': Object.freeze({ managed: true, edr: 'healthy', owner: 'a crew-scheduling analyst' }),
  'dev-0102.example': Object.freeze({ managed: true, edr: 'isolated', owner: 'a gate-operations lead' }),
  'dev-0103.example': Object.freeze({ managed: false, edr: null, owner: 'a contractor (no device record)' }),
  'dev-0104.example': Object.freeze({ managed: true, edr: 'degraded', owner: 'a fares analyst' }),
});
export const DEVICE_IDS = Object.freeze(Object.keys(DEVICES));
export const PROCESSES = Object.freeze({
  'agent-runtime-signed': Object.freeze({ signed: true, label: 'agent runtime (signed build)' }),
  'agent-runtime-unsigned': Object.freeze({ signed: false, label: 'agent runtime (unsigned build)' }),
  'unknown-binary': Object.freeze({ signed: false, label: 'a binary nobody recognises' }),
});
export const PROCESS_IDS = Object.freeze(Object.keys(PROCESSES));

export const RULES = Object.freeze([
  { id: 'C1', says: 'refuse when the EDR has isolated the device' },
  { id: 'C2', says: 'refuse when there is no device record (fail closed, the lab\'s choice)' },
  { id: 'C3', says: 'refuse an unrecognised binary, or an unsigned build on a device the EDR calls degraded' },
]);

export const validate = (body) => {
  const b = onlyFields(body, ['device', 'process', 'useContext'], 'edr');
  return { device: oneOf(b.device, DEVICE_IDS, 'device'), process: oneOf(b.process, PROCESS_IDS, 'process'), useContext: b.useContext === undefined ? true : boolean(b.useContext, 'useContext') };
};

export function judge(device, process) {
  const d = DEVICES[device]; const p = PROCESSES[process];
  if (d.edr === 'isolated') return { rule: 'C1', refuse: true };
  if (d.edr === null) return { rule: 'C2', refuse: true };
  if (process === 'unknown-binary' || (!p.signed && d.edr === 'degraded')) return { rule: 'C3', refuse: true };
  return { rule: null, refuse: false };
}

export function run(_session, input) {
  const d = DEVICES[input.device]; const p = PROCESSES[input.process];
  const steps = [
    step('request', 'Request', 'info', `An agent on ${input.device} asks for a tool call that identity and policy already allow.`),
    step('identity', 'Identity and policy (without device context)', 'pass', 'Allowed: the person and the agent are who they say, and the policy permits the tool.'),
  ];
  const ctx = { device: input.device, managed: d.managed, edrState: d.edr ?? 'no record', process: p.label, signed: p.signed };
  let refuse = false; let rule = null;
  if (!input.useContext) {
    steps.push(step('context', 'Device and process context', 'skipped', 'Switched off in this run: the decision rests on identity and policy alone.'));
  } else {
    const j = judge(input.device, input.process); refuse = j.refuse; rule = j.rule;
    steps.push(step('context', 'Join device and process context from the (stand-in) feeds', 'info', `Managed: ${ctx.managed ? 'yes' : 'no'}. EDR state: ${ctx.edrState}. Process: ${ctx.process}.`));
    steps.push(step('rule', 'Context rules', refuse ? 'fail' : 'pass', refuse ? `${rule}: ${RULES.find((r) => r.id === rule).says}.` : 'No context rule objects.'));
  }
  const word = refuse ? 'REFUSED' : 'ALLOWED';
  const headline = !input.useContext ? 'ALLOWED on identity and policy alone. Switch the context on to see the device and process join the decision.' : refuse ? `REFUSED by ${rule}: ${RULES.find((r) => r.id === rule).says}.` : 'ALLOWED: identity, policy and the device and process context all agree.';
  const events = [
    { layer: 'agent', step: 'request', actor: input.device, outcome: 'info', message: `An agent on ${input.device} asked for a tool call.`, detail: { process: input.process } },
    { layer: 'privilege', step: 'identity-policy', actor: 'lab-policy', outcome: 'allowed', message: 'Identity and policy allowed the call.', detail: {} },
    ...(input.useContext ? [{ layer: 'privilege', step: 'context-rules', actor: 'lab-context', outcome: refuse ? 'refused' : 'allowed', message: refuse ? `Device and process context refused the call (${rule}).` : 'Device and process context did not object.', detail: { rule } }] : []),
  ];
  return makeResult({
    target: 'edr', verdict: refuse ? 'refused' : 'allowed', word, headline, steps,
    request: { device: input.device, process: input.process, useContext: input.useContext }, response: refuse ? { ok: false, error: 'device_context_refused', rule, context: ctx } : { ok: true, context: input.useContext ? ctx : null },
    events, extra: { rule, context: ctx },
  });
}

export const devicesView = () => DEVICE_IDS.map((id) => ({ id, managed: DEVICES[id].managed, edr: DEVICES[id].edr ?? 'no record', owner: DEVICES[id].owner }));

export const meta = {
  id: 'edr', number: 5, title: 'EDR and endpoint-management integration',
  deck: 'Endpoint inventory and device or process context from existing tools.',
  idea: 'The 1.14.0 release notes name Microsoft Defender for Endpoint for Personal Agents. This preview still shows the deck\'s device-and-process-context idea, not the Defender feature. The mock joins four invented devices and three invented processes to an already-allowed call, with the lab\'s own three rules.',
  labInvented: ['The four devices, their EDR states and the three processes', 'The three context rules C1 to C3', 'Refusing a device with no record (fail closed is the lab\'s choice)', 'The error code device_context_refused'],
};
