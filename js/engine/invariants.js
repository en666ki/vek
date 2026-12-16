// Runtime consistency checks (docs/DESIGN.md §6.2). Run after every step and every choice.
// A failure throws InvariantError: in tests and the Monte Carlo run that is a bug in data.

import { InvariantError, TRUTH, ageAt, ARMIES } from './state.js';
import { placeExistsAt } from '../data/world.js';

// Engine-owned fields: events may not change these, the engine changes them freely.
const ENGINE = new Set(['rng', 'done', 'pending', 'trail', 'log', 'lastT', 't', 'v', 'seed', 'scene', 'poolTried',
  'inbox', 'known', 'knownDeaths', 'feed', 'journal', 'momentLast', 'lastDecisionT']);
const FROZEN = new Set(['seed', 'v', 'origin', 'birth', 'surname', 'hero']);

// Flat view of the state for write tracking: path -> JSON string.
export function snapshot(S) {
  const out = {};
  for (const [k, v] of Object.entries(S)) {
    if (ENGINE.has(k)) continue;
    if (k === 'flags') {
      for (const [f, fv] of Object.entries(v)) out[`flags.${f}`] = JSON.stringify(fv);
    } else if (k === 'anketa') {
      for (const [f, fv] of Object.entries(v)) out[`anketa.${f}`] = JSON.stringify(fv);
    } else if (k === 'people') {
      for (const [id, p] of Object.entries(v)) {
        for (const [f, fv] of Object.entries(p)) out[`people.${id}.${f}`] = JSON.stringify(fv);
      }
    } else {
      out[k] = JSON.stringify(v);
    }
  }
  return out;
}

export function changedPaths(before, after) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter(k => before[k] !== after[k]);
}

// 'people.*' covers any person's field, 'flags.*' any flag, 'anketa.*' any anketa field.
export function covered(path, writes) {
  return writes.some(w => w === path || (w.endsWith('.*') && path.startsWith(w.slice(0, -1)))
    || (path.startsWith(w + '.')));
}

export function checkWrites(evId, before, after, writes) {
  const bad = changedPaths(before, after).filter(p => !covered(p, writes));
  if (bad.length) throw new InvariantError(`${evId}: необъявленные изменения: ${bad.join(', ')}`);
}

// Minimal copy of what checkState compares against the previous state.
export function prevOf(S) {
  const people = {};
  for (const [id, p] of Object.entries(S.people)) people[id] = { alive: p.alive };
  const out = { people };
  for (const k of FROZEN) out[k] = structuredClone(S[k]);
  return out;
}

// Groups of flags that must never be set together.
export const MUTEX = [
  ['emigrated', 'kolkhoz'],
  ['extraEvenings','mentor'],
  ['spareKey','signal'],
  ['named','original','secondVoice'],
  ['jointPhoto','doublePrint','photoWalk','groupPhoto'],
  ['returnedPrint','publicCopy','anonymous'],
];

export function checkState(S, prev) {
  const err = m => { throw new InvariantError(m); };
  if (!Number.isInteger(S.seed) || ![1, 2].includes(S.v)) err('Invalid seed or rules version');
  if (S.v === 1 ? !Number.isInteger(S.rng?.s) : 'rng' in S) err('Invalid random stream');
  if (S.t < S.lastT) err(`время пошло назад: ${S.t} < ${S.lastT}`);
  if (!S.alive && !S.death) err('герой мёртв без записи о смерти');
  if (S.alive && S.death) err('у живого героя есть запись о смерти');
  if (S.alive && !placeExistsAt(S.place, S.t)) err(`место ${S.place} не существует в ${S.t.toFixed(2)}`);
  if (ageAt(S) < 8) err('герою меньше 8 лет');

  for (const [field, min, max] of [['wealth', 0, 4], ['health', 1, 5], ['faith', 0, 3]]) {
    if (!Number.isInteger(S[field]) || S[field] < min || S[field] > max) err('out of range: ' + field);
  }
  for (const p of Object.values(S.people)) {
    if (!p.alive && p.died == null) err(`${p.id} мёртв без даты смерти`);
    if (p.alive && p.died != null) err(`${p.id} жив, но у него есть дата смерти`);
    if (p.alive && S.t - p.born > 110) err(`${p.id} живёт больше 110 лет`);
    if (prev?.people?.[p.id] && !prev.people[p.id].alive && p.alive) err(`${p.id} воскрес`);
  }
  if (S.flags.bag && (S.flags.bag.length > 2 || new Set(S.flags.bag).size !== S.flags.bag.length)) err('invalid luggage');
  const spouses = Object.values(S.people).filter(p => p.rel === 'spouse' && p.alive && !p.flags.divorced);
  if (spouses.length > 1) err('у героя больше одного супруга');

  for (const s of S.service) {
    if (!ARMIES[s.army]) err(`неизвестная армия ${s.army}`);
    if (s.to == null && ARMIES[s.army].ends != null && S.t > ARMIES[s.army].ends + 0.01) err(`служба в ${s.army} открыта после конца этой армии`);
  }
  if (S.alive && S.place === 'front.civil' && !S.service.some(s => s.to == null)) err('герой в армии Гражданской войны без открытой службы');
  if (S.party?.staff && (S.party.status !== 'member' || (S.office && !S.office.until))) err('несовместимые должности');
  if (S.office) {
    const {since,until,stages}=S.office;
    if (S.office.previous && !(S.office.previous.until <= since)) err('сроки службы в ведомстве пересекаются');
    if (since > S.t || (until != null && (until < since || until > S.t))) err('срок службы в ведомстве');
    if (S.service.some(s => s.from < (until ?? Infinity) && (s.to ?? Infinity) > since)) err('двойная служба');
    const order=stages.map(x=>x.agency).join('/');
    if (!['cheka','cheka/ogpu','cheka/ogpu/nkvd','nkvd'].includes(order)) err('порядок ведомств');
    if (stages.some(x => x.t > S.t || x.t < since || x.t > (until ?? Infinity) ||
      (x.agency === 'cheka' && x.t >= 1922.1) || (x.agency === 'ogpu' && x.t < 1923.86) ||
      (x.agency === 'nkvd' && x.t < 1934.52))) err('дата назначения');
  }
  const sv = [...S.service].sort((a, b) => a.from - b.from);
  for (let i = 1; i < sv.length; i++) {
    if (sv[i - 1].to == null || sv[i - 1].to > sv[i].from) err(`службы пересекаются: ${sv[i - 1].army} и ${sv[i].army}`);
  }

  for (const field of Object.keys(TRUTH)) {
    const e = S.anketa[field];
    if (!e) continue;
    const isLie = S.anketa.lies.some(l => l.field === field);
    if ((e.v !== e.truth) !== isLie) err(`анкета: ${field} — запись о лжи не совпадает с ответом`);
  }
  for (const l of S.anketa.lies) if (!S.anketa[l.field]) err(`анкета: ложь в незаполненном поле ${l.field}`);

  for (const group of MUTEX) {
    const active=group.filter(f=>S.flags[f]);
    if (active.length>1) err('несовместимые флаги '+active.join(' и '));
  }
  const holder=S.people[S.flags.keyHolder];
  if (S.flags.keyHolder && (!holder || !S.flags.spareKey)) err('неизвестный владелец второго ключа');
  if (S.flags.secondVoice && !(holder?.flags.sky && holder.flags.onTape)) err('второй голос без записи');
  const {lesson,jointPhoto,doublePrint,returnedPrint}=S.flags;
  if (lesson) {
    const p=S.people[lesson.person];
    if (!p?.flags.apprentice || p.met?.ev!=='apprentice.1952' || p.flags.lessonSide!==lesson.side)
      err('неверная связь с учеником');
    if (lesson.side && !['together','apart'].includes(lesson.side)) err('исход разговора с учеником');
    if ((jointPhoto && !p.flags.madePicture) || (doublePrint && !p.flags.reconciled)) err('снимок без участника');
  }
  if ((jointPhoto && lesson?.side!=='together') || (doublePrint && lesson?.side!=='apart'))
    err('снимок не соответствует выбору 1959 года');
  if (returnedPrint && !jointPhoto && !doublePrint) err('возврат несуществующего снимка');

  if (prev) {
    for (const k of FROZEN) {
      if (JSON.stringify(prev[k]) !== JSON.stringify(S[k])) err(`изменилось врождённое поле ${k}`);
    }
  }
}
