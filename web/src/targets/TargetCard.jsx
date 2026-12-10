import { Chip } from "../components/Bits.jsx";
import { visible } from "../safeText";
import Cloud from "./Cloud.jsx";
import Edr from "./Edr.jsx";
import Graphql from "./Graphql.jsx";
import Inspect from "./Inspect.jsx";
import Jit from "./Jit.jsx";
import Opa from "./Opa.jsx";
import Vault from "./Vault.jsx";

const SCENARIOS = { jit: Jit, vault: Vault, opa: Opa, cloud: Cloud, edr: Edr, graphql: Graphql, inspect: Inspect };

// One of the seven. Every card shows its per-card chip and lines from banner.js / releaseStatus.js: cards 5 (EDR) and 6
// (GraphQL) carry the 1.14.0 release chip and a "What the release notes say shipped" block (paraphrased); the other five
// stay "Target, not shipped". A selected card is a neutral fill with a line, never red.
export default function TargetCard({ target, open, onToggle, lab }) {
  const Scenario = SCENARIOS[target.id];
  const panelId = `panel-${target.id}`;
  const block = target.releaseNotesBlock;
  return (
    <article className="card tcard" data-open={open ? "true" : "false"} data-testid={`card-${target.id}`} aria-labelledby={`title-${target.id}`} data-released={target.released ? "true" : "false"}>
      <header className="tcard__head">
        <p className="kicker">{target.released ? "Card" : "Target"} {target.number} of 7</p>
        <Chip tone={target.released ? "info" : "wait"} testId={`chip-${target.id}`}>{visible(target.chip)}</Chip>
      </header>
      <h2 className="card__title" id={`title-${target.id}`}>{visible(target.title)}</h2>
      <p className="tcard__deck" data-testid={`deck-${target.id}`}><strong>The deck's target:</strong> {visible(target.deck)}</p>
      <p>{visible(target.idea)}</p>
      <p className="tcard__lines"><strong data-testid={`roadmap-${target.id}`}>{visible(target.roadmapLine)}</strong> <span data-testid={`unverified-${target.id}`}>{visible(target.unverifiedLine)}</span></p>
      {block && (
        <div className="tnotice tnotice--info release-notes" data-testid={`release-block-${target.id}`}>
          <h3 className="panel__sub release-notes__title">{visible(block.title)}</h3>
          <ul className="plain release-notes__list">{block.bullets.map((b) => <li key={b}>{visible(b)}</li>)}</ul>
          <p className="muted release-notes__not-this" data-testid={`release-not-${target.id}`}>{visible(block.notThisCard)}</p>
        </div>
      )}
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggle} data-testid={`toggle-${target.id}`}>{open ? "Close the preview" : "Open the preview"}</button>
      {open && (
        <div id={panelId} className="tcard__panel" data-testid={`panel-${target.id}`}>
          <Scenario lab={lab} />
          <div className="invented" data-testid={`invented-${target.id}`}>
            <h3 className="panel__sub">Invented by this lab (not from the deck)</h3>
            <ul className="plain">{target.labInvented.map((t) => <li key={t}>{visible(t)}</li>)}</ul>
          </div>
        </div>
      )}
    </article>
  );
}
