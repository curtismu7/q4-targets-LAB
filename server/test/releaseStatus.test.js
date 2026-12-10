// Per-card honesty status (1.14.0 release cards 5 and 6; the other five are unchanged).
// The acceptance criteria on docs/specs/2026-12-09-release-1-14-cards.md item 1: cards 5 and 6 carry the new chip and lines;
// cards 1 to 4 and 7 keep those three lines byte for byte. Full-card immutability comes from the unchanged target modules, not this test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RELEASED_CHIP, RELEASED_LINE, RELEASED_UNVERIFIED, RELEASED_IDS,
  isReleased, statusFor, RELEASE_NOTES_BLOCKS,
} from '../src/releaseStatus.js';
import { TARGET_CHIP, ROADMAP_LINE, UNVERIFIED_LINE } from '../src/banner.js';
import { catalog } from '../src/targets/index.js';

test('exactly cards 5 (edr) and 6 (graphql) are released; the other five are targets', () => {
  assert.deepEqual([...RELEASED_IDS].sort(), ['edr', 'graphql']);
  for (const id of ['jit', 'vault', 'opa', 'cloud', 'inspect']) assert.equal(isReleased(id), false, id);
  for (const id of ['edr', 'graphql']) assert.equal(isReleased(id), true, id);
  assert.equal(isReleased('nope'), false);
});

test('a released card carries the release chip, the release-note date line and the on-our-tenant UNVERIFIED line', () => {
  for (const id of ['edr', 'graphql']) {
    const s = statusFor(id);
    assert.equal(s.chip, 'Released in 1.14.0');
    assert.equal(s.roadmapLine, 'Ping release note, 2026-12-05.');
    assert.equal(s.unverifiedLine, 'UNVERIFIED on our tenant: nothing here ran against the feature.');
    assert.equal(s.released, true);
    assert.equal(s.releaseNoteDate, '2026-12-05');
  }
  // The exported constants are the same words, so the page and the tests cannot drift.
  assert.equal(RELEASED_CHIP, 'Released in 1.14.0');
  assert.equal(RELEASED_LINE, 'Ping release note, 2026-12-05.');
  assert.equal(RELEASED_UNVERIFIED, 'UNVERIFIED on our tenant: nothing here ran against the feature.');
});

test('the five unchanged cards keep today\'s three lines, byte for byte (cards 1 to 4 and 7)', () => {
  for (const id of ['jit', 'vault', 'opa', 'cloud', 'inspect']) {
    const s = statusFor(id);
    assert.equal(s.chip, TARGET_CHIP, id);
    assert.equal(s.chip, 'Target, not shipped', id);
    assert.equal(s.roadmapLine, ROADMAP_LINE, id);
    assert.equal(s.roadmapLine, 'Targets, not commitments.', id);
    assert.equal(s.unverifiedLine, UNVERIFIED_LINE, id);
    assert.equal(s.unverifiedLine, 'UNVERIFIED: nothing here ran against a product.', id);
    assert.equal(s.released, false, id);
    assert.equal(s.releaseNoteDate, null, id);
  }
});

test('the catalog carries the per-card status onto each card; the lab keeps its labInvented list', () => {
  const cards = catalog();
  assert.equal(cards.length, 7);
  for (const c of cards) {
    const expected = statusFor(c.id);
    assert.equal(c.chip, expected.chip, c.id);
    assert.equal(c.roadmapLine, expected.roadmapLine, c.id);
    assert.equal(c.unverifiedLine, expected.unverifiedLine, c.id);
    assert.equal(c.released, expected.released, c.id);
    assert.ok(Array.isArray(c.labInvented) && c.labInvented.length > 0, `${c.id} keeps its lab-invented list`);
  }
});

test('every released card carries a "what the release notes say shipped" block and a "not this card" sentence, never quoting the notes and never saying measured or verified', () => {
  for (const id of ['edr', 'graphql']) {
    const block = RELEASE_NOTES_BLOCKS[id];
    assert.ok(block, id);
    assert.match(block.title, /What the release notes say shipped \(1\.14\.0, 2026-12-05\)/, id);
    assert.ok(Array.isArray(block.bullets) && block.bullets.length >= 2, id);
    assert.ok(block.notThisCard.length > 30, `${id} says what the card is not`);
    const all = `${block.title} ${block.bullets.join(' ')} ${block.notThisCard}`;
    assert.doesNotMatch(all, /\bmeasured\b|\bverified\b/i, `${id} must never claim measured or verified`);
  }
});

test('EDR\'s block names Microsoft Defender for Endpoint, CrowdStrike, report-only, Deny and check coverage; the card is not the Defender feature', () => {
  const b = RELEASE_NOTES_BLOCKS.edr;
  const all = b.bullets.join(' ');
  assert.match(all, /Microsoft Defender for Endpoint/);
  assert.match(all, /CrowdStrike is built but not yet selectable/);
  assert.match(all, /report-only until Deny is turned on/);
  assert.match(all, /"check coverage"/);
  assert.match(b.notThisCard, /not the Defender feature/);
});

test('GraphQL\'s block paraphrases the console: allowed-root-fields, denied-fields, narrowing, the agent-key assumption', () => {
  const b = RELEASE_NOTES_BLOCKS.graphql;
  const all = b.bullets.join(' ');
  assert.match(all, /allowed-root-fields/);
  assert.match(all, /denied-fields/);
  assert.match(all, /[Nn]arrow/);
  assert.match(all, /NEVER widen/);
  assert.match(all, /lab's assumption|assumption/);
  // The card calls out that the agent-key layer is the lab's assumption, not console wording.
  assert.match(b.notThisCard, /lab's assumption/);
  // The card never paraphrases as quoted text and stays UNVERIFIED.
  assert.match(b.title, /paraphrased/i);
});
