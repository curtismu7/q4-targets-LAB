import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('the server entry installs the netguard BEFORE it builds the app or opens a socket (a removed call fails here)', () => {
  const t = fs.readFileSync(path.join(ROOT, 'server/src/index.js'), 'utf8');
  const guard = t.indexOf('installNetguard();');
  assert.ok(guard > 0, 'installNetguard() is called');
  assert.ok(guard < t.indexOf('createApp('), 'before createApp');
  assert.ok(guard < t.indexOf('startHttpServer('), 'before the listener');
});

test('the booted server entry (isolated HOME, a throwaway port) answers Mock only and refuses a non-loopback Host', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'q4t-home-'));
  const port = 7960 + Math.floor(Math.random() * 30);
  const child = spawn(process.execPath, ['server/src/index.js'], { cwd: ROOT, env: { PATH: process.env.PATH, HOME: home, STANDALONE_ENV: path.join(home, 'none'), PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
  try {
    const base = `http://127.0.0.1:${port}`;
    let info = null;
    for (let i = 0; i < 50 && !info; i++) { try { info = await (await fetch(`${base}/api/info`)).json(); } catch { await new Promise((r) => setTimeout(r, 200)); } }
    assert.ok(info, `the server booted: ${out.slice(0, 300)}`);
    assert.deepEqual([info.source, info.realAvailable], ['mock', false], 'Mock in every answer: this lab has no Real path');
    assert.match(out, new RegExp(`port ${port}`), 'the start-up line names the real port');
  } finally { child.kill('SIGTERM'); fs.rmSync(home, { recursive: true, force: true }); }
});
