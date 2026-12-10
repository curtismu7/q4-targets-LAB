// The seven Q4 2026 targets, one module each. Every module exports validate(body), run(session, input) and meta.
import * as cloud from './cloud.js';
import * as edr from './edr.js';
import * as graphql from './graphql.js';
import * as inspect from './inspect.js';
import * as jit from './jit.js';
import * as opa from './opa.js';
import * as vault from './vault.js';
import { RELEASE_NOTES_BLOCKS, statusFor } from '../releaseStatus.js';

export const TARGETS = Object.freeze([jit, vault, opa, cloud, edr, graphql, inspect]);
export const TARGET_IDS = Object.freeze(TARGETS.map((t) => t.meta.id));
export const findTarget = (id) => (typeof id === 'string' ? TARGETS.find((t) => t.meta.id === id) : undefined);

// What GET /api/targets serves: the cards' words. The three honesty lines come from releaseStatus.statusFor(id): cards 5 (edr)
// and 6 (graphql) carry the 1.14.0 release chip and lines; the other five keep the original target lines byte for byte.
// A released card also carries its "what the release notes say shipped" block (paraphrased, never quoted) so the page shows
// what the notes describe beside the lab's own mock, without claiming the lab called anything.
export const catalog = () => TARGETS.map((t) => {
  const s = statusFor(t.meta.id);
  const block = RELEASE_NOTES_BLOCKS[t.meta.id] ?? null;
  return {
    ...t.meta,
    chip: s.chip,
    roadmapLine: s.roadmapLine,
    unverifiedLine: s.unverifiedLine,
    released: s.released,
    releaseNoteDate: s.releaseNoteDate,
    releaseNotesBlock: block,
    deckNote: s.released ? 'The deck lists this under "Coming in Q4 2026"; the 1.14.0 release notes say it shipped. UNVERIFIED on our tenant.' : 'The deck lists this under "Coming in Q4 2026".',
  };
});
export const FIXTURES = Object.freeze({
  jit: { peers: jit.AGENT_CARDS, ttlSec: { min: 1, max: 3600 } },
  vault: { backends: vault.BACKEND_IDS },
  opa: { agents: opa.AGENTS, tools: opa.TOOLS, dataClasses: opa.DATA_CLASSES, regions: opa.REGIONS, rules: opa.rulesView() },
  cloud: { providers: Object.fromEntries(Object.entries(cloud.PROVIDERS).map(([k, v]) => [k, v.label])), ladder: cloud.LADDER, fleet: cloud.FLEET, views: cloud.VIEWS },
  edr: { devices: edr.devicesView(), processes: edr.PROCESS_IDS.map((id) => ({ id, label: edr.PROCESSES[id].label })), rules: edr.RULES },
  graphql: {
    samples: graphql.SAMPLES,
    allowedFields: graphql.ALLOWED_QUERY_FIELDS,
    fieldNames: graphql.BOOKING_FIELDS,
    topLevelField: graphql.TOP_LEVEL_FIELD,
    defaultLayers: { ...graphql.DEFAULT_LAYERS, agentKey: graphql.AGENT_KEYS.find((k) => k.id === graphql.DEFAULT_LAYERS.agentKeyId) },
    agentKeys: graphql.AGENT_KEYS,
    booking: graphql.BOOKING,
    maxDepth: graphql.FIELD_DEPTH_CAP,
  },
  inspect: { samples: inspect.SAMPLES, rules: inspect.RULES.map(({ id, name, says }) => ({ id, name, says })) },
});
