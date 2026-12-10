import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp, startHttpServer } from '../src/app.js';
import { startLab } from './helpers.js';
import { BANNER, NOT_REAL } from '../src/banner.js';
import { statusFor } from '../src/releaseStatus.js';
import { SAMPLES as GQL } from '../src/targets/graphql.js';

const run = (lab, id, body, headers) => lab.send('POST', `/api/target/${id}/run`, body, headers);

test('GET /api/shelf answers the Demo Shelf URL from SHELF_URL (trailing slash trimmed), and null when unset', async () => {
  const lab = await startLab({ env: { SHELF_URL: 'https://shelf.example:8443/demo-shelf/' } });
  try {
    const r = await lab.get('/api/shelf');
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { shelfUrl: 'https://shelf.example:8443/demo-shelf' });
  } finally { await lab.close(); }
  const none = await startLab({ env: {} });
  try { assert.deepEqual((await none.get('/api/shelf')).json, { shelfUrl: null }); } finally { await none.close(); }
});

test('GET /api/health is demo-health/1; /api/info is Mock only with a plain reason for Real, and carries the banner', async () => {
  const lab = await startLab();
  try {
    const h = (await lab.get('/api/health')).json;
    assert.equal(h.schema, 'demo-health/1');
    const own = createApp({ runChecks: () => [] }); // the app's own health: its id, and Mock only
    const { server, url } = await startHttpServer({ port: 0, host: '127.0.0.1', app: own });
    try {
      const o = await (await fetch(`${url}api/health`)).json();
      assert.deepEqual([o.schema, o.mode, o.demo.id, o.state], ['demo-health/1', 'mock-only', 'q4-targets-lab', 'ready']);
    } finally { own.locals.health.stop(); await new Promise((r) => server.close(r)); }
    const i = (await lab.get('/api/info')).json;
    assert.deepEqual([i.source, i.realAvailable, i.tier, i.deckItems], ['mock', false, 'Demo', 7]);
    assert.equal(i.realReason, NOT_REAL); assert.equal(i.banner, BANNER);
    assert.match(i.banner, /targets, not commitments/);
    assert.equal(i.targets.length, 7);
  } finally { await lab.close(); }
});

test('rule 19: POST /api/mode takes exactly { source }; mock is a no-op, real and live are 409 with the reason, anything else is 400', async () => {
  const lab = await startLab();
  try {
    assert.deepEqual((await lab.send('POST', '/api/mode', { source: 'mock' })).json, { source: 'mock', realAvailable: false });
    for (const source of ['real', 'live']) { const r = await lab.send('POST', '/api/mode', { source }); assert.deepEqual([r.status, r.json.error, r.json.message], [409, 'real_not_available', NOT_REAL], source); }
    for (const body of [{}, { source: 'x' }, { source: 'mock', extra: 1 }, { source: 5 }, [], 'real']) assert.equal((await lab.send('POST', '/api/mode', body)).status, 400, JSON.stringify(body));
    assert.equal((await lab.get('/api/info')).json.source, 'mock', 'a refused switch changes nothing');
  } finally { await lab.close(); }
});

test('GET /api/targets: seven cards, each with its per-card honesty lines and a list of what the lab invented (1.14.0)', async () => {
  const lab = await startLab();
  try {
    const t = (await lab.get('/api/targets')).json;
    assert.deepEqual(t.targets.map((x) => x.id), ['jit', 'vault', 'opa', 'cloud', 'edr', 'graphql', 'inspect']);
    assert.deepEqual(t.targets.map((x) => x.number), [1, 2, 3, 4, 5, 6, 7]);
    for (const c of t.targets) {
      const expected = statusFor(c.id);
      assert.equal(c.chip, expected.chip, c.id);
      assert.equal(c.roadmapLine, expected.roadmapLine, c.id);
      assert.equal(c.unverifiedLine, expected.unverifiedLine, c.id);
      assert.equal(c.released, expected.released, c.id);
      assert.ok(c.labInvented.length >= 3 && c.idea.length > 40 && c.deck.length > 10, c.id);
      if (expected.released) {
        assert.match(JSON.stringify(c), /Released in 1\.14\.0/, c.id);
        assert.ok(c.releaseNotesBlock && c.releaseNotesBlock.title.includes('1.14.0'), `${c.id} carries the release-notes block`);
      } else {
        assert.match(JSON.stringify(c), /Target, not shipped/, c.id);
      }
    }
    assert.ok(t.fixtures.opa.rules.native.length && t.fixtures.cloud.fleet.length === 12);
  } finally { await lab.close(); }
});

test('POST /api/target/:id/run: each target answers a mock result, never claims a measurement, and leaves a run record', async () => {
  const lab = await startLab();
  try {
    const bodies = {
      jit: { action: 'grant', peer: 'fares-agent', capability: 'quote-fare', ttlSec: 60 }, vault: { action: 'fetch', backend: 'orders-api' },
      opa: { agent: 'booking-agent', tool: 'read-itinerary', dataClass: 'internal', region: 'us' }, cloud: { view: 'target', instance: 'c-gate-us-04', action: 'quarantine' },
      edr: { device: 'dev-0101.example', process: 'agent-runtime-signed' }, graphql: { document: GQL.query }, inspect: { channel: 'voice', text: 'hello there' },
    };
    for (const [id, body] of Object.entries(bodies)) {
      const r = await run(lab, id, body);
      assert.equal(r.status, 200, id);
      assert.equal(r.json.mock, true); assert.equal(r.json.target, id); assert.match(r.json.runId, /^run-\d+$/);
      assert.ok(r.json.steps.length >= 2 && r.json.headline && r.json.word && r.json.request && r.json.response, id);
      assert.equal(r.json.events, undefined, 'the raw events stay on the server');
      assert.doesNotMatch(JSON.stringify(r.json), /measured|verified by|tested against/i, id);
      const o = (await lab.get('/api/run-observability')).json;
      assert.equal(o.run.targetId, id);
      assert.ok(o.record, id);
    }
    assert.equal((await lab.get('/api/info')).json.runsSinceReset, 7);
  } finally { await lab.close(); }
});

test('refused input: an unknown target is a 404; a bad field, a stray field, a wrong type, a prototype key and an oversize body are named 4xx errors and create nothing', async () => {
  const lab = await startLab();
  try {
    const w = { 'x-workspace': 'never-built' };
    assert.equal((await run(lab, 'nope', {}, w)).status, 404);
    for (const id of ['__proto__', 'constructor', 'toString', '..%2Fx']) assert.equal((await run(lab, id, {}, w)).status, 404, id);
    const bad = [
      ['jit', { action: 'grant', peer: 'fares-agent', capability: 'quote-fare', ttlSec: 0 }], ['jit', { action: 'grant', peer: 'fares-agent', capability: 'quote-fare', ttlSec: 3601 }],
      ['jit', { action: 'grant', peer: 'fares-agent', capability: 'quote-fare', ttlSec: 1.5 }], ['jit', { action: 'grant', peer: 'fares-agent', capability: 'quote-fare', ttlSec: '60' }],
      ['jit', { action: 'call', peer: 'fares-agent', capability: 'read-balance' }], ['jit', { action: 'advance', ms: 3_600_001 }], ['jit', { action: 'advance', ms: -1 }], ['jit', { action: 'advance', ms: null }],
      ['jit', { action: 'call', peer: '<script>', capability: 'quote-fare' }], ['jit', {}], ['jit', []], ['vault', { action: 'fetch', backend: 'elsewhere.example' }], ['vault', { action: 'vault', up: 'no' }],
      ['opa', { agent: 'x', tool: 'read-itinerary', dataClass: 'public', region: 'eu' }], ['opa', { agent: 'ops-agent', tool: 'read-itinerary', dataClass: 'public', region: 'eu', opaUp: 1 }],
      ['cloud', { view: 'target', instance: 'x', action: 'delete' }], ['edr', { device: 'dev-0101.example', process: 'x' }], ['graphql', { document: 'q'.repeat(2001) }], ['graphql', { doc: 'x' }],
      ['inspect', { channel: 'voice', text: 'a'.repeat(1001) }], ['inspect', { channel: 'voice', text: 'bell\u0007' }],
    ];
    for (const [id, body] of bad) { const r = await run(lab, id, body, w); assert.deepEqual([r.status, r.json.error], [400, 'invalid_request'], `${id} ${JSON.stringify(body).slice(0, 60)}`); }
    assert.equal((await run(lab, 'jit', JSON.parse('{"action":"advance","ms":1,"__proto__":{"x":1}}'), w)).status, 400);
    const big = await lab.send('POST', '/api/target/graphql/run', JSON.stringify({ document: `${'x'.repeat(20000)}` }), w);
    assert.deepEqual([big.status, big.json.error], [413, 'too_large']);
    assert.equal((await lab.send('POST', '/api/target/jit/run', '{"action":', w)).json.error, 'bad_json');
    assert.equal((await lab.send('POST', '/api/target/jit/run', 'x', { ...w, 'content-type': 'text/plain' })).status, 415);
    // None of those built the workspace: it is created by the first accepted request only.
    const first = await lab.get('/api/state', w);
    assert.equal(first.headers.get('x-workspace-fresh'), '1', 'the workspace did not exist before this call');
  } finally { await lab.close(); }
});

test('hostile text is returned as inert JSON, never interpreted: HTML in a GraphQL document and an inspected text stay text', async () => {
  const lab = await startLab();
  try {
    const doc = '<img src=x onerror=alert(1)> query { flights }';
    const r = await run(lab, 'graphql', { document: doc });
    assert.equal(r.status, 200); assert.equal(r.json.verdict, 'refused'); assert.equal(r.json.request.document, doc);
    assert.match(r.headers.get('content-type'), /application\/json/);
    const t = await run(lab, 'inspect', { channel: 'image', text: '</script><script>alert(1)</script>' });
    assert.equal(t.json.request.text, '</script><script>alert(1)</script>');
  } finally { await lab.close(); }
});

test('safety: a foreign Host is 421, a cross-origin write is 403, GET /api/state shows clock, grants and the vault', async () => {
  const lab = await startLab();
  try {
    const hostStatus = (host) => new Promise((resolve, reject) => { const u = new URL(lab.base); http.get({ host: u.hostname, port: u.port, path: '/api/info', headers: { host } }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', reject); });
    assert.equal(await hostStatus('evil.example'), 421);
    assert.equal(await hostStatus('127.0.0.1.evil.example'), 421);
    assert.equal(await hostStatus('localhost:7851'), 200);
    assert.equal((await lab.send('POST', '/api/reset', {}, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await lab.send('POST', '/api/reset', {}, { 'sec-fetch-site': 'cross-site' })).status, 403);
    const s = (await lab.get('/api/state')).json;
    assert.deepEqual(Object.keys(s).sort(), ['jit', 'vault']);
    assert.deepEqual([s.jit.clockMs, s.vault.vaultUp, s.vault.fetches], [0, true, 0]);
    assert.equal((await lab.get('/api/nothing')).status, 404);
    assert.match((await lab.get('/api/nothing')).headers.get('content-type'), /json/);
  } finally { await lab.close(); }
});

test('every decision writes one stdout line without any input text, and a run record lists simulated rows only', async () => {
  const lines = [];
  const lab = await startLab({ log: (l) => lines.push(l) });
  try {
    await run(lab, 'graphql', { document: 'query { flights } # secret-looking-text' });
    assert.ok(lines.length >= 2);
    for (const l of lines) { assert.match(l, /^\d{4}-\d\d-\d\dT.* q4-targets-lab decision step=\S+ actor=\S+ result=(passed|stopped|unclear) run=run-1$/); assert.doesNotMatch(l, /flights|secret/); }
    const o = (await lab.get('/api/run-observability')).json;
    assert.ok(o.record); assert.equal(o.streams.length, 2);
    assert.match(o.streams[0].streams, /this lab does not/);
    assert.equal(o.streams[1].product, 'Any Q4 product');
    assert.match(o.streams[1].lives, /this lab calls no product and has no log reader/);
    assert.match(o.streams[1].streams, /no product logs are read or shipped by this lab/);
    assert.doesNotMatch(JSON.stringify(o.streams), /none exists|no Q4 product exists/);
    assert.doesNotMatch(JSON.stringify(o.record), /"tag":"logged"/, 'nothing is called logged: the lab reads no log');
  } finally { await lab.close(); }
});
