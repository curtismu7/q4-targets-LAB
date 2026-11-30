// What this lab is and is not. Shown in the Real-or-mock modal (web), on every card, on the Limits page and returned by /api/info (the doctor pins it).

// The words every card carries. One place, so the page cannot drift from the tests.
export const TARGET_CHIP = 'Target, not shipped';
export const ROADMAP_LINE = 'Targets, not commitments.';
export const UNVERIFIED_LINE = 'UNVERIFIED: nothing here ran against a product.';

export const BANNER = 'SIMULATED PREVIEWS OF Q4 2026 TARGETS. Nothing here is shipped: the 2026-11-23 deck lists seven items under "Coming in Q4 2026" and calls them targets, not commitments. '
  + 'This lab draws what each one could look like with invented data and its own made-up mechanics. No product exists to call, no tenant is read, no network call is made, and nothing here is measured. '
  + 'UNVERIFIED: nothing here ran against a product.';

export const RELEASE_DATE = '2026-11-23';

// What the lab takes from the deck, in its own words (the deck is internal; nothing is quoted but the roadmap line). Every item is a Ping claim, UNVERIFIED on our side.
export const SOURCED = Object.freeze([
  `The ${RELEASE_DATE} shared-demo deck lists seven items as coming in Q4 2026 and calls them "targets, not commitments".`,
  'The seven items are: time-bound grants to a peer agent\'s capability (AgentCard JIT brokering), fetching backend and provider credentials from the customer\'s own vault at request time, Open Policy Agent as an alternate policy engine beside native policy, deeper cloud agent coverage (individual instances, more provider control depth), EDR and endpoint-management integration (device and process context), GraphQL-aware authorization (operations, not only the endpoint), and voice and image content inspection (transcribed speech and text recovered from images or documents).',
  'Every scenario, rule, name and number on the cards is the lab\'s own invention.',
]);

// Listed on purpose so nobody reads them as product behaviour.
export const UNVERIFIED = Object.freeze([
  'Whether, when or how any of the seven ships. The deck says targets, not commitments.',
  'Every rule, field name, grant length, error code and verdict on the cards. They are this lab\'s own mechanics, written so a room can see the idea.',
  'How a product would combine two policy engines. The lab picks "deny wins" so a disagreement has a stated answer; a real design may differ.',
  'What a product does when its vault, policy engine or device feed is unreachable. The lab refuses (fails closed) and says that is its own choice.',
  'Which providers get which control depth. The three providers on the cloud card are invented stand-ins with invented depths.',
]);

export const LAB_MODEL = Object.freeze([
  'Time is the lab clock. The Advance control on the AgentCard card moves it; nothing waits or sleeps.',
  'AgentCard JIT: a grant covers one capability of one peer and runs from the lab time it was issued until its TTL ends (the grant is gone AT that time). A repeat grant for the same peer and capability replaces the earlier one.',
  'Vault: a stand-in vault hands out a new made-up value each fetch. The page shows a short fingerprint, never the value, and the lab checks that its own state and the response do not contain it.',
  'Policy engines: two small rule lists written for this lab. A deny from either engine wins. An engine that cannot be reached counts as a deny.',
  'Cloud coverage: twelve invented agent instances on three invented providers. Nothing is stored or deleted; a refused or allowed action is only a verdict.',
  'Device context: four invented devices and three invented processes. A device with no record is refused.',
  'GraphQL: a toy reader that finds the operation type and the top-level fields. It is not a GraphQL parser; anything it cannot read is refused.',
  'Content inspection: the lab starts from text a transcriber or an image reader would have produced. No audio or image is processed. Three small rules look at that text.',
]);

export const NOT_REAL = 'Real mode is not available: these seven items are targets and no product exists to call. Mock is the only mode, and nothing here is faked as Real.';

export const DECK_ITEMS = 7;
