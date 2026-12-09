import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { DIAGRAM_NAMES, buildDiagram, hasDiagram, rawDiagram, diagramProblems } from '../src/diagramData.js';
import { castFor } from '../src/cast.js';
import { startLab } from './helpers.js';

const dir = new URL('../diagrams/', import.meta.url);

test('the diagram is diagram-studio/1 data, loaded by name, valid under the studio\'s own checks, and its file matches the pin', () => {
  assert.deepEqual(DIAGRAM_NAMES, ['q4-targets']);
  const doc = rawDiagram('q4-targets');
  assert.deepEqual(diagramProblems(doc), []);
  assert.equal(doc.schema, 'diagram-studio/1'); assert.equal(doc.id, 'q4-targets');
  const pin = fs.readFileSync(new URL('diagrams.sha256', dir), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/));
  assert.deepEqual(pin.map(([, f]) => f), ['q4-targets.json']);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL('q4-targets.json', dir))).digest('hex'), pin[0][0], 'the data file was edited: re-pin it');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['diagrams.sha256', 'q4-targets.json'], 'no other diagram file hides here');
});

test('the shape the page reads has one step per arrow, in the data\'s order, with the boxes\' own positions; no number is left in a label', () => {
  const d = buildDiagram(castFor('retail'), 'q4-targets');
  const raw = rawDiagram('q4-targets');
  assert.equal(d.steps.length, raw.steps.flatMap((s) => s.edges).length);
  assert.deepEqual(d.nodes.map((n) => [n.id, n.x, n.y]), raw.nodes.map((n) => [n.id, n.x, n.y]));
  for (const s of d.steps) assert.ok(d.nodes.some((n) => n.id === s.from) && d.nodes.some((n) => n.id === s.to));
  assert.ok(d.steps.every((s) => s.label && s.title && s.say));
  assert.ok(d.steps.every((s) => !/^\d/.test(s.label)));
  assert.equal(d.nodes.length, 9);
});

test('the diagram keeps the five unchanged cards byte-identical, marks only cards 5/6 as released and explains field-level GraphQL', () => {
  const raw = rawDiagram('q4-targets');
  assert.equal(raw.nodes.filter((n) => n.sub.includes('Target, not shipped')).length, 5);
  assert.deepEqual(raw.nodes.filter((n) => n.sub.includes('Target, not shipped')).map((n) => n.id), ['peer', 'vault', 'opa', 'cloud', 'media']);
  assert.ok(raw.nodes.filter((n) => ['edr', 'gql'].includes(n.id)).every((n) => n.sub.includes('Released in 1.14.0')));
  assert.match(raw.lede, /two now appear in the 1\.14\.0 release notes; five are still targets/);
  assert.match(raw.lede, /UNVERIFIED: nothing here ran against a product/);
  assert.match(raw.nodes.find((n) => n.id === 'gql').sub[0], /authorize fields through narrowing layers/);
  assert.match(raw.steps.find((s) => s.edges.includes(6)).what, /deny.*whole call/i);
});

test('GET /api/diagram by name; default name; an unknown name is a 404 and never reads a path; a bad vertical is a 400', async () => {
  const lab = await startLab();
  try {
    const a = (await lab.get('/api/diagram?name=q4-targets')).json;
    assert.equal(a.name, 'q4-targets'); assert.equal(a.steps.length, 8);
    assert.equal((await lab.get('/api/diagram')).json.name, 'q4-targets');
    for (const bad of ['nope', '../package', '..%2Fpackage', 'q4-targets.json', '__proto__', 'constructor']) {
      const r = await lab.get(`/api/diagram?name=${bad}`);
      assert.deepEqual([r.status, r.json.error], [404, 'unknown_diagram'], bad);
    }
    assert.equal((await lab.get('/api/diagram?name[]=x')).status, 404);
    assert.equal((await lab.get('/api/diagram?vertical=nope')).status, 400);
    assert.equal(hasDiagram('toString'), false);
  } finally { await lab.close(); }
});
