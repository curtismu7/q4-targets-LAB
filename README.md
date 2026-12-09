# q4-targets-LAB

**Tier: Demo.** A standalone lab that previews the seven items the 2026-11-23 Agentic Privilege deck lists under "Coming in Q4 2026". Two now appear in the 1.14.0 release notes (cards 5 EDR and 6 GraphQL) and carry the released chip and "UNVERIFIED on our tenant: nothing here ran against the feature." The other five are still targets: each keeps **Target, not shipped**, "Targets, not commitments." and "UNVERIFIED: nothing here ran against a product."

**Status: built locally, nothing registered.** This repo is local only. Creating the GitHub repo, the shelf registry entry, the proxy route, the submodule pin and a release are the owner's steps and are not done here. The port **7851 is PROVISIONAL**: it is not on the board and not in the shelf registry. Set `PORT` (7800-7999) to move it.

**Scaffold:** this lab started as a copy of `privilege-semantic-cache-LAB` (its server shell, web shell, vendored shared pieces, content-pack builder, Docker, doctor, reset, health, talk-track and story-data patterns, and its four vertical packs). Its cache engine, encoder, scenarios, tests and identity were removed; everything about the seven targets is new. The shared pieces were re-vendored from the current AI-DEMO-Standalone `shared/` and are pinned.

## The seven cards (all invented data, all mock)
| # | Target (the deck's one line, in our words) | What the preview lets you do |
|---|---|---|
| 1 | AgentCard JIT brokering: time-bound grants to a peer agent's capability | Grant 60 s, call, move the lab clock, call again: refused at exactly the end |
| 2 | Credentials from your own vault: fetched at request time | Fetch for a backend; see only a fingerprint; the lab proves its state never held the value; switch the vault off |
| 3 | Open Policy Agent as an alternate policy engine | One request decided by two rule lists; a stated rule for a disagreement (deny wins); an unreachable engine counts as a deny |
| 4 | Deeper cloud agent coverage: per-instance inventory, more provider control depth | The same action in a baseline and a target view over twelve invented instances |
| 5 | EDR and endpoint-management integration: device and process context; **1.14.0 names Defender for Endpoint** | Read the release-note block, then run the same request with and without the deck's device and process context |
| 6 | GraphQL-aware authorization; **1.14.0 describes field-level access** | Edit application, access-rule and lab-assumed agent-key narrowing layers; see which field and layer decides a refusal |
| 7 | Voice and image content inspection | Text from a transcript or an image goes through three invented rules, extension off and on |

## Simulated, sourced, and not
- **Sourced:** only the seven one-line targets above, from the deck. Every one is a Ping claim, UNVERIFIED here.
- **Lab-invented:** every scenario, rule, name, code, number and verdict. Each card lists what the lab invented. Where a refusal is the lab's own choice (a down vault, an unreachable engine, a device with no record) the card says so.
- **Not measured, not run against a product:** this lab does not call any product. No audio or image is processed (card 7 starts from text). The GraphQL reader is a toy, not a parser. The "OPA-style" rule list is not Rego.

## Mock and Real
Mock only. The header Mode control shows Real locked with the reason; `GET /api/info` reports `source: mock`, `realAvailable: false`; `POST /api/mode {"source":"real"}` answers 409; the Mock or Real modal on load says Real is locked because this lab does not call any product. Nothing is faked as Real.

## Run
```sh
npm ci
npm run build      # builds web/dist, which the server serves
npm start          # http://127.0.0.1:7851/  (loopback only; the API is under /api)
npm test           # server (node --test test/*.test.js), web (vitest), scripts (node --test scripts/*.test.mjs)
npm run doctor     # one check per worked case, stories, diagram, netguard, an HTTP pass through the API
npm run reset      # resets a running lab: the default workspace, or node scripts/reset.mjs [base-url] [workspace]
./scripts/run.sh   # install if needed, build if needed, doctor, start
```
Docker (OrbStack): `HOST_PORT=7851 docker compose up --build -d`, published on `127.0.0.1` only, non-root, read-only, `restart: unless-stopped`, healthcheck on `/api/health`. Node 26. Heavy work on the Air: `air-test . -- npm test` (git add new files first).

## Pages
- **Targets**: the seven cards, all closed at first (empty state), each opening its mock scenario with the verdict first (a word and a shape), the numbered steps, then the shared "What the lab's mock decided (simulated)" panel (rule 25: the exact request, the exact response and the numbered decisions, each marked checked, through the shared JsonPane, Form | JSON), and what the run left behind (below).
- **Diagram**: `q4-targets`, a diagram-studio/1 file loaded by name: movable boxes, Simulate, Prev/Next, speed, Reset. It is authored in this lab in the studio's format; adding it to diagram-studio is a follow-up that needs a PR on that repo.
- **Stories and talk track**: seven stories as data with `{{cast}}` tokens and four vertical packs (airlines, the default, PingAir Airlines; retail, health, finance). The talk track is `docs/talk-track.md`, one source for the page, the header dialog and presenter mode (`P`).
- **Limits (UNVERIFIED)**: what the deck says and what is the lab's own; Real mode is not available.
- **Story mode**: the Demo | Story toggle in the header. The wording is `story/captions.md`; the first slide carries a header (rule 29). Play for me, speed and Pause are the shared engine's.

## API
`GET /api/health`, `/api/info`, `/api/targets`, `/api/state`, `/api/stories`, `/api/story`, `/api/diagram?name=`, `/api/run-observability`; `POST /api/target/:id/run`, `/api/mode`, `/api/reset`. Every write is same-origin JSON and bounded. `:id` is one of jit, vault, opa, cloud, edr, graphql, inspect; each takes its own small, fully validated body.

## Workspaces and branding
Each browser tab sends `X-Workspace` (default `default`); the lab clock, the grants, the vault fetch log, the last run and the run log are per workspace (at most 20; the least recently used is forgotten), and Reset clears one. `customer.config.json` (git-ignored; see `customer.config.example.json`) sets the lab's name, tagline, vertical and the five cast words.

## Observability (rule 27)
Every run leaves two things. **On the lab's standard output (`docker logs`)** one line per decision: `<iso time> q4-targets-lab decision step=<step> actor=<actor> result=passed|stopped|unclear run=<id>`, never an input. **In the page**, under the cards, the shared "what this run left behind" panel lists the same decisions in time order across the six layers; every row is tagged **simulated** and a layer with nothing says **not logged**. The lab reads no product log, so it claims nothing about what any product would log; where logs could stream (a collector to a SIEM) is named in the panel's "where these logs live" block.

## Layout
`server/src/` (`targets/` one module per card, `cases.js` hand-written worked cases used by the doctor and the tests, `session.js`, `app.js`, `checks.js`, `runObs.js`, `runTrace.js`, `workspaces.js`, stories and customer config), `web/` (React + Vite), `story/captions.md`, `docs/`. Vendored byte for byte and pinned by tests: `server/src/{health,doctor,gatewayTrace,runObservability}.js`, `server/src/story/`, `web/src/{top-menu,floating-dialog,diagram-kit,mode-modal,gateway-trace,run-observability,talk-track,story}/`, `web/src/components/JsonPane.*` and `web/src/standalone-ui.css`. Never hand-edit; change the shared component first, then re-vendor and re-pin.

MIT licensed.
