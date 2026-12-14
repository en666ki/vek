// 1906–1914: childhood and youth in the Empire. Flags set here are what later eras read:
// skills, the path chosen at thirteen, people met on the way.

import { EV } from '../engine/events.js';
import { setFlag, has, person, moveTo, addPerson, learns } from '../engine/state.js';
import { region } from '../engine/state.js';
import { controlAt, PLACES } from '../data/world.js';
import {
  village, town, orthodox, jewish, colonist, male, female, literate, g, personAge, SERVICE_CITY,
} from './helpers.js';

const addSkill = (S, s) => { if (!S.skills.includes(s)) S.skills.push(s); };

// Where the family is now: the parents' place if known, else the birth place. If the
// Germans hold it, the soldier stops in Moscow.
function homePlace(S) {
  const parent = Object.values(S.people).find(p => p.alive && ['mother', 'father'].includes(p.rel)
    && !['front.ww1', 'abroad.usa'].includes(p.place));
  const home = parent ? parent.place : S.origin.place;
  return ['DE_OCC', 'AH_OCC'].includes(controlAt(PLACES[home].region, S.t)) ? 'moscow.city' : home;
}

// ================================================================ school, 1906
EV('school.1906', {
  kind: 'key', when: { from: 1906.5, to: 1907.0 }, age: [8, 9],
  title: 'Учение',
  reads: ['origin', 'wealth'], writes: ['edu', 'wealth', 'flags.*'],
  text: S => {
    const o = S.origin;
    if (o.estate === 'noble') return `Вам восемь. Гувернантка уже научила вас читать по-французски. За обедом решают, куда вас определять: ${g(S, 'в корпус или в гимназию', 'в институт или в гимназию')}. Мнения вашего не спрашивают, но слушают.`;
    if (o.estate === 'clergy') return `Отец служит в приходе, и с ним всё ясно: ${g(S, 'сыну дорога в духовное училище, оттуда в семинарию', 'дочери — епархиальное училище, там учат на казённый счёт')}. Мать вздыхает: «Девять вёрст до училища, а мороз».`;
    if (jewish(S)) return `Осенью ${g(S, 'вас поведут в хедер: меламед, длинный стол, Пятикнижие нараспев с утра до темноты', 'братьев поведут в хедер, а вас учить никто не обязан. Мать читает молитвенник на идише и шепчет: «Девочке и грамоты хватит»')}. В казённое училище евреев берут по норме — десять на сотню.`;
    if (colonist(S)) return 'В колонии школа при кирхе: шульмейстер учит читать по Библии и катехизису, писать готическими буквами. По-русски в селе говорят трое — староста, писарь и мельник.';
    if (o.ethnicity === 'polish' && town(S)) return 'Казённое училище — по-русски, за польское слово на перемене ставят в угол. По вечерам у пани Ядвиги на третьем этаже собираются дети: учат польскую историю тайком. Это называется «комплеты».';
    if (village(S)) return `Вам восемь лет. В селе есть ${orthodox(S) ? 'церковно-приходская школа при храме, а земская — за три версты, зато учитель там из семинаристов и книжки дают домой' : 'школа при кирхе: кистер учит читать и петь хоралы'}. Летом каждая пара рук на счету, и отец ворчит, что грамотей корову не подоит.`;
    return 'Вам восемь лет. В городе есть начальное училище — бесплатно, но сорок человек в классе. Есть гимназия: экзамен, форма, плата за учение.';
  },
  choices: [
    { id: 'parish', text: 'Идти в церковно-приходскую школу, при храме', when: S => orthodox(S) && village(S) && S.origin.estate !== 'clergy',
      fx: S => { S.edu = 'parish'; }, log: 'Учился в церковно-приходской школе' },
    { id: 'zemstvo', text: 'Ходить за три версты в земскую школу', when: S => orthodox(S) && village(S) && S.origin.estate !== 'clergy',
      fx: S => { S.edu = 'zemstvo'; setFlag(S, 'goodSchool'); }, log: 'Окончил земскую школу' },
    { id: 'bursa', text: 'В духовное училище, как отец', when: S => S.origin.estate === 'clergy' && male(S),
      fx: S => { S.edu = 'seminary'; setFlag(S, 'clergySchool'); }, log: 'Учился в духовном училище' },
    { id: 'diocesan', text: 'В епархиальное училище', when: S => S.origin.estate === 'clergy' && female(S),
      fx: S => { S.edu = 'diocesan'; setFlag(S, 'clergySchool'); }, log: 'Училась в епархиальном училище' },
    { id: 'heder', text: 'Хедер', when: S => jewish(S) && male(S),
      fx: S => { S.edu = 'heder'; }, log: 'Учился в хедере' },
    { id: 'jgirls', text: 'Упросить отца отдать в частную еврейскую школу для девочек', when: S => jewish(S) && female(S),
      req: S => S.wealth >= 1 || 'отцу нечем платить',
      fx: S => { S.edu = 'primary'; S.wealth -= 1; }, log: 'Училась в частной школе' },
    { id: 'church', text: 'Школа при кирхе', when: S => !orthodox(S) && !jewish(S) && village(S),
      fx: S => { S.edu = 'church'; }, log: 'Учился в сельской школе при кирхе' },
    { id: 'city', text: 'Начальное училище', when: S => town(S) && !jewish(S) && S.origin.estate !== 'noble',
      fx: S => { S.edu = 'primary'; }, log: 'Окончил начальное училище' },
    { id: 'komplety', text: 'Начальное училище днём, польские комплеты вечером', when: S => S.origin.ethnicity === 'polish' && town(S),
      fx: S => { S.edu = 'primary'; setFlag(S, 'secretSchool'); }, log: 'Ходил на тайные польские уроки' },
    { id: 'cadet', text: 'В кадетский корпус', when: S => S.origin.estate === 'noble' && male(S),
      fx: S => { S.edu = 'cadet'; setFlag(S, 'cadet'); }, log: 'Поступил в кадетский корпус' },
    { id: 'institute', text: 'В институт благородных девиц', when: S => S.origin.estate === 'noble' && female(S),
      fx: S => { S.edu = 'institute'; }, log: 'Поступила в институт' },
    { id: 'gymn', text: 'Держать экзамен в гимназию',
      req: S => S.wealth >= 2 || 'семье не по карману плата за учение',
      roll: {
        p: S => (jewish(S) ? 0.65 : 0.15),
        good: { fx: S => { S.edu = 'gymnasium'; S.wealth -= 1; setFlag(S, 'gymnasiast'); }, text: 'Вас приняли. Фуражка с гербом, ранец, учебники Киселёва — и плата, сорок рублей в год.' },
        bad: { fx: S => { S.edu = 'primary'; setFlag(S, 'gymnRejected'); },
          text: S => (jewish(S) ? 'Пять с плюсом по всем предметам — и отказ: процентная норма заполнена. Отец молчит весь вечер.' : 'Срезались на диктовке. Остаётся начальное училище.') },
      } },
    { id: 'none', text: 'Не учиться: работать с отцом и матерью', when: S => S.origin.estate !== 'noble',
      fx: S => { S.edu = 'none'; setFlag(S, 'neverSchooled'); }, log: 'Грамоте не учился' },
  ],
});

// ================================================================ land, 1908
EV('stolypin.1908', {
  kind: 'key', when: { from: 1908.3, to: 1909.0 }, where: ['ryazan.village', 'poltava.village'],
  needs: ['father'],
  who: S => ['peasant', 'cossack'].includes(S.origin.estate),
  title: 'Земля',
  reads: ['origin'], writes: ['place', 'people.*', 'flags.*', 'wealth'],
  text: (S, B) => {
    const f = person(S, B, 'father');
    if (S.place === 'ryazan.village') return `${f.first} вернулся со сходки затемно, сел, не раздеваясь. По новому закону можно выйти из общества и укрепить надел в собственность, а то и выделиться на отруб — вся земля в одном куске. Старики против: «Мир не велит». В волости раздают листки о переселении: в Сибири, говорят, земли сколько поднимешь, и казна даёт ссуду на дорогу.`;
    return `${f.first} принёс из волости листок: переселенцам за Урал — по пятнадцать десятин на душу мужского пола, проезд льготный, ссуда на обзаведение. Надел у вас подворный, своё, но земля дробится: у отца трое сыновей, на каждого выйдет по полоске.`;
  },
  choices: [
    { id: 'stay', text: '«Тятя, тут наши могилы. Остаёмся»', fx: S => setFlag(S, 'stayedVillage') },
    { id: 'otrub', text: '«Бери отруб — своя земля будет»', when: S => S.place === 'ryazan.village',
      roll: { p: 0.35,
        good: { fx: S => { setFlag(S, 'otrub'); S.wealth += 1; }, text: 'Отруб достался неплохой, у ручья. Соседи косятся: выделенец, мироед.' },
        bad: { fx: S => setFlag(S, 'otrub'), text: 'Землемер отрезал песок за оврагом. Община смеётся, отец пьёт.' } },
      log: 'Семья вышла на отруб (1908)' },
    { id: 'siberia', text: '«Поедем в Сибирь»',
      fx: S => {
        moveTo(S, 'siberia.village');
        for (const p of Object.values(S.people)) if (p.alive && ['father', 'mother', 'sibling'].includes(p.rel)) p.place = 'siberia.village';
        setFlag(S, 'resettled');
      },
      result: 'Продали избу и скотину, погрузились в переселенческий вагон: половина для людей, половина для скарба. Ехали пять недель. Участок дали в тайге, корчевать.',
      log: 'Семья переселилась в Сибирь (1908)' },
  ],
});

// ================================================================ childhood pool
EV('child.summer', {
  kind: 'pool', age: [8, 12], when: { from: 1907.0, to: 1911.5 },
  who: S => village(S),
  title: 'Лето',
  reads: ['edu'], writes: ['skills', 'flags.*', 'wealth'],
  text: S => (colonist(S)
    ? 'Лето — страда. Мужчины на дальних полях неделями, ночуют в балаганах. Детей тоже берут: кто гонит волов, кто вяжет снопы.'
    : `Лето. Ребята постарше уходят в ночное с лошадьми, ${g(S, 'мальчишки', 'девчонки')} помладше пасут гусей. Пастух ищет подпаска — за лето платит три рубля и сапоги.`),
  choices: [
    { id: 'field', text: 'Работать в поле с отцом', fx: S => addSkill(S, 'plough'), log: 'С детства в поле' },
    { id: 'herd', text: 'Наняться в подпаски', when: S => !colonist(S),
      fx: S => { S.wealth = Math.min(4, S.wealth + 1); setFlag(S, 'earnedYoung'); },
      result: 'Всё лето в поле с рассвета. Пастух учит свистеть и ругаться. Три рубля отдали матери.' },
    { id: 'books', text: 'Прятаться на сеновале с книжкой', req: S => literate(S) || 'вы не умеете читать',
      fx: S => setFlag(S, 'bookish'), result: 'Отец находит и порет. Вы снова прячетесь. «Конёк-горбунок», «Робинзон», «Жития» — что попадётся.' },
  ],
});

EV('child.town', {
  kind: 'pool', age: [8, 12], when: { from: 1907.0, to: 1911.5 },
  who: S => town(S),
  title: 'Улица',
  reads: ['origin', 'edu'], writes: ['skills', 'flags.*', 'wealth'],
  text: S => (jewish(S)
    ? 'Местечко: базарная площадь, синагога, лавки в одну линию. На базаре можно заработать — поднести, покараулить подводу. Отец хочет, чтобы вы сидели над книгами.'
    : 'Двор, улица, газетчики кричат на углу. Мальчишки разносят газеты за копейку с десятка, девчонки бегают в лавку за хозяев.'),
  choices: [
    { id: 'papers', text: 'Бегать на побегушках, носить газеты, зарабатывать',
      fx: S => { S.wealth = Math.min(4, S.wealth + 1); addSkill(S, 'street'); setFlag(S, 'earnedYoung'); } },
    { id: 'books', text: 'Сидеть над книгами', req: S => literate(S) || 'вы не умеете читать',
      fx: S => setFlag(S, 'bookish') },
    { id: 'help', text: S => `Помогать отцу ${S.origin.family === 'shopkeeper' || S.origin.family === 'trader' ? 'в лавке' : 'в мастерской'}`,
      fx: S => addSkill(S, S.origin.family === 'shopkeeper' || S.origin.family === 'trader' ? 'trade' : 'craft') },
  ],
});

EV('child.fire', {
  kind: 'pool', age: [8, 14], when: { from: 1907.0, to: 1914.0 },
  who: S => village(S) && !colonist(S),
  title: 'Пожар',
  reads: ['wealth'], writes: ['wealth', 'flags.*', 'faith', 'health'],
  text: 'Ночью ударил набат. Горит изба на краю, ветер на вас. Солома на крышах сухая — к утру может выгореть полсела.',
  choices: [
    { id: 'icons', text: 'Выносить иконы и сундук', fx: S => { S.faith = Math.min(3, S.faith + 1); },
      roll: { p: 0.4, good: { text: 'Ветер переменился. Ваша изба уцелела.' },
        bad: { fx: S => { S.wealth = Math.max(0, S.wealth - 1); }, text: 'Изба сгорела. Икону вынесли — больше ничего.' } } },
    { id: 'cattle', text: 'Выгонять скотину из хлева',
      roll: { p: 0.4, good: { fx: S => setFlag(S, 'brave'), text: 'Корову и лошадь вывели. Изба сгорела, но с коровой не пропадёшь.' },
        bad: { fx: S => { S.health = Math.max(1, S.health - 1); S.wealth = Math.max(0, S.wealth - 1); }, text: 'Обожгли руки, лошадь сгорела. Изба тоже.' } } },
    { id: 'bucket', text: 'Таскать воду со всеми', fx: S => setFlag(S, 'brave'),
      result: 'До рассвета в цепочке с вёдрами. Отстояли полсела. Старики потом вас запомнили.' },
  ],
});

EV('child.comet', {
  kind: 'pool', when: { from: 1910.3, to: 1910.6 },
  title: 'Звезда с хвостом',
  reads: [], writes: ['faith', 'flags.*'],
  text: S => (literate(S)
    ? 'В газете пишут: комета Галлея, Земля пройдёт сквозь её хвост, и ничего не будет. А бабы у колодца говорят — будет, и скоро.'
    : 'По ночам на небе стоит звезда с хвостом. Старухи шепчут: к войне, к мору, к концу света.'),
  choices: [
    { id: 'pray', text: 'Молиться вместе со всеми', fx: S => { S.faith = Math.min(3, S.faith + 1); } },
    { id: 'laugh', text: 'Смеяться над старухами', fx: S => { S.faith = Math.max(0, S.faith - 1); setFlag(S, 'freethinker'); } },
    { id: 'watch', text: 'Сидеть ночью на крыше и смотреть', fx: S => setFlag(S, 'dreamer') },
  ],
});

// ================================================================ family pool
EV('family.america', {
  kind: 'pool', when: { from: 1907.0, to: 1914.4 }, age: [9, 16],
  needs: [{ as: 'brother', rel: 'sibling', pick: (S, p) => p.sex === 'm' && personAge(S, p) >= 18 && p.place === S.place }],
  who: S => S.origin.ethnicity !== 'russian', // Russians emigrated far less; their story is Siberia and Moscow
  title: 'Америка',
  reads: ['people.*'], writes: ['people.*', 'wealth', 'flags.*'],
  text: (S, B) => {
    const b = person(S, B, 'brother');
    return `${b.first} показывает письмо от земляка из Америки: работа на заводе, доллар двадцать в день, мясо каждый день. Билет из Либавы — сто двадцать рублей. Мать плачет на кухне, отец молчит. ${b.first} говорит, что всё равно поедет.`;
  },
  choices: [
    { id: 'stop', text: 'Уговаривать брата остаться',
      roll: { p: 0.5,
        good: { fx: (S, B) => { S.people[B.brother].attitude = Math.max(-2, S.people[B.brother].attitude - 1); }, text: 'Остался. Злится на вас.' },
        bad: { fx: (S, B) => { S.people[B.brother].place = 'abroad.usa'; S.people[B.brother].flags.emigrated = true; }, text: 'Уехал всё равно. С вокзала не оглянулся.' } } },
    { id: 'money', text: 'Отдать свои сбережения на билет', req: S => S.wealth >= 1 || 'отдавать нечего',
      fx: (S, B) => { S.wealth -= 1; const b = S.people[B.brother]; b.place = 'abroad.usa'; b.flags.emigrated = true; b.attitude = 2; setFlag(S, 'brotherOwes'); },
      result: '«Выпишу тебя, вот увидишь», — сказал он на вокзале.' },
    { id: 'take', text: '«Возьми меня с собой»',
      fx: (S, B) => { const b = S.people[B.brother]; b.place = 'abroad.usa'; b.flags.emigrated = true; b.attitude = Math.min(2, b.attitude + 1); setFlag(S, 'promisedTicket'); },
      result: '«Подрасти сперва. Устроюсь — пришлю шифскарту». Уехал в четверг.' },
  ],
});

EV('family.sister.match', {
  kind: 'pool', when: { from: 1908.0, to: 1914.5 }, age: [11, 16],
  needs: [{ as: 'sister', rel: 'sibling', pick: (S, p) => p.sex === 'f' && personAge(S, p) >= 16 && personAge(S, p) <= 22 && !p.flags.married && p.place === S.place }],
  title: 'Сватовство',
  reads: ['people.*'], writes: ['people.*', 'flags.*'],
  text: (S, B) => {
    const s = person(S, B, 'sister');
    return `За ${s.first} сватается вдовец из соседнего ${village(S) ? 'села' : 'квартала'}: сорок лет, дом крытый железом, трое детей от покойницы. Отец доволен. ${s.first} ночью плачет в сенях и просит вас: «Скажи им».`;
  },
  choices: [
    { id: 'speak', text: 'Заступиться за сестру перед отцом',
      roll: { p: 0.6,
        good: { fx: (S, B) => { S.people[B.sister].attitude = 2; setFlag(S, 'defiedFather'); }, text: 'Отец рявкнул, но сватам отказал. Сестра вам этого не забудет.' },
        bad: { fx: (S, B) => { const s = S.people[B.sister]; s.flags.married = true; s.attitude = 1; setFlag(S, 'defiedFather'); }, text: 'Отец выставил вас за дверь. Свадьбу сыграли на Покров.' } } },
    { id: 'silent', text: 'Промолчать: не детское дело',
      fx: (S, B) => { const s = S.people[B.sister]; s.flags.married = true; s.attitude = Math.max(-2, s.attitude - 1); },
      result: 'Свадьбу сыграли на Покров. Сестра на вас не смотрит.' },
  ],
});

// ================================================================ the path at thirteen
const servantCity = S => SERVICE_CITY[region(S)];

EV('youth.path', {
  kind: 'key', when: { from: 1911.5, to: 1912.4 }, age: [13, 14],
  title: 'Куда дальше',
  reads: ['edu', 'origin', 'flags.*'], writes: ['place', 'edu', 'skills', 'flags.*', 'wealth', 'faith'],
  text: S => {
    if (has(S, 'gymnasiast')) return 'Вам тринадцать, вы в четвёртом классе гимназии. Латынь, Закон Божий, гимнастика. Отец считает плату за учение и вслух прикидывает, не отдать ли вас в коммерческое — там практичнее.';
    if (has(S, 'cadet')) return 'Корпус: подъём в шесть, строй, фехтование, Закон Божий. Из старшего класса двое ушли в юнкерское, один застрелился. Вы привыкли.';
    if (S.edu === 'institute') return 'Институт: пелерины, реверансы, «мамзель» по-французски с утра до вечера. Через три года выпуск — замуж или в гувернантки.';
    if (S.edu === 'seminary' || S.edu === 'diocesan') return `Духовное училище позади. ${g(S, 'Дальше — семинария, и путь известен: попадья, приход, борода. Или нет.', 'Дальше — учительница в церковной школе или замуж за семинариста.')}`;
    if (jewish(S)) return `Вам тринадцать${male(S) ? ', бар-мицва позади: вы теперь взрослый по закону' : ''}. В местечке три дороги: учение, торговля, ремесло. Есть и четвёртая — в Америку, — но о ней говорят шёпотом.`;
    if (colonist(S)) return 'Вам тринадцать. Конфирмация в кирхе, новый сюртук. Отец хочет, чтобы вы остались на земле. Пастор говорит, что из вас вышел бы учитель — в Екатериненштадте есть центральное училище.';
    if (village(S)) return `Вам тринадцать. В вашем селе в эти годы ${g(S, 'парни', 'девки')} не засиживаются: ${g(S, 'одних отцы везут в Москву «в мальчики» к лавочникам, других отдают в ученье к кузнецу', 'одних отдают в люди, в прислуги к городским, другие сидят за прялкой до свадьбы')}. Решать надо до весны.`;
    return 'Вам тринадцать. Начальное училище позади. Отец говорит: хватит штаны просиживать, пора кормиться самому.';
  },
  choices: [
    { id: 'land', text: 'Остаться на земле, с отцом', when: S => village(S) && male(S),
      fx: S => { addSkill(S, 'plough'); setFlag(S, 'farmer'); }, log: 'Остался на земле' },
    { id: 'otkhod', text: 'В Москву, «мальчиком» в лавку', when: S => S.place === 'ryazan.village' && male(S),
      fx: S => { moveTo(S, 'moscow.city'); addSkill(S, 'trade'); setFlag(S, 'otkhod'); },
      result: 'Дядя-земляк свёз вас в Зарядье, к купцу-галантерейщику. Спать под прилавком, вставать в пять, хозяин бьёт по уху за каждую разбитую лампу.',
      log: 'В 13 лет уехал в Москву «в мальчики»' },
    { id: 'craft', text: S => `В ученье к ${village(S) ? 'кузнецу' : 'мастеру'}`, when: S => male(S) && !['noble'].includes(S.origin.estate) && !has(S, 'cadet'),
      fx: S => { addSkill(S, 'craft'); setFlag(S, 'apprentice'); },
      result: 'Пять лет ученья без жалованья: мести, раздувать горн, бегать за водкой мастеру. Потом — подмастерье.',
      log: 'Отдан в ученье к мастеру' },
    { id: 'factory', text: 'На фабрику', when: S => town(S) && !['noble', 'merchant'].includes(S.origin.estate) && !has(S, 'cadet') && S.edu !== 'institute',
      fx: S => { addSkill(S, 'factory'); setFlag(S, 'factory'); S.wealth = Math.min(4, S.wealth + 1); },
      result: S => `Одиннадцать с половиной часов, гудок в шесть утра. ${g(S, 'Мальчиком при станке', 'В прядильном цехе')} — двадцать копеек в день. Пыль, грохот, штрафы за всё.`,
      log: 'С 13 лет на фабрике' },
    { id: 'teachers', text: 'Держать экзамен в учительскую семинарию',
      when: S => ['zemstvo', 'parish', 'church', 'primary'].includes(S.edu) && !jewish(S),
      roll: { p: S => (has(S, 'bookish') ? 0.35 : 0.6),
        good: { fx: S => { S.edu = 'teachers'; setFlag(S, 'teacherPath'); }, text: 'Выдержали. Казённый кошт, стипендия, через четыре года — учитель.' },
        bad: { fx: S => setFlag(S, 'failedExam'), text: 'Не выдержали. Придётся искать другую дорогу — но книжки вы уже не бросите.' } },
      log: 'Пытался поступить в учительскую семинарию' },
    { id: 'seminary', text: 'В семинарию', when: S => S.edu === 'seminary' && male(S),
      fx: S => setFlag(S, 'seminarian'), log: 'Поступил в семинарию' },
    { id: 'yeshiva', text: 'В ешиву', when: S => jewish(S) && male(S) && S.edu === 'heder',
      fx: S => { S.edu = 'yeshiva'; setFlag(S, 'yeshiva'); S.faith = Math.min(3, S.faith + 1); }, log: 'Учился в ешиве' },
    { id: 'trade', text: 'Помогать отцу в торговле', when: S => ['shopkeeper', 'trader'].includes(S.origin.family),
      fx: S => { addSkill(S, 'trade'); setFlag(S, 'familyTrade'); }, log: 'Пошёл в отцовскую торговлю' },
    { id: 'gymn', text: 'Учиться дальше в гимназии', when: S => has(S, 'gymnasiast'),
      req: S => S.wealth >= 1 || 'платить за учение больше нечем',
      fx: S => { S.wealth -= 1; setFlag(S, 'gymnasiumDone'); }, log: 'Окончил гимназию' },
    { id: 'military', text: 'Дальше по военной линии', when: S => has(S, 'cadet'),
      fx: S => setFlag(S, 'officerPath'), log: 'Готовился в офицеры' },
    { id: 'zentral', text: 'В центральное училище в Екатериненштадте', when: S => colonist(S) && male(S),
      roll: { p: 0.5,
        good: { fx: S => { S.edu = 'primary'; setFlag(S, 'zentralschule'); addSkill(S, 'russian'); }, text: 'Приняли. Русский язык, арифметика, история — по-русски. Через три года можно в учителя.' },
        bad: { fx: S => { addSkill(S, 'plough'); setFlag(S, 'farmer'); }, text: 'Не взяли: мест мало. Осталась земля.' } } },
    { id: 'home', text: 'Помогать матери: прясть, нянчить младших', when: S => female(S) && S.edu !== 'institute',
      fx: S => { addSkill(S, 'household'); setFlag(S, 'homeGirl'); }, log: 'Осталась при матери' },
    { id: 'servant', text: 'В люди: в прислуги в город', when: S => female(S) && !!servantCity(S) && !['noble', 'merchant', 'clergy'].includes(S.origin.estate) && !jewish(S),
      fx: S => { const c = servantCity(S); if (c !== S.place) moveTo(S, c); addSkill(S, 'household'); setFlag(S, 'servant'); S.wealth = Math.min(4, S.wealth + 1); },
      result: 'Кухарка за всё у чиновничьей семьи: шесть рублей в месяц, угол за плитой, один выходной в две недели.',
      log: 'С 13 лет в прислугах' },
    { id: 'sewing', text: 'В швейную мастерскую', when: S => female(S) && town(S) && S.edu !== 'institute',
      fx: S => { addSkill(S, 'sewing'); setFlag(S, 'seamstress'); }, log: 'Ученица в швейной мастерской' },
    { id: 'graduate', text: 'Доучиться и выйти в свет', when: S => S.edu === 'institute',
      fx: S => setFlag(S, 'instituteDone'), log: 'Окончила институт' },
  ],
});

// ================================================================ youth pool, by path
EV('youth.master', {
  kind: 'pool', age: [13, 17], when: { from: 1911.6, to: 1916.0 },
  who: S => (has(S, 'otkhod') || has(S, 'apprentice')) && !has(S, 'ranAway'),
  title: 'Хозяин',
  reads: ['flags.*'], writes: ['flags.*', 'place', 'skills', 'health'],
  text: S => `${has(S, 'otkhod') ? 'Хозяин' : 'Мастер'} опять ${g(S, 'отходил', 'отходил')} вас ремнём — за чужую вину. Старший ${has(S, 'otkhod') ? 'приказчик' : 'подмастерье'} смеётся: «Терпи, сам хозяином будешь».`,
  choices: [
    { id: 'endure', text: 'Терпеть: выучиться и выйти в люди',
      fx: S => { addSkill(S, has(S, 'otkhod') ? 'accounts' : 'master'); setFlag(S, 'endured'); } },
    { id: 'run', text: 'Сбежать домой',
      fx: S => { if (S.place !== S.origin.place) moveTo(S, S.origin.place); setFlag(S, 'ranAway'); },
      result: 'Шли пешком четыре дня. Отец встретил молча, мать — в слёзы.' },
    { id: 'hitback', text: 'Дать сдачи',
      roll: { p: 0.5,
        good: { fx: S => setFlag(S, 'hitMaster'), text: 'Больше вас не трогали. Зауважали.' },
        bad: { fx: S => { setFlag(S, 'ranAway'); S.health = Math.max(1, S.health - 1); if (S.place !== S.origin.place) moveTo(S, S.origin.place); },
          text: 'Избили и выгнали. Домой пришли с рассечённой бровью.' } } },
  ],
});

EV('youth.strike', {
  kind: 'pool', when: { from: 1912.26, to: 1914.5 }, age: [14, 16],
  who: S => has(S, 'factory') && ['spb', 'moscow', 'riga', 'lodz', 'warsaw'].includes(region(S)),
  title: 'Стачка',
  reads: ['flags.*'], writes: ['flags.*', 'record', 'people.*', 'wealth'],
  text: 'После расстрела на Лене завод стал. У ворот токарь Гаврилов читает листок: «Товарищи! Так было — так не будет!» Мастер переписывает тех, кто не вышел к станкам.',
  choices: [
    { id: 'join', text: 'Выйти со всеми',
      fx: S => { const p = addPerson(S, 'friend', 'm', 1888, { stranger: true }); p.place = S.place; p.attitude = 2; learns(S, p.id, 'striker'); p.flags.agitator = true; setFlag(S, 'striker'); },
      roll: { p: 0.2,
        good: { text: 'Через неделю дали полкопейки прибавки. Гаврилов хлопнул по плечу: «Наш человек».' },
        bad: { fx: S => { S.record.push({ t: S.t, article: 'участие в стачке', term: 0 }); S.wealth = Math.max(0, S.wealth - 1); },
          text: 'Вас внесли в чёрный список. Неделю в участке, потом расчёт без выходного пособия.' } },
      log: 'Бастовал в 1912 году' },
    { id: 'work', text: 'Остаться у станка: дома есть нечего',
      fx: S => setFlag(S, 'stayedAtWork'), result: 'Мастер кивнул. Рабочие с вами больше не здороваются.' },
  ],
});

EV('youth.circle', {
  kind: 'pool', when: { from: 1912.0, to: 1914.5 }, age: [14, 16],
  who: S => has(S, 'gymnasiumDone') || has(S, 'teacherPath') || has(S, 'seminarian') || has(S, 'zentralschule'),
  title: 'Кружок',
  reads: ['flags.*'], writes: ['flags.*', 'people.*', 'faith'],
  text: S => `Однокашник ${has(S, 'seminarian') ? 'по семинарии' : 'по классу'} зовёт на квартиру к студенту: читают Плеханова, спорят о народе, поют «Дубинушку». Инспектор говорил, что за такое — волчий билет.`,
  choices: [
    { id: 'go', text: 'Ходить в кружок',
      fx: S => { const p = addPerson(S, 'friend', 'm', 1896, { stranger: true }); p.place = S.place; p.attitude = 1; learns(S, p.id, 'circle'); setFlag(S, 'circle'); S.faith = Math.max(0, S.faith - 1); },
      log: 'Ходил в нелегальный кружок' },
    { id: 'read', text: 'Брать книжки, но не ходить', fx: S => setFlag(S, 'readsIllegal') },
    { id: 'inform', text: 'Сказать инспектору', fx: S => setFlag(S, 'informer'),
      result: 'Инспектор поблагодарил. Однокашника исключили. Он так и не узнал, кто.' },
  ],
});

EV('youth.yeshiva', {
  kind: 'pool', when: { from: 1912.0, to: 1915.0 }, age: [14, 17],
  who: S => has(S, 'yeshiva'),
  title: 'Ешива',
  reads: ['flags.*'], writes: ['flags.*', 'faith', 'skills'],
  text: 'В ешиве по ночам кто-то читает под Талмудом русскую книжку — Толстого, Писарева, а то и «Капитал». Если машгиах найдёт — выгонят.',
  choices: [
    { id: 'read', text: 'Читать тайком', fx: S => { S.faith = Math.max(0, S.faith - 1); setFlag(S, 'haskala'); addSkill(S, 'russian'); } },
    { id: 'torah', text: 'Держаться Торы', fx: S => { S.faith = Math.min(3, S.faith + 1); } },
  ],
});

EV('youth.vechorki', {
  kind: 'pool', when: { from: 1912.0, to: 1915.0 }, age: [14, 17],
  who: S => village(S) && !Object.values(S.people).some(p => p.rel === 'beloved'),
  title: S => (colonist(S) ? 'Танцы' : 'Посиделки'),
  reads: ['people.*'], writes: ['people.*', 'flags.*'],
  text: S => (colonist(S)
    ? 'В воскресенье после кирхи молодёжь собирается у мельницы. Гармонь, вальс, строгие взгляды матерей.'
    : `Осенью по вечерам ${g(S, 'девки', 'девки')} с прялками собираются в избе у вдовы. Парни приходят с гармонью. ${g(S, 'Одна смотрит на вас дольше других.', 'Один парень провожает вас уже третий вечер.')}`),
  choices: [
    { id: 'yes', text: S => g(S, 'Проводить её до дома', 'Позволить ему проводить'),
      fx: S => { const b = addPerson(S, 'beloved', S.origin.sex === 'f' ? 'm' : 'f', S.birth + (female(S) ? -2 : 1), { stranger: true }); b.place = S.place; b.attitude = 2; setFlag(S, 'sweetheart'); },
      log: 'Первая любовь' },
    { id: 'no', text: 'Сидеть в стороне', fx: S => setFlag(S, 'shy') },
  ],
});

// ================================================================ war, 1914
EV('war.1914', {
  kind: 'key', when: { from: 1914.55, to: 1914.75 },
  who: S => region(S) !== 'abroad',
  title: 'Война',
  reads: ['people.*'], writes: ['people.*', 'service', 'place', 'flags.*', 'skills', 'faith'],
  text: S => {
    const going = mobilize(S, true);
    const who = going.length ? `Уходят: ${going.map(p => `${p.rel === 'father' ? 'отец' : (p.sex === 'f' ? 'сестра' : 'брат')} ${p.first}`).join(', ')}.` : 'Из вашей семьи пока никого не берут.';
    const ger = S.origin.ethnicity === 'german' ? ' На улице кто-то крикнул вслед «немчура». В газетах пишут о «немецком засилье».' : '';
    return `Объявлена мобилизация. Звонят колокола, у воинского присутствия толпа, бабы голосят. ${who}${ger}`;
  },
  choices: [
    { id: 'volunteer', text: 'Проситься добровольцем на фронт', when: S => male(S),
      roll: { p: 0.5,
        good: { fx: S => { mobilize(S); S.service.push({ army: 'RIA', from: S.t, to: null }); moveTo(S, 'front.ww1'); setFlag(S, 'volunteer'); },
          text: 'Писарь посмотрел, хмыкнул и записал «охотником». Через месяц — маршевая рота.' },
        bad: { fx: S => { mobilize(S); setFlag(S, 'refusedVolunteer'); }, text: '«Мал ещё. Подрасти — успеешь». Война, говорят, к Рождеству кончится.' } },
      log: 'Ушёл добровольцем в 1914' },
    { id: 'head', text: 'Остаться за хозяина в доме', when: S => male(S),
      fx: S => { mobilize(S); setFlag(S, 'headOfHouse'); addSkill(S, 'plough'); } },
    { id: 'nurse', text: 'Записаться на курсы сестёр милосердия', when: S => female(S),
      req: S => literate(S) || 'на курсы берут только грамотных',
      roll: { p: 0.5,
        good: { fx: S => { mobilize(S); setFlag(S, 'nurse'); addSkill(S, 'medicine'); }, text: 'Взяли — в госпиталь при Красном Кресте, санитаркой, а там видно будет.' },
        bad: { fx: S => mobilize(S), text: 'Сказали — мала ещё, приходите через год.' } },
      log: 'Пошла в сёстры милосердия' },
    { id: 'pray', text: 'Ждать и молиться', fx: S => { mobilize(S); S.faith = Math.min(3, S.faith + 1); } },
    { id: 'quiet', text: 'Не говорить больше по-немецки на людях', when: S => S.origin.ethnicity === 'german',
      fx: S => { mobilize(S); setFlag(S, 'hidesGerman'); } },
  ],
});

// Men of the family called up in July 1914: brothers 21–39, father if not over 43.
// With dryRun the list is returned without changing anything (for the text).
function mobilize(S, dryRun = false) {
  const going = Object.values(S.people).filter(p => p.alive && p.sex === 'm' && !['abroad.usa', 'front.ww1'].includes(p.place) &&
    ((p.rel === 'sibling' && personAge(S, p) >= 21 && personAge(S, p) <= 39) || (p.rel === 'father' && personAge(S, p) <= 43)));
  if (!dryRun) for (const p of going) { p.place = 'front.ww1'; p.flags.atWar = true; }
  return going;
}

// ================================================================ 1915: the great retreat
EV('evac.1915', {
  kind: 'key', when: { from: 1915.45, to: 1915.65 },
  where: ['warsaw.city', 'lutsk.village', 'lutsk.town', 'riga.city'],
  title: 'Беженство',
  reads: ['origin', 'people.*'], writes: ['place', 'people.*', 'flags.*', 'wealth'],
  text: S => {
    if (S.origin.ethnicity === 'german' && S.place === 'lutsk.village') return 'Приказ: немцев-колонистов Волынской губернии выселить вглубь России в двухнедельный срок. Землю — продать или бросить. Урядник ходит по дворам со списком.';
    if (region(S) === 'riga') return 'Немцы под Митавой. Из Риги вывозят заводы — станки грузят в вагоны вместе с рабочими, в Москву, в Харьков. Город пустеет.';
    return `Фронт рядом. Отступающие войска жгут хлеб на корню, угоняют скот. ${jewish(S) ? 'Евреев из прифронтовой полосы выселяют без разбора — «как неблагонадёжный элемент».' : 'Велено уходить на восток, всем, кто может.'}`;
  },
  choices: [
    { id: 'leave', text: S => (S.origin.ethnicity === 'german' && S.place === 'lutsk.village' ? 'Ехать со всеми, куда пошлют' : 'Уходить на восток'),
      fx: S => {
        moveTo(S, 'moscow.city');
        for (const p of Object.values(S.people)) if (p.alive && p.place === S.origin.place) p.place = 'moscow.city';
        setFlag(S, 'refugee'); S.wealth = Math.max(0, S.wealth - 1);
      },
      result: 'Теплушка, сорок человек, неделя пути. В Москве — барак для беженцев, комитет даёт по пятнадцать копеек на душу.',
      log: 'Беженство 1915 года' },
    { id: 'stay', text: S => (S.origin.ethnicity === 'german' && S.place === 'lutsk.village' ? 'Спрятаться у соседей-чехов' : 'Остаться: будь что будет'),
      roll: { p: S => (S.origin.ethnicity === 'german' && S.place === 'lutsk.village' ? 0.6 : 0),
        good: { fx: S => setFlag(S, 'stayedUnderOccupation'), text: S => (S.origin.ethnicity === 'german' && S.place === 'lutsk.village' ? 'Пересидели в погребе. Урядник не нашёл, а потом стало не до вас.' : 'Остались. Через месяц в городе другие солдаты, другие приказы, другие деньги.') },
        bad: { fx: S => { moveTo(S, 'moscow.city'); setFlag(S, 'refugee'); setFlag(S, 'deported1915'); S.wealth = 0; },
          text: 'Нашли. Выслали под конвоем, без вещей.' } } },
  ],
});

// ================================================================ front, 1914–1917
EV('front.retreat', {
  kind: 'key', when: { from: 1915.3, to: 1915.7 }, where: ['front.ww1'],
  title: 'Отступление',
  reads: ['service'], writes: ['place', 'service', 'flags.*', 'record'],
  text: 'Нет снарядов. Германская артиллерия бьёт по окопам, а наши отвечают одним выстрелом на десять. Полк отходит с марта: Галиция, Польша, Волынь. Из роты осталась треть.',
  choices: [
    { id: 'hold', text: 'Отступать с полком', fx: S => setFlag(S, 'veteran'), log: 'Великое отступление 1915' },
    { id: 'desert', text: 'Уйти ночью в лес, пробираться домой',
      roll: { p: 0.45,
        good: { fx: S => { S.service.at(-1).to = S.t; moveTo(S, homePlace(S)); setFlag(S, 'deserter'); },
          text: 'Шли ночами, днём спали в стогах. Дошли.' },
        bad: { fx: S => { S.record.push({ t: S.t, article: 'дезертирство', term: 0 }); setFlag(S, 'caughtDeserter'); },
          text: 'Поймал разъезд. Военно-полевой суд заменил расстрел штрафной ротой — людей не хватало.' } } },
  ],
});

EV('front.letter', {
  kind: 'pool', where: ['front.ww1'], once: false, weight: 2,
  needs: ['mother'],
  who: S => !S.trail.some(x => x.ev === 'front.letter' && S.t - x.t < 1.5),
  title: 'Письмо с фронта',
  reads: ['people.*'], writes: ['people.*', 'flags.*'],
  text: (S, B) => `Затишье. Ротный писарь собирает письма. Мать — ${person(S, B, 'mother').first} — не знает, живы ли вы.`,
  choices: [
    { id: 'write', text: 'Написать самому', req: S => literate(S) || 'вы не умеете писать',
      fx: (S, B) => { S.people[B.mother].attitude = 2; } },
    { id: 'ask', text: 'Попросить писаря, за махорку',
      fx: (S, B) => { S.people[B.mother].attitude = Math.min(2, S.people[B.mother].attitude + 1); setFlag(S, 'dictatedLetters'); } },
    { id: 'skip', text: 'Не писать — сглазишь', fx: S => setFlag(S, 'silentSoldier') },
  ],
});

EV('front.1917', {
  kind: 'key', when: { from: 1917.85, to: 1918.15 }, where: ['front.ww1'],
  title: 'Конец войны',
  reads: ['service', 'origin'], writes: ['place', 'service', 'flags.*'],
  text: 'Декрет о мире. Полковой комитет постановил: по домам. Офицеров кто прогнал, кто посадил под замок. Эшелоны берут штурмом, на крышах вагонов люди с винтовками и мешками.',
  choices: [
    { id: 'home', text: 'Домой',
      fx: S => {
        S.service.at(-1).to = S.t;
        moveTo(S, homePlace(S)); setFlag(S, 'demobilized');
      },
      result: S => (S.place === 'moscow.city' && S.origin.place !== 'moscow.city'
        ? 'Домой не попасть — там немцы. Эшелон довёз до Москвы.'
        : 'Три недели на крыше вагона. Дома вас уже отпели.'),
      log: 'Демобилизовался в конце 1917' },
    { id: 'city', text: 'Остаться в Москве: в деревне делать нечего',
      fx: S => { S.service.at(-1).to = S.t; moveTo(S, 'moscow.city'); setFlag(S, 'demobilized'); },
      log: 'После фронта осел в Москве' },
  ],
});

