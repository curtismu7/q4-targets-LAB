// Rule 27: this lab's side of the shared run-observability panel. Pure functions around the vendored collector (runObservability.js, never
// edited here): the events one run leaves behind, the one stdout line each decision writes, and the record builder.
//
// Mock only: every row is `simulated` and is an event this lab's own mock computed on this run (nothing is invented; a layer the mock never
// touched says so). The lab reads no logs, so only the collector core is vendored (no readers file).
import { createRunObservability, LAYERS } from './runObservability.js';

export const SERVICE = 'q4-targets-lab';
export const MAX_RUNS = 20;
const ID = /[^A-Za-z0-9._:/@-]/g;
const idText = (v) => String(v == null || v === '' ? '-' : v).replace(ID, '_').slice(0, 64);

// One timestamped line per decision: actor and outcome, never an input. Words a shared matcher reads as a decision are avoided on purpose
// (the result is passed / stopped / unclear, the step is a short id).
const RESULT = { allowed: 'passed', refused: 'stopped', blocked: 'stopped', info: 'unclear' };
export const decisionLine = (e, runId) => `${e.at} ${SERVICE} decision step=${idText(e.step)} actor=${idText(e.actor)} result=${RESULT[e.outcome] || 'unclear'} run=${idText(runId)}`;

const iso = (ms) => new Date(ms).toISOString();

// events: the run's events in order. Each gets a time: the run's wall-clock start plus 5 ms per event, so the rows and the stdout lines carry the same instants.
export const eventsFor = (events, { baseMs }) => events.map((e, i) => ({ ...e, at: iso(baseMs + i * 5) }));

const WHY = {
  person: 'This lab has no signed-in person.',
  authorize: 'This lab has no separate authorization decision: the lab\'s own rules are shown under Privilege.',
  gateway: 'This lab has no agent gateway hop. The lab\'s own stand-in is shown under Privilege.',
  agent: 'No call was made.', privilege: 'No call was made.', resource: 'No backend, peer or provider stand-in was reached in this run (a refusal stops before it).',
};
const PRODUCT = { agent: 'lab mock caller', privilege: 'lab mock rules (not a product)', resource: 'lab mock backend' };

export function mockLayers(events) {
  return LAYERS.map((layer) => ({
    layer, products: [], reason: WHY[layer],
    simulated: events.filter((e) => e.layer === layer).map((e) => ({ at: e.at, product: PRODUCT[layer], outcome: e.outcome, message: e.message, detail: e.detail })),
  }));
}

// run: { id, startedAt (ISO), endedAt (ISO), events }.
export async function buildRunRecord(run, { clock = Date.now } = {}) {
  if (!run) return null;
  return createRunObservability({ clock }).collectRun({ runId: run.id, startedAt: run.startedAt, endedAt: run.endedAt, source: 'mock', layers: mockLayers(run.events) });
}

export const spanMs = (events, baseMs) => events.reduce((m, e) => Math.max(m, Date.parse(e.at) - baseMs), 0);

// Where a run leaves logs and where they could stream (rule 27: the README says the same). The lab reads no log and claims no product logged anything.
export const STREAMS = Object.freeze([
  { product: 'This lab (stdout)', lives: 'one line per decision on the lab\'s standard output (docker logs)', streams: 'a collector could ship it to a log index; this lab does not' },
  { product: 'Any Q4 product', lives: 'no product logs read: this lab calls no product and has no log reader', streams: 'not applicable: no product logs are read or shipped by this lab' },
]);
