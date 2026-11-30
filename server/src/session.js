// One workspace's lab state: the lab clock, the JIT grants and the stand-in vault's fetch log (fingerprints only). Reset throws the whole thing away.
import { createClock } from './labClock.js';

export function createSession() {
  return { clock: createClock(0), grants: [], seq: 0, vault: { up: true, fetches: 0, log: [] } };
}
