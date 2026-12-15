// The hero's own family: marriage (a decision) and children (moments). Spouse and children
// are people like any other: they age, may die, go to war, and know the hero's secrets.

import { EV } from '../engine/events.js';
import { setFlag, addPerson, ageAt } from '../engine/state.js';
import { next, chance } from '../engine/rng.js';
import {
  village, jewish, catholic, lutheran, colonist, male, female, g, personAge, rusVillage, ukrVillage,
  house, templeIn, soviet, hasFather, hasMother,
} from './helpers.js';

const living = (S, rel) => Object.values(S.people).filter(p => p.alive && p.rel === rel);
const beloved = S => living(S, 'beloved').find(p => p.place === S.place);
const married = S => living(S, 'spouse').length > 0;

// How people of this milieu got married. Parents are spoken of only when at hand (Т2);
// the registry office only under Soviet power, the matchmaker only where it still worked (Т4).
const refusals = S => S.trail.filter(x => x.ev === 'life.marriage' && x.chosen === 'no').length;
const oldWays = S => S.t < 1918 || !soviet(S);

function matchText(S) {
  const b = beloved(S);
  const again = refusals(S) ? 'Прошло несколько лет. ' : '';
  if (refusals(S) && !b) return 'На чужой свадьбе вас посадили рядом. До рассвета проговорили на кухне, пока во дворе запрягали лошадь. С тех пор вот уже полгода по воскресеньям вы гуляете вдвоём. Сегодня принесли кольцо на примерку.';
  if (b) return `${again}${b.first} ждёт вас давно. Родня при встрече спрашивает, когда же свадьба.`;
  if (jewish(S) && oldWays(S)) return `${again}Шадхен пришёл ${hasFather(S) ? 'к отцу' : 'к вам в дом'} с ${g(S, 'невестой', 'женихом')}: ${g(S, 'дочь портного с соседней улицы, тихая, грамотная, с небольшим приданым', 'сын резника, двадцать пять лет, учился в ешиве, теперь служит приказчиком')}. Все смотрят на вас.`;
  if ((rusVillage(S) || ukrVillage(S)) && oldWays(S)) return `${again}${g(S, `${hasMother(S) ? 'Мать присмотрела' : 'Соседка-сваха присмотрела'} вам невесту — работящую, из крепкого двора на том конце села`, 'Пришли сваты от соседей: жених работящий, двор крепкий, вы его видели на гулянье')}. ${hasFather(S) ? 'Отец уже ударил бы по рукам, но ждёт вашего слова.' : 'Ждут вашего слова.'}`;
  if (rusVillage(S) || ukrVillage(S)) return `${again}${g(S, 'Девушка', 'Парень')} ${S.t >= 1930 ? 'из соседней бригады' : 'с того конца села'} провожает вас с собраний уже месяц. Теперь, говорят, можно и без родительского благословения — в сельсовете записать.`;
  if (colonist(S) || lutheran(S)) return `${again}${g(S, 'Дочь соседа', 'Сын соседа')} ${templeIn(S)} каждое воскресенье садится так, чтобы видеть вас. Родня уже переглядывается.`;
  if (catholic(S) && oldWays(S)) return `${again}${g(S, 'Панна с соседней улицы', 'Пан со второго этажа')} провожает вас после мессы третье воскресенье подряд. Соседки говорят: пора, пора.`;
  return `${again}${g(S, 'Девушка, с которой вы работаете,', 'Парень, с которым вы работаете,')} давно смотрит на вас иначе, чем на других. Знакомые уже спрашивают, когда.`;
}

EV('life.marriage', {
  kind: 'pool', once: false, weight: 4,
  who: S => {
    const a = ageAt(S);
    const [lo, hi] = female(S) ? [17, 34] : [19, 38];
    if (a < lo || a > hi || married(S) || S.place.startsWith('front.') || S.trail.filter(x => x.ev === 'life.marriage').length >= 2) return false;
    return !S.trail.some(x => x.ev === 'life.marriage' && S.t - x.t < 5);
  },
  title: 'Свадьба',
  reads: ['people.*', 'origin'], writes: ['people.*', 'flags.*'],
  text: matchText,
  choices: [
    { id: 'yes', text: S => `${g(S, 'Жениться', 'Выйти замуж')}${beloved(S) ? ' — и больше не ждать' : ''}`,
      fx: S => {
        const b = beloved(S);
        const sp = b || addPerson(S, 'spouse', male(S) ? 'f' : 'm', Math.min(S.t - 18, S.birth + (male(S) ? 1 + next(S.rng) * 4 : -1 - next(S.rng) * 5)), { stranger: true });
        sp.rel = 'spouse'; sp.place = S.place; sp.attitude = b ? 2 : 1; sp.flags.wed = S.t;
        setFlag(S, 'married');
      },
      result: S => {
        const sp = living(S, 'spouse')[0];
        if (soviet(S) && !oldWays(S) && (!jewish(S) || S.t > 1925) && chance(S.rng, 0.6)) return `Расписались в ${village(S) ? 'сельсовете' : 'загсе'}: стол, чернильница, секретарь в кожанке. ${sp.first} смеётся: «Вот и всё?» Вечером всё-таки собрали родню.`;
        if (jewish(S) && soviet(S)) return `Расписались, а вечером, тайком, — хупа в квартире у ${hasFather(S) ? 'отца' : 'родни'}, стакан под каблуком. ${sp.first} теперь ${g(S, 'ваша жена', 'ваш муж')}.`;
        if (jewish(S)) return `Хупа во дворе синагоги, стакан под каблуком, «мазл тов». ${sp.first} теперь ${g(S, 'ваша жена', 'ваш муж')}.`;
        if (rusVillage(S) || ukrVillage(S)) return `Гуляли три дня, ${house(S, 1)} еле вместила гостей. ${sp.first} теперь ${g(S, 'ваша жена', 'ваш муж')}.`;
        return `Венчались ${templeIn(S)}, потом обед для родни. ${sp.first} теперь ${g(S, 'ваша жена', 'ваш муж')}.`;
      },
      log: S => `${g(S, 'Женился', 'Вышла замуж')} в ${Math.floor(S.t)}` },
    { id: 'no', text: S => (beloved(S) ? 'Ещё подождать: не время' : 'Отказать'),
      fx: S => { const b = beloved(S); if (b) b.attitude = Math.max(-2, b.attitude - 1); },
      result: S => (beloved(S)
        ? `${beloved(S).first} ничего не ${beloved(S).sex === 'f' ? 'сказала, только отвернулась' : 'сказал, только отвернулся'} к окну. Ждать ещё — значит ждать. Но не бесконечно.`
        : refusals(S) >= 1 ? `Отказали — в который раз. Родня махнула рукой: «${g(S, 'Сам', 'Сама')} знаешь».` : 'Отказали. Родня обиделась, соседи пошептались. Через неделю всё забылось — у всех свои заботы.') },
  ],
});

// Children: a moment, not a choice. Infant deaths come from the ordinary NPC mortality,
// which at age 0 is a quarter a year.
EV('life.child', {
  kind: 'moment', cooldown: 1.6,
  needs: [{ as: 'sp', rel: 'spouse', pick: (S, p) => p.place === S.place }],
  weight: S => (village(S) ? 6 : 4) * (S.t > 1930 ? 0.6 : 1),
  who: S => {
    const sp = living(S, 'spouse').find(p => p.place === S.place);
    if (!sp || (S.t >= 1939.65 && S.t < 1945.4 && (S.flags.hidden || S.flags.train || S.flags.exile || S.flags.blockade || (!soviet(S) && !S.abroad)))) return false;
    const motherAge = female(S) ? ageAt(S) : personAge(S, sp);
    return motherAge >= 18 && motherAge <= 42 && living(S, 'child').length < 7;
  },
  reads: ['people.*'], writes: ['people.*'],
  fx: (S, B) => {
    const sp = S.people[B.sp];
    const surname = male(S) ? S.surname : sp.last;
    const c = addPerson(S, 'child', chance(S.rng, 0.51) ? 'm' : 'f', S.t, { surname });
    c.place = S.place;
    c.attitude = 1;
    return c;
  },
  text: (S, B, c) => `${c.sex === 'f' ? 'Родилась дочь' : 'Родился сын'} — ${c.first}.`,
});
