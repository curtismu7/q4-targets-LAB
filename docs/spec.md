# q4-targets-LAB spec

**Status:** built (step 1 to 3 in one pass; review and owner-gated steps open)   **Owner:** curtismu7   **Tier:** Demo (rulebook tier; process Tier 1: a lab only the owner sees until shipped)
Parent spec: AI-DEMO-Standalone `docs/specs/2026-11-30-deck-gap-closure.md`, work package 6 (acceptance criteria 1, 2, 3 and 5, and the unhappy paths).

## Goal
Show the seven items the 2026-11-23 Agentic Privilege deck lists under "Coming in Q4 2026" as mock previews on the current UI standard, so a room can see the idea of each. Two now appear in the 1.14.0 release notes; five are still targets, not commitments. The two released cards paraphrase the notes and say UNVERIFIED on our tenant; the other five keep their target chip and lines. Nothing is measured and nothing ran against a product.

## What is sourced
Only the seven one-line targets: AgentCard JIT brokering (time-bound grants to a peer's capability), credentials from your own vault (fetched at request time), Open Policy Agent as an alternate policy engine, deeper cloud agent coverage (individual instances, more provider control depth), EDR and endpoint-management integration (device and process context), GraphQL-aware authorization (operations, not only the endpoint), and voice and image content inspection (transcribed speech and text recovered from images or documents). Every scenario, rule, name, code and number is the lab's own invention and is listed as lab-invented on its card.

## Acceptance criteria (each a runnable check)
1. `air-test . -- npm test` is green on Node 26 with real counts; `npm run doctor` passes; `GET /api/health` returns `demo-health/1`; `node ~/Development/demo-kit-base/scripts/conformance.mjs . --new --tier=Demo` has 0 FAIL.
2. UI follows the final UI standard and `STANDALONE-UI-PATTERNS.md` as on `main`: one palette from the vendored `standalone-ui.css`, shell header with the shared TopMenu, the Mock or Real modal on load, neutral selection with red only for the primary action and deny, chips and verdicts that carry a word, no font below 0.8125rem, no purple. `check-ui-patterns.mjs` has no FAIL.
3. Browser proof at 1600 px and 375 px, dark and light, with long names and the empty state (screenshots in the scratchpad, never in the repo).
5. Seven cards (AgentCard JIT brokering, credentials from your own vault, Open Policy Agent, deeper cloud agent coverage, EDR and endpoint-management integration, GraphQL-aware authorization, voice and image content inspection). Cards 5 and 6 say "Released in 1.14.0" and "UNVERIFIED on our tenant: nothing here ran against the feature." The other five keep "Target, not shipped", "Targets, not commitments." and "UNVERIFIED: nothing here ran against a product." Every card shows an invented mock scenario and claims nothing as measured (`server/test/api.test.js`, `web/src/test/cards.test.jsx`, `server/test/static.test.js`).
6. Also: empty state, Reset (API, script and page), presenter mode, talk track, Story mode (first page has a header, rule 29), the diagram loaded by name from diagram-studio/1 data (rule 17), content pack that validates, run observability (rule 27, all rows simulated).

## Unhappy paths (each has a test)
- Empty state: no card open, no grant, no fetch, no run record.
- Repeat actions: Reset twice; a repeat grant for the same peer and capability replaces the earlier one.
- Expired or missing permission: a call with no grant, and at exactly the end of a grant, is refused (`no_grant`, `grant_expired`).
- Dependency down: the stand-in vault, the OPA-style engine and a device with no record each refuse (the lab fails closed, its own choice, said on the card).
- Hostile input: long, odd or HTML-looking text is inert and bounded; a GraphQL document the toy reader cannot read, a second operation, a fragment, an alias or odd casing is refused with a reason.
- Mode: Real is locked by design because this lab does not call any product; `POST /api/mode` real answers 409; a late answer from before a Reset is dropped.
- No outbound call (netguard with a self-test).

## Out of scope
Real mode; any real tenant, provider, vault, OPA, EDR or GraphQL service; audio or image processing; the GitHub repo, the shelf registry entry, the proxy route, the submodule pin and a release (all owner-gated); a port claim (7851 is provisional).

## Protected
Loopback bind and Host check, same-origin writes, no outbound calls, `.example` hosts only, no identifier from another project, no AI attribution, vendored shared files never hand-edited (their pins are tested).

## Verification plan
Tests on the Air; the doctor; conformance; check-ui-patterns; a real-browser walk (webapp-testing) at both sizes in both themes; an independent skeptical reviewer working from this file and the repo, not from the builder's summary.
