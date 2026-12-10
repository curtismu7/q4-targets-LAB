<!--
  All the WORDING for q4-targets-LAB's live Story. Written from docs/talk-track.md: a sentence with no source there does not belong here.

  Rules for editing safely:
  - The first page has a "## Header" naming what the demo shows (rule 29): keep it on the Opening Slide.
  - Don't rename a "# Opening Slide" / "# Closing Slide" / "# Slide: <key>" / "# Step: <key>" heading, and don't rename
    a "## Header" / "## Title" / "## Text" / "## Lead" / "## Verdict" / "## Column A: ..." / "## Column B: ..." heading.
  - A "## Column A: <label>" or "## Column B: <label>" label IS shown on the slide as that column's heading.
  - Keep each bullet under a column on its own line starting with "- ".
  - "---" on its own line separates one section from the next.
  - No slide is held longer than 10 seconds: keep each slide to about 40 words.
  - This repo is public: no host names, tenant ids, client ids or user names here.
  - Every run here is simulated and every mechanic is the lab's own. Five deck items are still targets; two appear in the 1.14.0 release notes, UNVERIFIED on our tenant: never write a sentence that reads as a product behaviour or a measurement.
  - Live values go in {braces}, filled from the page by the Story wiring (storyWiring.js).
-->

# Opening Slide

## Header
Seven Q4 2026 deck items: two in 1.14.0, five still targets

## Title
Seven Q4 2026 deck items, previewed

## Lead
The deck lists seven items under "Coming in Q4 2026". Two now appear in the 1.14.0 release notes; five are still targets. Each card here is a mock preview with invented data.

## Column A: What this is
- Seven deck items, one card each
- Invented scenarios you can run
- Every rule is the lab's own

## Column B: What it is not
- Two released-note items, still UNVERIFIED here
- Not run against a product
- Nothing here is measured

## Verdict
Two appear in the 1.14.0 release notes; five are targets, not commitments. Every preview is simulated and UNVERIFIED.

---

# Step: jit_intro

## Title
Target 1: AgentCard JIT brokering

## Text
The target: a time-bound grant to one capability of a peer agent. Run the story below: a grant, two allowed calls, then the same call after the grant has ended.

---

# Step: jit_run

## Title
The grant ends, and the call is refused

## Text
The page shows {verdict} for the last call. The lab clock, the grant and the codes are the lab's own invention, and nothing waited: only the lab clock moved.

---

# Step: vault_intro

## Title
Target 2: credentials from your own vault

## Text
The target: fetch a backend credential from the customer's vault when the request arrives. Fetch for the orders backend; the page shows a fingerprint, never the value.

---

# Step: vault_run

## Title
Fetched, used, held nowhere

## Text
The page shows {verdict}. The stand-in vault is the lab's own, and the lab checked that its own state and this answer do not contain the value.

---

# Step: opa_intro

## Title
Target 3: Open Policy Agent beside native policy

## Text
The target: an alternate policy engine alongside native policy. Two small rule lists, written for this lab, decide the same request. The OPA-style list is not Rego.

---

# Step: opa_run

## Title
Two engines, one stated rule

## Text
The page shows {verdict}. When the engines disagree the lab applies one rule: a deny from either engine wins. That rule is the lab's own choice.

---

# Step: cloud_intro

## Title
Target 4: deeper cloud agent coverage

## Text
The target: inventory individual instances and extend provider control depth. Twelve invented instances sit on three invented providers; the view switch compares a baseline with the target.

---

# Step: cloud_run

## Title
The same action, two views

## Text
The page shows {verdict}. Switch the view and run again: the verdict is the ladder against each view's invented depth. Nothing is stored or changed.

---

# Step: edr_intro

## Title
Card 5: EDR and endpoint-management context

## Text
The 1.14.0 release notes describe Defender for Endpoint integration. This mock keeps the deck's device-context idea instead: four invented devices and three invented processes join identity and policy.

---

# Step: edr_run

## Title
Context joins the decision

## Text
The page shows {verdict}. Switch the context off and run again to see the decision rest on identity and policy alone. The rules and devices are invented.

---

# Step: graphql_intro

## Title
Card 6: GraphQL field-level access

## Text
The 1.14.0 release notes describe field-level access. Three layers narrow allowed roots and union denied fields. The agent-key layer is the lab's assumption; the reader is a toy.

---

# Step: graphql_run

## Title
A denied field refuses the whole document

## Text
The page shows {verdict}. Edit a layer to deny one field: the whole document is refused, naming the field and deciding layer. Every rule is the lab's own, UNVERIFIED on our tenant.

---

# Step: inspect_intro

## Title
Target 7: voice and image content inspection

## Text
The target: inspect transcribed speech and text recovered from images. No audio or image is processed here: the lab starts from the text such a step would produce.

---

# Step: inspect_run

## Title
The inspector reads the extracted text

## Text
The page shows {verdict}. Switch the extension off and run again: the same text passes, and the card says it was not inspected. The three rules are invented.

---

# Closing Slide

## Title
Targets, not commitments

## Lead
You saw seven previews. Every scenario, rule and name was the lab's own, and nothing ran against a product.

## Column A: Shown here
- A grant that ends
- A credential fetched, not stored
- Two engines and a stated rule
- Per-instance coverage and depth

## Column B: Also shown
- Device context in a decision
- Field-level GraphQL decisions
- Inspection of speech and image text

## Verdict
Two release-note items, five targets. Every preview is simulated, UNVERIFIED, and nothing ran against a product.
