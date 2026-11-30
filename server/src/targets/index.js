// The seven Q4 2026 targets, one module each. Every module exports validate(body), run(session, input) and meta.
import * as cloud from './cloud.js';
import * as edr from './edr.js';
import * as graphql from './graphql.js';
import * as inspect from './inspect.js';
import * as jit from './jit.js';
import * as opa from './opa.js';
import * as vault from './vault.js';
import { TARGET_CHIP, ROADMAP_LINE, UNVERIFIED_LINE } from '../banner.js';

export const TARGETS = Object.freeze([jit, vault, opa, cloud, edr, graphql, inspect]);
export const TARGET_IDS = Object.freeze(TARGETS.map((t) => t.meta.id));
export const findTarget = (id) => (typeof id === 'string' ? TARGETS.find((t) => t.meta.id === id) : undefined);

// What GET /api/targets serves: the cards' words. The three honesty lines are the same on every card.
export const catalog = () => TARGETS.map((t) => ({ ...t.meta, chip: TARGET_CHIP, roadmapLine: ROADMAP_LINE, unverifiedLine: UNVERIFIED_LINE, deckNote: 'The deck lists this under "Coming in Q4 2026".' }));
export const FIXTURES = Object.freeze({
  jit: { peers: jit.AGENT_CARDS, ttlSec: { min: 1, max: 3600 } },
  vault: { backends: vault.BACKEND_IDS },
  opa: { agents: opa.AGENTS, tools: opa.TOOLS, dataClasses: opa.DATA_CLASSES, regions: opa.REGIONS, rules: opa.rulesView() },
  cloud: { providers: Object.fromEntries(Object.entries(cloud.PROVIDERS).map(([k, v]) => [k, v.label])), ladder: cloud.LADDER, fleet: cloud.FLEET, views: cloud.VIEWS },
  edr: { devices: edr.devicesView(), processes: edr.PROCESS_IDS.map((id) => ({ id, label: edr.PROCESSES[id].label })), rules: edr.RULES },
  graphql: { samples: graphql.SAMPLES, allowedFields: graphql.ALLOWED_QUERY_FIELDS },
  inspect: { samples: inspect.SAMPLES, rules: inspect.RULES.map(({ id, name, says }) => ({ id, name, says })) },
});
