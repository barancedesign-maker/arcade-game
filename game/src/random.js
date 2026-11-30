// A tiny seeded random generator (mulberry32): the same seed always deals the same
// brick layouts, capsule drops and particle bursts, so a run — or a screenshot —
// can be replayed exactly.

export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** Float in [min, max). */
    range(min, max) {
      return min + next() * (max - min);
    },
    /** Float in [-spread, spread], for symmetric jitters like a launch angle. */
    signed(spread) {
      return (next() * 2 - 1) * spread;
    },
    /** Integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** True with probability p. */
    chance(p) {
      return next() < p;
    },
    /** One element of a non-empty list. */
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}
