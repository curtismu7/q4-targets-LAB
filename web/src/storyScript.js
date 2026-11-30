// The Story script: one entry per caption key, in the order the lab's talk track walks the page (docs/talk-track.md). Pure data, no DOM: the page wiring turns
// each entry into an engine step. The wording is in story/captions.md; server/test/story.test.js checks the two agree.
//
//   target   a CSS selector
//   trigger  'load' | 'run-done'
//   open     a card id: the step opens that card first (the intro step of each target)
//   prompt   { press }: the button Play for me clicks (the card's one main run button); the viewer presses the same one. Only the intro step has it.
//   live     { verdict } the name of the page value read into the wording ({verdict})
//   fixedSecs only where a video's take.py passes secs=; there is no video, so none.
//
// This lab has no Real mode: every step is Mock wording, every run simulated. Nothing is measured.

const CARD = (id) => `[data-testid=card-${id}]`;
const RUN = (id) => `[data-testid=run-${id}]`;
export const TARGET_IDS = ['jit', 'vault', 'opa', 'cloud', 'edr', 'graphql', 'inspect'];

// The intro of a card is the PROMPT step (the engine sets its run marker when a prompt step shows): it opens the card, points at the card's one main run button and says
// press it. The next step waits for that run to end (run-done) and points at the verdict the page drew.
const intro = (id) => ({ key: `${id}_intro`, type: 'bubble', trigger: 'load', target: RUN(id), prefer: 'below', open: id, prompt: { press: RUN(id) } });
const run = (id) => ({
  key: `${id}_run`, type: 'bubble', trigger: 'run-done', target: id === 'graphql' ? '[data-testid=graphql-pair]' : `[data-testid=verdict-${id}]`, prefer: 'above',
  live: { verdict: id },
});

export const STEPS = [
  { key: 'opening', type: 'slide', trigger: 'load' },
  ...TARGET_IDS.flatMap((id) => [intro(id), run(id)]),
  { key: 'closing', type: 'slide', trigger: 'load' },
];

// Bubbles only Story has (no video exists): none. Wording only a video would use: none.
export const STORY_ONLY = [];
export const VIDEO_ONLY = [];
export const EXTRA_SAMPLE_KEYS = [];

// What the parity test hands to captions.js parity(): the caption keys this script needs.
export function scriptKeys() {
  return {
    steps: STEPS.filter((s) => s.type === 'bubble').map((s) => s.key),
    slides: STEPS.filter((s) => s.type === 'slide').map((s) => s.key),
    sampleKeys: [...STEPS.map((s) => s.sampleKey).filter(Boolean), ...EXTRA_SAMPLE_KEYS],
  };
}
