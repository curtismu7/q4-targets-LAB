import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BANNER, UNVERIFIED, SOURCED, LAB_MODEL, NOT_REAL } from '../src/banner.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const files = [];
(function walk(d) {
  for (const n of fs.readdirSync(d)) {
    if (['node_modules', '.git', 'dist'].includes(n)) continue;
    const p = path.join(d, n);
    if (fs.statSync(p).isDirectory()) walk(p); else files.push(p);
  }
})(ROOT);
const ATTRIBUTION = new RegExp(['Co-Authored-', 'By|Generated', ' with|claude\\.com/claude', '-code'].join(''), 'i'); // built from parts so this file does not match itself
const text = (p) => fs.readFileSync(p, 'utf8');
// The shared check script names the patterns it searches for, and the CI workflow files name the CI tool's download host: those are the files the scans skip.
const mine = files.filter((p) => !p.endsWith('package-lock.json') && !p.endsWith('.sha256') && !p.endsWith('check-no-ai-attribution.sh') && !p.includes(`${path.sep}.github${path.sep}`));

// Files copied byte for byte from the family's shared components (each pinned by its own test) or from a shared tool: their text is not this lab's.
const VENDORED = [/web\/src\/(diagram-kit|top-menu|floating-dialog|gateway-trace|run-observability|talk-track|story)\//, /web\/src\/components\/(JsonPane|jsonpane)/, /web\/src\/standalone-ui\.css$/,
  /server\/src\/(gatewayTrace|runObservability|diagramStudioValidate|health|doctor)\.js$/, /server\/src\/story\//, /scripts\/(run-observability-checkPin|story-checkPin|check-ui-standard)\./, /docs\/content-pack\.schema\.json$/];
const OWN_REPO = /^github\.com\/curtismu7\/q4-targets-LAB(\/|$)/i;

test('every host named in this lab\'s own text is loopback, .example or .invalid, or this lab\'s own repo (the apex example.com is not allowed)', () => {
  const bad = [];
  for (const p of mine.filter((f) => !VENDORED.some((re) => re.test(f.split(path.sep).join('/'))))) {
    for (const m of text(p).matchAll(/\b(?:https?|wss?):\/\/([^\s"'`<>\\)#?]+)/gi)) {
      const h = m[1].replace(/:\d+(?=\/|$)/, '').toLowerCase();
      const host = h.split('/')[0];
      if (!(/^(localhost|127\.0\.0\.1|\[::1\]|::1)$/.test(host) || /(^|\.)(example|invalid)$/.test(host) || host === 'local.ping-devops.com' || host === '${host}' || host.includes('${') || OWN_REPO.test(h))) bad.push(`${path.relative(ROOT, p)}: ${h}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('no AI attribution and no key-looking secret in any tracked text', () => {
  for (const p of mine) {
    const t = text(p);
    assert.doesNotMatch(t, ATTRIBUTION, p);
    assert.doesNotMatch(t, /\bsk-(?!MOCK-)[A-Za-z0-9_-]{8,}/, p);
  }
});

test('no identifier from another project: the scaffold\'s own identity is gone from this lab\'s own text', () => {
  const j = (...p) => p.join('');
  const old = new RegExp([j('semantic', '-cache'), j('Semantic ', 'Cache'), j('embedding', ' model'), j('vector', 'Redis'), j('psc', '\\.'), j('PSC', '_')].join('|'));
  const hits = mine.filter((f) => !VENDORED.some((re) => re.test(f.split(path.sep).join('/'))) && /\.(js|jsx|mjs|md|json|yml|sh|css|html)$/.test(f) && !/README\.md$|CLAUDE\.md$|content-pack\.schema/.test(f)).filter((f) => old.test(text(f))).map((f) => path.relative(ROOT, f));
  assert.deepEqual(hits, []);
});

test('the banner and the honesty lists: simulated previews of targets with two now in the 1.14.0 notes; Real stays locked (this lab does not call any product)', () => {
  assert.match(BANNER, /^SIMULATED PREVIEWS OF Q4 2026 TARGETS\./);
  assert.match(BANNER, /targets, not commitments/);
  assert.match(BANNER, /1\.14\.0 release notes/);
  assert.match(BANNER, /UNVERIFIED: nothing here ran against a product\./);
  assert.ok(UNVERIFIED.some((u) => /deny wins/.test(u)) && UNVERIFIED.some((u) => /unreachable/.test(u)));
  assert.ok(UNVERIFIED.some((u) => /still-target|1\.14\.0 release notes|narrowing layers/i.test(u)), 'the UNVERIFIED list reflects the two released cards and the lab\'s own rules');
  assert.equal(LAB_MODEL.length, 8);
  assert.match(NOT_REAL, /this lab does not call any product/);
  assert.doesNotMatch(NOT_REAL, /no product exists/);
});

test('node:test is run with a glob, never a directory', () => {
  const pkg = JSON.parse(text(path.join(ROOT, 'server/package.json')));
  assert.equal(pkg.scripts.test, 'node --test test/*.test.js src/brand/*.test.mjs');
  assert.equal(JSON.parse(text(path.join(ROOT, 'package.json'))).engines.node, '>=26');
  assert.equal(JSON.parse(text(path.join(ROOT, 'web/package.json'))).scripts.test, 'vitest run --passWithNoTests');
});

test('no user-visible sentence describes what a product does "today" or "currently": the previews are targets (review finding B1)', () => {
  const targets = ['jit', 'vault', 'opa', 'cloud', 'edr', 'graphql', 'inspect'].map((t) => text(path.join(ROOT, `server/src/targets/${t}.js`)).split('\n').filter((l) => /^\s*(idea|deck):/.test(l)).join('\n'));
  const stories = fs.readdirSync(path.join(ROOT, 'server/src/data/stories')).map((f) => text(path.join(ROOT, 'server/src/data/stories', f)));
  for (const t of [...targets, ...stories, text(path.join(ROOT, 'docs/talk-track.md')), text(path.join(ROOT, 'story/captions.md'))]) assert.doesNotMatch(t, /\b(today|currently|at present)\b/i);
});
