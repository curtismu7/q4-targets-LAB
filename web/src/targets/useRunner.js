import { useCallback, useState } from "react";
import { announce } from "./announce.js";

// Runs a target and keeps the refusal of the request itself (a 4xx) as a sentence. `primary` marks the run a viewer started with the card's main button: it
// announces one run to Story. A setup write (a grant, a switch) does not announce.
export default function useRunner(lab, id) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const go = useCallback(async (body, { primary = false } = {}) => {
    setError(""); setPending(true);
    try {
      const doIt = () => lab.run(id, body);
      const r = primary ? await announce(doIt) : await doIt();
      if (r && r.ok === false) setError(r.message || "The run was refused.");
      return r;
    } finally { setPending(false); }
  }, [lab, id]);
  return { go, error, pending };
}
