// Event registry and eligibility. An event is a storylet: a date window, conditions,
// a text and choices. See docs/DESIGN.md §3 for the format.

import { PLACES, BIRTH_YEAR } from '../data/world.js';
import { ageAt, region } from './state.js';

export const EVENTS = {};

const KINDS = new Set(['key', 'pool', 'crisis', 'moment']);

export const byKind = Object.fromEntries([...KINDS].map(k => [k, []]));

export function EV(id, def) {
  if (EVENTS[id]) throw new Error(`event ${id} defined twice`);
  if (!KINDS.has(def.kind)) throw new Error(`event ${id}: unknown kind ${def.kind}`);
  EVENTS[id] = {
    id, once: def.kind !== 'crisis' && !def.cooldown, weight: 1, reads: [], writes: [], needs: [], ...def,
  };
  byKind[def.kind].push(EVENTS[id]);
  return EVENTS[id];
}

export function clearEvents() {
  for (const events of Object.values(byKind)) events.length = 0;
  for (const k of Object.keys(EVENTS)) delete EVENTS[k];
}

// `where` patterns: a place id ('spb.city'), a region ('region:poltava') or a place prefix ('lutsk.*').
export function placeMatches(pattern, placeId) {
  if (pattern.startsWith('region:')) return PLACES[placeId]?.region === pattern.slice(7);
  if (pattern.endsWith('.*')) return placeId.startsWith(pattern.slice(0, -1));
  return pattern === placeId;
}

export function ageWindow(ev) {
  // ages the hero can have while the event's date window is open
  const from = ev.when?.from ?? 1906, to = ev.when?.to ?? 2000;
  return [Math.floor(from - BIRTH_YEAR - 1), Math.floor(to - BIRTH_YEAR)];
}

// People that must exist (alive) for the event, picked deterministically by the engine.
// A `needs` entry is a rel ('father') or { as, rel, pick(S, p) } to bind a specific kind of
// person, e.g. { as: 'brother', rel: 'sibling', pick: (S, p) => p.sex === 'm' }.
export const needSpec = n => (typeof n === 'string' ? { as: n, rel: n } : n);

export function bindRoles(S, ev) {
  const B = {};
  for (const n of ev.needs) {
    const { as, rel, pick } = needSpec(n);
    const cands = Object.values(S.people).filter(p => p.rel === rel && p.alive && (!pick || pick(S, p)));
    if (!cands.length) return null;
    B[as] = cands[0].id;
  }
  return B;
}

export function eligible(S, ev) {
  if (ev.kind === 'moment' && S.place.startsWith('front.') && !ev.atFront &&
      !ev.where?.some(p => placeMatches(p,S.place))) return false;
  if (ev.once && S.done[ev.id]) return false;
  if (ev.when && (S.t < ev.when.from || S.t >= ev.when.to)) return false;
  if (ev.where && !ev.where.some(p => placeMatches(p, S.place))) return false;
  if (ev.sex && S.origin.sex !== ev.sex) return false;
  if (ev.age) {
    const a = ageAt(S);
    if (a < ev.age[0] || a > ev.age[1]) return false;
  }
  if (ev.regionIs && !ev.regionIs.includes(region(S))) return false;
  if (!bindRoles(S, ev)) return false;
  if (ev.who && !ev.who(S)) return false;
  return true;
}
