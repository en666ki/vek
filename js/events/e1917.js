// The 1917 draft and the postwar questionnaire. Civil war events live in e1918.js.

import { EV } from '../engine/events.js';
import { setFlag, people, fillAnketa, TRUTH, learns } from '../engine/state.js';
import { imperial, soviet, literate } from './helpers.js';

EV('draft.1917', {
  kind: 'key', when: { from: 1917.09, to: 1917.17 }, sex: 'm',
  who: S => imperial(S) && S.service.length === 0 && S.place !== 'front.ww1',
  title: 'Призыв',
  reads: ['people.*', 'edu'], writes: ['service', 'record', 'flags.*', 'people.*'],
  text: S => `Третьего февраля объявлен призыв новобранцев срока 1919 года. ${Math.floor(S.t-S.birth) === 18 ? 'Вам восемнадцать.' : 'Вам уже девятнадцать.'} Новобранцев отправляют в запасные полки — в Петроград, в Москву, в губернские города; казармы переполнены, спят на нарах в три яруса.${people(S, 'sibling').some(p => p.flags.atWar) ? ' Старший брат на фронте с четырнадцатого года.' : ''}`,
  choices: [
    { id: 'go', text: 'Явиться в присутствие',
      fx: S => { S.service.push({ army: 'RIA', from: S.t, to: null }); setFlag(S, 'ww1soldier'); },
      result: 'Остригли, выдали шинель с чужого плеча и винтовку Бердана — трёхлинеек на запасных не хватает. Учат колоть чучело и отдавать честь. На фронт обещают к лету.',
      log: 'Призван в армию 3 февраля 1917' },
    { id: 'lgota', text: 'Просить льготу как единственный сын',
      req: S => !people(S, 'sibling').some(p => p.sex === 'm') || 'у вас есть брат: льгота первого разряда не положена',
      fx: S => setFlag(S, 'draftExempt'),
      result: 'Присутствие проверило метрики и выдало свидетельство: ратник ополчения второго разряда, призыву не подлежит. Дома не поверили, пока не увидели бумагу.',
      log: 'Получил льготу I разряда' },
    { id: 'hide', text: 'Не являться. Пересидеть у родни',
      fx: S => { for (const p of people(S, 'mother')) learns(S, p.id, 'draftEvasion'); },
      roll: { p: 0.35,
        good: { fx: S => setFlag(S, 'draftEvader'), text: 'Через три недели в Петрограде рухнула власть, и про вас забыли.' },
        bad: { fx: S => { S.record.push({ t: S.t, article: 'уклонение от воинской повинности', term: 0 });
          S.service.push({ army: 'RIA', from: S.t + 0.05, to: null }); setFlag(S, 'ww1soldier'); },
          text: S => (/\.(village|colony)$/.test(S.place) ? 'Урядник нашёл вас на сеновале. Под конвоем — в запасной полк.' : 'Дворник выдал за трёшку. Взяли ночью, из участка — под конвоем в запасной полк.') } } },
  ],
});

// Origins that a Soviet personnel officer reads as «чуждые»: the estates of the old order
// and those who lived by trade or office.
const badOrigin = S => ['noble', 'merchant', 'clergy', 'honorary'].includes(S.origin.estate)
  || ['trader', 'landowner', 'priest', 'official', 'shopkeeper'].includes(S.origin.family);
const coverOrigin = S => (S.origin.ethnicity === 'jewish' || S.place.endsWith('.city') ? 'worker' : 'peasant');

EV('anketa.1924', {
  kind: 'key', when: { from: 1924.0, to: 1925.0 }, who: S => soviet(S) && literate(S) && !(S.office && !S.office.until),
  title: 'Анкета',
  reads: ['origin', 'service'], writes: ['anketa.*', 'people.*', 'flags.*', 'wealth'],
  text: S => `${badOrigin(S) ? 'С вашим происхождением анкета — это приговор или пропуск, смотря что напишете. ' : ''}На службу без анкеты не берут. Пункт третий: «Социальное происхождение». Пункт седьмой: «Служили ли в белых армиях». В отделе кадров сидит бывший матрос с орденом Красного Знамени.`,
  choices: [
    { id: 'truth', text: 'Писать как есть',
      fx: S => { fillAnketa(S, 'socialOrigin'); fillAnketa(S, 'whiteService'); },
      result: S => (TRUTH.whiteService(S) ? 'На седьмой графе перо остановилось. Попросили вторую справку, с места службы. Должность пока придержат.' : badOrigin(S)
        ? 'Кадровик прочёл, поднял глаза, снова прочёл. «Ну, посмотрим». Через неделю вас взяли — на должность пониже той, что обещали.'
        : 'Кадровик пробежал глазами и кивнул: «Наш». Происхождение у вас из тех, что здесь любят.'),
      log: 'Анкета 1924: всё как есть' },
    { id: 'decline', text: 'Забрать бумаги. Перебиться случайной работой',
      fx: S => { S.wealth = Math.max(0, S.wealth - 1); setFlag(S, 'oddJobs'); },
      result: 'Кадровик пожал плечами и позвал следующего. С утра вы снова у ворот, где подёнщиков считают по головам и имени не спрашивают.' },
    { id: 'white', text: 'О службе у белых умолчать', when: TRUTH.whiteService,
      fx: S => {
        fillAnketa(S, 'socialOrigin'); fillAnketa(S, 'whiteService', false);
        for (const p of Object.values(S.people)) if (p.alive && ['sibling','spouse','father','mother'].includes(p.rel)) learns(S, p.id, 'falseService');
      },
      result: 'В седьмой графе остался короткий прочерк. Копию подшили к личному делу.' },
    { id: 'lie', text: S => `Написать «${coverOrigin(S) === 'worker' ? 'из рабочих' : 'из крестьян'}»`,
      when: S => badOrigin(S) && TRUTH.socialOrigin(S) !== coverOrigin(S),
      fx: S => { fillAnketa(S, 'socialOrigin', coverOrigin(S)); fillAnketa(S, 'whiteService');
        for (const p of Object.values(S.people)) if (p.alive && ['father', 'mother', 'sibling'].includes(p.rel)) learns(S, p.id, 'falseOrigin');
        setFlag(S, 'hidOrigin'); },
      result: 'Кадровик расписался не читая. Теперь у вас есть прошлое, которое надо помнить так же твёрдо, как настоящее. Родные знают правду.',
      log: 'В анкете 1924 скрыл происхождение' },
  ],
});


