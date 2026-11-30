// Every JSON pane is the shared JsonPane (Form | JSON, full view, rule 24); it applies visible() to everything it shows.
import Json from "./JsonPane.jsx";
import { visible } from "../safeText";
export { Json };

export const HOT = ["verdict", "word", "ok", "error", "code", "rule", "final", "agree", "message", "decision", "changed", "shown"];

// A status with a word and a shape (dot, square or ring), so meaning never rests on colour alone. tone: ok | deny | wait | info | neutral.
export function Chip({ tone = "neutral", children, testId }) {
  return <span className="tchip" data-tone={tone} data-testid={testId}>{children}</span>;
}

// One message block. tone: error | warn | info | ok | empty. role="alert" only for an error; the others are role="status"; empty has no role.
export function Notice({ tone = "info", title, children, testId, action }) {
  const role = tone === "error" ? "alert" : tone === "empty" ? undefined : "status";
  return (
    <div className="tnotice" data-tone={tone} role={role} data-testid={testId}>
      <div className="tnotice__body">
        {title && <strong className="tnotice__title">{title}</strong>}
        <div>{children}</div>
      </div>
      {action}
    </div>
  );
}

export const Card = ({ tone, title, kicker, children, testId, className = "" }) => (
  <section className={`card${tone ? ` card--${tone}` : ""} ${className}`.trim()} data-testid={testId}>
    {kicker && <p className="kicker">{kicker}</p>}
    {title && <h2 className="card__title">{visible(title)}</h2>}
    {children}
  </section>
);

export const Loading = () => <p className="muted" role="status">Loading...</p>;

// A verdict word to a chip tone.
export const toneOf = (verdict) => (verdict === "allowed" ? "ok" : verdict === "refused" ? "deny" : "info");
export const outcomeTone = { pass: "ok", fail: "deny", info: "info", skipped: "neutral" };
export const outcomeWord = { pass: "passed", fail: "failed", info: "info", skipped: "not run" };
