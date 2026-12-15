// Side panel: the hero as they see themselves, and the world as far as they know it.
// No numbers: words of the time. Relatives whose death has not reached the hero are
// shown as the hero believes them to be — alive, at the last known place.

import { placeTitle, POWERS, controlAt } from './data/world.js';
import { fullName, ageAt, region, ARMIES } from './engine/state.js';
import { fmtDate } from './engine/game.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const HEALTH = ['при смерти', 'плохое', 'слабое', 'сносное', 'хорошее', 'крепкое'];
const WEALTH = ['нужда', 'концы с концами', 'достаток', 'зажиточность', 'богатство'];
const EDU = {
  none: ['неграмотен', 'неграмотна'], parish: 'церковно-приходская школа', zemstvo: 'земская школа',
  heder: 'хедер', church: 'школа при кирхе', primary: 'начальное училище', gymnasium: 'гимназия',
  seminary: 'семинария', courses: 'курсы', university: 'университет', yeshiva: 'ешива',
  cadet: 'кадетский корпус', institute: 'институт благородных девиц', teachers: 'учительская семинария',
  commercial: 'коммерческое училище', likbez: 'ликбез', diocesan: 'епархиальное училище',
};
const REL = { neighbor: ['сосед', 'соседка'], boss: ['начальник', 'начальница'], father: ['отец'], mother: ['мать'], sibling: ['брат', 'сестра'], beloved: ['милый', 'милая'],
  spouse: ['муж', 'жена'], child: ['сын', 'дочь'], friend: ['товарищ', 'подруга'] };

export const years = n => {
  const a = n % 10, b = n % 100;
  return `${n} ${a === 1 && b !== 11 ? 'год' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'года' : 'лет'}`;
};

export function relWord(S, p) {
  const r = REL[p.rel] || [p.rel];
  // relatives are named from the hero's side: a girl's beloved is «милый»
  if (p.rel === 'beloved') return S.origin.sex === 'f' ? r[0] : r[1];
  return p.sex === 'f' && r[1] ? r[1] : r[0];
}

export function believedFate(S, p) {
  if (p.alive || !S.knownDeaths?.[p.id] && p.cause !== 'infancy') {
    const where = p.place !== S.place ? `, ${placeTitle(p.place, S.t)}` : '';
    return { dead: false, text: `${years(Math.floor(S.t - p.born))}${where}` };
  }
  const v = p.sex === 'f' ? 'умерла' : 'умер';
  return { dead: true, text: p.cause === 'infancy' ? `${v} во младенчестве` : `${v} в ${Math.floor(p.died)}` };
}

export function careerLines(S) {
  const office=S.office && !S.office.until;
  const army=S.service.find(x=>x.to==null);
  const title=army?ARMIES[army.army]?.name:office?
    S.t<1922.1?'Губернская ЧК':S.t<1923.87?'ГПУ':S.t<1934.52?'ОГПУ':'Управление НКВД':
    S.party?.staff?'Райком партии':'';
  const name=S.t<1925.98?'РКП(б)':S.t<1952.78?'ВКП(б)':'КПСС';
  const party=S.party?.status==='candidate'?'Кандидат в члены '+name:
    S.party?.status==='member'?(S.t>=1991.65?'Бывший член КПСС':name+' с '+Math.floor(S.party.admitted)+' г.'):'';
  return (title?'<dt>Служба</dt><dd>'+esc(title)+'</dd>':'')+
    (party?'<dt>Партия</dt><dd>'+esc(party)+'</dd>':'');
}
export function panelHTML(S) {
  const o = S.origin;
  const f = o.sex === 'f';
  const power = POWERS[controlAt(region(S), S.t)];
  const people = Object.values(S.people).map(p => {
    const b = believedFate(S, p);
    return `<li class="${b.dead ? 'dead' : ''}"><span class="rel">${relWord(S, p)}</span> <button class="person" data-person="${esc(p.id)}">${esc(p.first)}</button> — ${esc(b.text)}</li>`;
  }).join('');
  const news = S.known.slice(-6).reverse().map(n => `
    <li><span class="when">${fmtDate(n.t)}${n.src ? ' · ' + esc(n.src) : ''}</span>${esc(n.text)}</li>`).join('');
  const edu = S.edu === 'church' ? (o.confession === 'lutheran' ? 'школа при кирхе' : 'сельская школа')
    : S.edu === 'none' && o.estate === 'noble' && !S.done['school.1906'] ? 'домашнее учение'
    : EDU[S.edu] || S.edu;
  return `
    <div class="pn-name">${esc(fullName(S.hero))}</div>
    <div class="pn-sub">${years(ageAt(S))} · ${esc(placeTitle(S.place, S.t))}</div>
    <dl>
      <dt>Здоровье</dt><dd>${HEALTH[Math.max(0, Math.min(5, S.health))]}</dd>
      <dt>Достаток</dt><dd>${WEALTH[Math.max(0, Math.min(4, S.wealth))]}</dd>
      <dt>Грамота</dt><dd>${Array.isArray(edu) ? edu[f ? 1 : 0] : esc(edu)}</dd>
      ${careerLines(S)}
      <dt>Над вами</dt><dd>${esc(power?.talk || power?.name || '')}</dd>
    </dl>
    <h3>Близкие и знакомые</h3>
    <ul class="pn-people">${people}</ul>
    ${news ? `<h3>Вести</h3><ul class="pn-news">${news}</ul>` : ''}`;
}
