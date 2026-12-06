// The shared fictional airline is the default story. Cover fresh defaults, overrides, other verticals and every one of
// the lab's worked-case results, traces and observability records. The copied canonical test separately pins the package.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_VERTICAL, VERTICALS, castFor, verticalFrom } from '../src/cast.js';
import { validateConfig, castForVertical, publicConfig } from '../src/customer.js';
import { buildStories } from '../src/stories.js';
import { buildTalkTrack } from '../src/talkTrack.js';
import { buildDiagram } from '../src/diagramData.js';
import { CASES } from '../src/cases.js';
import { createSession } from '../src/session.js';
import { findTarget } from '../src/targets/index.js';
import { traceFor } from '../src/runTrace.js';
import { eventsFor, buildRunRecord, spanMs } from '../src/runObs.js';
import { startLab } from './helpers.js';
import { AIRLINE, findRetiredNames } from '../src/brand/airlineBrand.js';

const OTHER_BRANDS = ['Northwind Retail', 'Fabrikam Bank', 'Contoso Health'];
const root = new URL('../../', import.meta.url);

// Mutation evidence: this fails against origin/main's old literal and if the loader override is removed.
test('the default vertical is airlines and a fresh config shows the shared airline', () => {
  assert.equal(DEFAULT_VERTICAL, AIRLINE.vertical);
  const fresh = validateConfig({});
  assert.equal(fresh.config.vertical, 'airlines');
  assert.equal(fresh.config.cast.castBrand, AIRLINE.name);
  assert.equal(VERTICALS.airlines.cast.castBrand, AIRLINE.name);
});

test('an unknown or missing vertical falls back to the airline default and does not throw', () => {
  for (const bad of ['mining', '', undefined, null, 7, '__proto__']) assert.equal(verticalFrom(bad), AIRLINE.vertical, String(bad));
  assert.equal(castFor('mining').castBrand, AIRLINE.name);
  assert.equal(validateConfig({ vertical: 'mining' }).config.vertical, AIRLINE.vertical);
});

test('retail, health and finance retain their own brands and no shared airline leaks into them', () => {
  for (const id of ['retail', 'health', 'finance']) {
    const c = validateConfig({ vertical: id });
    assert.deepEqual(c.warnings, [], id);
    assert.equal(c.config.vertical, id);
    assert.equal(c.config.cast.castBrand, VERTICALS[id].cast.castBrand);
    const text = JSON.stringify([buildStories(c.config.cast), buildTalkTrack(c.config.cast)]);
    assert.ok(text.includes(VERTICALS[id].cast.castBrand), id);
    assert.ok(!text.includes(AIRLINE.name), id);
    assert.deepEqual(findRetiredNames(text), [], id);
  }
  assert.deepEqual(OTHER_BRANDS.map((b) => Object.values(VERTICALS).some((v) => v.cast.castBrand === b)), [true, true, true]);
});

test('an explicit customer brand override still wins over the shared default', () => {
  const customer = validateConfig({ cast: { brand: 'Acme Air' } });
  assert.deepEqual(customer.warnings, []);
  assert.equal(customer.config.cast.castBrand, 'Acme Air');
  assert.ok(JSON.stringify(buildStories(customer.config.cast)).includes('Acme Air'));
  assert.equal(castForVertical(customer, undefined).vertical, AIRLINE.vertical);
  assert.equal(publicConfig(customer).name, 'Q4 Targets LAB', 'the public config stays the existing shape');
});

test('the airline run carries none of the retired names: stories, diagram and all worked-case evidence', async () => {
  const cast = castFor(DEFAULT_VERTICAL);
  const rendered = [buildStories(cast), buildTalkTrack(cast), buildDiagram(cast, 'q4-targets')];
  assert.ok(JSON.stringify(rendered).includes(AIRLINE.name));
  assert.deepEqual(findRetiredNames(JSON.stringify(rendered)), []);
  const BASE = Date.parse('2026-12-06T00:00:00.000Z');
  for (const c of CASES) {
    const session = createSession();
    for (const [i, step] of c.steps.entries()) {
      const target = findTarget(step.target);
      const result = target.run(session, target.validate(step.input));
      const events = eventsFor(result.events, { baseMs: BASE });
      const run = { id: `brand-${c.id}-${i}`, startedAt: new Date(BASE).toISOString(), endedAt: new Date(BASE + spanMs(events, BASE)).toISOString(), events };
      const evidence = { result, events, record: await buildRunRecord(run, { clock: () => BASE }), trace: traceFor(result) };
      assert.deepEqual(findRetiredNames(JSON.stringify(evidence)), [], `${c.id} step ${i}`);
    }
  }
});

test('the default API answers carry the shared airline and no retired name', async () => {
  const lab = await startLab();
  try {
    const story = (await lab.get('/api/stories')).json;
    assert.equal(story.vertical, AIRLINE.vertical);
    assert.equal(story.cast.castBrand, AIRLINE.name);
    assert.deepEqual(story.verticals.map((v) => v.id), ['airlines', 'finance', 'health', 'retail']);
    const text = [story, (await lab.get('/api/targets')).json, (await lab.get('/api/info')).json, (await lab.get('/api/diagram')).json].map((j) => JSON.stringify(j)).join('\n');
    assert.deepEqual(findRetiredNames(text), []);
    assert.equal((await lab.get('/api/stories?vertical=retail')).json.cast.castBrand, 'Northwind Retail');
    assert.equal((await lab.get('/api/stories?vertical=nope')).status, 400, 'an unknown pack in the picker is still refused');
  } finally { await lab.close(); }
});

test('the shipped example names the shared airline and stays valid', async () => {
  const { readFile } = await import('node:fs/promises');
  const example = JSON.parse(await readFile(new URL('customer.config.example.json', root), 'utf8'));
  assert.equal(example.vertical, AIRLINE.vertical);
  assert.equal(example.cast.brand, AIRLINE.name);
  assert.deepEqual(validateConfig(example).warnings, []);
});
