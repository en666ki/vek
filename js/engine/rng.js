// Seeded RNG (mulberry32). Its state lives in the game state (S.rng) so saves and
// replays are exact. Events never call Math.random.

export function makeRng(seed) {
  return { s: seed >>> 0 };
}

export function next(r) {
  r.s = (r.s + 0x6D2B79F5) >>> 0;
  let x = r.s;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

export function chance(r, p) {
  return next(r) < p;
}

export function int(r, lo, hi) { // inclusive
  return lo + Math.floor(next(r) * (hi - lo + 1));
}

export function pick(r, arr) {
  if (!arr.length) throw new Error('pick from empty array');
  return arr[Math.floor(next(r) * arr.length)];
}

// items: [[value, weight], ...]
export function weighted(r, items) {
  const total = items.reduce((a, [, w]) => a + w, 0);
  if (!(total > 0)) throw new Error('weighted pick with zero total weight');
  let x = next(r) * total;
  for (const [v, w] of items) {
    x -= w;
    if (x < 0) return v;
  }
  return items[items.length - 1][0];
}
