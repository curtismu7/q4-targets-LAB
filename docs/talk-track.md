# Talk track

<!-- The source for the Talk track view and the presenter mode. Written once with {{castBrand}}-style tokens; the four vertical packs
     (airlines, retail, health, finance) and customer.config.json fill them. A test fails on a token no pack defines. A heading that starts with
     "S01:" to "S07:" belongs to the story of the same number (one per target). Keep every section short enough to say in a minute. -->

## Before you start

You are about to preview seven items that the 2026-11-23 shared-demo deck lists under "Coming in Q4 2026". The deck calls them targets, not commitments, so say that first and say it again at the end: nothing on this page is shipped, and nothing here ran against a product. Every card carries a "Target, not shipped" chip, the words "Targets, not commitments", and the line "UNVERIFIED: nothing here ran against a product".

The story is told for {{castBrand}}, an invented example. The verticals change the words, not the previews. The Mock or Real modal opens first; Real is not available, because there is no product to call. Close it with Got it.

## What is simulated, and what is not

Everything is simulated, and every mechanic is the lab's own invention: the peer agents, the vault, the two rule lists, the invented cloud fleet, the devices, the toy GraphQL reader and the three inspection rules. Each card lists what the lab invented. The only things taken from the deck are the seven one-line targets themselves. Nothing here is measured, and nothing is a Ping statement about how a product would behave.

If someone asks how it would really work, the honest answer is that nobody has said yet: the deck says targets, not commitments, and this lab does not fill the gap.

## S01: AgentCard JIT brokering, a grant that ends

Open the first card. Grant the fares agent's quote-fare capability for 60 seconds and call it: allowed. Move the lab clock 45 seconds and call again: still allowed, 15 seconds left. Move it 15 more and call: refused, because a grant is gone at the instant its time ends. In this preview {{castApp}} gets a peer's help for one task without a standing permission. The Run the story button does all of it in one go.

## S02: Credentials from your own vault, fetched and forgotten

Open the second card and fetch for the orders backend. The page shows only a fingerprint, never the value, and the lab checks its own state and the response for the value and finds neither. Fetch again: a new fingerprint, because every request asks the vault again. Then switch the vault off and fetch: refused. Say clearly that refusing when the vault is down is the lab's own choice; what a product would do is not known. In this preview {{castKey}} holds no copy.

## S03: Open Policy Agent beside native policy

Open the third card and run the three presets. When both engines agree, the answer is that answer. When they disagree, the lab states one rule, a deny from either engine wins, and says plainly that this rule is the lab's own. Switch the OPA stand-in off: an engine that cannot be reached counts as a deny. The "OPA-style" rule list is not Rego and not OPA. How a real combination should work is not known; that is for {{castOwner}} and the product team to decide, if the target ships.

## S04: Deeper cloud agent coverage

Open the fourth card. In the baseline view, provider C is shown only as a count, so acting on one of its instances is refused. Flip to the target view and the same instance can be quarantined, but not deleted, because the invented depth for that provider stops at 3. Providers, instances and depths are invented stand-ins; no real platform is modelled, and nothing is changed.

## S05: EDR and endpoint-management context

Open the fifth card. With the context switched off, a request from an isolated device is allowed because identity and policy say yes. Switch the context on and the same request is refused by rule C1. A device with no record is refused by C2, and an unsigned build on a degraded device by C3. The devices and rules are invented, and refusing a device with no record is the lab's own choice.

## S06: GraphQL-aware authorization

Open the sixth card. Both documents go to the same endpoint, and the endpoint-only rule allows both. The operation-aware rule allows the query and refuses the mutation. Paste the two-operation sample: refused, because the lab allows one operation per request. Say the reader is a toy and not a GraphQL parser; anything it cannot read is refused.

## S07: Voice and image content inspection

Open the seventh card. No audio and no image is processed: the lab starts from the text a transcriber or an image reader would have produced. With the extension off the text passes and the card says it was not inspected. Switch it on and the spoken instruction and the text inside the image are refused by the three invented rules. The ordinary sentence passes.
