import { useEffect, useState } from "react";
import { Notice } from "../components/Bits.jsx";
import RunObservability from "../run-observability/RunObservability.jsx";
import { OPEN_CARD } from "../targets/announce.js";
import TargetCard from "../targets/TargetCard.jsx";
import { visible } from "../safeText";

// "#targets/<id>" opens that card on a deliberate navigation (mount or a changed hash), never on a remount.
const fromHash = (ids) => { const [p, id] = window.location.hash.replace("#", "").split("/"); return p === "targets" && ids.includes(id) ? id : null; };

export default function TargetsPage({ lab }) {
  const cards = lab.targets.targets;
  const ids = cards.map((c) => c.id);
  // One preview is open at a time (an accordion): the page then has exactly one main Run button, and the card in view is the one the talk track is about.
  const [open, setOpen] = useState(() => fromHash(ids));
  const toggle = (id) => setOpen((o) => (o === id ? null : id));
  useEffect(() => {
    const onHash = () => { const id = fromHash(ids); if (id) setOpen(id); };
    const onOpen = (e) => { const id = e.detail?.id; if (ids.includes(id)) setOpen(id); };
    window.addEventListener("hashchange", onHash); window.addEventListener(OPEN_CARD, onOpen);
    return () => { window.removeEventListener("hashchange", onHash); window.removeEventListener(OPEN_CARD, onOpen); };
  }, [ids.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const ran = Object.keys(lab.results).length;
  return (
    <div className="stack">
      <Notice tone="warn" title="Seven deck items: two now in the 1.14.0 release notes, five are still targets" testId="targets-honesty">
        {visible(lab.info.banner)}
      </Notice>
      <p className="muted" data-testid="targets-count" role="status">{open ? 1 : 0} of {cards.length} previews open{ran ? `, ${ran} run${ran === 1 ? "" : "s"} shown` : ""}.</p>
      {!open && (
        <Notice tone="empty" title="No preview is open" testId="targets-empty">
          Each card below is one of the deck's Q4 2026 list. Two cards (EDR and GraphQL) now appear in the 1.14.0 release notes and show what the notes say; the rest are still targets. Open one to run its mock scenario with invented data.
        </Notice>
      )}
      <div className="card-grid card-grid--targets" data-testid="target-grid">
        {cards.map((t) => <TargetCard key={t.id} target={t} open={open === t.id} onToggle={() => toggle(t.id)} lab={lab} />)}
      </div>
      <RunObservability record={lab.obs?.record ?? null} source="mock" streams={lab.obs?.streams || []} title="What this run left behind (simulated)" />
    </div>
  );
}
