import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, runCase } from '../src/cases.js';
import { createSession } from '../src/session.js';
import { TARGETS, TARGET_IDS, findTarget } from '../src/targets/index.js';
import { validate as validateJit, run as runJit } from '../src/targets/jit.js';

test('every worked case gives the hand-written expected result, and each target has at least one', () => {
  for (const c of CASES) { const r = runCase(c); assert.equal(r.ok, true, `${c.id}: ${JSON.stringify(r.checks.filter((x) => !x.pass))}`); }
  assert.deepEqual([...new Set(CASES.map((c) => c.target))].sort(), [...TARGET_IDS].sort());
  assert.equal(TARGETS.length, 7);
});

test('the case runner really fails on a wrong expectation (it is not a rubber stamp)', () => {
  const c = structuredClone(CASES[0]);
  c.expect[5] = { verdict: 'allowed' };
  assert.equal(runCase(c).ok, false);
});

test('JIT: a grant is live up to, and gone AT, its end; a repeat grant replaces the earlier one; a grant covers one capability', () => {
  const s = createSession();
  const go = (b) => runJit(s, validateJit(b));
  const FQ = { peer: 'fares-agent', capability: 'quote-fare' };
  go({ action: 'grant', ...FQ, ttlSec: 1 });
  go({ action: 'advance', ms: 999 });
  assert.equal(go({ action: 'call', ...FQ }).verdict, 'allowed', 'one millisecond before the end');
  go({ action: 'advance', ms: 1 });
  assert.equal(go({ action: 'call', ...FQ }).code, 'grant_expired', 'at exactly the end');
  const second = go({ action: 'grant', ...FQ, ttlSec: 100 });
  assert.equal(second.response.replacedEarlier, true, 'a repeat grant for the same pair replaces the earlier one, even one that has already ended');
  go({ action: 'grant', ...FQ, ttlSec: 200 });
  assert.deepEqual(s.grants.filter((g) => !g.replaced).map((g) => g.ttlSec), [200], 'one grant per pair is in force');
  assert.equal(go({ action: 'call', ...FQ }).verdict, 'allowed');
  assert.equal(go({ action: 'call', peer: 'loyalty-agent', capability: 'read-balance' }).code, 'no_grant');
});

test('JIT: the grant list is bounded, and the lab clock never goes backwards', () => {
  const s = createSession();
  for (let i = 0; i < 40; i++) runJit(s, validateJit({ action: 'grant', peer: 'fares-agent', capability: 'quote-fare', ttlSec: 5 }));
  assert.equal(s.grants.length, 20);
  assert.throws(() => validateJit({ action: 'advance', ms: -1 }), (e) => e.code === 'invalid_request');
  const before = s.clock.now();
  assert.equal(runJit(s, validateJit({ action: 'advance', ms: 0 })).state.clockMs, before);
});

test('vault: the fetched value is in neither the lab state nor the response, a down vault refuses, and the fetch log is bounded fingerprints only', () => {
  const t = findTarget('vault'); const s = createSession();
  const fetchIt = () => t.run(s, t.validate({ action: 'fetch', backend: 'ledger-db' }));
  const a = fetchIt(); const b = fetchIt();
  assert.notEqual(a.response.credential.fingerprint, b.response.credential.fingerprint, 'a new value every fetch');
  assert.equal(a.response.credential.shown, false);
  assert.match(JSON.stringify(s), /fingerprint/);
  assert.doesNotMatch(JSON.stringify([s, a, b]), /lab-mock-credential/, 'the value itself never appears');
  t.run(s, t.validate({ action: 'vault', up: false }));
  const down = fetchIt();
  assert.deepEqual([down.verdict, down.code, s.vault.fetches], ['refused', 'vault_unavailable', 2], 'no fetch is counted while the vault is down');
  for (let i = 0; i < 40; i++) { t.run(s, t.validate({ action: 'vault', up: true })); fetchIt(); }
  assert.equal(s.vault.log.length, 20);
});

test('OPA: deny wins in both directions, and an engine that cannot be reached is a deny; the rule lists are as written', async () => {
  const { decide, NATIVE_RULES, OPA_RULES } = await import('../src/targets/opa.js');
  const r = (agent, tool, dataClass, region) => ({ agent, tool, dataClass, region });
  assert.equal(decide(NATIVE_RULES, r('ops-agent', 'export-passenger-list', 'restricted', 'us')).decision, 'deny', 'N3 permits but N4 denies: a deny inside an engine wins too');
  assert.equal(decide(OPA_RULES, r('booking-agent', 'export-passenger-list', 'public', 'us')).decision, 'deny', 'no rule is a default deny');
  assert.equal(decide(OPA_RULES, r('booking-agent', 'read-itinerary', 'restricted', 'eu')).decision, 'permit');
  assert.equal(NATIVE_RULES.length + OPA_RULES.length, 7);
  // Exhaustive: the final answer is a permit only when BOTH engines permit.
  const t = findTarget('opa'); const s = createSession();
  let n = 0;
  for (const agent of ['booking-agent', 'support-agent', 'ops-agent']) for (const tool of ['read-itinerary', 'refund-ticket', 'export-passenger-list']) for (const dataClass of ['public', 'internal', 'restricted']) for (const region of ['eu', 'us']) {
    const out = t.run(s, t.validate({ agent, tool, dataClass, region }));
    const both = out.engines.native.decision === 'permit' && out.engines.opa.decision === 'permit';
    assert.equal(out.final === 'permit', both, `${agent} ${tool} ${dataClass} ${region}`);
    n += 1;
  }
  assert.equal(n, 54);
});

test('cloud: the verdict is the ladder against the view, and nothing is stored', () => {
  const t = findTarget('cloud'); const s = createSession();
  const go = (view, instance, action) => t.run(s, t.validate({ view, instance, action }));
  assert.equal(go('baseline', 'a-booking-eu-01', 'delete').verdict, 'allowed');
  assert.equal(go('baseline', 'b-crew-eu-03', 'quarantine').code, 'depth_insufficient');
  assert.equal(go('target', 'b-crew-eu-03', 'quarantine').verdict, 'allowed');
  assert.equal(go('baseline', 'c-gate-us-04', 'inspect').code, 'instance_not_inventoried');
  assert.equal(go('target', 'c-gate-us-04', 'inspect').verdict, 'allowed');
  assert.deepEqual(Object.keys(s).sort(), ['clock', 'grants', 'seq', 'vault'], 'the session holds no fleet');
  assert.equal(go('target', 'a-booking-eu-01', 'delete').response.changed, false);
  assert.equal(go('baseline', 'c-gate-us-04', 'inspect').inventory.find((p) => p.provider === 'provider-c').instances.length, 0, 'provider C is only a count in the baseline');
});

test('EDR: every device and process pair gives the rule the lab states, and context off always allows', () => {
  const t = findTarget('edr'); const s = createSession();
  const rule = (device, process, useContext = true) => t.run(s, t.validate({ device, process, useContext })).rule;
  const table = { 'dev-0101.example': [null, null, 'C3'], 'dev-0102.example': ['C1', 'C1', 'C1'], 'dev-0103.example': ['C2', 'C2', 'C2'], 'dev-0104.example': [null, 'C3', 'C3'] };
  for (const [device, row] of Object.entries(table)) ['agent-runtime-signed', 'agent-runtime-unsigned', 'unknown-binary'].forEach((p, i) => assert.equal(rule(device, p) ?? null, row[i], `${device} ${p}`));
  assert.equal(t.run(s, t.validate({ device: 'dev-0103.example', process: 'unknown-binary', useContext: false })).verdict, 'allowed');
});
