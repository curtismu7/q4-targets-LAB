// Per-card honesty status, after the 1.14.0 release notes (2026-12-05).
//
// Two of the seven deck items (cards 5 EDR and 6 GraphQL) now appear in Ping's 1.14.0 release notes. The notes are a Ping claim
// UNVERIFIED on our side: nothing here ran against the feature, and no copy on those cards says "measured" or "verified". The
// other five cards stay "Target, not shipped" exactly as before.
//
// This file is the one place the per-card chip / roadmap line / UNVERIFIED line is decided, so the page, the doctor and the
// tests cannot drift. Cards 1-4 and 7 use TARGET_CHIP / ROADMAP_LINE / UNVERIFIED_LINE from banner.js byte for byte.
import { TARGET_CHIP, ROADMAP_LINE, UNVERIFIED_LINE } from './banner.js';

// Released (per the release notes); the lab still UNVERIFIED on our tenant.
export const RELEASED_CHIP = 'Released in 1.14.0';
export const RELEASED_LINE = 'Ping release note, 2026-12-05.';
export const RELEASED_UNVERIFIED = 'UNVERIFIED on our tenant: nothing here ran against the feature.';

// Per-card decision. Cards listed here are the ones the 1.14.0 release notes name (paraphrased, not quoted). Card 4 (cloud)
// stays a target by owner decision (2026-12-09).
export const RELEASED_IDS = Object.freeze(['edr', 'graphql']);
export const isReleased = (id) => RELEASED_IDS.includes(id);

// What one card shows. For a released card: the release chip, the release-note date line, the on-our-tenant UNVERIFIED line.
// For every other card: the same three lines banner.js exports, unchanged.
export function statusFor(id) {
  if (isReleased(id)) {
    return Object.freeze({
      chip: RELEASED_CHIP,
      roadmapLine: RELEASED_LINE,
      unverifiedLine: RELEASED_UNVERIFIED,
      released: true,
      releaseNoteDate: '2026-12-05',
    });
  }
  return Object.freeze({
    chip: TARGET_CHIP,
    roadmapLine: ROADMAP_LINE,
    unverifiedLine: UNVERIFIED_LINE,
    released: false,
    releaseNoteDate: null,
  });
}

// What the release notes say shipped, in this lab's own words (paraphrased from the owner-pasted 1.14.0 note, never quoted).
// One block per released card, rendered beside the existing mock so the room can see what the notes describe and what this
// lab still shows. Nothing here says the lab called the feature.
export const RELEASE_NOTES_BLOCKS = Object.freeze({
  edr: Object.freeze({
    title: 'What the release notes say shipped (1.14.0, 2026-12-05)',
    bullets: Object.freeze([
      'Personal Agents can use Microsoft Defender for Endpoint; CrowdStrike is built but not yet selectable.',
      'A setup wizard covers the connection and sync, user mapping, a permissions checklist, and where it runs (Privilege cloud or a discovery node).',
      'Enforcement is report-only until Deny is turned on; a Deny is pushed to Defender on save, and a save is not sent when the last sync failed.',
      'A "check coverage" view shows where a Deny blocks through the EDR and where it matches but does not decide.',
    ]),
    notThisCard: 'This card still shows the deck\'s device-and-process-context idea. It is not the Defender feature, no Defender or CrowdStrike product is modelled, and nothing here called either one.',
  }),
  graphql: Object.freeze({
    title: 'What the release notes say shipped (1.14.0, 2026-12-05) — paraphrased, not quoted',
    bullets: Object.freeze([
      'A GraphQL application type appears in the release notes.',
      'The application policy has an allowed-root-fields list (typed "query:hello", "mutation:createTicket"; empty = all) and a denied-fields list (a bare name denies at any depth; a dotted path such as "user.salary" denies that chain from the root).',
      'A matched access-policy rule has its own two lists, pre-filled from the application\'s. The rule NARROWS the application policy and NEVER widens it: a root field allowed only at the application still needs allowing in the rule. Both rule lists empty = the application policy as-is.',
      'A denied field anywhere in a document refuses the whole call.',
      'The agent key\'s own rules (a third layer) were not seen in the console wording: this lab models it as one more narrowing layer. That part is the lab\'s assumption.',
    ]),
    notThisCard: 'The agent key layer is this lab\'s assumption (the console did not show it). Every verdict below is computed by the lab\'s own mock with invented data; nothing here called the feature. Refusals name the field and the deciding layer, as the console describes.',
  }),
});
