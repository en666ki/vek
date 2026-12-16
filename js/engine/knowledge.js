// What the hero knows about the world and the people around them.
//
// News reaches the hero through a channel that depends on who they are and where:
// a newspaper for the literate in a town, the priest after mass or the village gathering
// for the illiterate, the grown-ups' talk for a child. The channel sets both the wording
// (a newspaper report or a rumour) and the delay. Deaths of relatives far away arrive by
// letter or by word of mouth, sometimes years late.
//
// Engine-owned state: S.inbox (not yet arrived), S.known (arrived, for the side panel),
// S.knownDeaths (person ids whose death the hero has learned of).

import { NEWS } from '../data/news.js';
import { PLACES, POWERS, controlAt, mailOpensAt } from '../data/world.js';
import { ageAt, region, fullName } from './state.js';
import { next, stream } from './rng.js';
import { placeMatches } from './events.js';

const KNOWN_CAP = 60;

export const literate = S => S.edu !== 'none';
const kind = S => S.place.split('.')[1];

// The newspaper a literate hero would read here.
export function paperName(S) {
  const o = S.origin;
  // under Soviet power the papers are Soviet; under the Whites, the Rada or Poland — their own
  if (POWERS[controlAt(region(S), S.t)]?.soviet) return '«Правда»';
  if (S.t >= 1918) return S.t >= 1939 && controlAt(region(S), S.t) === 'DE_OCC' ? 'Из оккупационной газеты' : 'Местная газета';
  if (o.confession === 'judaism' && S.t < 1917.85) return '«Дер фрайнд»';
  if (o.ethnicity === 'polish') return '«Курьер Варшавский»';
  if (o.ethnicity === 'latvian') return S.t >= 1911.6 ? '«Яунакас зиняс»' : '«Дзимтенес вестнесис»';
  if (o.ethnicity === 'german') return o.family === 'colonist' ? '«Саратовская немецкая газета»' : '«Санкт-Петербургер цейтунг»';
  switch (region(S)) {
    case 'spb': return '«Новое время»';
    case 'moscow': return '«Русское слово»';
    case 'kiev': return '«Киевлянин»';
    case 'poltava': return '«Полтавский вестник»';
    default: return '«Сельский вестник»';
  }
}

// Who tells an illiterate hero (or a child) the news.
export function talkSource(S) {
  if (S.t >= 1918) return 'От соседей';
  if (ageAt(S) < 12) return 'Взрослые говорят';
  const o = S.origin;
  if (o.confession === 'judaism') return 'В синагоге говорят';
  if (o.family === 'colonist') return 'Шульмейстер рассказывал';
  if (kind(S) === 'village') return o.confession === 'lutheran' || o.confession === 'catholic' ? 'После службы говорили' : 'Батюшка после обедни сказывал';
  return 'На базаре говорят';
}

// Channel: { via: 'paper'|'talk', src, delay (years) }.
export function channel(S) {
  const town = kind(S) !== 'village' && kind(S) !== 'colony';
  if (literate(S) && ageAt(S) >= 12) {
    return { via: 'paper', src: paperName(S), delay: town ? 0 : 0.1 };
  }
  return { via: 'talk', src: talkSource(S), delay: town ? 0.05 : 0.25 };
}

function deliver(S, item) {
  S.inbox.push(item);
}

// World news with dates in (t0, t1]: queue them through the hero's current channel.
export function queueNews(S, t0, t1) {
  for (const n of NEWS) {
    if (n.t <= t0 || n.t > t1) continue;
    if (n.where && !n.where.some(w => placeMatches(w, S.place))) continue;
    const then = { ...S, t: n.t };
    if (n.who && !n.who(then)) continue;
    const ch = channel(then);
    const text = ch.via === 'paper' ? (n.paper || n.talk) : (n.talk || n.paper);
    deliver(S, { due: n.t + (n.immediate ? 0 : ch.delay), id: n.id, src: ch.via === 'paper' && !n.paper ? talkSource(then) : ch.src, text });
  }
}

// A relative died: when and how does the hero find out?
export function queueDeath(S, p) {
  const sameRegion = PLACES[p.place]?.region === region(S);
  // killed, not died: in a pogrom, in battle, by a firing squad
  const violent = ['persecution', 'pogrom', 'battle', 'terror'].includes(p.cause);
  const verb = violent ? (p.sex === 'f' ? 'погибла' : 'погиб') : p.sex === 'f' ? 'умерла' : 'умер';
  const f = p.sex === 'f';
  const rel = { father: 'Отец', mother: 'Мать', sibling: f ? 'Сестра' : 'Брат', spouse: f ? 'Жена' : 'Муж',
    child: f ? 'Дочь' : 'Сын', beloved: '', friend: f ? 'Подруга' : 'Товарищ', neighbor: f ? 'Соседка' : 'Сосед' }[p.rel] || '';
  const draw = sameRegion ? 0 : next(stream(S, 'mail', p.id));
  const delay = sameRegion ? 0 : literate(S) ? 0.15 + draw * 0.5 : 0.5 + draw * 2;
  // across a front line no letter passes: the news waits until the mail opens (DESIGN §5.3)
  const opens = sameRegion ? p.died : mailOpensAt(PLACES[p.place].region, region(S), p.died);
  const late = opens - p.died > 0.5;
  const src = sameRegion ? null : late ? 'Письмо, через годы' : literate(S) ? 'Письмо' : 'Земляки передали';
  deliver(S, { due: opens + delay, person: p.id, src, text: `${rel} ${p.first} ${verb}.`.trim(), name: fullName(p) });
}

// Move what has arrived into what the hero knows. Returns the newly arrived items.
export function flushInbox(S) {
  const arrived = S.inbox.filter(x => x.due <= S.t).sort((a, b) => a.due - b.due);
  if (!arrived.length) return [];
  S.inbox = S.inbox.filter(x => x.due > S.t);
  for (const x of arrived) {
    if (x.person) S.knownDeaths[x.person] = true;
    S.known.push({ t: x.due, src: x.src, text: x.text });
    S.feed.push({ t: x.due, kind: x.person ? 'death' : 'news', src: x.src, text: x.text, id: x.id });
  }
  if (S.known.length > KNOWN_CAP) S.known.splice(0, S.known.length - KNOWN_CAP);
  return arrived;
}
