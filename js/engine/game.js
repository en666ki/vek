// The life loop. Pure functions over S, no DOM: the UI and the Monte Carlo bots drive it
// the same way.
//
//   flow(S)       -> one beat of time: { scene } when a decision is due, otherwise the time
//                    advances one step and { items } lists what happened (moments, news, deaths)
//   nextScene(S)  -> runs flow() until a decision; { ...scene, passed: [items] } or { end }
//   choose(S, id) -> { text } result of the choice
//
// Decisions, in order: queued (crises, follow-ups) -> key events due now -> a pool event,
// more likely the longer the hero has gone without deciding anything.
// Between decisions time flows: aging, NPCs, background risk, news, and «moments» —
// small happenings without a choice, weighted to who the hero is and what they did.

import { EVENTS, byKind, eligible, bindRoles } from './events.js';
import { checkState, checkWrites, snapshot, prevOf } from './invariants.js';
import { InvariantError, ageAt, region, die, npcDie, ARMIES } from './state.js';
import { calendarRisks } from './risks.js';
import { chance, next, stream, weightedEvent } from './rng.js';
import { queueNews, queueDeath, flushInbox } from './knowledge.js';
import { checkVoice } from './voice.js';
import {
  eraAt, CRISES, END_T, PLACES, placeTitle, baseMortality, controlAt, POWERS, placeExistsAt, CONTROL,
} from '../data/world.js';
import { POWER_CHANGE, powerChangeText } from '../data/power-change.js';

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август',
  'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

export function fmtDate(t) {
  const y = Math.floor(t + 1e-9);
  const m = Math.min(11, Math.max(0, Math.floor((t - y) * 12 + 1e-8)));
  return `${MONTHS[m]} ${y}`;
}

const roundMonth = t => Math.round(t * 12) / 12;

// Crisis causes the engine itself raises, besides those in CRISES.
export const ENGINE_CAUSES = ['illness', 'oldage'];

// An illness event kills in roughly a third of cases, so it fires ~3× as often as the
// background death rate. Calibrate with tools/simulate.js.
export const ILLNESS_SCALE = 3;

function present(S, ev, incident) {
  const B = bindRoles(S, ev);
  if (!B) throw new InvariantError(`${ev.id}: роли не привязались при показе`);
  S.scene = { ev: ev.id, B, t: S.t };
  if (incident != null) S.scene.incident = incident;
  return render(S);
}

function choiceView(S, ev, B) {
  return ev.choices
    .filter(c => !c.when || c.when(S, B))
    .map(c => {
      const r = c.req ? c.req(S, B) : true;
      const text = typeof c.text === 'function' ? c.text(S, B) : c.text;
      const detail = typeof c.detail === 'function' ? c.detail(S, B) : c.detail;
      return { id: c.id, text, ...(detail && {detail}), enabled: r === true, reason: r === true ? null : (r || 'недоступно') };
    });
}

export function render(S) {
  const { ev: id, B } = S.scene;
  const ev = EVENTS[id];
  const choices = choiceView(S, ev, B);
  if (!choices.some(c => c.enabled)) throw new InvariantError(`${id}: тупик — нет доступных вариантов`);
  if (choices.filter(c => c.enabled).length < 2) {
    throw new InvariantError(`${id}: меньше двух доступных вариантов`);
  }
  const sc = {
    id, kind: ev.kind, title: typeof ev.title === 'function' ? ev.title(S, B) : ev.title,
    date: fmtDate(S.t), age: ageAt(S), place: placeTitle(S.place, S.t),
    power: POWERS[controlAt(region(S), S.t)]?.name,
    text: typeof ev.text === 'function' ? ev.text(S, B) : ev.text, choices,
  };
  checkVoice(S, [sc.title, sc.text, ...choices.map(c => `${c.text} ${c.detail || ''} ${c.reason || ''}`)].join('\n'), id, B);
  return sc;
}

function pickCrisis(S, cause) {
  const cands = byKind.crisis.filter(e => e.cause === cause && eligible(S, e));
  if (!cands.length) return null;
  return weightedEvent(S, 'crisis', cands.map(e => [e, e.weight]));
}

// Moments per year of flowing time, and the most in one step.
const MOMENT_RATE = 1.3;
const MOMENTS_PER_STEP = 2;

// Chance of a pool decision this step: grows with time since the last decision.
const poolChance = S => Math.min(1, 0.3 + 0.45 * (S.t - (S.lastDecisionT ?? S.t)));

// The decision due right now, if any: { ev } or { end } (death without an event).
function dueDecision(S) {
  // A milestone already passed within this step. Leave the terminal event queued.
  if (S.pending[0]?.cause==='oldage') {
    const milestone=byKind.key.find(e=>e.beforeOldAge && eligible(S,e));
    if(milestone)return {ev:milestone};
  }
  while (S.pending.length) {
    const q = S.pending.shift();
    if (q.crisis && !CRISES.some(c => c.id === q.crisis && c.regions.includes(region(S)))) continue;
    const ev = q.id ? EVENTS[q.id] : pickCrisis(S, q.cause);
    if (ev && eligible(S, ev)) {
      if (q.crisis && ['famine', 'flu', 'epidemic', 'cholera'].includes(q.cause)) {
        const wave = q.cause === 'epidemic' ? 'typhus1918' : q.crisis;
        if (S.done[wave]) continue;
        S.done[wave] = true;
      }
      return { ev, incident: q.incident };
    }
    if (!ev && (q.cause === 'oldage' || q.cause === 'illness')) {
      die(S, q.cause);
      return { end: true };
    }
  }
  const keys = byKind.key
    .filter(e => eligible(S, e))
    .sort((a, b) => (a.when?.from ?? 0) - (b.when?.from ?? 0));
  if (keys.length) return { ev: keys[0] };
  if (!S.poolTried) {
    S.poolTried = true;
    const pool = byKind.pool.filter(e => eligible(S, e));
    if (pool.length && chance(stream(S, 'pool', S.t), poolChance(S))) {
      return { ev: weightedEvent(S, 'pool-event', pool.map(e => [e, e.weight])) };
    }
  }
  return null;
}

export function flow(S) {
  if (!S.alive) return { end: true, death: S.death, items: S.feed.splice(0) };
  if (S.scene) return { scene: render(S) };
  if (S.feed.length) return { items: S.feed.splice(0), t: S.t };
  const d = dueDecision(S);
  if (d?.end) return { end: true, death: S.death, items: S.feed.splice(0) };
  if (d) return { scene: present(S, d.ev, d.incident) };
  advance(S);
  const items = S.feed.splice(0);
  if (!S.alive) return { end: true, death: S.death, items };
  return { t: S.t, items };
}

export function nextScene(S) {
  const passed = [];
  for (let guard = 0; guard < 2000; guard++) {
    const r = flow(S);
    if (r.items) passed.push(...r.items);
    if (r.end) return { end: true, death: S.death, passed };
    if (r.scene) return { ...r.scene, passed };
  }
  throw new InvariantError('nextScene: 2000 шагов без события — зацикливание');
}

// The date in (t0, S.t] when a seasonal moment's month comes round, or null.
function seasonT(S, ev, t0) {
  const m = typeof ev.month === 'function' ? ev.month(S) : ev.month;
  for (let y = Math.floor(t0); y <= Math.floor(S.t); y++) {
    const t = y + m / 12;
    if (t > t0 && t <= S.t) return t;
  }
  return null;
}

// Moments: weighted by the hero; each may change state within its declared writes.
function runMoments(S, t0, dt) {
  // During a lull, use the next eligible personal detail instead of a blank step.
  const last = Math.max(S.lastDecisionT, ...Object.values(S.momentLast));
  const min = S.t - last >= 1.5 ? 1 : 0;
  const count = Math.floor(MOMENT_RATE * dt + next(stream(S, 'moment-count', S.t)));
  const want = Math.max(min, Math.min(MOMENTS_PER_STEP, count));
  for (let i = 0; i < want; i++) {
    const cands = byKind.moment.filter(e => eligible(S, e)
      && (!e.cooldown || S.t - (S.momentLast[e.id] ?? -99) >= e.cooldown)
      && (e.month == null || seasonT(S, e, t0) != null));
    if (!cands.length) return;
    const ev = weightedEvent(S, 'moment', cands.map(e => [e, typeof e.weight === 'function' ? e.weight(S) : e.weight]), i);
    // A state change (birth, wedding, etc.) is dated when it takes effect.
    const at = ev.month == null ? S.t : seasonT(S, ev, t0);
    if (ev.when && (at < ev.when.from || at >= ev.when.to)) continue;
    playMoment(S, ev, at);
  }
}

function playMoment(S, ev, at, kind = 'moment') {
  const B = bindRoles(S, ev);
  const before = snapshot(S);
  const out = ev.fx ? ev.fx(S, B, at) : undefined;
  const text = typeof ev.text === 'function' ? ev.text(S, B, out) : ev.text;
  checkWrites(ev.id, before, snapshot(S), ev.writes);
  checkVoice(S, text, ev.id, B);
  S.done[ev.id] = true;
  S.momentLast[ev.id] = S.t;
  S.feed.push({ t: at, kind, ev: ev.id, text, place: S.place });
}

// The power changed where the hero lives (CONTROL turned over inside (t0, t1]): one feed
// item per change, worded from js/data/power-change.js. Not at the front, not abroad.
function powerChanges(S, t0, t1) {
  const reg = region(S);
  if (['front', 'civilfront', 'abroad'].includes(reg)) return;
  for (const [from, to] of CONTROL[reg]) {
    if (from <= t0 || from > t1) continue;
    const was = controlAt(reg, from - 1e-6);
    const e = POWER_CHANGE[`${was}>${to}`];
    if (e?.moment) {
      if (EVENTS[e.moment] && !S.done[e.moment]) playMoment(S, EVENTS[e.moment], from, 'power');
      continue;
    }
    const village = /\.(village|colony)$/.test(S.place);
    // how many times the same change already happened here: the second one is told differently
    const tl = CONTROL[reg];
    const n = tl.filter(([f, p], i) => f < from && i > 0 && p === to && tl[i - 1][1] === was).length;
    const text = powerChangeText(was, to, village, POWERS[to].talk, n, from);
    // checked on the day of the change: two changes may fall into one step (Kiev, 1918)
    const now = S.t; S.t = from;
    try { checkVoice(S, text, `власть ${was}>${to}`); } finally { S.t = now; }
    S.feed.push({ t: from, kind: 'power', text, place: S.place });
  }
}

// An army that ceased to exist closes the service in it (the old army in spring 1918).
function closeArmies(S, t1) {
  for (const s of S.service) {
    const end = ARMIES[s.army]?.ends;
    if (s.to == null && end != null && end <= t1) s.to = Math.max(s.from, end);
  }
}

// Next key event start inside (t0, t1], so a big step never jumps over a key date.
function nextKeyStart(S, t0, t1) {
  let best = t1;
  for (const e of byKind.key) {
    if (S.done[e.id] || !e.when) continue;
    if (e.when.from > t0 && e.when.from < best) best = e.when.from;
    // an event may name its own date for this hero (the end of the hero's army)
    const at = e.at?.(S);
    if (at > t0 && at < best) best = at;
  }
  return best;
}

// Keep the exact order of draws for unversioned links and version 1 saves.
function legacyRisks(S, t0, t1, dt) {
  // NPCs: simplified background tick
  for (const p of Object.values(S.people)) {
    if (!p.alive) continue;
    // a place that ceased to exist (the front in 1918) sends its people home
    if (!placeExistsAt(p.place, S.t)) {
      p.place = p.flags.home || S.origin.place;
      delete p.flags.atWar;
    }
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
  const frailty = 1 + (3 - S.health) * 0.12;
  const q = Math.min(baseMortality(age, S.origin.sex, S.t) * frailty * (age >= 65 ? 1 : ILLNESS_SCALE), 0.95);
  const recovering = S.trail.some(x => x.ev.startsWith('crisis.illness') && S.t - x.t < 2);
  if (!recovering && chance(S.rng, 1 - Math.pow(1 - q, dt))) S.pending.push({ cause: age >= 65 ? 'oldage' : 'illness' });

  // hero: regional crises
  for (const c of CRISES) {
    if (!c.regions.includes(region(S)) || !(t1 > c.from && t0 < c.to)) continue;
    const overlap = Math.min(t1, c.to) - Math.max(t0, c.from);
    if (chance(S.rng, 1 - Math.pow(1 - c.pYear, overlap))) S.pending.push({ cause: c.cause, crisis: c.id });
  }
}

export function advance(S) {
  const prev = prevOf(S);
  const t0 = S.t;
  const t1 = Math.min(nextKeyStart(S, t0, roundMonth(t0 + eraAt(t0).step / 12)), END_T);
  S.t = t1;
  S.poolTried = false;
  const dt = t1 - t0;

  if (S.t >= END_T) { die(S, 'oldage'); return; }

  if (S.v === 1) legacyRisks(S, t0, t1, dt);
  else calendarRisks(S, t0, ILLNESS_SCALE);

  closeArmies(S, t1);
  if (S.alive) powerChanges(S, t0, t1);
  if (S.alive) runMoments(S, t0, dt);
  queueNews(S, t0, t1);
  flushInbox(S);
  S.feed.sort((a, b) => a.t - b.t);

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
  const title = typeof ev.title === 'function' ? ev.title(S, B) : ev.title;
  const place = S.place;
  const parts = [];
  if (c.fx) c.fx(S, B);
  if (c.result) parts.push(typeof c.result === 'function' ? c.result(S, B) : c.result);
  let roll = null;
  if (c.roll) {
    const p = typeof c.roll.p === 'function' ? c.roll.p(S, B) : c.roll.p;
    if (!Number.isFinite(p) || p < 0 || p > 1) throw new InvariantError(id + ': invalid probability');
    // A different response changes the threshold, never the underlying draw.
    const occurrence = S.scene.incident ?? (ev.once ? 'once' : S.scene.t);
    const bad = chance(stream(S, 'outcome', id, occurrence), p);
    const br = bad ? c.roll.bad : c.roll.good;
    roll = { p, bad };
    if (br.fx) br.fx(S, B);
    if (br.text) parts.push(typeof br.text === 'function' ? br.text(S, B) : br.text);
  }
  checkWrites(id, before, snapshot(S), ev.writes);
  checkVoice(S, parts.join('\n'), `${id}/${c.id}`, B);

  S.trail.push({
    ev: id, t: S.scene.t, title, place, result: parts.join('\n\n'),
    chosen: c.id, options: view, roll,
  });
  flushInbox(S);
  if (c.log) S.log.push({ t: S.scene.t, text: typeof c.log === 'function' ? c.log(S, B) : c.log });
  S.done[id] = true;
  S.lastDecisionT = S.t;
  S.scene = null;
  if (c.goto && S.alive) S.pending.unshift({ id: c.goto });
  checkState(S, prev);
  return { text: parts.join('\n\n') };
}
