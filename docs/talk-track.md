# Talk track

<!-- The source for the Talk track view and the presenter mode. Written once with {{castBrand}}-style tokens; the four vertical packs
     (airlines, retail, health, finance) and customer.config.json fill them. A test fails on a token no pack defines. A heading that starts with
     "S01:" to "S07:" belongs to the story of the same number (one per target). Keep every section short enough to say in a minute. -->

## Before you start

You are about to preview seven items that the 2026-11-23 shared-demo deck lists under "Coming in Q4 2026". The deck calls them targets, not commitments. Two now appear in the 1.14.0 release notes, EDR and GraphQL; five are still targets. Cards 5 and 6 carry "Released in 1.14.0" and "UNVERIFIED on our tenant: nothing here ran against the feature"; the other five keep "Target, not shipped" and "UNVERIFIED: nothing here ran against a product". Every preview is simulated and no feature was called.

The story is told for {{castBrand}}, an invented example. The verticals change the words, not the previews. The Mock or Real modal opens first; Real: N/A, locked by design, because this lab does not call any product. Close it with Got it.

## What is simulated, and what is not

Everything is simulated, and every mechanic is the lab's own invention: the peer agents, the vault, the two rule lists, the invented cloud fleet, the devices, the toy GraphQL reader and the three inspection rules. Each card lists what the lab invented. The only things taken from the deck are the seven one-line targets themselves. Nothing here is measured, and nothing is a Ping statement about how a product would behave.

For five items, the deck still says targets, not commitments. For the two items in the 1.14.0 release notes, the cards paraphrase what the notes and console wording say and label it UNVERIFIED on our tenant. The GraphQL access-policy rule narrows the application policy and never widens it; the agent key as another narrowing layer is this lab's assumption. No mock fills a gap the sources leave open.

## S01: AgentCard JIT brokering, a grant that ends

Open the first card. Grant the fares agent's quote-fare capability for 60 seconds and call it: allowed. Move the lab clock 45 seconds and call again: still allowed, 15 seconds left. Move it 15 more and call: refused, because a grant is gone at the instant its time ends. In this preview {{castApp}} gets a peer's help for one task without a standing permission. The Run the story button does all of it in one go.

## S02: Credentials from your own vault, fetched and forgotten

Open the second card and fetch for the orders backend. The page shows only a fingerprint, never the value, and the lab checks its own state and the response for the value and finds neither. Fetch again: a new fingerprint, because every request asks the vault again. Then switch the vault off and fetch: refused. Say clearly that refusing when the vault is down is the lab's own choice; what a product would do is not known. In this preview {{castKey}} holds no copy.

## S03: Open Policy Agent beside native policy

Open the third card and run the three presets. When both engines agree, the answer is that answer. When they disagree, the lab states one rule, a deny from either engine wins, and says plainly that this rule is the lab's own. Switch the OPA stand-in off: an engine that cannot be reached counts as a deny. The "OPA-style" rule list is not Rego and not OPA. How a real combination should work is not known; that is for {{castOwner}} and the product team to decide, if the target ships.

## S04: Deeper cloud agent coverage

Open the fourth card. In the baseline view, provider C is shown only as a count, so acting on one of its instances is refused. Flip to the target view and the same instance can be quarantined, but not deleted, because the invented depth for that provider stops at 3. Providers, instances and depths are invented stand-ins; no real platform is modelled, and nothing is changed.

## S05: EDR and endpoint-management context

Open the fifth card and read the paraphrased release-note block first: it describes Microsoft Defender for Endpoint integration, UNVERIFIED on our tenant. This mock deliberately keeps the deck's device-context idea instead. With the context switched off, a request from an isolated device is allowed because identity and policy say yes. Switch the context on and the same request is refused by rule C1. A device with no record is refused by C2, and an unsigned build on a degraded device by C3. The devices and rules are invented, and refusing a device with no record is the lab's own choice.

## S06: GraphQL field-level authorization

Open the sixth card. The three layers are application policy, a matched access-policy rule, and the agent key; only the last is the lab's assumption, because the console wording did not show it. Each non-empty allowed-root list narrows the application, and denied-field lists combine: edit any layer to deny paymentCard and the whole document is refused, naming myBookings.paymentCard and that layer. A bare name matches at any depth, a dotted path matches exactly, and typed roots distinguish query from mutation without making a mutation special. The reader is a toy, not a GraphQL parser; two operations, subscriptions, fragments and unreadable text stay refused with a reason. The release-note wording is paraphrased and UNVERIFIED on our tenant.

## S07: Voice and image content inspection

Open the seventh card. No audio and no image is processed: the lab starts from the text a transcriber or an image reader would have produced. With the extension off the text passes and the card says it was not inspected. Switch it on and the spoken instruction and the text inside the image are refused by the three invented rules. The ordinary sentence passes.
