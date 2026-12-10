# Cards 5 and 6 after release 1.14.0 spec

**Status:** agreed   **Owner:** curtismu7   **Tier:** Demo (lab, owner-only)

## Goal
Two of the seven "not shipped" cards (5 EDR, 6 GraphQL) now appear in the Ping release notes for 1.14.0 (2026-12-05). Say so honestly on those two cards, and rebuild the GraphQL mock to show what the notes describe (field-level access), instead of the deck's operation-level idea. Cards 1 to 4 and 7 stay targets. Card 4 (cloud) stays a target by owner decision.

## Source and honesty
The sources are the 1.14.0 release-note text the owner pasted on 2026-12-08 plus the owner's 2026-12-09 correction from the console wording, used in the lab's own words. It is a Ping claim, **UNVERIFIED on our tenant**: nothing here ran against the feature. Never write "measured" or "verified".

What the notes say, to paraphrase (not to quote):
- **EDR:** Personal Agents can use Microsoft Defender for Endpoint (CrowdStrike is built but not yet selectable). A setup wizard covers connection and sync, user mapping, a permissions checklist and where it runs (Privilege cloud or a discovery node). Enforcement is report-only until Deny is turned on; a Deny is pushed to Defender on save; a save is not sent when the last sync failed; a "check coverage" shows where a Deny blocks through the EDR and where it matches but does not decide.
- **GraphQL:** a GraphQL application type. Field-level access, from the console's own wording (paraphrase, not quoted): the application policy has an **allowed-root-fields** list (entry points, typed `query:hello`, `mutation:createTicket`; empty = all) and a **denied-fields** list (a bare name denies the field at any depth; a dotted path such as `user.salary` denies that chain from the root); introspection can be blocked; limits exist. A matched access-policy rule carries its own two lists pre-filled from the application's. The application's lists ALWAYS apply underneath: a field denied at the application stays denied; a root field allowed only at the application still needs allowing in the rule. The rule NARROWS the application policy and NEVER widens it; both rule lists empty = the application policy as-is. The agent key's own rules (a third layer) were not seen in the console: model it as one more narrowing layer and say on the card that this part is the lab's assumption.

## Changes
1. **Per-card status** from one place (`server/src/banner.js`): cards 5 and 6 carry chip **Released in 1.14.0**, the line **Ping release note, 2026-12-05.** and **UNVERIFIED on our tenant: nothing here ran against the feature.** The other five keep today's three lines exactly.
2. **Each of the two cards** gets a "What the release notes say shipped" block (own words, from the list above) and one sentence: the EDR mock still shows the deck's device-context idea and is not the Defender feature; the GraphQL mock now shows field-level access with the console-described narrowing composition. The agent key's own rules are the lab's assumption, which the card states explicitly.
3. **Wording everywhere** that says seven targets / nothing shipped / no product exists (banner, Real-or-mock modal, About, Limits, diagram data and lede, content pack, talk track, Story captions, README, CLAUDE.md, shelf entry) becomes "seven items from the deck; two now appear in the 1.14.0 release notes; five are still targets". Real stays locked: "this lab does not call any product" (not "no product exists").
4. **GraphQL mock rebuilt.** Toy reader (still not a parser) extended to report dotted field paths to a depth cap, for one `query` operation. PingAir data: a booking with `reference`, `flight`, `seat`, `passengerName`, `passportNumber`, `loyaltyTier`, `paymentCard`. Three narrowing layers (the console's own wording, a Ping claim UNVERIFIED on our tenant), each editable in the card: application policy (allowed-root-fields, denied-fields), a matched access-policy rule (allowed-root-fields, denied-fields), the agent key's own rules (allowed-root-fields, denied-fields); three agent keys with invented names (no Privilege object names).
   - **Effective allowed roots:** the application's allowed-root-fields (or all when the application's list is empty), then INTERSECTED with each narrowing layer's allowed-root-fields when that layer's list is non-empty. A layer never widens what the application's policy allows.
   - **Effective denied fields:** the UNION of every layer's denied-fields list. A bare name denies the field at any depth; a dotted path such as `myBookings.passportNumber` denies that chain from the root. Typed root entries (`query:` / `mutation:` / `subscription:`) are honored for typed root fields.
   - **Agent key layer is the lab's assumption:** the console wording did not show a third layer, so the agent key is a further narrowing layer; the card says so.
   - **Whole-document refusal (the console says the deny list refuses a field anywhere in a document):** a request naming any non-returnable field is refused whole, naming the field and the deciding layer.
5. The mutation-versus-query case goes; a mutation's top-level field is just a field. Two operations, subscriptions, fragments and unreadable text stay refused with a reason.

## Acceptance criteria (each a test)
1. Cards 5 and 6 show the new chip and lines; cards 1 to 4 and 7 are byte-identical to today (a test pins both).
2. Every page, API field, doctor line, diagram node, content-pack term and story caption that counted "seven, all not shipped" is consistent with 2 released + 5 targets; no sentence says nothing shipped or that no product exists.
3. GraphQL, hand-written cases: the application's baseline allows `reference`, `flight` and the access rule is empty -> those two are returned; a deny on any layer blocks a field the application allows; a rule trying to allow a root field the application does not allow is still refused (narrows, never widens); a deny anywhere wins over every allow; a bare-name deny matches at any depth (e.g. `paymentCard` blocks `myBookings.paymentCard`); a dotted-path deny (`myBookings.passportNumber`) only blocks that exact chain; a typed root entry (`query:hello`) is honored. Every refusal names the field and the layer.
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
