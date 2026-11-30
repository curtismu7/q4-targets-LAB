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
    cloud: ['target-not-shipped', 'cloud-coverage', 'lab-invented'], edr: ['target-not-shipped', 'device-context', 'lab-invented'], graphql: ['target-not-shipped', 'graphql-operation', 'lab-invented'],
    inspect: ['target-not-shipped', 'voice-image-inspection', 'lab-invented'],
  };
  return {
    schema: 'demo-content-pack/1',
    id: 'q4-targets-lab',
    title: 'Q4 Targets LAB',
    version,
    demo: { id: 'q4-targets-lab', name: 'Q4 Targets LAB', catalog: 'D000', baseUrl: 'http://localhost:7851', doctor: '/api/health', tags: ['privilege', 'roadmap', 'simulated', 'mock-only'] },
    glossary: [
      { id: 'target-not-shipped', term: 'Target, not shipped', definition: 'The 2026-11-23 deck lists seven items as coming in Q4 2026 and calls them targets, not commitments. Every card in this lab carries this chip: nothing here is shipped, and nothing ran against a product.', aliases: ['targets, not commitments'] },
      { id: 'agentcard-jit', term: 'AgentCard JIT brokering', definition: 'The target: time-bound grants to a peer agent\'s capability. In the lab a grant covers one capability of one invented peer and ends at its lab-clock time; the codes and lengths are the lab\'s own.', aliases: ['JIT grant'] },
      { id: 'own-vault', term: 'Credentials from your own vault', definition: 'The target: fetch backend and provider credentials at request time. In the lab a stand-in vault hands out a made-up value per fetch and the page shows only a fingerprint.', aliases: ['vault fetch'] },
      { id: 'opa-engine', term: 'Open Policy Agent as an alternate engine', definition: 'The target: an alternate policy engine alongside native policy. The lab\'s two rule lists are invented, the OPA-style one is not Rego, and a deny from either engine wins (the lab\'s own rule).', aliases: ['OPA'] },
      { id: 'cloud-coverage', term: 'Deeper cloud agent coverage', definition: 'The target: inventory individual instances and extend provider control depth. The lab uses twelve invented instances on three invented providers.', aliases: ['per-instance inventory'] },
      { id: 'device-context', term: 'EDR and endpoint-management context', definition: 'The target: device and process context from existing tools joins a decision. The lab\'s four devices, three processes and three rules are invented.', aliases: ['EDR integration'] },
      { id: 'graphql-operation', term: 'GraphQL-aware authorization', definition: 'The target: authorize operations rather than only the endpoint. The lab\'s reader is a toy, not a GraphQL parser; anything it cannot read is refused.', aliases: ['operation-aware'] },
      { id: 'voice-image-inspection', term: 'Voice and image content inspection', definition: 'The target: inspect transcribed speech and text recovered from images or documents. The lab processes no audio or image: it starts from text.', aliases: ['speech and image text'] },
      { id: 'lab-invented', term: 'Lab-invented', definition: 'Every rule, name, code, number and verdict on the cards is this lab\'s own invention, written so a room can see the idea. UNVERIFIED: nothing here ran against a product.', aliases: ['UNVERIFIED'] },
    ],
    sources: [],
    cards: [
      ...stories.map((s) => ({ id: `try-${s.target}`, label: `${s.id}: ${s.title}`, description: s.control, group: 'try-it', action: { type: 'route', href: `/#targets/${s.target}` }, terms: terms[s.target], story: s.id })),
      { id: 'concept-limits', label: 'What the deck says and what the lab invented', description: 'The deck\'s seven items, the lab\'s own mechanics and the list of what is UNVERIFIED. Real mode is not available: no product exists.', group: 'concept', action: { type: 'route', href: '/#limits' }, terms: ['target-not-shipped', 'lab-invented'] },
      { id: 'ref-doctor', label: 'Doctor and health', description: 'Preflight checks and the demo-health/1 endpoint.', group: 'setup', action: { type: 'route', href: '/api/health' } },
    ],
    diagrams: [{ id: 'q4-targets', label: 'Seven Q4 2026 targets beside one gateway decision (previews, not shipped)', href: '/#diagram', mode: 'mock' }],
    stories: stories.map((s) => ({ id: s.id, title: s.title, say: s.control, file: `server/src/data/stories/${s.file}` })),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(ROOT, 'content-pack.json'), `${JSON.stringify(buildPack(), null, 2)}\n`);
}
