// The hero's own family: marriage (a decision) and children (moments). Spouse and children
// are people like any other: they age, may die, go to war, and know the hero's secrets.

import { EV } from '../engine/events.js';
import { setFlag, addPerson, ageAt } from '../engine/state.js';
import { next, chance, stream } from '../engine/rng.js';
import {
  village, jewish, catholic, lutheran, colonist, male, female, g, personAge, rusVillage, ukrVillage,
  house, templeIn, soviet, hasFather, hasMother, openService,
} from './helpers.js';

const living = (S, rel) => Object.values(S.people).filter(p => p.alive && p.rel === rel);
const beloved = S => living(S, 'beloved').find(p => p.place === S.place);
const married = S => Object.values(S.people).some(p => p.rel === 'spouse' && (p.alive || !S.knownDeaths[p.id]));
const canMeet = S => !S.place.startsWith('front.') && !openService(S);
const cohabiting = (S,sp) => {
  const end = Math.max(0,...S.service.map(s=>s.to || S.t));
  return canMeet(S) && S.t - Math.max(sp.flags.wed || 0,end) >= .75;
};

function newSpouse(S) {
  const draw = next(stream(S, 'spouse.age', S.t, S.place));
  const offset = male(S) ? 1 + draw * 4 : -1 - draw * 5;
  return addPerson(S, 'spouse', male(S) ? 'f' : 'm', Math.min(S.t - 18, S.birth + offset), { stranger: true });
}

// How people of this milieu got married. Parents are spoken of only when at hand (Т2);
// the registry office only under Soviet power, the matchmaker only where it still worked (Т4).
const refusals = S => S.trail.filter(x => x.ev === 'life.marriage' && x.chosen === 'no').length;
const oldWays = S => S.t < 1918 || !soviet(S);

function matchText(S) {
  const b = beloved(S);
  const again = refusals(S) ? 'Прошло несколько лет. ' : '';
  if (refusals(S) && !b) return 'На чужой свадьбе вас посадили рядом. До рассвета проговорили на кухне, пока во дворе запрягали лошадь. С тех пор вот уже полгода по воскресеньям вы гуляете вдвоём. Сегодня принесли кольцо на примерку.';
  if (b) return `${again}${b.first} ждёт вас давно. Родня при встрече спрашивает, когда же свадьба.`;
  if (jewish(S) && oldWays(S)) return `${again}Шадхен пришёл ${hasFather(S) ? 'к отцу' : 'к вам в дом'} с ${g(S, 'невестой', 'женихом')}: ${g(S, 'дочь портного с соседней улицы, тихая, грамотная, с небольшим приданым', 'сын резника, учился в ешиве, теперь служит приказчиком')}. Все смотрят на вас.`;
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
    if (a < lo || a > hi || married(S) || !canMeet(S) || (beloved(S) && personAge(S,beloved(S)) < 18) || S.trail.filter(x => x.ev === 'life.marriage').length >= 2) return false;
    return !S.trail.some(x => x.ev === 'life.marriage' && S.t - x.t < 5);
  },
  title: 'Свадьба',
  reads: ['people.*', 'origin'], writes: ['people.*', 'flags.*'],
  text: matchText,
  choices: [
    { id: 'yes', text: S => `${g(S, 'Жениться', 'Выйти замуж')}${beloved(S) ? ' — и больше не ждать' : ''}`,
      fx: S => {
        const b = beloved(S);
        const sp = b || newSpouse(S);
        sp.rel = 'spouse'; sp.place = S.place; sp.attitude = b ? 2 : 1; sp.flags.wed = S.t;
        setFlag(S, 'married');
      },
      result: S => {
        const sp = living(S, 'spouse')[0];
        if (soviet(S) && !oldWays(S) && (!jewish(S) || S.t > 1925) && chance(stream(S, 'marriage.text', S.t), 0.6)) return `Расписались в ${village(S) ? 'сельсовете' : 'загсе'}: стол, чернильница, секретарь в кожанке. ${sp.first} смеётся: «Вот и всё?» Вечером всё-таки собрали родню.`;
        if (jewish(S) && soviet(S)) return `Расписались, а вечером, тайком, — хупа в квартире у ${hasFather(S) ? 'отца' : 'родни'}, стакан под каблуком. ${sp.first} теперь ${g(S, 'ваша жена', 'ваш муж')}.`;
        if (jewish(S)) return `Хупа во дворе синагоги, стакан под каблуком, «мазл тов». ${sp.first} теперь ${g(S, 'ваша жена', 'ваш муж')}.`;
        if (rusVillage(S) || ukrVillage(S)) return `Гуляли три дня. За столом не всем хватило места. ${sp.first} теперь ${g(S, 'ваша жена', 'ваш муж')}.`;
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

// A posting in the capital can permit a short reunion, unlike a front line.
EV('leave.1922', {
  kind:'key', when:{from:1922.25,to:1922.8}, where:['moscow.city'], sex:'m',
  who:S=>openService(S)?.army==='RKKA' && S.flags.cadreSoldier && !married(S) &&
    !living(S,'beloved').some(p=>p.place!==S.place) &&
    (!beloved(S)||personAge(S,beloved(S))>=18),
  title:'Двое суток',writes:['people.*','flags.*'],
  text:S=>(beloved(S)?beloved(S).first+' встретила вас у ворот. ':
    'Уже полгода по воскресеньям вы встречаетесь с девушкой из соседней прачечной. ')+
    'На этот раз в полку дали двое суток отпуска. Утром вы успеете в загс. Дальше что? В казарму с женой не пустят, а до демобилизации ещё несколько месяцев.',
  choices:[
    {id:'yes',text:'Зарегистрировать брак и до конца службы жить порознь',
      fx:S=>{const p=beloved(S)||addPerson(S,'spouse','f',1900,{stranger:true});p.rel='spouse';p.flags.wed=S.t;p.attitude=2;setFlag(S,'married');},
      result:S=>living(S,'spouse')[0].first+' убрала свидетельство за подкладку пальто. Вечером вы проводили её до подъезда и пошли обратно к казармам.'},
    {id:'wait',text:'Подождать, пока отпустят из полка',
      fx:S=>{if(!beloved(S))addPerson(S,'beloved','f',1900,{stranger:true});},
      result:S=>beloved(S).first+' взяла вас под руку. Остаток отпуска вы бродили по дворам и читали объявления о сдаче комнат.'},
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
    if (!sp || !cohabiting(S,sp) || (S.t >= 1939.65 && S.t < 1945.4 && (S.flags.hidden || S.flags.train || S.flags.exile || S.flags.blockade || (!soviet(S) && !S.abroad)))) return false;
    const motherAge = female(S) ? ageAt(S) : personAge(S, sp);
    return motherAge >= 18 && motherAge <= 42 && living(S, 'child').length < 7;
  },
  reads: ['people.*'], writes: ['people.*'],
  fx: (S, B) => {
    const sp = S.people[B.sp];
    const surname = male(S) ? S.surname : sp.last;
    const c = addPerson(S, 'child', chance(stream(S, 'child.sex', S.t, sp.id), 0.51) ? 'm' : 'f', S.t, { surname, source: 'life.child' });
    c.place = S.place;
    c.attitude = 1;
    return c;
  },
  text: (S, B, c) => `${c.sex === 'f' ? 'Родилась дочь' : 'Родился сын'} — ${c.first}.`,
});

// A later meeting is possible only if both people actually came home.
const fieldLetter = S => S.trail.find(x=>x.ev==='front.letter')?.chosen;
EV('letter.1925',{
  kind:'key',when:{from:1925.25,to:1926},
  needs:[{as:'parent',rel:'mother',pick:(S,p)=>p.place===S.place}],
  who:S=>!!fieldLetter(S)&&canMeet(S),
  title:'На сгибе',writes:['people.*','flags.*'],
  text:(S,B)=>{
    const memory={
      write:'На листке вашим почерком выведено «Жив, здоров, кормят хорошо». Чернила на сгибе вытерлись. «Я эту строчку всем читала. А чем вас кормили?»',
      ask:'«Во первых строках моего письма…» Почерк ротного писаря вы узнали сразу. «У соседки от сына было слово в слово такое же. А сам-то ты что хотел сказать?»',
      skip:'На обороте старой квитанции она когда-то начала вам ответ. Сверху оставлено место под дату вашего письма. «Я потом каждое утро ходила к дороге. Почему ты так и не написал?»',
    }[fieldLetter(S)];
    return 'Мать, '+S.people[B.parent].first+', вынимает из жестяной коробки бумагу, сложенную вчетверо. '+memory;
  },
  choices:[
    {id:'tell',text:'Рассказать, как прошёл тот день в полку',
      fx:(S,B)=>{S.people[B.parent].attitude=2;setFlag(S,'toldAtHome');},
      result:'Начали с того, как делили хлеб. Остановились, когда в соседнем доме погас свет. Бумагу она так и держала на коленях.'},
    {id:'quiet',text:'Сложить листок обратно. Спросить, как жилось дома',
      fx:S=>setFlag(S,'keptQuiet'),
      result:'Оказалось, в тот год пришлось продать тёплое пальто. Вы впервые услышали, как дома прожили ту осень.'},
  ],
});
