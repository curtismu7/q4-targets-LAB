// Builds content-pack.json for the Learning Hub from the story data, so the pack cannot drift from the lab.
//   node scripts/build-content-pack.mjs        (writes content-pack.json)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERTICALS, DEFAULT_VERTICAL, fillDeep } from '../server/src/cast.js';
import { STORIES } from '../server/src/stories.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

export function buildPack() {
  const cast = VERTICALS[DEFAULT_VERTICAL].cast;
  const stories = STORIES.map(({ file, ...s }) => ({ file, ...fillDeep(s, cast) }));
  const terms = {
    jit: ['target-not-shipped', 'agentcard-jit', 'lab-invented'], vault: ['target-not-shipped', 'own-vault', 'lab-invented'], opa: ['target-not-shipped', 'opa-engine', 'lab-invented'],
    cloud: ['target-not-shipped', 'cloud-coverage', 'lab-invented'], edr: ['released-1-14', 'device-context', 'lab-invented'], graphql: ['released-1-14', 'graphql-fields', 'lab-invented'],
    inspect: ['target-not-shipped', 'voice-image-inspection', 'lab-invented'],
  };
  return {
    schema: 'demo-content-pack/1',
    id: 'q4-targets-lab',
    title: 'Q4 Targets LAB',
    version,
    demo: { id: 'q4-targets-lab', name: 'Q4 Targets LAB', catalog: 'D000', baseUrl: 'http://localhost:7851', doctor: '/api/health', tags: ['privilege', 'roadmap', 'simulated', 'mock-only'] },
    glossary: [
      { id: 'target-not-shipped', term: 'Target, not shipped', definition: 'Five cards keep this chip from the 2026-11-23 deck: targets, not commitments. Two other items appear in the 1.14.0 release notes and carry the released chip instead. Every preview is invented and nothing ran against a product.', aliases: ['targets, not commitments'] },
      { id: 'released-1-14', term: 'Released in 1.14.0', definition: 'The 1.14.0 release notes name EDR and GraphQL among the seven deck items. The two cards paraphrase the notes, still say UNVERIFIED on our tenant, and remain mock previews.', aliases: ['Ping release note, 2026-12-05'] },
      { id: 'agentcard-jit', term: 'AgentCard JIT brokering', definition: 'The target: time-bound grants to a peer agent\'s capability. In the lab a grant covers one capability of one invented peer and ends at its lab-clock time; the codes and lengths are the lab\'s own.', aliases: ['JIT grant'] },
      { id: 'own-vault', term: 'Credentials from your own vault', definition: 'The target: fetch backend and provider credentials at request time. In the lab a stand-in vault hands out a made-up value per fetch and the page shows only a fingerprint.', aliases: ['vault fetch'] },
      { id: 'opa-engine', term: 'Open Policy Agent as an alternate engine', definition: 'The target: an alternate policy engine alongside native policy. The lab\'s two rule lists are invented, the OPA-style one is not Rego, and a deny from either engine wins (the lab\'s own rule).', aliases: ['OPA'] },
      { id: 'cloud-coverage', term: 'Deeper cloud agent coverage', definition: 'The target: inventory individual instances and extend provider control depth. The lab uses twelve invented instances on three invented providers.', aliases: ['per-instance inventory'] },
      { id: 'device-context', term: 'EDR and endpoint-management context', definition: 'The 1.14.0 release notes name Microsoft Defender for Endpoint; this preview instead keeps the deck\'s device-and-process-context idea with four invented devices and three invented rules.', aliases: ['EDR integration'] },
      { id: 'graphql-fields', term: 'GraphQL field-level authorization', definition: 'The console wording describes narrowing allowed-root-fields and unioned denied-fields: a deny anywhere refuses the whole call. The agent key is an additional narrowing layer and the lab\'s assumption.', aliases: ['field-level access'] },
      { id: 'voice-image-inspection', term: 'Voice and image content inspection', definition: 'The target: inspect transcribed speech and text recovered from images or documents. The lab processes no audio or image: it starts from text.', aliases: ['speech and image text'] },
      { id: 'lab-invented', term: 'Lab-invented', definition: 'Every rule, name, code, number and verdict on the cards is this lab\'s own invention, written so a room can see the idea. UNVERIFIED: nothing here ran against a product.', aliases: ['UNVERIFIED'] },
    ],
    sources: [],
    cards: [
      ...stories.map((s) => ({ id: `try-${s.target}`, label: `${s.id}: ${s.title}`, description: s.control, group: 'try-it', action: { type: 'route', href: `/#targets/${s.target}` }, terms: terms[s.target], story: s.id })),
      { id: 'concept-limits', label: 'What the deck says and what the lab invented', description: 'Seven deck items: two now in the 1.14.0 release notes, five still targets, with the lab\'s own mechanics and UNVERIFIED list. Real: N/A, locked by design.', group: 'concept', action: { type: 'route', href: '/#limits' }, terms: ['target-not-shipped', 'released-1-14', 'lab-invented'] },
      { id: 'ref-doctor', label: 'Doctor and health', description: 'Preflight checks and the demo-health/1 endpoint.', group: 'setup', action: { type: 'route', href: '/api/health' } },
    ],
    diagrams: [{ id: 'q4-targets', label: 'Seven Q4 2026 deck items: two in 1.14.0, five still targets', href: '/#diagram', mode: 'mock' }],
    stories: stories.map((s) => ({ id: s.id, title: s.title, say: s.control, file: `server/src/data/stories/${s.file}` })),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(ROOT, 'content-pack.json'), `${JSON.stringify(buildPack(), null, 2)}\n`);
}
