# Cards 5 and 6 after release 1.14.0 spec

**Status:** agreed   **Owner:** curtismu7   **Tier:** Demo (lab, owner-only)

## Goal
Two of the seven "not shipped" cards (5 EDR, 6 GraphQL) now appear in the Ping release notes for 1.14.0 (2026-12-05). Say so honestly on those two cards, and rebuild the GraphQL mock to show what the notes describe (field-level access), instead of the deck's operation-level idea. Cards 1 to 4 and 7 stay targets. Card 4 (cloud) stays a target by owner decision.

## Source and honesty
The only source is the 1.14.0 release-note text the owner pasted on 2026-12-08, used in the lab's own words. It is a Ping claim, **UNVERIFIED on our tenant**: nothing here ran against the feature. Never write "measured" or "verified".

What the notes say, to paraphrase (not to quote):
- **EDR:** Personal Agents can use Microsoft Defender for Endpoint (CrowdStrike is built but not yet selectable). A setup wizard covers connection and sync, user mapping, a permissions checklist and where it runs (Privilege cloud or a discovery node). Enforcement is report-only until Deny is turned on; a Deny is pushed to Defender on save; a save is not sent when the last sync failed; a "check coverage" shows where a Deny blocks through the EDR and where it matches but does not decide.
- **GraphQL:** a GraphQL application type. Field-level access: the application policy's baseline field lists, a matched access-policy rule and the agent key's own rules can each allow or forbid fields, and the gateway composes the three on every call.

## Changes
1. **Per-card status** from one place (`server/src/banner.js`): cards 5 and 6 carry chip **Released in 1.14.0**, the line **Ping release note, 2026-12-05.** and **UNVERIFIED on our tenant: nothing here ran against the feature.** The other five keep today's three lines exactly.
2. **Each of the two cards** gets a "What the release notes say shipped" block (own words, from the list above) and one sentence: the EDR mock still shows the deck's device-context idea and is not the Defender feature; the GraphQL mock now shows field-level access with the lab's own rule for combining the layers.
3. **Wording everywhere** that says seven targets / nothing shipped / no product exists (banner, Real-or-mock modal, About, Limits, diagram data and lede, content pack, talk track, Story captions, README, CLAUDE.md, shelf entry) becomes "seven items from the deck; two now appear in the 1.14.0 release notes; five are still targets". Real stays locked: "this lab does not call any product" (not "no product exists").
4. **GraphQL mock rebuilt.** Toy reader (still not a parser) extended to report dotted field paths to a depth cap, for one `query` operation. PingAir data: a booking with `reference`, `flight`, `seat`, `passengerName`, `passportNumber`, `loyaltyTier`, `paymentCard`. Three layers, each editable in the card: application baseline (allowed list), a matched access rule (allow or forbid), the agent key's rules (allow or forbid); three agent keys with invented names (no Privilege object names). **Composition (corrected 2026-12-09 from the console's own wording, a Ping claim UNVERIFIED on our tenant):** the application policy has an allowed-root-fields list (empty = all) and a denied-fields list (a bare name denies at any depth; a dotted path denies from the root). An access rule has its own two lists and **narrows the application policy, never widens it**: the application's lists always apply underneath, so a field denied there stays denied and a root field allowed only there still needs allowing in the rule. The agent key's rules were not seen: modelled as one more narrowing layer, labelled the lab's assumption. **Refusal:** the console says the deny list refuses a field anywhere in a document, so a request naming any non-returnable field is refused whole, naming the field and the deciding layer.
5. The mutation-versus-query case goes; a mutation's top-level field is just a field. Two operations, subscriptions, fragments and unreadable text stay refused with a reason.

## Acceptance criteria (each a test)
1. Cards 5 and 6 show the new chip and lines; cards 1 to 4 and 7 are byte-identical to today (a test pins both).
2. Every page, API field, doctor line, diagram node, content-pack term and story caption that counted "seven, all not shipped" is consistent with 2 released + 5 targets; no sentence says nothing shipped or that no product exists.
3. GraphQL, hand-written cases: baseline-only allows `reference`, `flight`; a forbid in any layer blocks a field the baseline allows; a rule trying to allow a root field the application does not allow is still refused; a bare-name denial matches at depth 2; a dotted denial matches only its chain; every refusal names the field and the layer.
4. The result lists, per requested field, shown or blocked and the deciding layer; the gateway trace and run observability rows (all `simulated`) use the same decisions.
5. Real is still locked; `POST /api/mode` real is 409; no copy implies the feature was called.
6. Story and talk track are updated for the two cards and still pass the "no measured / verified" word tests.

## Unhappy paths
- Empty document, over-long document, two operations, subscription, fragment, unbalanced braces, nesting beyond the cap, a `__typename` or alias field, a field named in two layers with opposite rules, an agent key with no rules, an empty baseline: each refused or decided with a stated reason, never a stack trace.
- Reset restores the starting rules; a late answer after Reset is dropped (existing behaviour).

## Out of scope
Real mode, any tenant or gateway call, cards 1 to 4 and 7, creating Privilege objects, Defender or CrowdStrike modelling beyond the one block on card 5.

## Protected / must not break
Vendored shared copies and their pins, the netguard, masking, bounded input, token-only CSS, the existing honesty tests for the five unchanged cards.

## Verification
Tests and build on the Air (or locally if unreachable), `npm run doctor`, a browser run through `https://local.ping-devops.com:8443/` only if the lab is routed, otherwise a loopback port of your own, at 1440x900 and 375px, light and dark, reading the screenshots. Independent review of the diff. The owner decides any merge.
