// The life loop. Pure functions over S, no DOM: the UI and the Monte Carlo bots drive it
// the same way.
//
//   nextScene(S) -> scene to show, or { end: true } after death
//   choose(S, choiceId) -> { text } result of the choice
//
// Order inside nextScene: queued events (crises, follow-ups) -> key events due now ->
// at most one pool event per time step -> advance time (aging, NPCs, background risk).

import { EVENTS, eligible, bindRoles } from './events.js';
import { checkState, checkWrites, snapshot, prevOf } from './invariants.js';
import { InvariantError, ageAt, region, die, npcDie } from './state.js';
import { chance, next, weighted } from './rng.js';
import { queueNews, queueDeath, flushInbox } from './knowledge.js';
import {
  eraAt, CRISES, END_T, PLACES, baseMortality, controlAt, POWERS, placeExistsAt,
} from '../data/world.js';

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август',
  'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

export function fmtDate(t) {
  const y = Math.floor(t + 1e-9);
  const m = Math.min(11, Math.round((t - y) * 12));
  return `${MONTHS[m]} ${y}`;
}

const roundMonth = t => Math.round(t * 12) / 12;

// Crisis causes the engine itself raises, besides those in CRISES.
export const ENGINE_CAUSES = ['illness', 'oldage'];

// An illness event kills in roughly a third of cases, so it fires ~3× as often as the
// background death rate. Calibrate with tools/simulate.js.
export const ILLNESS_SCALE = 3;

function present(S, ev) {
  const B = bindRoles(S, ev);
  if (!B) throw new InvariantError(`${ev.id}: роли не привязались при показе`);
  S.scene = { ev: ev.id, B, t: S.t };
  return render(S);
}

function choiceView(S, ev, B) {
  return ev.choices
    .filter(c => !c.when || c.when(S, B))
    .map(c => {
      const r = c.req ? c.req(S, B) : true;
      const text = typeof c.text === 'function' ? c.text(S, B) : c.text;
      return { id: c.id, text, enabled: r === true, reason: r === true ? null : (r || 'недоступно') };
    });
}

export function render(S) {
  const { ev: id, B } = S.scene;
  const ev = EVENTS[id];
  const choices = choiceView(S, ev, B);
  if (!choices.some(c => c.enabled)) throw new InvariantError(`${id}: тупик — нет доступных вариантов`);
  // In a crisis the player always has a real choice: never a single button.
  if (ev.kind === 'crisis' && choices.filter(c => c.enabled).length < 2) {
    throw new InvariantError(`${id}: в кризисе меньше двух доступных вариантов`);
  }
  const news = S.news.splice(0);
  return {
    id, kind: ev.kind, title: typeof ev.title === 'function' ? ev.title(S, B) : ev.title,
    date: fmtDate(S.t), age: ageAt(S), place: PLACES[S.place].name,
    power: POWERS[controlAt(region(S), S.t)]?.name,
    text: typeof ev.text === 'function' ? ev.text(S, B) : ev.text, choices, news,
  };
}

function pickCrisis(S, cause) {
  const cands = Object.values(EVENTS).filter(e => e.kind === 'crisis' && e.cause === cause && eligible(S, e));
  if (!cands.length) return null;
  return weighted(S.rng, cands.map(e => [e, e.weight]));
}

export function nextScene(S) {
  if (S.scene) return render(S);
  for (let guard = 0; guard < 500; guard++) {
    if (!S.alive) return { end: true, death: S.death };

    while (S.pending.length) {
      const q = S.pending.shift();
      const ev = q.id ? EVENTS[q.id] : pickCrisis(S, q.cause);
      if (ev && eligible(S, ev)) return present(S, ev);
      if (!ev && (q.cause === 'oldage' || q.cause === 'illness')) {
        die(S, q.cause);
        return { end: true, death: S.death };
      }
    }

    const keys = Object.values(EVENTS)
      .filter(e => e.kind === 'key' && eligible(S, e))
      .sort((a, b) => (a.when?.from ?? 0) - (b.when?.from ?? 0));
    if (keys.length) return present(S, keys[0]);

    if (!S.poolTried) {
      S.poolTried = true;
      const pool = Object.values(EVENTS).filter(e => e.kind === 'pool' && eligible(S, e));
      if (pool.length && chance(S.rng, 0.6)) return present(S, weighted(S.rng, pool.map(e => [e, e.weight])));
    }

    advance(S);
  }
  throw new InvariantError('nextScene: 500 шагов без события — зацикливание');
}

// Next key event start inside (t0, t1], so a big step never jumps over a key date.
function nextKeyStart(S, t0, t1) {
  let best = t1;
  for (const e of Object.values(EVENTS)) {
    if (e.kind !== 'key' || S.done[e.id] || !e.when) continue;
    if (e.when.from > t0 && e.when.from < best) best = e.when.from;
  }
  return best;
}

export function advance(S) {
  const prev = prevOf(S);
  const t0 = S.t;
  const t1 = Math.min(nextKeyStart(S, t0, roundMonth(t0 + eraAt(t0).step / 12)), END_T);
  S.t = t1;
  S.poolTried = false;
  const dt = t1 - t0;

  if (S.t >= END_T) { die(S, 'oldage'); return; }

  // NPCs: simplified background tick
  for (const p of Object.values(S.people)) {
    if (!p.alive) continue;
    // a place that ceased to exist (the front in 1918) sends its people home
    if (!placeExistsAt(p.place, S.t)) p.place = S.origin.place;
    const reg = PLACES[p.place]?.region;
    const mult = CRISES.filter(c => c.regions.includes(reg) && t1 > c.from && t0 < c.to)
      .reduce((m, c) => Math.max(m, c.npcMult), 1);
    const q = baseMortality(S.t - p.born, p.sex, S.t) * mult;
    if (chance(S.rng, 1 - Math.pow(1 - Math.min(q, 0.95), dt))) {
      npcDie(S, p.id, mult > 1 ? 'crisis' : 'natural');
      p.died = t0 + next(S.rng) * dt;
      queueDeath(S, p);
    }
  }

  // hero: background illness / old age
  const age = ageAt(S);
  const q = Math.min(baseMortality(age, S.origin.sex, S.t) * (age >= 65 ? 1 : ILLNESS_SCALE), 0.95);
  if (chance(S.rng, 1 - Math.pow(1 - q, dt))) S.pending.push({ cause: age >= 65 ? 'oldage' : 'illness' });

  // hero: regional crises
  for (const c of CRISES) {
    if (!c.regions.includes(region(S)) || !(t1 > c.from && t0 < c.to)) continue;
    const overlap = Math.min(t1, c.to) - Math.max(t0, c.from);
    if (chance(S.rng, 1 - Math.pow(1 - c.pYear, overlap))) S.pending.push({ cause: c.cause, crisis: c.id });
  }

  queueNews(S, t0, t1);
  flushInbox(S);

  checkState(S, prev);
  S.lastT = S.t;
}

export function choose(S, choiceId) {
  if (!S.scene) throw new InvariantError('choose без открытой сцены');
  const { ev: id, B } = S.scene;
  const ev = EVENTS[id];
  const view = choiceView(S, ev, B);
  const v = view.find(c => c.id === choiceId);
  if (!v) throw new InvariantError(`${id}: нет варианта ${choiceId}`);
  if (!v.enabled) throw new InvariantError(`${id}: вариант ${choiceId} недоступен (${v.reason})`);
  const c = ev.choices.find(x => x.id === choiceId);

  const prev = prevOf(S);
  const before = snapshot(S);
  const parts = [];
  if (c.fx) c.fx(S, B);
  if (c.result) parts.push(typeof c.result === 'function' ? c.result(S, B) : c.result);
  let roll = null;
  if (c.roll) {
    const p = typeof c.roll.p === 'function' ? c.roll.p(S, B) : c.roll.p;
    const bad = chance(S.rng, p);
    const br = bad ? c.roll.bad : c.roll.good;
    roll = { p, bad };
    if (br.fx) br.fx(S, B);
    if (br.text) parts.push(typeof br.text === 'function' ? br.text(S, B) : br.text);
  }
  checkWrites(id, before, snapshot(S), ev.writes);

  S.trail.push({
    ev: id, t: S.scene.t, title: typeof ev.title === 'function' ? ev.title(S, B) : ev.title,
    chosen: c.id, options: view, roll,
  });
  if (c.log) S.log.push({ t: S.scene.t, text: typeof c.log === 'function' ? c.log(S, B) : c.log });
  S.done[id] = true;
  S.scene = null;
  if (c.goto && S.alive) S.pending.unshift({ id: c.goto });
  checkState(S, prev);
  return { text: parts.join('\n\n') };
}
