# q4-targets-LAB

Demo-tier standalone lab: the seven Q4 2026 targets of the 2026-11-23 Agentic Privilege deck as MOCK previews. **Targets, not shipped, and the lab says so everywhere.** Local repo only; port **7851 is PROVISIONAL** (no board row, no shelf registry entry, no proxy route, no GitHub repo, no submodule pin: all owner-gated). Spec: `docs/spec.md` (parent: AI-DEMO-Standalone `docs/specs/2026-11-30-deck-gap-closure.md`, WP6). Started as a copy of `privilege-semantic-cache-LAB` (see README).

- Run `npm start` (127.0.0.1:7851, serves `web/dist`), build `npm run build`, test `npm test` (server, web, scripts), preflight `npm run doctor`, reset `npm run reset`. Node 26. Heavy work on the Air: `air-test . -- npm test` (git-add new files first).
- Every card carries three lines from `server/src/banner.js` (one place): `Target, not shipped` (a chip with words), `Targets, not commitments.` and `UNVERIFIED: nothing here ran against a product.`, plus a list of what the lab invented. Never write "measured", "verified", or any sentence that reads as how a product behaves; `static.test.js` and `story.test.js` fail on such words. Where a refusal is the lab's own choice (down vault, unreachable engine, device with no record) the card says so.
- Core `server/src/targets/` (one module per card: `validate`, `run`, `meta`), `cases.js` (hand-written expected results; the doctor and the tests share them), `session.js` (clock, grants, vault fetch log), `app.js` (API), `checks.js`, `runObs.js` (rule 27, all rows simulated), `runTrace.js` (rule 25: the shared GatewayTrace panel, titled "What the lab's mock decided (simulated)", every decision `checked`, the 200 or 403 status is the lab's own). Lab time is the lab clock; engine files never read the wall clock or a timer (a test enforces it). Everything is bounded and enum-checked before a workspace is touched.
- The vault card must never show or store the made-up value: `vault.js` searches the session and the response for it on every fetch and throws if it is there; the page shows a fingerprint only.
- The GraphQL reader is a toy (iterative, depth-capped, refuses what it cannot read); the OPA-style list is not Rego; card 7 processes no audio or image. Say so wherever they are described.
- Real is not available (no product exists): the Mode control shows Real locked, `POST /api/mode` real is 409, the modal says so. Never fake it.
- Web (`web/`, React + Vite): pages Targets, Diagram, Stories and talk track, Limits. Everything vendored from `shared/` is pinned and never hand-edited (re-vendor, then re-pin). Colours come only from the vendored `standalone-ui.css`; `app.css` has no colour literal, no font under 0.8125rem, no side stripe, no accent fill on a selection. The shared sheet on main has no `.chip[data-tone]` or `.notice` components yet, so `Chip` and `Notice` in `components/Bits.jsx` are lab-local (`.tchip`, `.tnotice`).
- Story mode: wording `story/captions.md` (served at `/api/story`), script `web/src/storyScript.js`, wiring `web/src/storyWiring.js`. One viewer action announces one run: only each card's one main run button (`run-<id>`) fires `q4t:run-start/end`; a setup write does not. The intro step of each card opens it (`before`). Re-vendor shared/story, then `node scripts/story-checkPin.mjs .`.
- State is per workspace (`X-Workspace`, default `default`, at most 20). Stories are data (`server/src/data/stories`, `{{cast}}` tokens, four packs, default `airlines` = PingAir Airlines from the copied shared `server/src/brand/` package (byte-identical and pinned, like the other shared packages)); the talk track is `docs/talk-track.md`.
- Diagram `server/diagrams/q4-targets.json` is diagram-studio/1 data authored here (not yet in diagram-studio-LAB; adding it there needs a PR on that repo), pinned by `diagrams.sha256`.
- Docker: `docker-compose.yml` publishes `127.0.0.1:7851` only, non-root, read-only, `restart: unless-stopped`; pinned by `scripts/compose.test.mjs`.
- No AI attribution in commits or files. The GitHub account is `curtismu7`.

## Never-repeat lessons
- A worktree basename must be unique (air-test names its remote folder after it).
- `new URL('./x', import.meta.url)` in a server file the web tests import must go through a variable (Vite rewrites the literal).
- Dockerfile `COPY` sources must not be excluded by `.dockerignore` (a compose test checks it; only a real OrbStack build proves it).
- The first story/talk-track load sends no `vertical` (a default parameter would hide customer.config).
- `/api/story` is the Story wording (shared parser); the stories-as-data endpoint is `/api/stories`.
- A late answer from a run started before a Reset or a vertical change is dropped.
- zsh and macOS sed: `sed -i ''`; a heredoc with a literal U+2028 inside a regex breaks it, write ` `.
