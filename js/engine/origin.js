// Origin generator. All valid combinations are enumerated once with their probability
// (product of conditional weights). Sampling with locks = weighted pick among combinations
// matching the locks; which options remain available is read off the same list.

import {
  FIELDS, PLACE_W, ETH_W, CONF_W, CONF_W_PLACE, ESTATE_W, FAMILY_W, SEX_W, ORIGIN_RULES,
} from '../data/origins.js';
import { weighted } from './rng.js';

const placeKind = place => place.split('.')[1];

function norm(table) {
  const total = Object.values(table).reduce((a, b) => a + b, 0);
  return Object.entries(table).map(([k, w]) => [k, w / total]);
}

export function familyTable(estate, ethnicity, place) {
  const t = FAMILY_W[estate];
  if (!t) return null;
  if (estate === 'peasant' && ['city', 'town'].includes(placeKind(place))) return t._city;
  return t[ethnicity] || t['*'];
}

export function ruleErrors(o) {
  return ORIGIN_RULES.map(rule => rule(o)).filter(Boolean);
}

let cache = null;

export function allOrigins() {
  if (cache) return cache;
  const out = [];
  for (const [place, wp] of norm(PLACE_W)) {
    for (const [ethnicity, we] of norm(ETH_W[place])) {
      const confT = CONF_W_PLACE[place]?.[ethnicity] || CONF_W[ethnicity];
      for (const [confession, wc] of norm(confT)) {
        const estT = ESTATE_W[ethnicity]?.[placeKind(place)];
        if (!estT) continue;
        for (const [estate, ws] of norm(estT)) {
          const famT = familyTable(estate, ethnicity, place);
          if (!famT) continue;
          for (const [family, wf] of norm(famT)) {
            for (const [sex, wx] of norm(SEX_W)) {
              const o = { place, ethnicity, confession, estate, family, sex };
              if (ruleErrors(o).length) continue;
              out.push([o, wp * we * wc * ws * wf * wx]);
            }
          }
        }
      }
    }
  }
  cache = out;
  return out;
}

const matches = (o, locks) => FIELDS.every(f => locks[f] == null || o[f] === locks[f]);

// Values of `field` still possible given the other locks.
export function optionsFor(field, locks) {
  const rest = { ...locks, [field]: null };
  const set = new Set();
  for (const [o] of allOrigins()) if (matches(o, rest)) set.add(o[field]);
  return [...set];
}

export class OriginError extends Error {}

export function sampleOrigin(rng, locks = {}) {
  const pool = allOrigins().filter(([o]) => matches(o, locks));
  if (!pool.length) throw new OriginError('нет допустимого происхождения при заданных условиях');
  return { ...weighted(rng, pool) };
}
