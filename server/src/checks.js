// The lab's doctor checks: synchronous, no network, no secret. Used by `npm run doctor` and (refreshed in the background) GET /api/health.
// Every worked case is one check: the same run the tests make, with its hand-written expected result.
import fs from 'node:fs';
import { BANNER } from './banner.js';
import { CASES, runCase } from './cases.js';
import { nodeCheck } from './doctor.js';
import { statusFor } from './releaseStatus.js';
import { assertBindAllowed, bindHost, resolvePort } from './safety.js';
import { STORIES, scanStories } from './stories.js';
import { captionsPathOrDefault } from './storyRoute.js';
import { loadTalkTrack } from './talkTrack.js';
import { DIAGRAM_NAMES, diagramProblems, rawDiagram } from './diagramData.js';
import { TARGETS, catalog } from './targets/index.js';

const attempt = (id, fn) => {
  try { const r = fn(); return { id, level: r.ok ? 'pass' : 'fail', detail: r.detail }; } catch (e) { return { id, level: 'fail', detail: String(e.message).slice(0, 160) }; }
};

export function runChecks(env = process.env) {
  const checks = [nodeCheck(26)];
  checks.push(attempt('banner', () => ({ ok: /UNVERIFIED/.test(BANNER) && /targets, not commitments/.test(BANNER) && /SIMULATED/.test(BANNER), detail: 'the banner says these are simulated previews of targets, not commitments, and UNVERIFIED' })));
  checks.push(attempt('seven-cards-carry-the-three-lines', () => {
    const cards = catalog();
    const bad = cards.filter((c) => {
      const expected = statusFor(c.id);
      return c.chip !== expected.chip || c.roadmapLine !== expected.roadmapLine || c.unverifiedLine !== expected.unverifiedLine || !c.labInvented?.length || c.released !== expected.released;
    });
    return { ok: cards.length === 7 && bad.length === 0, detail: bad.length ? `cards missing a line: ${bad.map((c) => c.id).join(', ')}` : 'seven cards: 2 released (edr, graphql) with the 1.14.0 chip and lines, 5 targets with "Target, not shipped"; each carries its lab-invented list' };
  }));
  checks.push(attempt('bind', () => { const h = assertBindAllowed(bindHost(env), env); resolvePort(env); return { ok: true, detail: `binds ${h} (loopback unless Q4T_BIND is set on purpose)` }; }));
  checks.push(attempt('input-validation', () => {
    const refused = (fn) => { try { fn(); return false; } catch (e) { return e?.code === 'invalid_request'; } };
    const t = (id) => TARGETS.find((x) => x.meta.id === id);
    return {
      ok: refused(() => t('jit').validate({ action: 'grant', peer: 'fares-agent', capability: 'quote-fare', ttlSec: 0 }))
        && refused(() => t('jit').validate({ action: 'grant', peer: 'fares-agent', capability: 'read-balance', ttlSec: 60 }))
        && refused(() => t('graphql').validate({ document: 'x'.repeat(2001) }))
        && refused(() => t('inspect').validate({ channel: 'fax', text: 'x' }))
        && refused(() => t('vault').validate(JSON.parse('{"action":"fetch","backend":"orders-api","__proto__":{"x":1}}'))),
      detail: 'a zero TTL, a capability the peer does not list, an over-long document, an unknown channel and a stray field are refused',
    };
  }));
  checks.push(attempt('stories', () => {
    const talk = loadTalkTrack();
    const scan = scanStories(STORIES, undefined, Object.fromEntries(talk.map((t) => [`talk-track ${t.id}`, t])));
    const sections = new Set(talk.map((t) => t.id));
    const lonely = STORIES.filter((st) => !TARGETS.some((t) => t.meta.id === st.target) || !sections.has(st.id)).map((st) => `${st.id}: no target or no talk-track section`);
    const bad = [...scan.missing, ...lonely];
    return { ok: bad.length === 0 && STORIES.length === TARGETS.length, detail: bad.length ? bad.slice(0, 3).join('; ') : `${scan.stories} stories and the talk track use only tokens every vertical pack defines (${scan.tokens.length} tokens)` };
  }));
  checks.push(attempt('story-wording', () => ({ ok: fs.existsSync(captionsPathOrDefault()), detail: 'story/captions.md is present' })));
  // Rule 17: the diagram is diagram-studio/1 data, loaded by name and checked with the studio's own validator.
  checks.push(attempt('diagram', () => {
    const bad = DIAGRAM_NAMES.filter((n) => !rawDiagram(n) || diagramProblems(rawDiagram(n)).length > 0);
    return { ok: bad.length === 0, detail: bad.length ? `invalid or missing: ${bad.join(', ')}` : `${DIAGRAM_NAMES.join(', ')} loads by name and passes the diagram-studio/1 checks` };
  }));
  for (const c of CASES) {
    checks.push(attempt(`case:${c.id}`, () => {
      const r = runCase(c);
      const failed = r.checks.filter((x) => !x.pass);
      return { ok: r.ok, detail: r.ok ? `${r.checks.length} expected results hold` : `failed: ${failed.map((x) => x.path).join(', ')}` };
    }));
  }
  return checks;
}
