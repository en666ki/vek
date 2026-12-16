// Static checks of content (docs/DESIGN.md §6.1). Returns { errors, warnings }.
// Functions are inspected through their source text for flag reads/writes: crude, but it
// catches the common slip — a condition on a flag nobody ever sets.

import { PLACES, CRISES, START_T, END_T, placeExistsAt, CONTROL } from '../data/world.js';
import { FIELDS, LABELS, NAMES, PLACE_W } from '../data/origins.js';
import { allOrigins } from './origin.js';
import { placeMatches, ageWindow, needSpec } from './events.js';
import { NEWS } from '../data/news.js';
import { ENGINE_CAUSES } from './game.js';

const STATE_KEYS = new Set(['alive', 'death', 'place', 'abroad', 'health', 'wealth', 'edu', 'skills',
  'faith', 'party', 'office', 'service', 'record', 'roles', 'anketa', 'people', 'patrons', 'flags', 'origin']);
const RELS = new Set(['father', 'mother', 'sibling', 'spouse', 'child', 'friend', 'beloved', 'boss', 'neighbour']);

const src = f => (typeof f === 'function' ? f.toString() : '');

function fnSources(ev) {
  const parts = [src(ev.who), src(ev.text), src(ev.title), src(ev.fx), src(ev.weight)];
  for (const c of ev.choices || []) {
    parts.push(src(c.text), src(c.detail), src(c.when), src(c.req), src(c.fx), src(c.result), src(c.log));
    if (c.roll) for (const b of [c.roll.good, c.roll.bad]) if (b) parts.push(src(b.fx), src(b.text));
    if (c.roll) parts.push(src(c.roll.p));
  }
  return parts.join('\n');
}

const all = (re, s) => [...s.matchAll(re)].map(m => m[1] || m[2] || m[3]);
const flagWrites = s => all(/setFlag\(S,\s*'(\w+)'/g, s);
const flagReads = s => all(/has\(S,\s*'(\w+)'\)|S\.flags\.(\w+)|S\.flags\['(\w+)'\]/g, s);

export function lint(EVENTS) {
  const errors = [], warnings = [];
  const E = (id, m) => errors.push(`${id}: ${m}`);
  const W = (id, m) => warnings.push(`${id}: ${m}`);
  const written = new Set(), read = new Map();

  for (const ev of Object.values(EVENTS)) {
    const id = ev.id;
    const moment = ev.kind === 'moment';
    if (!ev.title && !moment) E(id, 'нет заголовка');
    if (!ev.text) E(id, 'нет текста');
    if (!moment && !ev.choices?.length) E(id, 'нет вариантов');
    if (moment && ev.choices?.length) E(id, 'у мимолётного события не бывает вариантов');
    const cids = new Set();
    for (const c of ev.choices || []) {
      if (cids.has(c.id)) E(id, `вариант ${c.id} повторяется`);
      cids.add(c.id);
      if (c.grave) {
        const effect = src(c.fx);
        if (ev.choices.at(-1) !== c || c.roll || /wealth/.test(effect) ||
            !effect.includes('learns(') || !effect.includes('addRole(')) {
          E(id, 'Т13: тяжкое дело — последним, без награды, с ролью и свидетелем');
        }
      }
      if (!c.text) E(id, `вариант ${c.id} без текста`);
      if (c.roll && (!c.roll.good || !c.roll.bad || c.roll.p == null)) E(id, `вариант ${c.id}: бросок без good/bad/p`);
      if (c.goto && !EVENTS[c.goto]) E(id, `вариант ${c.id}: goto на несуществующее событие ${c.goto}`);
      // a choice always shows what came of it: no silent jumps
      if (!c.result && !c.goto && !(c.roll && c.roll.good?.text && c.roll.bad?.text)) E(id, `вариант ${c.id}: нет текста последствий`);
      if (c.result && c.roll) E(id, `вариант ${c.id}: и result, и бросок — текст последствий должен быть один`);
    }

    if (ev.when) {
      if (!(ev.when.from < ev.when.to)) E(id, 'окно дат пустое');
      if (ev.when.from < START_T || ev.when.to > END_T) E(id, 'окно дат вне жизни героя');
    }
    if (ev.age && ev.when) {
      const [lo, hi] = ageWindow(ev);
      if (ev.age[1] < lo || ev.age[0] > hi) E(id, `возраст ${ev.age} невозможен в окне дат (${lo}–${hi})`);
    }
    for (const w of ev.where || []) {
      const places = Object.keys(PLACES).filter(p => placeMatches(w, p));
      if (!places.length) E(id, `where: нет мест под шаблон ${w}`);
      if (ev.when && places.length && !places.some(p => placeExistsAt(p, ev.when.from) || placeExistsAt(p, ev.when.to - 0.01))) {
        E(id, `where: места ${w} не существуют в окне дат`);
      }
    }
    for (const r of ev.regionIs || []) if (!CONTROL[r]) E(id, `regionIs: нет региона ${r}`);
    for (const n of ev.needs) if (!RELS.has(needSpec(n).rel)) E(id, `needs: неизвестная роль ${needSpec(n).rel}`);
    for (const w of ev.writes) {
      if (!STATE_KEYS.has(w.split('.')[0])) E(id, `writes: неизвестное поле ${w}`);
      if (w.startsWith('origin')) E(id, 'writes: происхождение не меняется');
    }
    if (ev.kind === 'crisis' && !ev.cause) E(id, 'кризисное событие без cause');
    if (ev.kind === 'crisis' && (ev.choices || []).every(c => c.req)) {
      W(id, 'у кризиса все варианты с условиями — возможен тупик (проверяется Монте-Карло)');
    }

    const s = fnSources(ev);
    // Т5: names are only ever in the nominative — no preposition right before a name
    const declined = s.match(/(?:^|[\s«(])(за|от|к|у|с|со|о|об|про|для|без|до|из|по|при|над|под|перед|через)\s+\$\{[^}]*\.first\}/i);
    if (declined) E(id, `имя после предлога «${declined[1]}» — движок не склоняет имена (CONTENT.md, Т5)`);
    // Т7: holidays and seasonal work happen in their month
    if (moment && !ev.month && /Пасх|Рождеств|Пейсах|Лиго|страд|Крещени|Иванов день/.test(s + (typeof ev.text === 'string' ? ev.text : ''))) {
      E(id, 'сезонное мимолётное событие без month (CONTENT.md, Т7)');
    }
    for (const f of [...flagWrites(s), ...(ev.sets || [])]) {
      written.add(f);
      if (!ev.writes.some(w => w === 'flags.*' || w === `flags.${f}`)) E(id, `пишет флаг ${f}, но не объявил его в writes`);
    }
    for (const f of flagReads(s)) read.set(f, [...(read.get(f) || []), id]);
  }

  for (const [f, ids] of read) if (!written.has(f)) errors.push(`флаг ${f} читается (${ids.join(', ')}), но нигде не ставится`);
  for (const f of written) if (!read.has(f)) warnings.push(`флаг ${f} ставится, но пока нигде не читается`);

  // every crisis cause needs a handler
  const causes = new Set([...CRISES.map(c => c.cause), ...ENGINE_CAUSES]);
  for (const c of causes) {
    if (!Object.values(EVENTS).some(e => e.kind === 'crisis' && e.cause === c)) errors.push(`нет кризисного события для причины ${c}`);
  }
  for (const c of CRISES) for (const r of c.regions) if (!CONTROL[r]) errors.push(`кризис ${c.id}: нет региона ${r}`);

  // news
  const nids = new Set();
  for (const n of NEWS) {
    if (nids.has(n.id)) errors.push(`весть ${n.id} повторяется`);
    nids.add(n.id);
    if (!n.paper && !n.talk) errors.push(`весть ${n.id} без текста`);
    if (n.t < START_T || n.t > END_T) errors.push(`весть ${n.id} вне жизни героя`);
    for (const w of n.where || []) if (!Object.keys(PLACES).some(p => placeMatches(w, p))) errors.push(`весть ${n.id}: нет мест под ${w}`);
  }

  // origins
  for (const p of Object.keys(PLACE_W)) if (!PLACES[p]) errors.push(`место рождения ${p} не описано в PLACES`);
  const seen = Object.fromEntries(FIELDS.map(f => [f, new Set()]));
  for (const [o] of allOrigins()) for (const f of FIELDS) seen[f].add(o[f]);
  for (const f of FIELDS) {
    for (const v of seen[f]) if (!LABELS[f][v]) errors.push(`нет подписи для ${f}=${v}`);
    for (const v of Object.keys(LABELS[f])) if (!seen[f].has(v)) warnings.push(`${f}=${v} не выпадает ни в одном происхождении`);
  }
  for (const e of seen.ethnicity) if (!NAMES[e]) errors.push(`нет имён для ${e}`);

  return { errors, warnings };
}
