// Stub events: enough to exercise every engine path (key, pool, crisis, roll, req with
// reason, people binding, anketa). Real content replaces them era by era.

import { EV } from '../engine/events.js';
import {
  die, setFlag, fullName, person, people, moveTo, fillAnketa, TRUTH, learns, ageAt,
} from '../engine/state.js';
import { controlAt, POWERS } from '../data/world.js';
import { region } from '../engine/state.js';

const isOrthodox = S => ['orthodox', 'oldbeliever'].includes(S.origin.confession);
const village = S => /\.(village|colony)$/.test(S.origin.place);
const soviet = S => !!POWERS[controlAt(region(S), S.t)]?.soviet;

// ---------------------------------------------------------------- 1906: school
EV('school.1906', {
  kind: 'key', when: { from: 1906.5, to: 1907.0 }, age: [8, 9],
  title: 'Школа',
  reads: ['origin', 'wealth'], writes: ['edu', 'wealth', 'flags.*'],
  text: S => {
    const o = S.origin;
    if (o.confession === 'judaism') return 'Осенью мальчиков отдают в хедер, девочек учат дома, если вообще учат. В казённое училище берут по норме: десять на сотню, и то не всякий год.';
    if (o.family === 'colonist') return 'При кирхе есть школа: шульмейстер учит читать по Библии и катехизису, по-немецки. Русскому учат мало.';
    if (village(S)) return `Вам восемь лет. В селе есть ${isOrthodox(S) ? 'церковно-приходская школа при храме и земская — за три версты' : 'школа при костёле или кирхе'}. Летом каждая пара рук на счету.`;
    return 'Вам восемь лет. В городе есть начальное училище, есть гимназия — если семья в силах платить и вы выдержите приёмный экзамен.';
  },
  choices: [
    { id: 'parish', text: 'Идти в церковно-приходскую школу', when: S => isOrthodox(S) && village(S),
      fx: S => { S.edu = 'parish'; }, log: 'Учился в церковно-приходской школе' },
    { id: 'zemstvo', text: 'Ходить за три версты в земскую школу', when: S => isOrthodox(S) && village(S),
      fx: S => { S.edu = 'zemstvo'; }, log: 'Окончил земскую школу' },
    { id: 'heder', text: 'Хедер', when: S => S.origin.confession === 'judaism',
      req: S => S.origin.sex === 'm' || 'девочек в хедер не отдают',
      fx: S => { S.edu = 'heder'; }, log: 'Учился в хедере' },
    { id: 'church', text: 'Школа при кирхе или костёле', when: S => ['lutheran', 'catholic'].includes(S.origin.confession) && village(S),
      fx: S => { S.edu = 'church'; }, log: 'Учился при кирхе' },
    { id: 'city', text: 'Начальное училище', when: S => !village(S),
      fx: S => { S.edu = 'primary'; }, log: 'Окончил начальное училище' },
    { id: 'gymn', text: 'Держать экзамен в гимназию',
      req: S => S.wealth >= 2 || 'семье не по карману плата за учение',
      roll: {
        p: S => (S.origin.confession === 'judaism' ? 0.65 : 0.15),
        good: { fx: S => { S.edu = 'gymnasium'; S.wealth -= 1; }, text: 'Вас приняли. Форма, фуражка с гербом и плата — тридцать рублей в год.' },
        bad: { fx: S => { S.edu = 'primary'; setFlag(S, 'gymnRejected'); },
          text: S => (S.origin.confession === 'judaism' ? 'Пять с плюсом по всем предметам — и отказ: процентная норма заполнена.' : 'Экзамен не выдержан. Остаётся начальное училище.') },
      } },
    { id: 'none', text: 'Не учиться: работать с отцом и матерью',
      fx: S => { S.edu = 'none'; setFlag(S, 'neverSchooled'); }, log: 'Грамоте не учился' },
  ],
});

// ---------------------------------------------------------------- 1908: Stolypin
EV('stolypin.1908', {
  kind: 'key', when: { from: 1908.3, to: 1909.0 }, where: ['ryazan.village', 'poltava.village'],
  needs: ['father'],
  who: S => ['peasant', 'cossack'].includes(S.origin.estate),
  title: 'Земля',
  reads: ['origin'], writes: ['place', 'people.*', 'flags.*', 'wealth'],
  text: (S, B) => {
    const f = person(S, B, 'father');
    const commune = S.origin.place === 'ryazan.village';
    return `${f.first} вернулся со сходки поздно. ${commune ? 'По новому закону можно выйти из общины и укрепить надел в собственность, а то и на отруб.' : ''} В волости раздают листки о переселении: в Сибири, говорят, земли — сколько поднимешь, и казна даёт ссуду на дорогу.`;
  },
  choices: [
    { id: 'stay', text: '«Тятя, тут наши могилы. Остаёмся»', fx: S => setFlag(S, 'stayedVillage') },
    { id: 'otrub', text: '«Бери отруб — своя земля»', when: S => S.origin.place === 'ryazan.village',
      roll: { p: 0.35,
        good: { fx: S => { setFlag(S, 'otrub'); S.wealth += 1; }, text: 'Отруб достался неплохой. Соседи косятся.' },
        bad: { fx: S => setFlag(S, 'otrub'), text: 'Отрезали песок за оврагом. Община смеётся.' } } },
    { id: 'siberia', text: '«Поедем в Сибирь»',
      fx: S => {
        moveTo(S, 'siberia.village');
        for (const p of Object.values(S.people)) if (p.alive && ['father', 'mother', 'sibling'].includes(p.rel)) p.place = 'siberia.village';
        setFlag(S, 'resettled');
      },
      result: 'Продали избу, погрузились в «столыпинский» вагон: половина для людей, половина для скотины. Ехали пять недель.',
      log: 'Семья переселилась в Сибирь (1908)' },
  ],
});

// ---------------------------------------------------------------- 3.II.1917: draft
EV('draft.1917', {
  kind: 'key', when: { from: 1917.08, to: 1917.17 }, sex: 'm',
  who: S => controlAt(region(S), S.t) === 'RE',
  title: 'Призыв',
  reads: ['people.*', 'edu'], writes: ['service', 'record', 'flags.*', 'people.*'],
  text: S => `Третьего февраля по уезду объявлен призыв новобранцев срока 1919 года. Вам восемнадцать. Две ваши ровесницы уже вдовы.${people(S, 'sibling').some(p => p.sex === 'm' && S.t - p.born > 20) ? ' Старший брат на фронте с пятнадцатого года.' : ''}`,
  choices: [
    { id: 'go', text: 'Явиться в присутствие',
      fx: S => { S.service.push({ army: 'RIA', from: S.t, to: null }); setFlag(S, 'ww1soldier'); },
      log: 'Призван в армию 3 февраля 1917' },
    { id: 'lgota', text: 'Просить льготу как единственный сын',
      req: S => !people(S, 'sibling').some(p => p.sex === 'm') || 'у вас есть брат: льгота первого разряда не положена',
      fx: S => setFlag(S, 'draftExempt'), log: 'Получил льготу I разряда' },
    { id: 'hide', text: 'Не являться. Пересидеть у родни',
      fx: S => { for (const p of people(S, 'mother')) learns(S, p.id, 'draftEvasion'); },
      roll: { p: 0.35,
        good: { fx: S => setFlag(S, 'draftEvader'), text: 'Через три недели в Петрограде рухнула власть, и про вас забыли.' },
        bad: { fx: S => { S.record.push({ t: S.t, article: 'уклонение от воинской повинности', term: 0 });
          S.service.push({ army: 'RIA', from: S.t + 0.05, to: null }); setFlag(S, 'ww1soldier'); },
          text: 'Урядник нашёл вас на сеновале. Под конвоем — в маршевую роту.' } } },
  ],
});

// ---------------------------------------------------------------- 1924: anketa
EV('anketa.1924', {
  kind: 'key', when: { from: 1924.0, to: 1925.0 }, who: S => soviet(S) && S.edu !== 'none',
  title: 'Анкета',
  reads: ['origin', 'service'], writes: ['anketa.*', 'people.*', 'flags.*'],
  text: S => `На службу без анкеты не берут. Пункт третий: «Социальное происхождение». Пункт седьмой: «Служили ли в белых армиях». В отделе кадров сидит бывший матрос с орденом Красного Знамени.`,
  choices: [
    { id: 'truth', text: 'Писать как есть',
      fx: S => { fillAnketa(S, 'socialOrigin'); fillAnketa(S, 'whiteService'); }, log: 'Анкета 1924: всё как есть' },
    { id: 'lie', text: 'Написать «из крестьян»',
      when: S => TRUTH.socialOrigin(S) !== 'peasant',
      fx: S => { fillAnketa(S, 'socialOrigin', 'peasant'); fillAnketa(S, 'whiteService');
        for (const p of Object.values(S.people)) if (p.alive && ['father', 'mother', 'sibling'].includes(p.rel)) learns(S, p.id, 'falseOrigin');
        setFlag(S, 'hidOrigin'); },
      log: 'В анкете 1924 скрыл происхождение' },
  ],
});

// ---------------------------------------------------------------- pool: a letter
EV('letter.sibling', {
  kind: 'pool', needs: ['sibling'], age: [14, 90], once: false, weight: 0.5,
  who: S => !S.done['letter.sibling'] || S.t - (S.trail.findLast(x => x.ev === 'letter.sibling')?.t ?? 0) > 10,
  title: 'Письмо',
  reads: ['people.*'], writes: ['people.*'],
  text: (S, B) => {
    const s = person(S, B, 'sibling');
    return `Письмо от ${s.sex === 'f' ? 'сестры' : 'брата'} — ${fullName(s)}. Пишет про здоровье, про цены, в конце — просит.`;
  },
  choices: [
    { id: 'answer', text: 'Ответить и послать, сколько можно', fx: (S, B) => { S.people[B.sibling].attitude = Math.min(2, S.people[B.sibling].attitude + 1); } },
    { id: 'ignore', text: 'Отложить письмо', fx: (S, B) => { S.people[B.sibling].attitude = Math.max(-2, S.people[B.sibling].attitude - 1); } },
  ],
});

// ---------------------------------------------------------------- crises
const deadly = (p, cause, deathText) => ({
  p,
  good: { fx: S => { S.health = Math.max(1, S.health - 1); }, text: 'Выжили. Сил стало меньше.' },
  bad: { fx: S => die(S, cause, deathText), text: deathText },
});

EV('crisis.illness', {
  kind: 'crisis', cause: 'illness',
  title: 'Болезнь',
  reads: ['wealth'], writes: ['alive', 'death', 'health', 'wealth'],
  text: S => `Жар, ломота, третью ночь не спите. ${ageAt(S) > 50 ? 'Годы уже не те.' : ''}`,
  choices: [
    { id: 'doctor', text: 'Звать доктора', req: S => S.wealth >= 1 || 'нечем платить',
      fx: S => { S.wealth -= 1; }, roll: deadly(0.2, 'illness', 'Доктор приходил дважды. В третий раз — уже не к вам.') },
    { id: 'home', text: 'Лежать дома', roll: deadly(0.35, 'illness', 'Не поднялись.') },
  ],
});

EV('crisis.oldage', {
  kind: 'crisis', cause: 'oldage', age: [65, 120],
  title: 'Старость',
  reads: [], writes: ['alive', 'death'],
  text: S => `Вам ${ageAt(S)}. Ноги не держат, и вы это знаете.`,
  choices: [
    { id: 'end', text: 'Позвать своих', fx: S => die(S, 'oldage', 'Умерли в своей постели.') },
  ],
});

EV('crisis.famine', {
  kind: 'crisis', cause: 'famine',
  title: 'Голод',
  reads: ['wealth'], writes: ['alive', 'death', 'health', 'wealth'],
  text: S => `Хлеба нет с осени. Едят лебеду, кору, жмых. ${S.t < 1923 ? 'Говорят, американцы открыли столовые.' : 'Из села не выпускают.'}`,
  choices: [
    { id: 'cow', text: 'Резать последнюю скотину', req: S => S.wealth >= 1 || 'скотины не осталось',
      fx: S => { S.wealth -= 1; }, roll: deadly(0.1, 'famine', 'Не хватило и этого.') },
    { id: 'beg', text: 'Менять вещи на хлеб, ходить по дворам', roll: deadly(0.3, 'famine', 'Вас нашли на дороге весной.') },
  ],
});

EV('crisis.typhus', {
  kind: 'crisis', cause: 'epidemic',
  title: 'Тиф',
  reads: [], writes: ['alive', 'death', 'health'],
  text: 'Сыпной тиф. Вошь на воротнике — и через неделю бред.',
  choices: [
    { id: 'barrack', text: 'В тифозный барак', roll: deadly(0.25, 'typhus', 'Умерли в бараке на третьей неделе.') },
    { id: 'home', text: 'Отлёживаться дома', roll: deadly(0.35, 'typhus', 'Умерли от сыпного тифа.') },
  ],
});
