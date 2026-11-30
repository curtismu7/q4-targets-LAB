// Target 2: credentials from your own vault. The deck's target: fetch backend and provider credentials at request time. Everything below is the lab's own
// mechanics: a stand-in vault that hands out a new made-up value per fetch, three invented backends, and a refusal when the vault is down.
// The value is held in a local variable for the one call and dropped. The page shows a short fingerprint, never the value. Two real checks run on every fetch:
// the lab's own state and the response are searched for the value and must not contain it.
import { createHash } from 'node:crypto';
import { BOUNDS } from '../bounds.js';
import { boolean, makeResult, onlyFields, oneOf, step } from './common.js';

export const BACKENDS = Object.freeze({
  'orders-api': Object.freeze({ host: 'orders-api.backend.example', note: 'an invented orders service' }),
  'ledger-db': Object.freeze({ host: 'ledger-db.backend.example', note: 'an invented ledger database' }),
  'model-provider': Object.freeze({ host: 'model-provider.backend.example', note: 'an invented model provider' }),
});
export const BACKEND_IDS = Object.freeze(Object.keys(BACKENDS));
const VAULT_HOST = 'vault.customer.example';
const ACTIONS = ['fetch', 'vault'];

export const validate = (body) => {
  const b = onlyFields(body, ['action', 'backend', 'up'], 'vault');
  const action = oneOf(b.action, ACTIONS, 'action');
  if (action === 'vault') return { action, up: boolean(b.up, 'up') };
  return { action, backend: oneOf(b.backend, BACKEND_IDS, 'backend') };
};

const fingerprint = (value) => createHash('sha256').update(value).digest('hex').slice(0, 8);
export const stateOf = (session) => ({ vaultUp: session.vault.up, fetches: session.vault.fetches, log: session.vault.log.map((l) => ({ ...l })) });

export function run(session, input) {
  if (input.action === 'vault') {
    session.vault.up = input.up;
    return makeResult({
      target: 'vault', verdict: 'shown', word: input.up ? 'VAULT UP' : 'VAULT DOWN', headline: `The stand-in vault is ${input.up ? 'reachable again' : 'switched off'}.`,
      steps: [step('vault', 'Stand-in vault', 'info', input.up ? 'Requests can fetch a credential again.' : 'The next fetch will fail, to show what a request does with no vault.')],
      request: { action: 'vault', up: input.up }, response: { vaultUp: input.up },
      events: [{ layer: 'privilege', step: 'vault-switch', actor: 'lab', outcome: 'info', message: `The stand-in vault was switched ${input.up ? 'on' : 'off'}.`, detail: { up: input.up } }],
      extra: { state: stateOf(session) },
    });
  }
  const b = BACKENDS[input.backend];
  const events = [{ layer: 'agent', step: 'request', actor: 'calling-agent', outcome: 'info', message: `The agent asked the gateway to call ${input.backend}. It holds no credential for it.`, detail: { backend: input.backend } }];
  const steps = [step('request', 'Request arrives, no credential attached', 'pass', `The caller sends a request for ${b.host} (${b.note}). The gateway has no credential for it in advance.`)];
  const clock = session.clock.now();
  if (!session.vault.up) {
    steps.push(step('fetch', `Ask ${VAULT_HOST} for the credential`, 'fail', 'The stand-in vault did not answer.'));
    steps.push(step('call', `Call ${b.host}`, 'skipped', 'Not called: with no credential the lab refuses (its own choice; what a product does is UNVERIFIED).'));
    steps.push(step('held', 'Credential held afterwards', 'info', 'None: nothing was fetched.'));
    events.push({ layer: 'privilege', step: 'vault-fetch', actor: VAULT_HOST, outcome: 'refused', message: 'The vault could not be reached; the request was refused (the lab fails closed, its own choice).', detail: { code: 'vault_unavailable' } });
    const response = { ok: false, error: 'vault_unavailable', message: 'The vault did not answer, so the request was refused.' };
    return makeResult({ target: 'vault', verdict: 'refused', word: 'REFUSED', headline: 'Refused: the vault is down, so there is no credential to use.', steps, request: { action: 'fetch', backend: input.backend }, response, events, extra: { state: stateOf(session), code: 'vault_unavailable', credentialHeld: false } });
  }
  session.vault.fetches += 1;
  const n = session.vault.fetches;
  const value = `lab-mock-credential-${input.backend}-${n}-${createHash('sha256').update(`${input.backend}:${n}`).digest('hex').slice(0, 12)}`; // a made-up value, not a credential
  const fp = fingerprint(value);
  session.vault.log.push({ n, backend: input.backend, fingerprint: fp, atMs: clock });
  if (session.vault.log.length > BOUNDS.maxFetchLogKept) session.vault.log = session.vault.log.slice(-BOUNDS.maxFetchLogKept);
  steps.push(step('fetch', `Ask ${VAULT_HOST} for the credential`, 'pass', `The stand-in vault returned a value (fingerprint ${fp}). It is a new made-up value every fetch.`));
  steps.push(step('call', `Call ${b.host} with it`, 'pass', 'The backend accepted the call (a lab stand-in answers; nothing leaves this machine).'));
  // The value is dropped here: it was only ever a local variable. Prove it, do not just say it.
  const stateHolds = JSON.stringify({ vault: session.vault, grants: session.grants }).includes(value);
  const response = { ok: true, backend: input.backend, upstreamStatus: 200, credential: { fingerprint: fp, fetchNumber: n, shown: false } };
  const responseHolds = JSON.stringify(response).includes(value);
  if (stateHolds || responseHolds) throw new Error('internal: a fetched credential leaked into the lab state or the response');
  steps.push(step('held', 'Credential held afterwards', 'pass', `None. The lab searched its own state and this response for the value and found it in neither. The next request fetches again (fetch ${n + 1}).`));
  events.push(
    { layer: 'privilege', step: 'vault-fetch', actor: VAULT_HOST, outcome: 'allowed', message: `A credential was fetched from the vault at request time (fingerprint ${fp}). It was not stored.`, detail: { fingerprint: fp } },
    { layer: 'resource', step: 'backend-reply', actor: input.backend, outcome: 'info', message: `The stand-in ${input.backend} accepted the call.`, detail: { status: 200 } },
  );
  return makeResult({
    target: 'vault', verdict: 'allowed', word: 'ALLOWED', headline: `Allowed: fetched at request time (fetch ${n}), used once, held nowhere.`, steps,
    request: { action: 'fetch', backend: input.backend }, response, events,
    extra: { state: stateOf(session), credentialHeld: false, proof: { stateContainsValue: stateHolds, responseContainsValue: responseHolds } },
  });
}

export const meta = {
  id: 'vault', number: 2, title: 'Credentials from your own vault',
  deck: 'Fetch backend and provider credentials at request time.',
  idea: 'In this preview, instead of keeping a credential for each backend, a stand-in gateway asks a stand-in customer vault for it when a request arrives, uses it for that call and keeps nothing.',
  labInvented: ['The stand-in vault and its new made-up value per fetch', 'Three invented backends', 'Refusing the request when the vault does not answer (fail closed is the lab\'s choice)', 'The fingerprint, which stands in for the value the page never shows'],
};
