// A tiny seeded random source (mulberry32). Every roll in the game — which fish bites, how
// heavy it is, where the shadows swim — comes through here, so a ?seed= in the URL replays the
// same day and the screenshot poses are deterministic.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** A float in [lo, hi). */
    range: (lo, hi) => lo + next() * (hi - lo),
    /** An integer in [lo, hi], both ends included. */
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** Pick an item with probability proportional to weightFn(item). */
    weighted(items, weightFn) {
      let total = 0;
      for (const item of items) total += weightFn(item);
      let roll = next() * total;
      for (const item of items) {
        roll -= weightFn(item);
        if (roll <= 0) return item;
      }
      return items[items.length - 1];
    },
  };
}
