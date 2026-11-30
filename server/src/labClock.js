// The lab clock: virtual time in milliseconds, moved only by the lab (Advance). Nothing here waits, sleeps or reads the wall clock, so a run is repeatable.
export function createClock(start = 0) {
  let t = start;
  return {
    now: () => t,
    advance(ms) {
      if (!Number.isFinite(ms) || ms < 0) throw new RangeError('advance needs a non-negative number of ms');
      t += ms;
      return t;
    },
  };
}
