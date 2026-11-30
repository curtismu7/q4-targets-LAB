// Target 1: AgentCard JIT brokering. The deck's target: time-bound grants to a peer's capability. Everything below is the lab's own mechanics (invented peers,
// capabilities, codes and lengths). A grant covers ONE capability of ONE peer, from the lab time it is issued until its TTL ends; it is gone AT that time.
import { BOUNDS } from '../bounds.js';
import { invalidRequest } from '../errors.js';
import { makeResult, onlyFields, oneOf, step, wholeNumber } from './common.js';

// The peer agents' AgentCards, as the lab invents them (a card lists what the peer can do).
export const AGENT_CARDS = Object.freeze({
  'fares-agent': Object.freeze({ host: 'fares-agent.agents.example', capabilities: Object.freeze(['quote-fare', 'hold-seat']) }),
  'loyalty-agent': Object.freeze({ host: 'loyalty-agent.agents.example', capabilities: Object.freeze(['read-balance', 'post-points']) }),
});
export const PEERS = Object.freeze(Object.keys(AGENT_CARDS));
export const CAPABILITIES = Object.freeze([...new Set(Object.values(AGENT_CARDS).flatMap((c) => c.capabilities))]);
const ACTIONS = ['grant', 'call', 'advance'];

export const validate = (body) => {
  const b = onlyFields(body, ['action', 'peer', 'capability', 'ttlSec', 'ms'], 'jit');
  const action = oneOf(b.action, ACTIONS, 'action');
  if (action === 'advance') return { action, ms: wholeNumber(b.ms, 0, BOUNDS.maxAdvanceMs, 'ms') };
  const peer = oneOf(b.peer, PEERS, 'peer');
  const capability = oneOf(b.capability, CAPABILITIES, 'capability');
  if (!AGENT_CARDS[peer].capabilities.includes(capability)) throw invalidRequest(`${peer}'s AgentCard does not list "${capability}"`);
  if (action === 'grant') return { action, peer, capability, ttlSec: wholeNumber(b.ttlSec, BOUNDS.minTtlSec, BOUNDS.maxTtlSec, 'ttlSec') };
  return { action, peer, capability };
};

export const grantView = (g, now) => ({ id: g.id, peer: g.peer, capability: g.capability, ttlSec: g.ttlSec, issuedAtMs: g.issuedAt, expiresAtMs: g.expiresAt,
  status: g.replaced ? 'replaced' : now < g.expiresAt ? 'live' : 'expired', remainingMs: g.replaced ? 0 : Math.max(0, g.expiresAt - now) });
export const stateOf = (session) => ({ clockMs: session.clock.now(), grants: session.grants.map((g) => grantView(g, session.clock.now())) });

export function run(session, input) {
  const now = session.clock.now();
  const card = input.peer ? AGENT_CARDS[input.peer] : null;
  const ev = [];
  if (input.action === 'advance') {
    const to = session.clock.advance(input.ms);
    const live = session.grants.filter((g) => !g.replaced && to < g.expiresAt).length;
    return makeResult({
      target: 'jit', verdict: 'shown', word: 'CLOCK MOVED', headline: `The lab clock moved ${input.ms} ms, to ${to} ms. ${live} grant${live === 1 ? '' : 's'} still live.`,
      steps: [step('clock', 'Lab clock', 'info', `Moved from ${now} ms to ${to} ms. Nothing waited: the lab clock only moves when you move it.`)],
      request: { action: 'advance', ms: input.ms }, response: { clockMs: to, liveGrants: live },
      events: [{ layer: 'privilege', step: 'clock', actor: 'lab-clock', outcome: 'info', message: `The lab clock moved ${input.ms} ms (lab time ${to} ms).`, detail: { clockMs: to } }],
      extra: { state: stateOf(session) },
    });
  }
  ev.push({ layer: 'agent', step: 'request', actor: 'requesting-agent', outcome: 'info', message: `The requesting agent asked about ${input.peer}'s "${input.capability}".`, detail: { peer: input.peer, capability: input.capability } });
  if (input.action === 'grant') {
    const earlier = session.grants.find((g) => !g.replaced && g.peer === input.peer && g.capability === input.capability);
    if (earlier) earlier.replaced = true;
    const g = { id: `grant-${++session.seq}`, peer: input.peer, capability: input.capability, ttlSec: input.ttlSec, issuedAt: now, expiresAt: now + input.ttlSec * 1000, replaced: false };
    session.grants.push(g);
    if (session.grants.length > BOUNDS.maxGrantsKept) session.grants = session.grants.slice(-BOUNDS.maxGrantsKept);
    ev.push({ layer: 'privilege', step: 'grant-issued', actor: 'lab-broker', outcome: 'allowed', message: `A grant for ${input.peer} "${input.capability}" was issued for ${input.ttlSec} s (lab time ${g.issuedAt} to ${g.expiresAt} ms).${earlier ? ' It replaced the earlier live grant for the same pair.' : ''}`, detail: { grant: g.id, expiresAtMs: g.expiresAt } });
    return makeResult({
      target: 'jit', verdict: 'allowed', word: 'GRANT ISSUED', headline: `${input.peer} "${input.capability}" is granted for ${input.ttlSec} s of lab time, until ${g.expiresAt} ms.`,
      steps: [
        step('card', 'Read the peer\'s AgentCard', 'pass', `${card.host} lists: ${card.capabilities.join(', ')} (a lab fixture, not a real card).`),
        step('grant', 'Issue a time-bound grant', 'pass', `One capability, one peer, ${input.ttlSec} s. Live from ${g.issuedAt} ms until ${g.expiresAt} ms; at that instant it is gone.${earlier ? ' The earlier live grant for this pair was replaced (lab rule).' : ''}`),
      ],
      request: { action: 'grant', peer: input.peer, capability: input.capability, ttlSec: input.ttlSec }, response: { grant: grantView(g, now), replacedEarlier: Boolean(earlier) },
      events: ev, extra: { state: stateOf(session) },
    });
  }
  // call
  const mine = session.grants.filter((g) => !g.replaced && g.peer === input.peer && g.capability === input.capability);
  const g = mine.at(-1);
  const steps = [step('card', 'Read the peer\'s AgentCard', 'pass', `${card.host} lists "${input.capability}" (a lab fixture).`)];
  let allowed = false; let code = null; let headline;
  if (!g) { code = 'no_grant'; headline = `Refused: there is no grant for ${input.peer} "${input.capability}". Grant one first.`; steps.push(step('grant', 'Find a live grant', 'fail', 'No grant for this peer and capability (a grant for another capability of the same peer does not count).')); }
  else if (now >= g.expiresAt) { code = 'grant_expired'; headline = `Refused: the grant ended at ${g.expiresAt} ms and the lab clock is at ${now} ms.`; steps.push(step('grant', 'Find a live grant', 'fail', `${g.id} was live from ${g.issuedAt} ms until ${g.expiresAt} ms and is gone: now is ${now} ms.`)); }
  else { allowed = true; headline = `Allowed: ${g.id} is live, ${g.expiresAt - now} ms left.`; steps.push(step('grant', 'Find a live grant', 'pass', `${g.id} is live until ${g.expiresAt} ms; now is ${now} ms.`)); }
  steps.push(step('call', `Call ${input.peer} "${input.capability}"`, allowed ? 'pass' : 'skipped', allowed ? 'The peer is reached (a lab stand-in answers; nothing leaves this machine).' : 'Not called.'));
  ev.push({ layer: 'privilege', step: 'grant-check', actor: 'lab-broker', outcome: allowed ? 'allowed' : 'refused', message: allowed ? `The call was allowed under ${g.id} (${g.expiresAt - now} ms left).` : `The call was refused: ${code}.`, detail: { code } });
  if (allowed) ev.push({ layer: 'resource', step: 'peer-reply', actor: input.peer, outcome: 'info', message: `The stand-in ${input.peer} answered.`, detail: {} });
  return makeResult({
    target: 'jit', verdict: allowed ? 'allowed' : 'refused', word: allowed ? 'ALLOWED' : 'REFUSED', headline, steps,
    request: { action: 'call', peer: input.peer, capability: input.capability },
    response: allowed ? { ok: true, grant: grantView(g, now) } : { ok: false, error: code, message: headline, ...(g ? { grant: grantView(g, now) } : {}) },
    events: ev, extra: { state: stateOf(session), code },
  });
}

export const meta = {
  id: 'jit', number: 1, title: 'AgentCard JIT brokering',
  deck: 'Time-bound grants to a peer agent\'s capability.',
  idea: 'In this preview, an agent that needs a peer agent\'s help gets a short-lived grant to one capability instead of a standing permission. When the time is up the same call is refused.',
  labInvented: ['The two peer agents, their AgentCards and capabilities', 'One grant covers one capability; a repeat grant replaces the earlier one', 'Lengths from 1 s to 1 hour on a lab clock', 'The error codes no_grant and grant_expired'],
};
