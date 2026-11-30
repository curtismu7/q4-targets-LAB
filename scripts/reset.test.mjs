import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp, startHttpServer } from '../server/src/app.js';
import { validateConfig } from '../server/src/customer.js';
import { createHealth } from '../server/src/health.js';
import { reset } from './reset.mjs';

async function lab() {
  const health = createHealth({ demoId: 'test', demoName: 'test', runChecks: () => [], allPassed: () => true, intervalMs: 3_600_000 });
  const { server, url } = await startHttpServer({ port: 0, host: '127.0.0.1', app: createApp({ health, customer: validateConfig({}), log: () => {} }) });
  const base = url.replace(/\/$/, '');
  const run = (ws) => fetch(`${base}/api/target/jit/run`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base, 'x-workspace': ws }, body: JSON.stringify({ action: 'advance', ms: 1000 }) });
  const clock = async (ws) => (await (await fetch(`${base}/api/state`, { headers: { 'x-workspace': ws } })).json()).jit.clockMs;
  return { base, run, clock, stop: () => { health.stop(); return new Promise((r) => server.close(r)); } };
}

test('npm run reset takes a workspace id: it clears that workspace only, and the default when none is given', async () => {
  const l = await lab();
  try {
    await l.run('default'); await l.run('alpha'); await l.run('beta');
    assert.deepEqual([await l.clock('default'), await l.clock('alpha'), await l.clock('beta')], [1000, 1000, 1000]);
    const a = await reset(l.base, 'alpha');
    assert.deepEqual([a.reset, a.workspace, a.cleared], ['ok', 'alpha', 1]);
    assert.deepEqual([await l.clock('default'), await l.clock('alpha'), await l.clock('beta')], [1000, 0, 1000]);
    assert.equal((await reset(l.base)).workspace, 'default');
    assert.deepEqual([await l.clock('default'), await l.clock('beta')], [0, 1000]);
    assert.equal((await reset(l.base)).cleared, 0, 'a second Reset changes nothing');
  } finally { await l.stop(); }
});

test('reset refuses a bad workspace id and any host that is not loopback', async () => {
  await assert.rejects(() => reset('http://127.0.0.1:1', 'Bad Id'), /workspace must be/);
  await assert.rejects(() => reset('http://lab.example:7851', 'default'), /loopback only/);
});
