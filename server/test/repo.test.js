import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
};

// Lab time is the lab clock: the engine files never read the wall clock or a timer. Everything under server/src may not use timers, randomness or dynamic code
// (the shared health.js and the netguard are the only exceptions). The wall clock is read only by the files that stamp a stdout line or a run record (app.js, runObs.js).
const ENGINE = ['cases.js', 'session.js', 'state.js', 'bounds.js', 'checks.js', 'errors.js', 'labClock.js'];
test('the server never calls the network or a timer for lab time, and the engine never reads the wall clock', () => {
  const src = walk(path.join(REPO_ROOT, 'server/src')).filter((f) => f.endsWith('.js') && !f.endsWith('netguard.js') && !f.endsWith('health.js') && !f.endsWith('runObservability.js'));
  for (const f of src) {
    const t = fs.readFileSync(f, 'utf8');
    assert.equal(/setTimeout|setInterval|Math\.random|\beval\(|new Function|node:vm/.test(t), false, path.relative(REPO_ROOT, f));
    if (ENGINE.includes(path.basename(f)) || f.includes(`${path.sep}targets${path.sep}`)) assert.equal(/Date\.now|new Date\(/.test(t), false, `${path.relative(REPO_ROOT, f)} reads the wall clock`);
  }
});

test('the server\'s only dependency is express, and the package says Node 26', () => {
  const root = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  const server = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'server/package.json'), 'utf8'));
  assert.deepEqual(Object.keys(server.dependencies), ['express']);
  assert.equal(root.engines.node, '>=26');
  assert.deepEqual(root.workspaces, ['server', 'web']);
  assert.equal(/node --test test\/\*\.test\.js src\/brand\/\*\.test\.mjs$/.test(server.scripts.test), true, 'globs collect the lab and shared brand tests, never a directory');
});

test('the attribution check script passes in a git checkout', { skip: !fs.existsSync(path.join(REPO_ROOT, '.git')) }, () => {
  execFileSync('bash', [path.join(REPO_ROOT, 'scripts/check-no-ai-attribution.sh')], { stdio: 'pipe' });
});

test('the README names the tier, says these are targets not shipped, and says where the scaffold came from', () => {
  const t = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
  assert.match(t, /\*\*Tier: Demo\.\*\*/);
  assert.match(t, /Target, not shipped/);
  assert.match(t, /targets, not commitments/i);
  assert.match(t, /UNVERIFIED: nothing here ran against a product/);
  assert.match(t, new RegExp(['copy of .*privilege', '-semantic', '-cache-LAB'].join(''), 's'), 'the README keeps an honest note of the scaffold\'s origin');
});
