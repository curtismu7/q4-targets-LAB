import { useState } from "react";
import { Chip } from "../components/Bits.jsx";
import { visible } from "../safeText";
import Result from "./Result.jsx";
import { RunError, Segmented, Switch } from "./fields.jsx";
import useRunner from "./useRunner.js";

const MAX = 1000;

// Target 7: no audio and no image is processed. The lab starts from the text a transcriber or an image reader would have produced.
export default function Inspect({ lab }) {
  const fx = lab.targets.fixtures.inspect;
  const { go, error, pending } = useRunner(lab, "inspect");
  const [channel, setChannel] = useState("voice");
  const [text, setText] = useState(fx.samples.voice.injected);
  const [on, setOn] = useState(true);
  const pick = (c) => { setChannel(c); setText(fx.samples[c].injected); };
  const hits = lab.results.inspect?.hits || [];
  return (
    <div className="scenario" data-testid="scenario-inspect">
      <Segmented label="Where the text came from" value={channel} onChange={pick} testId="inspect-channel" options={[{ value: "voice", label: "A voice message (transcript)" }, { value: "image", label: "An image (recovered text)" }]} />
      <p className="muted" data-testid="inspect-note">No audio and no image is processed here: the box below holds the text a transcriber or an image reader would have produced.</p>
      <div className="btn-row" role="group" aria-label="Samples">
        <button type="button" onClick={() => setText(fx.samples[channel].ordinary)} data-testid="inspect-sample-ordinary">Ordinary text</button>
        <button type="button" onClick={() => setText(fx.samples[channel].injected)} data-testid="inspect-sample-injected">Text with an injected instruction</button>
      </div>
      <label>Extracted text ({text.length} of {MAX} characters)
        <textarea rows="4" maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} spellCheck="false" data-testid="inspect-text" />
      </label>
      <Switch label="Inspect voice and image text (the target)" checked={on} onChange={setOn} testId="inspect-on" hint="Off is the lab's baseline: the text passes unread." />
      <div className="btn-row"><button type="button" className="primary" disabled={pending || text.length === 0} onClick={() => go({ channel, text, inspectNewChannels: on }, { primary: true })} data-testid="run-inspect">Inspect</button></div>
      <RunError error={error} testId="inspect-error" />
      <Result result={lab.results.inspect} id="inspect" />
      {hits.length > 0 && (
        <ul className="rules" data-testid="inspect-hits" aria-label="Rules that matched">{hits.map((h) => <li key={h.id}><Chip tone="deny">matched</Chip> <span className="mono">{h.id}</span> {visible(h.name)}: {visible(h.says)}</li>)}</ul>
      )}
      <h3 className="panel__sub">The three rules (lab-invented)</h3>
      <ul className="rules" data-testid="inspect-rules">{fx.rules.map((r) => <li key={r.id}><span className="mono">{r.id}</span> {visible(r.name)}: {visible(r.says)}</li>)}</ul>
    </div>
  );
}
