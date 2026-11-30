import test from 'node:test';
import assert from 'node:assert/strict';
import { runChecks } from '../src/checks.js';
import { allPassed } from '../src/doctor.js';
import { CASES } from '../src/cases.js';

test('every doctor check passes, and every worked case has its own check', () => {
  const checks = runChecks({});
  assert.equal(allPassed(checks), true, JSON.stringify(checks.filter((c) => c.level === 'fail')));
  for (const c of CASES) assert.equal(checks.find((x) => x.id === `case:${c.id}`)?.level, 'pass', c.id);
  for (const id of ['node', 'banner', 'seven-cards-carry-the-three-lines', 'bind', 'input-validation', 'stories', 'story-wording', 'diagram']) assert.ok(checks.find((c) => c.id === id), id);
});

test('doctor fails on a reserved port', () => {
  assert.equal(runChecks({ PORT: '8080' }).find((c) => c.id === 'bind').level, 'fail');
});
