import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { parity } from '../src/story/captions.js';
import { checkPin } from '../../scripts/story-checkPin.mjs';
import { getCaptionsPath, loadCaptions, resetCaptionsCache, storyResponse } from '../src/storyRoute.js';
import { STEPS, STORY_ONLY, scriptKeys } from '../../web/src/storyScript.js';
import { startLab } from './helpers.js';

const root = fileURLToPath(new URL('../..', import.meta.url));

test('story: the vendored Story files match their pin (an edited copy fails CI)', () => {
  assert.deepEqual(checkPin(root), []);
});

test('story: every caption key has a step in the script and every step has wording (the parity test), and it fails on drift', () => {
  const captions = loadCaptions();
  assert.deepEqual(parity(captions, scriptKeys()), []);
  const missingWording = { ...captions, steps: Object.fromEntries(Object.entries(captions.steps).filter(([k]) => k !== 'jit_intro')) };
  assert.deepEqual(parity(missingWording, scriptKeys()), ['the demo has step "jit_intro" but captions.md does not']);
  assert.deepEqual(parity(captions, { ...scriptKeys(), steps: [...scriptKeys().steps, 'brand_new'] }), ['the demo has step "brand_new" but captions.md does not']);
});

test('story: the script walks the seven cards in order, an intro and a run each; every intro is the prompt step that presses its card\'s run button, every run step waits for the run; there are no Real-only steps', () => {
  const bubbles = STEPS.filter((s) => s.type === 'bubble' && !STORY_ONLY.includes(s.key));
  assert.deepEqual(bubbles.map((s) => s.key), ['jit', 'vault', 'opa', 'cloud', 'edr', 'graphql', 'inspect'].flatMap((t) => [`${t}_intro`, `${t}_run`]));
  for (const t of ['jit', 'vault', 'opa', 'cloud', 'edr', 'graphql', 'inspect']) {
    const run = STEPS.find((s) => s.key === `${t}_run`);
    const intro = STEPS.find((s) => s.key === `${t}_intro`);
    assert.equal(run.trigger, 'run-done'); assert.equal(run.prompt, undefined, 'the run step waits for the run; it is not a prompt');
    assert.equal(intro.prompt.press, `[data-testid=run-${t}]`, `${t}_intro is the prompt step: it presses the card's run button`);
    assert.equal(intro.target, `[data-testid=run-${t}]`); assert.equal(intro.open, t, `${t}_intro opens its card`);
  }
  assert.deepEqual(STEPS.filter((s) => s.modes?.includes('real')), []);
  assert.equal(STEPS[0].key, 'opening'); assert.equal(STEPS.at(-1).key, 'closing');
});

test('story (rule 29): the first page the viewer sees has a header naming the demo', () => {
  const c = loadCaptions();
  assert.ok(c.opening.header && c.opening.header.length > 3);
  assert.equal(c.opening.header, 'Seven Q4 2026 deck items: two in 1.14.0, five still targets');
  assert.match(c.steps.edr_intro.text, /Defender/);
  assert.match(c.steps.graphql_intro.text, /field-level access/);
  assert.match(c.steps.graphql_intro.text, /agent-key layer.*lab's assumption/i);
  assert.match(c.steps.graphql_run.text, /deny.*whole document/i);
  assert.match(c.opening.verdict, /two appear in the 1\.14\.0 release notes; five are targets/i);
  assert.match(c.closing.verdict, /Two release-note items, five targets/);
  assert.match(c.closing.verdict, /UNVERIFIED/);
  assert.match(c.closing.verdict, /nothing ran against a product/);
});

test('story: the wording never reads as a product behaviour or a measurement, and is public-safe', () => {
  const text = readFileSync(getCaptionsPath(), 'utf8');
  assert.doesNotMatch(text, /\b(was measured|measured on|verified by|tested against|will ship|ships in Q4|generally available)\b/i);
  const j = (...p) => p.join('');
  const pattern = new RegExp(`${j('ping-', 'devops')}\\.com|${j('proc', 'yon')}|sk-ant|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}`, 'i');
  assert.equal(pattern.test(text), false);
  const caps = loadCaptions();
  for (const [k, s] of Object.entries(caps.steps)) assert.ok(s.text.split(/\s+/).length <= 60, `${k} is short enough to read`);
});

test('story: GET /api/story serves the parsed wording and its hash; a broken file is a 500 that names the problem and never a path', async () => {
  const lab = await startLab();
  try {
    const r = await lab.get('/api/story');
    assert.equal(r.status, 200);
    assert.ok(r.json.opening.title && r.json.steps.jit_intro);
    assert.equal(r.json.sourceSha256, createHash('sha256').update(readFileSync(getCaptionsPath())).digest('hex'));
    assert.doesNotMatch(r.text, /\/Users\//);
  } finally { await lab.close(); }
  const dir = mkdtempSync(join(tmpdir(), 'story-'));
  const bad = join(dir, 'captions.md');
  writeFileSync(bad, '# Step: x\n\n## Title\nonly a title\n');
  const broken = storyResponse(bad);
  assert.equal(broken.status, 500);
  assert.match(broken.body.error, /^Story wording could not be read: captions\.md: step "x" needs both a "## Title" and a "## Text" section$/);
  const missing = storyResponse(join(dir, 'missing.md'));
  assert.equal(missing.status, 500);
  assert.equal(JSON.stringify(missing.body).includes(dir), false, 'the 500 never carries a server path');
  resetCaptionsCache();
});

test('story: a fix to captions.md shows without a restart (the wording is read again when the file changes)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'story-'));
  const file = join(dir, 'captions.md');
  const slide = (t) => `# Opening Slide\n\n## Header\nh\n\n## Title\n${t}\n\n## Lead\nl\n\n## Column A: a\n- x\n\n## Column B: b\n- y\n\n## Verdict\nv\n\n---\n\n`;
  const doc = (t) => slide(t) + slide('c').replace('# Opening Slide', '# Closing Slide');
  writeFileSync(file, doc('first'));
  assert.equal(loadCaptions(file).opening.title, 'first');
  writeFileSync(file, doc('second'));
  utimesSync(file, new Date(), new Date(Date.now() + 5000));
  assert.equal(loadCaptions(file).opening.title, 'second');
});
