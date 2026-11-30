import { Card, Notice } from "../components/Bits.jsx";
import { visible } from "../safeText";

// What the deck says versus what is this lab's invention. The lists come from the server (banner.js, the same text the modal and the cards draw on); nothing is written here.
export default function LimitsPage({ lab }) {
  const { info } = lab;
  const List = ({ items, testId }) => <ul className="plain" data-testid={testId}>{items.map((t) => <li key={t}>{visible(t)}</li>)}</ul>;
  return (
    <div className="stack">
      <div className="cols">
        <Card tone="ok" kicker="From the deck" title={`What the ${visible(info.deckDate)} deck says`} testId="limits-sourced">
          <List items={info.sourced} testId="limits-sourced-list" />
          <p className="muted">Every item above is a Ping claim that is UNVERIFIED here. Nothing else on any page is a Ping statement.</p>
        </Card>
        <Card tone="warn" kicker="UNVERIFIED" title="Not in the deck: this lab's own mechanics" testId="limits-model">
          <List items={info.labModel} testId="limits-model-list" />
        </Card>
      </div>
      <Card tone="warn" kicker="UNVERIFIED" title="What the lab does not know" testId="limits-unverified">
        <List items={info.unverified} testId="limits-unverified-list" />
        <p className="muted">Each of these is the lab's own choice, shown so it can be checked once a target exists. None is claimed to match a product.</p>
      </Card>
      <Notice tone="warn" title="Real mode is not available" testId="limits-real">
        <span data-testid="limits-real-reason">{visible(info.realReason)}</span> The Real button in the header is disabled for that reason; the server answers 409 with the same words if it is asked anyway.
      </Notice>
    </div>
  );
}
