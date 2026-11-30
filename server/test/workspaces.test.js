import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspaces, validWorkspace, MAX_WORKSPACES } from '../src/workspaces.js';
import { startLab } from './helpers.js';

test('workspaces: default exists, ids are validated, the cap spares the default, reset gives the slot back', () => {
  const ws = createWorkspaces({ build: (id) => ({ id }), max: 2 });
  assert.equal(ws.get().id, 'default');
  ws.get('a'); ws.get('b');
  ws.get('a'); // a is now the most recently used
  assert.equal(ws.get('c').id, 'c');
  assert.deepEqual(ws.ids().sort(), ['a', 'c', 'default'], 'the least recently used (b) was forgotten, never a refusal, and the default stays');
  ws.reset('a');
  assert.deepEqual(ws.ids().sort(), ['c', 'default']);
  for (const bad of ['', 'A', '-x', 'a'.repeat(33), 'a b', '__proto__', 5, null]) assert.equal(validWorkspace(bad), false, String(bad));
  assert.throws(() => ws.get('Bad Id'), (e) => e.code === 'bad_workspace');
  assert.equal(MAX_WORKSPACES, 20);
});

test('the clock, the grants, the vault and the last run are per workspace; Reset clears one only, and twice is the same as once', async () => {
  const lab = await startLab();
  try {
    const w = (id) => ({ 'x-workspace': id });
    const grant = { action: 'grant', peer: 'fares-agent', capability: 'quote-fare', ttlSec: 60 };
    assert.equal((await lab.send('POST', '/api/target/jit/run', grant, w('alpha'))).status, 200);
    assert.equal((await lab.send('POST', '/api/target/jit/run', { action: 'advance', ms: 5000 }, w('alpha'))).json.state.clockMs, 5000);
    assert.equal((await lab.get('/api/state', w('alpha'))).json.jit.grants.length, 1);
    assert.equal((await lab.get('/api/state')).json.jit.grants.length, 0, 'the default workspace has no grant');
    assert.equal((await lab.get('/api/state')).json.jit.clockMs, 0, 'the default clock did not move');
    assert.equal((await lab.get('/api/run-observability')).json.record, null, 'the default workspace has no run');
    assert.ok((await lab.get('/api/run-observability', w('alpha'))).json.record);
    // The same call in the default workspace has no grant: grants are not shared between workspaces.
    assert.equal((await lab.send('POST', '/api/target/jit/run', { action: 'call', peer: 'fares-agent', capability: 'quote-fare' })).json.code, 'no_grant');
    const r = await lab.send('POST', '/api/reset', {}, w('alpha'));
    assert.equal(r.json.workspace, 'alpha'); assert.equal(r.json.cleared, 2);
    const again = await lab.send('POST', '/api/reset', {}, w('alpha'));
    assert.deepEqual([again.status, again.json.reset, again.json.cleared], [200, 'ok', 0], 'a second Reset is the same as the first');
    assert.equal((await lab.get('/api/run-observability', w('alpha'))).json.record, null);
    assert.equal((await lab.get('/api/state', w('alpha'))).json.jit.grants.length, 0, 'alpha is back to its start');
    assert.equal((await lab.get('/api/info', w('alpha'))).json.workspace, 'alpha');
    assert.equal((await lab.get('/api/info')).json.runsSinceReset, 1, 'the default workspace was not reset');
  } finally { await lab.close(); }
});

test('a malformed X-Workspace is a 400 with a message, never silently the default; past the cap the oldest workspace is forgotten, not a lock-out', async () => {
  const lab = await startLab();
  try {
    for (const bad of ['Bad Id', '../x', 'A', 'a'.repeat(40)]) {
      const r = await lab.get('/api/state', { 'x-workspace': bad });
      assert.deepEqual([r.status, r.json.error], [400, 'bad_workspace'], bad);
    }
    await lab.send('POST', '/api/target/jit/run', { action: 'advance', ms: 1000 }, { 'x-workspace': 'w0' }); // w0 is the oldest
    for (let i = 1; i < MAX_WORKSPACES; i++) assert.equal((await lab.get('/api/state', { 'x-workspace': `w${i}` })).status, 200);
    assert.equal((await lab.get('/api/state', { 'x-workspace': 'one-too-many' })).status, 200, 'a new tab past the cap is admitted');
    assert.equal((await lab.get('/api/state', { 'x-workspace': 'w0' })).json.jit.clockMs, 0, 'the oldest workspace (w0) was forgotten: it starts fresh');
    assert.equal((await lab.get('/api/state')).status, 200, 'the default workspace is always admitted');
    assert.equal((await lab.send('POST', '/api/reset', {}, { 'x-workspace': 'w5' })).status, 200);
  } finally { await lab.close(); }
});
