// Mulberry32 for birth, local streams and legacy saves. Events never call Math.random.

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

// A finalizer with a full-width avalanche. Consecutive calendar months need
// independent draws even though their indices differ by only one.
function mix(x) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

// Length prefixes distinguish e.g. ('ab', 'c') from ('a', 'bc').
export function keyFor(S, ...parts) {
  let h = mix(S.seed ^ 0x811c9dc5);
  for (const part of parts) {
    const s = String(part);
    h = Math.imul(h ^ s.length, 16777619);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return mix(h);
}

export function stream(S, ...parts) {
  return S.v === 1 ? S.rng : makeRng(keyFor(S, ...parts));
}

export function monthlyDraw(key, month) {
  return mix(key + month) / 4294967296;
}

// Independent exponential clocks give the same weighted probabilities as
// roulette selection, but an unrelated candidate cannot reorder the others.
export function weightedEvent(S, domain, items, slot = 0) {
  if (S.v === 1) return weighted(S.rng, items);
  let winner, best = Infinity;
  for (const [ev, weight] of items) {
    if (!(weight > 0)) continue;
    const u = next(stream(S, domain, S.t, slot, ev.id));
    const time = -Math.log1p(-u) / weight;
    if (time < best || (time === best && ev.id < winner.id)) {
      best = time;
      winner = ev;
    }
  }
  if (!winner) throw new Error('weighted pick with zero total weight');
  return winner;
}
