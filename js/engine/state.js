// Life state: creation, family generation and the small API events use to touch state.
// Everything an event may read or write lives in S; S is plain JSON (save = JSON.stringify).

import { NAMES, femSurname, infantMortality, birthsRange } from '../data/origins.js';
import { BIRTH_YEAR, START_T, PLACES } from '../data/world.js';
import { makeRng, next, int, pick, chance, stream } from './rng.js';
import { sampleOrigin } from './origin.js';

export class InvariantError extends Error {}

export function ageAt(S, t = S.t) {
  return Math.floor(t - S.birth);
}

export const region = S => PLACES[S.place].region;

function nameFor(rng, eth, sex, surname) {
  const pool = NAMES[eth] || NAMES.russian;
  return { first: pick(rng, pool[sex]), last: sex === 'f' ? femSurname(eth, surname) : surname };
}

export function fullName(p) {
  return `${p.first} ${p.last}`;
}

// When the first name alone would point to two people, use the surname too.
export function familiarName(S,p) {
  const others=[S.hero,...Object.values(S.people)];
  return others.some(q=>q!==p && q.first===p.first) ? fullName(p) : p.first;
}

const familyRoles = new Set(['father','mother','sibling','spouse','child']);

// Avoid duplicate names within the household, including deceased siblings.
// The first family is shared by all branches. Later friends may be namesakes.
function uniqueName(S, eth, sex, surname, rng, rel) {
  const family = Object.values(S.people).filter(p => {
    if (S.rng) return true;
    const atBirth = p.rel === 'father' || p.rel === 'mother' || (p.rel === 'sibling' && p.born < START_T);
    return atBirth || (familyRoles.has(rel) && familyRoles.has(p.rel));
  });
  const taken = new Set([S.hero.first, ...family.map(p => p.first)]);
  for (let i = 0; i < 20; i++) {
    const n = nameFor(rng, eth, sex, surname);
    if (!taken.has(n.first)) return n;
  }
  return nameFor(rng, eth, sex, surname);
}

export function addPerson(S, rel, sex, born, extra = {}) {
  return npc(S, rel, sex, born, extra);
}

function encounterId(S, rel, source) {
  // During birth both versions use the original names and family numbering.
  if (S.rng) return `${rel}${Object.keys(S.people).length}`;
  const base = [rel, source, S.place, S.t].join('_').replaceAll('.', '-');
  let id = base;
  for (let n = 2; S.people[id]; n++) id = base + '_' + n;
  return id;
}

function npc(S, rel, sex, born, extra = {}) {
  const id = encounterId(S, rel, S.scene?.ev || extra.source || 'other');
  const rng = S.rng || stream(S, 'person', id);
  const eth = extra.ethnicity || S.origin.ethnicity;
  const surname = extra.surname || (extra.stranger ? pick(rng, NAMES[eth].sur) : S.surname);
  const p = {
    id, rel, sex, born,
    met: { t: S.t, place: S.place, ev: S.scene?.ev || null, rel },
    ...uniqueName(S, eth, sex, surname, rng, rel),
    alive: true, died: null, cause: null, place: S.place,
    knows: [], attitude: rel === 'father' || rel === 'mother' ? 1 : 0, flags: {},
  };
  S.people[id] = p;
  return p;
}

// Parents and siblings. Siblings born before the start have passed infant/child mortality
// already (HISTORY.md §2); the hero survived by definition.
function makeFamily(S) {
  const o = S.origin;
  const r = S.rng;
  npc(S, 'father', 'm', BIRTH_YEAR - int(r, 24, 38));
  const mother = npc(S, 'mother', 'f', BIRTH_YEAR - int(r, 19, 32));
  const [lo, hi] = birthsRange(o);
  const births = int(r, lo, hi);
  const heroIdx = int(r, 0, Math.min(births - 1, 5, Math.floor((BIRTH_YEAR - mother.born - 17) / 2)));
  const firstBirth = BIRTH_YEAR - heroIdx * 2 - int(r, 0, 1);
  const imr = infantMortality(o) / 1000;
  for (let i = 0; i < births; i++) {
    if (i === heroIdx) continue;
    const born = firstBirth + i * 2 + next(r) * 0.9;
    if (born >= START_T) break; // later children may come as events
    const sib = npc(S, 'sibling', chance(r, 0.51) ? 'm' : 'f', born);
    const age = START_T - born;
    // infant mortality over the first year, then half as much again spread over ages 1–5
    const q = imr * Math.min(age, 1) + imr * 0.5 * Math.min(Math.max((age - 1) / 4, 0), 1);
    if (chance(r, Math.min(q, 0.9))) {
      sib.alive = false;
      sib.died = born + Math.min(age, 0.2 + next(r) * 2);
      sib.cause = 'infancy';
    }
  }
}

export const CURRENT_RULES = 2;

export function createLife(seed, locks = {}, version = CURRENT_RULES) {
  if (![1, CURRENT_RULES].includes(version)) throw new InvariantError('Unknown rules version');
  const rng = makeRng(seed);
  const origin = sampleOrigin(rng, locks);
  const pool = NAMES[origin.ethnicity];
  const surname = pick(rng, pool.sur);
  const S = {
    v: version, seed, rng,
    t: START_T, birth: BIRTH_YEAR + next(rng) * 0.49, // born Jan–Jun: 8 years old in July 1906
    alive: true, death: null,
    origin, surname,
    hero: nameFor(rng, origin.ethnicity, origin.sex, surname),
    place: origin.place, abroad: false,
    health: 3, wealth: initialWealth(origin), edu: 'none', skills: [], faith: 2,
    party: null, office: null, service: [], record: [], roles: [],
    anketa: { filled: false, lies: [] },
    people: {}, patrons: [],
    flags: {},
    // engine bookkeeping
    done: {}, pending: [], trail: [], log: [], lastT: START_T,
    inbox: [], known: [], knownDeaths: {}, feed: [], momentLast: {}, lastDecisionT: START_T,
  };
  makeFamily(S);
  if (version !== 1) delete S.rng;
  return S;
}

function initialWealth(o) {
  if (o.estate === 'noble' || o.estate === 'merchant') return 3;
  if (o.estate === 'honorary' || o.family === 'colonist' || o.estate === 'cossack') return 2;
  if (o.family === 'farmhand') return 0;
  return 1;
}

// ---- API for events ---------------------------------------------------------------

export function people(S, rel, { alive = true } = {}) {
  return Object.values(S.people).filter(p => p.rel === rel && (!alive || p.alive));
}

// The person bound to `role` for the current event. Throws if missing or dead: texts must
// never mention people who do not exist.
export function person(S, B, role) {
  const id = B?.[role];
  const p = id && S.people[id];
  if (!p) throw new InvariantError(`роль ${role} не привязана к событию`);
  if (!p.alive) throw new InvariantError(`${role} (${p.id}) мёртв, но упомянут в тексте`);
  return p;
}

export function die(S, cause, text) {
  S.alive = false;
  S.death = { t: S.t, cause, place: S.place, text: text || null };
}

export function npcDie(S, id, cause) {
  const p = S.people[id];
  p.alive = false;
  p.died = S.t;
  p.cause = cause;
}

export function setFlag(S, f, v = true) {
  if (v) S.flags[f] = v; else delete S.flags[f];
}

export const has = (S, f) => !!S.flags[f];

export function moveTo(S, place) {
  if (!PLACES[place]) throw new InvariantError(`нет места ${place}`);
  S.place = place;
  S.abroad = PLACES[place].region === 'abroad';
}

// ---- Armies the hero may serve in ------------------------------------------------
// `white` marks those a Soviet questionnaire asks about; `ends` — when the army ceased to
// exist and any open service in it closes on its own.
export const ARMIES = {
  RIA: { name: 'Русская императорская армия', ends: 1918.2 },
  BLW: { name: 'Балтийский ландесвер', ends: 1920.0 },
  RKKA: { name: 'Рабоче-крестьянская Красная армия' },
  WHITE_S: { name: 'Вооружённые силы Юга России', white: true, ends: 1920.9 },
  WHITE_E: { name: 'Сибирская армия, войска Колчака', white: true, ends: 1920.1 },
  UNR: { name: 'армия УНР', ends: 1920.9 },
  PL: { name: 'Войско Польское' },
  LV: { name: 'Латвийская армия' },
};

// ---- Anketa: what the state knows vs the truth -----------------------------------

// Truth for each anketa field, derived from the real biography.
export const TRUTH = {
  socialOrigin: S => ({
    peasant: 'peasant', cossack: 'peasant', meshchane: 'meshchane', merchant: 'merchant',
    clergy: 'clergy', noble: 'noble', honorary: 'merchant',
  })[S.origin.estate],
  whiteService: S => S.service.some(s => ARMIES[s.army]?.white),
  relativesAbroad: S => Object.values(S.people).some(p => p.alive && PLACES[p.place]?.region === 'abroad'),
};

// Write an anketa field. The entry keeps the truth at the time of writing: a lie is a value
// that differed from the truth *then*. Later the truth may change (a brother emigrates) —
// that makes the anketa stale, not false; the next anketa asks again.
export function fillAnketa(S, field, value) {
  if (!TRUTH[field]) throw new InvariantError(`нет поля анкеты ${field}`);
  S.anketa.filled = true;
  const truth = TRUTH[field](S);
  const v = value === undefined ? truth : value;
  S.anketa[field] = { v, truth, t: S.t };
  S.anketa.lies = S.anketa.lies.filter(l => l.field !== field);
  if (v !== truth) S.anketa.lies.push({ field, t: S.t, place: S.place });
}

export const lied = (S, field) => S.anketa.lies.some(l => l.field === field);

// How exposed a secret is: living people near the hero who know it, weighted by attitude.
export function exposure(S, secret) {
  const here = region(S);
  let x = 0;
  for (const p of Object.values(S.people)) {
    if (!p.alive || !p.knows.includes(secret)) continue;
    if (PLACES[p.place]?.region !== here) continue;
    x += p.attitude < 0 ? 2 : p.attitude > 0 ? 0.3 : 1;
  }
  return x;
}

export function learns(S, id, secret) {
  const p = S.people[id];
  if (!p.knows.includes(secret)) p.knows.push(secret);
}
