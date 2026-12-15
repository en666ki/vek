// The opening paragraph: who you were born, told as a life, not as a form.

import { fullName } from './engine/state.js';
import { years } from './panel.js';

const MONTH_IN = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне'];

const WHERE = {
  'ryazan.village': 'в селе Рязанской губернии, в шести верстах от уездного города',
  'spb.city': 'в Петербурге',
  'kiev.shtetl': 'в Фастове, местечке Киевской губернии, на железной дороге',
  'poltava.village': 'в селе на Полтавщине, над тихой речкой',
  'lutsk.village': 'в селе под Луцком, на Волыни',
  'lutsk.town': 'в Луцке, губернском захолустье Волыни',
  'riga.city': 'в Риге',
  'livonia.village': 'на хуторе в Лифляндии, в Венденском уезде',
  'warsaw.city': 'в Варшаве',
  'lodz.city': 'в Лодзи, городе фабричных труб',
  'volga.colony': 'в немецкой колонии на Волге, в Самарской губернии',
};

// What the father does, by family occupation; a few depend on the people.
function trade(o) {
  const t = {
    farmer: 'хлебопашец, как его отец и дед',
    otkhodnik: 'зимой уходит на заработки в Москву, летом пашет',
    farmhand: 'батрачит у богатых хозяев за хлеб и угол',
    worker: 'работает на фабрике по одиннадцать часов в день',
    craftsman: o.ethnicity === 'jewish' ? 'портной: шьёт на заказ и на базар' : 'ремесленник с собственной мастерской',
    shopkeeper: 'держит лавку: мука, керосин, гвозди, всё понемногу',
    trader: 'торгует оптом, ездит на ярмарки, считает в уме быстрее всех',
    priest: 'служит приходским священником',
    official: 'служит в казённой палате, в мундире с пуговицами',
    landowner: 'владеет имением и не слишком в нём разбирается',
    melamed: 'учит мальчиков в хедере',
    colonist: 'сеет пшеницу, а мать ткёт сарпинку на продажу',
  };
  return t[o.family] || 'кормит семью как может';
}

export function introText(S) {
  const o = S.origin;
  const f = o.sex === 'f';
  const month = MONTH_IN[Math.min(5, Math.floor((S.birth - 1898) * 12))];
  const ppl = Object.values(S.people);
  const father = ppl.find(p => p.rel === 'father');
  const mother = ppl.find(p => p.rel === 'mother');
  const sibs = ppl.filter(p => p.rel === 'sibling');
  const livingSibs = sibs.filter(p => p.alive);
  const deadSibs = sibs.filter(p => !p.alive);

  const lines = [];
  lines.push(`Вы родились в ${month} 1898 года ${WHERE[o.place]}.`);
  lines.push(`Отец, ${father.first}, ${trade(o)}. Мать, ${mother.first}, ${years(Math.floor(1906.5 - mother.born))} от роду, ${livingSibs.length > 3 ? 'не помнит дня, чтобы не была на ногах' : 'ведёт дом'}.`);
  if (livingSibs.length) {
    const list = livingSibs.map(p => `${p.sex === 'f' ? 'сестра' : 'брат'} ${p.first}`).join(', ');
    lines.push(`В семье ещё ${list}.`);
  } else {
    lines.push('Вы у родителей один' + (f ? 'а' : '') + '.');
  }
  if (deadSibs.length) {
    const names = new Intl.ListFormat('ru').format(deadSibs.map(p => p.first));
    lines.push(deadSibs.length === 1
      ? `${deadSibs[0].sex === 'f' ? 'Была ещё сестра' : 'Был ещё брат'}, ${names}, — ${deadSibs[0].sex === 'f' ? 'умерла' : 'умер'} во младенчестве. Мать поминает ${deadSibs[0].sex === 'f' ? 'её' : 'его'} каждый год.`
      : `Были ещё ${names} — умерли во младенчестве. Их имена дома произносят тихо.`);
  }
  lines.push('Лето 1906 года. Вам восемь лет.');
  return { title: fullName(S.hero), text: [lines[0], lines.slice(1, -1).join(' '), lines.at(-1)].join('\n\n') };
}
