// Seeded randomness (mulberry32), so one seed always rebuilds the same hollow. That repeatability
// is exactly what lets the screenshot scenes and the smoke test mean something.
//
// Two helpers sit on top of a run's generator: `pickWeighted` chooses from a table of entries with
// a `weight` each (heavier entries come up more often), and `shuffle` deals an array into a fresh
// order without touching the caller's copy. Both take the caller's generator when one is given, so
// a seeded run stays reproducible.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick one entry from `choices`, a list of `{ value, weight }` records, in proportion to the
 * weights. A missing or non-positive weight counts as zero; an empty table yields null.
 */
export function pickWeighted(choices, random = Math.random) {
  let total = 0;
  for (const choice of choices) total += Math.max(0, choice.weight ?? 0);
  if (total <= 0) return null;
  let roll = random() * total;
  for (const choice of choices) {
    roll -= Math.max(0, choice.weight ?? 0);
    if (roll < 0) return choice.value;
  }
  return choices[choices.length - 1]?.value ?? null;
}

/**
 * A copy of `array` in a fresh random order (the caller's array is left alone). Fisher and Yates,
 * walking backwards, one swap per position.
 */
export function shuffle(array, random = Math.random) {
  const out = array.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = out[i];
    out[i] = out[j];
    out[j] = swap;
  }
  return out;
}
