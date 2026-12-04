// The Express API (everything under /api/) and the built web page (web/dist), when there is one.
// One in-memory lab state per WORKSPACE (rule 13, header X-Workspace, default "default"): a session (lab clock, JIT grants, the stand-in vault's fetch log),
// a run log and the last run (for the what-this-run-left-behind panel). Reset clears one workspace only.
// Mock only: Real answers 409 with a plain reason (rule 19). There is no product to call: these are targets.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { BANNER, DECK_ITEMS, LAB_MODEL, NOT_REAL, RELEASE_DATE, SOURCED, UNVERIFIED } from './banner.js';
import { BOUNDS } from './bounds.js';
import { runChecks as defaultChecks } from './checks.js';
import { castForVertical, loadCustomerConfig, publicConfig } from './customer.js';
import { DIAGRAM_NAMES, buildDiagram, hasDiagram } from './diagramData.js';
import { allPassed } from './doctor.js';
import { LabError, unknownTarget } from './errors.js';
import { createHealth } from './health.js';
import { mountShelfRoute } from './shelfLink.js';
import { MAX_RUNS, STREAMS, buildRunRecord, decisionLine, eventsFor, spanMs } from './runObs.js';
import { RunObsError } from './runObservability.js';
import { jsonWritesOnly, makeHostCheck, sameOriginWrites } from './safety.js';
import { createSession } from './session.js';
import { traceFor } from './runTrace.js';
import { createRunLog } from './state.js';
import { buildStories } from './stories.js';
import { storyResponse } from './storyRoute.js';
import { FIXTURES, TARGET_IDS, catalog, findTarget } from './targets/index.js';
import { stateOf as jitState } from './targets/jit.js';
import { stateOf as vaultState } from './targets/vault.js';
import { buildTalkTrack } from './talkTrack.js';
import { WorkspaceError, createWorkspaces, workspaceFrom } from './workspaces.js';

const { version } = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../package.json'), 'utf8'));
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// One workspace's state. `lastRun` is the run the observability panel shows.
function createLabState() {
  let seq = 0;
  return { session: createSession(), runLog: createRunLog(), lastRun: null, nextRunId: () => `run-${++seq}` };
}
const sayLine = (line) => process.stdout.write(`${line}\n`);
const stateView = (ws) => ({ jit: jitState(ws.session), vault: vaultState(ws.session) });

export function createApp({
  env = process.env, runChecks = () => defaultChecks(env), customer = loadCustomerConfig({ env }), log = sayLine, now = Date.now, distDir = DIST,
  health = createHealth({ demoId: 'q4-targets-lab', demoName: 'Q4 Targets LAB', version, runChecks, allPassed, mockOnly: () => true }),
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(makeHostCheck(env));
  app.use(sameOriginWrites);
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff'); res.set('Cache-Control', 'no-store');
    res.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
    next();
  });
  app.use(jsonWritesOnly);
  app.use(express.json({ limit: BOUNDS.maxBodyBytes, strict: true }));

  const workspaces = createWorkspaces({ build: () => createLabState() });
  // A workspace this call had to build is announced with X-Workspace-Fresh: 1, so a tab that already used its id can tell that the server forgot it
  // (the 20-workspace cap, a restart) and say so instead of silently showing defaults.
  const wsOf = (req, res) => {
    const { ws, created } = workspaces.acquire(workspaceFrom(req));
    if (created) res.set('X-Workspace-Fresh', '1');
    return ws;
  };

  app.use('/api/health', health.router);
  // GET /api/shelf: the Demo Shelf URL for the header's Shelf link (shared/shelf-link-server; SHELF_URL, null when unset).
  const shelf = express.Router();
  mountShelfRoute(shelf, { env });
  app.use('/api', shelf);

  app.get('/api/info', (req, res) => {
    const ws = wsOf(req, res);
    res.json({
      app: 'q4-targets-lab', version, tier: 'Demo',
      source: 'mock', mode: 'mock', realAvailable: false, realReason: NOT_REAL,
      banner: BANNER, unverified: UNVERIFIED, sourced: SOURCED, labModel: LAB_MODEL, deckDate: RELEASE_DATE, deckItems: DECK_ITEMS,
      targets: TARGET_IDS, bounds: BOUNDS, runsSinceReset: ws.runLog.count(), workspace: workspaceFrom(req), name: customer.config.name,
    });
  });

  app.post('/api/mode', (req, res) => {
    const body = req.body;
    const keys = isPlainObject(body) ? Object.keys(body) : [];
    if (keys.length !== 1 || keys[0] !== 'source' || typeof body.source !== 'string') {
      return res.status(400).json({ error: 'bad_request', message: 'send exactly { "source": "mock" } or { "source": "real" }' });
    }
    if (body.source === 'mock') return res.json({ source: 'mock', realAvailable: false });
    if (body.source === 'real' || body.source === 'live') return res.status(409).json({ error: 'real_not_available', message: NOT_REAL });
    return res.status(400).json({ error: 'bad_request', message: 'source must be "mock" or "real"' });
  });

  // The seven cards' words and the invented fixtures the controls offer (every list is bounded and fixed).
  app.get('/api/targets', (_req, res) => res.json({ banner: BANNER, targets: catalog(), fixtures: FIXTURES }));

  // The state of the two stateful targets (the lab clock and grants, the stand-in vault's fetch log).
  app.get('/api/state', (req, res) => res.json(stateView(wsOf(req, res))));

  // One run of one target. Every route checks its input BEFORE it touches a workspace: a request that is going to be refused creates nothing and evicts nothing.
  app.post('/api/target/:id/run', (req, res) => {
    const target = findTarget(req.params.id);
    if (!target) throw unknownTarget();
    const input = target.validate(req.body);
    const ws = wsOf(req, res);
    const result = target.run(ws.session, input);
    const runId = ws.nextRunId();
    const baseMs = now();
    const events = eventsFor(result.events, { baseMs });
    for (const e of events) log(decisionLine(e, runId));
    ws.lastRun = { id: runId, startedAt: new Date(baseMs).toISOString(), endedAt: new Date(baseMs + spanMs(events, baseMs)).toISOString(), events, kind: 'target', targetId: target.meta.id };
    ws.runLog.add({ kind: 'target', id: target.meta.id, verdict: result.verdict });
    const { events: _drop, ...out } = result;
    res.json({ ...out, runId, trace: traceFor(result) });
  });

  // The vertical packs and customer.config (rules 10 and 12): stories and the talk track with the cast filled in. ?vertical= picks a pack.
  app.get('/api/stories', (req, res) => {
    const pick = castForVertical(customer, req.query.vertical);
    if (!pick) return res.status(400).json({ error: 'unknown_vertical', message: 'no such vertical' });
    res.json({ ...publicConfig(customer), vertical: pick.vertical, cast: pick.cast, stories: buildStories(pick.cast), talkTrack: buildTalkTrack(pick.cast), banner: BANNER, unverified: UNVERIFIED });
  });

  // Story mode wording (the shared pattern): story/captions.md through the shared parser.
  app.get('/api/story', (_req, res) => { const { status, body } = storyResponse(); res.status(status).json(body); });

  // Rule 17: the diagram by name, from diagram-studio/1 data.
  app.get('/api/diagram', (req, res) => {
    const name = req.query.name === undefined ? DIAGRAM_NAMES[0] : req.query.name;
    if (!hasDiagram(name)) return res.status(404).json({ error: 'unknown_diagram', message: `no diagram with that name; the lab has: ${DIAGRAM_NAMES.join(', ')}` });
    const pick = castForVertical(customer, req.query.vertical);
    if (!pick) return res.status(400).json({ error: 'unknown_vertical', message: 'no such vertical' });
    res.json(buildDiagram(pick.cast, name));
  });

  // Rule 27: what the last run of this workspace left behind. null before any run.
  app.get('/api/run-observability', async (req, res, next) => {
    try {
      const ws = wsOf(req, res);
      res.json({ record: await buildRunRecord(ws.lastRun, { clock: now }), run: ws.lastRun ? { id: ws.lastRun.id, kind: ws.lastRun.kind, targetId: ws.lastRun.targetId } : null, streams: STREAMS, maxRuns: MAX_RUNS });
    } catch (e) { next(e); }
  });

  // Reset clears this workspace only (its session, run log and last run) and gives its slot back. Twice is the same as once.
  app.post('/api/reset', (req, res) => {
    const id = workspaceFrom(req);
    const cleared = workspaces.peek(id)?.runLog.reset() ?? 0;
    workspaces.reset(id);
    res.json({ reset: 'ok', cleared, workspace: id });
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found', message: 'no such endpoint' }));

  // The built web page (web/dist), when there is one: tests and the doctor run without it. Any other GET gets index.html (hash routing needs only /).
  const indexHtml = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(distDir, { index: false, fallthrough: true }));
    app.get(/^\/(?!api(\/|$)|assets\/).*/, (_req, res) => res.sendFile('index.html', { root: distDir })); // a missing /assets file is a 404, never the page (an HTML body parsed as a script is a silent blank page)
  }
  app.use((_req, res) => res.status(404).json({ error: 'not_found', message: 'Not found. The web page is not built here (npm run build); the API is under /api.' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof LabError) return res.status(err.status).json({ error: err.code, message: err.message });
    if (err instanceof WorkspaceError) return res.status(err.status).json({ error: err.code, message: err.message });
    if (err instanceof RunObsError) return res.status(err.status || 400).json({ error: err.code, message: err.message });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json', message: 'the body is not valid JSON' });
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too_large', message: `the body is over ${Number.isInteger(err.limit) ? err.limit : BOUNDS.maxBodyBytes} bytes` });
    if (err?.type === 'charset.unsupported' || err?.type === 'encoding.unsupported') return res.status(415).json({ error: 'unsupported_encoding', message: 'send the body as utf-8 JSON' });
    const status = Number(err?.status ?? err?.statusCode);
    if (Number.isInteger(status) && status >= 400 && status < 500) return res.status(status).json({ error: 'bad_request', message: 'the request could not be read' });
    process.stderr.write(`${new Date().toISOString()} q4-targets-lab internal_error ${String(err?.name).slice(0, 40)}: ${String(err?.message).replace(/[\r\n]+/g, ' ').slice(0, 160)}\n`);
    return res.status(500).json({ error: 'internal_error', message: 'something went wrong in the lab' });
  });

  app.locals.health = health;
  return app;
}

export function startHttpServer({ port, host, app }) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, host, () => {
      const a = server.address();
      resolve({ server, url: `http://${a.family === 'IPv6' ? `[${a.address}]` : a.address}:${a.port}/` });
    });
    server.once('error', reject);
  });
}

export { DEFAULT_PORT } from './safety.js';
