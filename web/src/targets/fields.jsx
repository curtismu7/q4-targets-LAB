import { Notice } from "../components/Bits.jsx";
import { visible } from "../safeText";

// A labelled select over a fixed list.
export function Select({ label, value, onChange, options, testId, groups }) {
  return (
    <label>{label}
      <select value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId}>
        {groups
          ? groups.map((g) => <optgroup key={g.label} label={g.label}>{g.options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{visible(o.label ?? o)}</option>)}</optgroup>)
          : options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{visible(o.label ?? o)}</option>)}
      </select>
    </label>
  );
}

// A neutral segmented choice (a selected button is a neutral fill with a line, never red).
export function Segmented({ label, value, onChange, options, testId }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field__label">{label}</span>
      <span className="seg" data-testid={testId}>
        {options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} data-testid={`${testId}-${o.value}`} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </span>
    </div>
  );
}

export const RunError = ({ error, testId }) => (error ? <Notice tone="error" title="The lab refused this request" testId={testId}>{visible(error)}</Notice> : null);

export const Switch = ({ label, checked, onChange, testId, hint }) => (
  <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} data-testid={testId} /> <span>{label}{hint && <span className="muted"> {hint}</span>}</span></label>
);
