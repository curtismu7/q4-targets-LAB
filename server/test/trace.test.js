import test from 'node:test';
import assert from 'node:assert/strict';
import { assertTrace } from '../src/gatewayTrace.js';
import { traceFor, traceUrl } from '../src/runTrace.js';
import { CASES } from '../src/cases.js';
import { createSession } from '../src/session.js';
import { findTarget } from '../src/targets/index.js';

test('rule 25: every result of every worked case carries a mock trace that meets the shared honesty contract (assertTrace), with every decision checked', () => {
  let n = 0;
  for (const c of CASES) {
    const s = createSession();
    for (const step of c.steps) {
      const t = findTarget(step.target);
      const r = t.run(s, t.validate(step.input));
      const trace = traceFor(r);
      assert.deepEqual(assertTrace(trace), [], `${c.id}`);
      assert.equal(trace.source, 'mock');
      assert.ok(trace.decisions.length >= 1 && trace.decisions.every((d) => d.basis === 'checked'));
      assert.equal(trace.response.status, r.verdict === 'refused' ? 403 : 200);
      assert.match(trace.request.url, /^https:\/\/[a-z.]+\.example\//);
      assert.equal(trace.request.url, traceUrl(r.target));
      assert.match(trace.request.headers.authorization, /^Bearer MOCK-caller \(a lab mock value, not a credential\)$/);
      assert.equal(trace.request.headers.accept, undefined, 'a header the lab does not send is not shown');
      n += 1;
    }
  }
  assert.ok(n >= 30);
});

test('the trace holds the exact request and the exact response of the run, and no value the vault card must never show', async () => {
  const t = findTarget('vault'); const s = createSession();
  const r = t.run(s, t.validate({ action: 'fetch', backend: 'orders-api' }));
  const trace = traceFor(r);
  assert.deepEqual(trace.request.body, r.request); assert.deepEqual(trace.response.body, r.response);
  assert.doesNotMatch(JSON.stringify(trace), /lab-mock-credential/);
});
