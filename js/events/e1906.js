// 1906–1917: childhood and youth in the Empire. Flags set here are what later eras read:
// skills, the path chosen at thirteen, people met on the way.
//
// Texts are written per milieu (faith, people, place, sex) through the word helpers in
// helpers.js; js/data/lexicon.js checks every shown text against the hero.

import { EV } from '../engine/events.js';
import { setFlag, has, person, moveTo, addPerson, learns } from '../engine/state.js';
import { region } from '../engine/state.js';
import { controlAt, PLACES } from '../data/world.js';
import {
  village, town, orthodox, jewish, colonist, male, female, literate, g, personAge, SERVICE_CITY,
  eth, catholic, lutheran, rusVillage, ukrVillage, shtetl, house, women, cleric, temple, templeIn,
  holyThings, quarter, childBooks, hasFather, hasMother, elder, Elder, elderF, gentry, hasWorkshop, kin,
} from './helpers.js';

// zemstvo schools and hospitals: see CONTENT.md Т4
const zemstvoHere = S => ['ryazan.village', 'poltava.village'].includes(S.place) || (S.place === 'lutsk.village' && S.t >= 1911.5);

const addSkill = (S, s) => { if (!S.skills.includes(s)) S.skills.push(s); };

// Where the family is now: the parents' place if known, else the birth place. If the
// Germans hold it, the soldier stops in Moscow.
function homePlace(S) {
  const parent = Object.values(S.people).find(p => p.alive && ['mother', 'father'].includes(p.rel)
    && !['front.ww1', 'abroad.usa'].includes(p.place));
  const home = parent ? parent.place : S.origin.place;
  return ['DE_OCC', 'AH_OCC'].includes(controlAt(PLACES[home].region, S.t)) ? 'moscow.city' : home;
}

// where a gymnasium is, seen from here
const gymnTown = S => (colonist(S) ? 'в Саратове' : village(S) ? 'в уездном городе' : '');

// ================================================================ school, 1906
EV('school.1906', {
  kind: 'key', when: { from: 1906.5, to: 1907.0 }, age: [8, 9],
  title: 'Учение',
  reads: ['origin', 'wealth'], writes: ['edu', 'wealth', 'faith', 'flags.*'],
  text: S => {
    const o = S.origin;
    if (o.estate === 'noble') return `Вам восемь. Гувернантка уже научила вас читать по-французски и по-русски. За обедом решают, куда вас определять: ${g(S, 'в кадетский корпус, как деда, или в гимназию', 'в институт благородных девиц или в гимназию')}. Вашего мнения не спрашивают, но при вас говорят.`;
    if (o.estate === 'clergy') return `Отец служит в приходе, и с вами всё ясно: ${g(S, 'сыну дорога в духовное училище, оттуда в семинарию', 'дочери — епархиальное училище, там учат на казённый счёт')}. Мать вздыхает: девять вёрст до училища, а зимой мороз.`;
    if (jewish(S)) return male(S)
      ? `Осенью вас поведут в хедер: меламед, длинный стол, Пятикнижие нараспев с утра до темноты. В казённую гимназию евреев берут по норме: ${S.place === 'spb.city' ? 'в столице — трое на сотню' : 'в черте оседлости — десять на сотню'}.`
      : 'Мальчиков поведут в хедер, а вас учить никто не обязан. Мать читает молитвенник на идише и шепчет: девочке и этого хватит. На соседней улице есть частная школа для девочек — платная.';
    if (colonist(S)) return `В колонии школа при ${lutheran(S) ? 'кирхе' : 'костёле'}: шульмейстер учит читать по Библии и катехизису, писать готическими буквами. По-русски в селе говорят трое — староста, писарь и мельник.`;
    if (eth(S) === 'polish' && town(S)) return 'Казённое училище — по-русски, за польское слово на перемене ставят в угол. По вечерам у пани Ядвиги на третьем этаже собираются дети: учат польскую историю тайком. Это называется «комплеты».';
    if (lutheran(S) && village(S)) return 'Волостная школа в двух верстах: по-латышски только Закон Божий, всё прочее — по-русски, так велено с девяностых годов. Учитель сам латыш и по-русски говорит с ошибками.';
    if (eth(S) === 'czech' && village(S)) return 'Школа в селе одна, казённая, по-русски. Но чешская община держит свою: учитель из Богемии, читают по-чешски, поют «Где дом мой».';
    if (catholic(S) && village(S)) return 'Школа в селе одна, казённая, по-русски. Ксёндз после мессы учит детей катехизису по-польски, а за это его уже раз вызывали к исправнику.';
    if (village(S) && S.origin.confession === 'oldbeliever') return 'Вам восемь лет. Казённая школа в селе — при церкви, «никонианская», туда ваших не пускают. Грамоте учит начётчик при моленной: Часослов, Псалтырь, славянские буквы с титлами.';
    if (village(S)) return `Вам восемь лет. В селе есть церковно-приходская школа при храме${zemstvoHere(S) ? ', а земская — за три версты, зато учитель там из семинаристов и книжки дают домой' : ''}. Летом каждая пара рук на счету, и отец ворчит, что грамотей корову не подоит.`;
    return 'Вам восемь лет. В городе есть начальное училище — бесплатно, но сорок человек в классе. Есть гимназия: экзамен, форма, плата за учение.';
  },
  choices: [
    { id: 'reader', text: 'Учиться у начётчика', when: S => S.origin.confession === 'oldbeliever' && village(S),
      fx: S => { S.edu = 'parish'; S.faith = Math.min(3, S.faith + 1); },
      result: 'Начётчик строг и стар. Через год вы читаете по-славянски бегло, по-граждански — по складам, а светских книг в доме не держат.',
      log: 'Учился у старообрядческого начётчика' },
    { id: 'parish', text: 'Идти в церковно-приходскую школу, при храме', when: S => S.origin.confession === 'orthodox' && village(S) && S.origin.estate !== 'clergy',
      fx: S => { S.edu = 'parish'; },
      result: 'Учит дьячок: молитвы, Часослов, счёт до тысячи. Через два года вы читаете по-славянски бойчее, чем по-граждански.',
      log: 'Учился в церковно-приходской школе' },
    { id: 'zemstvo', text: 'Ходить за три версты в земскую школу', when: S => orthodox(S) && zemstvoHere(S) && S.origin.estate !== 'clergy',
      fx: S => { S.edu = 'zemstvo'; setFlag(S, 'goodSchool'); },
      result: 'Учитель, Сергей Петрович, ссыльный студент, читает вслух Пушкина и показывает на глобусе Америку. Зимой вы приходите затемно с обмороженными щеками — и не пропускаете.',
      log: 'Окончил земскую школу' },
    { id: 'bursa', text: 'В духовное училище, как отец', when: S => S.origin.estate === 'clergy' && male(S),
      fx: S => { S.edu = 'seminary'; setFlag(S, 'clergySchool'); },
      result: 'Бурса: казённая каша, латынь, порка по субботам. Старшие отбирают у младших хлеб. Вы учитесь драться и петь на клиросе.',
      log: 'Учился в духовном училище' },
    { id: 'diocesan', text: 'В епархиальное училище', when: S => S.origin.estate === 'clergy' && female(S),
      fx: S => { S.edu = 'diocesan'; setFlag(S, 'clergySchool'); },
      result: 'Казённое платье, общая спальня на тридцать девочек, классная дама с лорнетом. Домой — на Рождество и летом.',
      log: 'Училась в епархиальном училище' },
    { id: 'heder', text: 'Хедер', when: S => jewish(S) && male(S),
      fx: S => { S.edu = 'heder'; },
      result: 'Меламед бьёт линейкой по пальцам, но к зиме вы читаете на святом языке и пишете на идише. Русской грамоте здесь не учат.',
      log: 'Учился в хедере' },
    { id: 'jgirls', text: 'Упросить отца отдать в частную школу для девочек', when: S => jewish(S) && female(S),
      req: S => S.wealth >= 1 || 'отцу нечем платить',
      fx: S => { S.edu = 'primary'; S.wealth -= 1; },
      result: 'Отец поворчал и отдал. Русская грамота, арифметика, немного немецкого. Платить приходится из денег, отложенных на приданое.',
      log: 'Училась в частной школе' },
    { id: 'church', text: S => (colonist(S) ? `Школа при ${lutheran(S) ? 'кирхе' : 'костёле'}` : eth(S) === 'czech' ? 'Чешская общинная школа' : 'Волостная школа'), when: S => !orthodox(S) && !jewish(S) && village(S),
      fx: S => { S.edu = 'church'; },
      result: S => (colonist(S)
        ? 'Шульмейстер строг: катехизис наизусть, псалмы, счёт. По-русски вы выучили три слова: «здравствуйте», «староста» и «нельзя».'
        : 'Читать вы научились на родном языке дома, у матери. В школе учитесь отвечать по-русски так, чтобы инспектор остался доволен.'),
      log: 'Учился в сельской школе' },
    { id: 'city', text: 'Начальное училище', when: S => town(S) && !jewish(S) && S.origin.estate !== 'noble',
      fx: S => { S.edu = 'primary'; },
      result: 'Сорок человек в классе, перья ломаются, чернила замерзают. Через три года у вас похвальный лист и почерк, которым можно писать прошения.',
      log: 'Окончил начальное училище' },
    { id: 'komplety', text: 'Начальное училище днём, польские комплеты вечером', when: S => eth(S) === 'polish' && town(S),
      fx: S => { S.edu = 'primary'; setFlag(S, 'secretSchool'); },
      result: 'Днём вы отвечаете урок по-русски, вечером учите своё. Пани Ядвига учит: «Ещё Польша не погибла». Сторож дома знает, но молчит за рубль на Пасху.',
      log: 'Ходил на тайные польские уроки' },
    { id: 'cadet', text: 'В кадетский корпус', when: S => S.origin.estate === 'noble' && male(S),
      fx: S => { S.edu = 'cadet'; setFlag(S, 'cadet'); },
      result: 'Погоны с вензелем, подъём по барабану, строй. Первую неделю вы плачете в подушку, потом перестаёте.',
      log: 'Поступил в кадетский корпус' },
    { id: 'institute', text: 'В институт благородных девиц', when: S => S.origin.estate === 'noble' && female(S),
      fx: S => { S.edu = 'institute'; },
      result: 'Белая пелерина, французский с утра до вечера, реверанс начальнице. Родных пускают по воскресеньям, на час.',
      log: 'Поступила в институт' },
    { id: 'gymn', text: S => `Держать экзамен в гимназию${gymnTown(S) ? ' ' + gymnTown(S) : ''}`,
      when: S => !(jewish(S) && male(S) && S.origin.family === 'melamed'),
      req: S => S.wealth >= 2 || 'семье не по карману плата за учение',
      roll: {
        p: S => (jewish(S) ? 0.65 : 0.15),
        good: { fx: S => { S.edu = 'gymnasium'; S.wealth -= 1; setFlag(S, 'gymnasiast'); if (village(S)) setFlag(S, 'boardedInTown'); },
          text: S => `${g(S, 'Вас приняли. Фуражка с гербом, ранец, учебники Киселёва', 'Вас приняли. Коричневое платье, чёрный передник, учебники Киселёва')} — и плата, сорок рублей в год.${village(S) ? ' Жить будете на квартире у вдовы чиновника, домой — на каникулы.' : ''}` },
        bad: { fx: S => { S.edu = 'primary'; setFlag(S, 'gymnRejected'); },
          text: S => (jewish(S) ? 'Пять с плюсом по всем предметам — и отказ: процентная норма заполнена. Отец молчит весь вечер. Остаётся частное училище.' : 'Срезались на диктовке: «ять» не туда поставили. Остаётся начальное училище.') },
      } },
    { id: 'none', text: 'Не учиться: работать с отцом и матерью', when: S => S.origin.estate !== 'noble',
      fx: S => { S.edu = 'none'; setFlag(S, 'neverSchooled'); },
      result: S => (village(S)
        ? 'Пасти, полоть, нянчить младших. Буквы вы знаете три — те, что на вывеске казённой винной лавки.'
        : 'Бегать по поручениям, носить, подавать. Считать вы научитесь сами — на сдаче.'),
      log: 'Грамоте не учился' },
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
    if (S.place === 'ryazan.village') return `${f.first} вернулся со сходки затемно, сел, не раздеваясь. По новому закону можно выйти из общины и укрепить надел в собственность, а то и выделиться на отруб — вся земля в одном куске. Старики против: «Мир не велит». В волости раздают листки о переселении: в Сибири, говорят, земли сколько поднимешь, и казна даёт ссуду на дорогу.`;
    return `${f.first} принёс из волости листок: переселенцам за Урал — по пятнадцать десятин на душу мужского пола, проезд льготный, ссуда на обзаведение. Надел у вас подворный, свой, но ${Object.values(S.people).filter(p => p.rel === 'sibling' && p.sex === 'm' && p.alive).length >= 2 ? 'земля дробится: сыновей много, на каждого выйдет по полоске' : 'земли мало, и с каждым годом родит хуже'}.`;
  },
  choices: [
    { id: 'stay', text: S => (rusVillage(S) ? '«Тятя, тут наши могилы. Остаёмся»' : '«Батьку, тут наши могилы. Останемся»'),
      fx: S => setFlag(S, 'stayedVillage'),
      result: S => `Отец долго смотрел на вас, потом сказал: «Ну, значит, так». Через год сосед уехал за Урал, и его ${house(S, 1)} купили за бесценок.` },
    { id: 'otrub', text: '«Бери отруб — своя земля будет»', when: S => S.place === 'ryazan.village',
      roll: { p: 0.35,
        good: { fx: S => { setFlag(S, 'otrub'); S.wealth += 1; }, text: 'Отруб достался неплохой, у ручья. Соседи косятся: выделенец, мироед.' },
        bad: { fx: S => setFlag(S, 'otrub'), text: 'Землемер отрезал песок за оврагом. Община смеётся, отец пьёт.' } },
      log: 'Семья вышла на отруб (1908)' },
    { id: 'siberia', text: S => (rusVillage(S) ? '«Поедем в Сибирь»' : '«Поїдемо на Сибір»'),
      fx: S => {
        moveTo(S, 'siberia.village');
        for (const p of Object.values(S.people)) if (p.alive && ['father', 'mother', 'sibling'].includes(p.rel)) p.place = 'siberia.village';
        setFlag(S, 'resettled');
      },
      result: 'Продали двор и скотину, погрузились в переселенческий вагон: половина для людей, половина для скарба. Ехали пять недель. Участок дали в тайге, корчевать.',
      log: 'Семья переселилась в Сибирь (1908)' },
  ],
});

// ================================================================ childhood pool
EV('child.summer', {
  kind: 'pool', age: [8, 12], when: { from: 1907.0, to: 1911.5 },
  who: S => village(S),
  title: 'Лето',
  reads: ['edu'], writes: ['skills', 'flags.*', 'wealth'],
  text: S => {
    if (colonist(S)) return 'Лето — страда. Мужчины на дальних полях неделями, ночуют в балаганах. Детей тоже берут: кто гонит волов, кто вяжет снопы.';
    if (lutheran(S)) return 'Лето на хуторе: сенокос, лён, пастбище за болотом. Хозяин соседнего хутора ищет пастушка — за лето платит пять рублей и кормит.';
    if (ukrVillage(S)) return 'Лето. Парубки гонят коней в ночное, малые пасут гусей на выгоне. Пастух ищет подпаска — за лето платит три рубля и чоботы.';
    return `Лето. Ребята постарше уходят в ночное с лошадьми, ${g(S, 'мальчишки', 'девчонки')} помладше пасут гусей. Пастух ищет подпаска — за лето платит три рубля и сапоги.`;
  },
  choices: [
    { id: 'field', text: S => `Работать в поле ${elder(S, 2)}`, fx: S => addSkill(S, 'plough'),
      result: S => `К осени вы ${g(S, 'держите косу и вяжете сноп не хуже взрослого', 'жнёте серпом и вяжете сноп не хуже взрослой')}. ${Elder(S)} ничего не говорит, но за ужином кладёт вам кусок побольше.`,
      log: 'С детства в поле' },
    { id: 'kitchen', text: 'Остаться у полевой кухни, носить воду', when: colonist,
      fx: S => addSkill(S, 'household'),
      result: 'Ведро бьёт по коленям. К вечеру вы уже знаете, кому оставить густого со дна котла и кто отдаст за это свою краюху.' },
    { id: 'herd', text: S => (lutheran(S) ? 'Наняться в пастушки' : 'Наняться в подпаски'), when: S => !colonist(S),
      fx: S => { S.wealth = Math.min(4, S.wealth + 1); setFlag(S, 'earnedYoung'); },
      result: S => `Всё лето в поле с рассвета. ${lutheran(S) ? 'Хозяйка кормит хорошо, а хозяин не дерётся.' : 'Пастух учит свистеть и ругаться.'} Заработок отдали в дом.` },
    { id: 'books', text: 'Прятаться на сеновале с книжкой', req: S => literate(S) || 'вы не умеете читать',
      fx: S => setFlag(S, 'bookish'),
      result: S => `${Elder(S)} находит и порет. Вы снова прячетесь. ${childBooks(S)} — что попадётся.` },
  ],
});

EV('child.town', {
  kind: 'pool', age: [8, 12], when: { from: 1907.0, to: 1911.5 },
  who: S => town(S) && !gentry(S),
  title: 'Улица',
  reads: ['origin', 'edu'], writes: ['skills', 'flags.*', 'wealth'],
  text: S => {
    if (shtetl(S)) return jewish(S)
      ? 'Местечко: базарная площадь, синагога, лавки в одну линию. В базарный день можно заработать — поднести, покараулить подводу. Дома хотят, чтобы вы сидели над книгами.'
      : 'Местечко: базарная площадь, церковь на горе, еврейские лавки в одну линию, станция с паровозами. В базарный день можно заработать — поднести, покараулить подводу.';
    if (jewish(S)) return `${quarter(S)}: дворы-колодцы, в каждом окне мастерская, на тротуаре торгуют селёдкой и пуговицами. Мальчишки носят газеты, девчонки — заказы портных. ${Elder(S)} хочет, чтобы вы сидели над книгами.`;
    return `${quarter(S)}: двор, улица, газетчики кричат на углу. Мальчишки разносят газеты за копейку с десятка, девчонки бегают в лавку за хозяев.`;
  },
  choices: [
    { id: 'watch', text: 'Постоять у дверей мастерской, посмотреть, как работают', when: S => !literate(S),
      fx: S => addSkill(S, 'craft'),
      result: 'Сначала гнали. Потом дали подержать моток бечёвки. К вечеру для вас нашёлся и табурет у окна.' },
    { id: 'papers', text: 'Бегать на побегушках, зарабатывать',
      fx: S => { S.wealth = Math.min(4, S.wealth + 1); addSkill(S, 'street'); setFlag(S, 'earnedYoung'); },
      result: 'Вы знаете все проходные дворы, все трактиры и всех городовых в лицо. Копейки складываете в жестянку под половицей.' },
    { id: 'books', text: 'Сидеть над книгами', req: S => literate(S) || 'вы не умеете читать',
      fx: S => setFlag(S, 'bookish'),
      result: S => `${childBooks(S)}. Дома довольны. Соседские ребята зовут вас профессором — не в похвалу.` },
    { id: 'help', text: S => `Помогать отцу ${['shopkeeper', 'trader'].includes(S.origin.family) ? 'в лавке' : 'в мастерской'}`,
      when: S => hasWorkshop(S) && hasFather(S),
      fx: S => addSkill(S, ['shopkeeper', 'trader'].includes(S.origin.family) ? 'trade' : 'craft'),
      result: S => (['shopkeeper', 'trader'].includes(S.origin.family)
        ? 'Вы научились отвешивать, считать в уме и улыбаться покупателю, который не платит в долг.'
        : 'Вы научились держать инструмент и молчать, когда отец работает. Он стал брать вас к заказчикам.') },
  ],
});

EV('child.gentry', {
  kind: 'pool', age: [8, 12], when: { from: 1907.0, to: 1911.5 },
  who: S => town(S) && gentry(S),
  title: 'Детская',
  reads: ['edu'], writes: ['skills', 'flags.*'],
  text: S => `Утром ${g(S, 'гимназия или учитель', 'уроки с гувернанткой')}, днём прогулка с бонной, вечером гости. ${S.origin.estate === 'noble' ? 'Летом — имение: верховая езда, крестьянские дети за забором смотрят на вас, как на чужого.' : 'Летом — дача: лодка, крокет, книжки на веранде.'}`,
  choices: [
    { id: 'books', text: 'Сидеть в домашней библиотеке', req: S => literate(S) || 'вы ещё не читаете бегло',
      fx: S => setFlag(S, 'bookish'),
      result: 'Жюль Верн, Майн Рид, потом — тайком — Толстой без картинок. Вас застают ночью со свечой и отбирают книгу до утра.' },
    { id: 'yard', text: 'Сбегать во двор к кухаркиным детям',
      fx: S => { addSkill(S, 'street'); setFlag(S, 'mixedWithCommoners'); },
      result: 'Во дворе вас учат играть в бабки, ругаться и не жаловаться. Дома вас за это ставят в угол. Вы бегаете снова.' },
    { id: 'music', text: 'Учиться музыке, как велят',
      fx: S => addSkill(S, 'music'),
      result: 'Гаммы по часу в день, учительница-немка с камертоном. К двенадцати вы играете Шопена гостям — и ненавидите гостей.' },
  ],
});

EV('child.fire', {
  kind: 'pool', age: [8, 14], when: { from: 1907.0, to: 1914.0 },
  who: S => village(S) && !colonist(S) && S.place !== 'livonia.village',
  title: 'Пожар',
  reads: ['wealth'], writes: ['wealth', 'flags.*', 'faith', 'health'],
  text: S => `Ночью ударил набат. Горит ${house(S)} на краю, ветер на вас. Солома на крышах сухая — к утру может выгореть полсела.`,
  choices: [
    { id: 'icons', text: S => `Выносить ${holyThings(S)} и сундук`, fx: S => { S.faith = Math.min(3, S.faith + 1); },
      roll: { p: 0.4, good: { text: S => `Ветер переменился. Ваша ${house(S) === 'дом' ? 'усадьба' : house(S)} уцелела.` },
        bad: { fx: S => { S.wealth = Math.max(0, S.wealth - 1); }, text: S => `Всё сгорело. Вынесли ${holyThings(S)} — больше ничего.` } } },
    { id: 'cattle', text: 'Выгонять скотину из хлева',
      roll: { p: 0.4, good: { fx: S => setFlag(S, 'brave'), text: 'Корову и лошадь вывели. Двор сгорел, но с коровой не пропадёшь.' },
        bad: { fx: S => { S.health = Math.max(1, S.health - 1); S.wealth = Math.max(0, S.wealth - 1); }, text: 'Обожгли руки, лошадь сгорела. Двор тоже.' } } },
    { id: 'bucket', text: 'Таскать воду со всеми', fx: S => setFlag(S, 'brave'),
      result: 'До рассвета в цепочке с вёдрами. Отстояли полсела. Старики потом вас запомнили.' },
  ],
});

EV('child.comet', {
  kind: 'pool', when: { from: 1910.3, to: 1910.6 },
  title: 'Звезда с хвостом',
  reads: [], writes: ['faith', 'flags.*'],
  text: S => (literate(S) && S.edu !== 'heder'
    ? `В газете пишут: комета Галлея, Земля пройдёт сквозь её хвост, и ничего не будет. А ${women(S)} у колодца говорят — будет, и скоро.`
    : `По ночам на небе стоит звезда с хвостом. Старухи шепчут: к войне, к мору, к концу света.`),
  choices: [
    { id: 'pray', text: 'Молиться вместе со всеми', fx: S => { S.faith = Math.min(3, S.faith + 1); },
      result: S => `${templeIn(S)[0].toUpperCase() + templeIn(S).slice(1)} в тот вечер не протолкнуться. Комета ушла, конец света не наступил. ${cleric(S)[0].toUpperCase() + cleric(S).slice(1)} сказал: отмолили.` },
    { id: 'laugh', text: 'Смеяться над старухами', fx: S => { S.faith = Math.max(0, S.faith - 1); setFlag(S, 'freethinker'); },
      result: 'Получили подзатыльник. Конец света не наступил, и вы оказались правы — но сказать об этом некому.' },
    { id: 'watch', text: 'Сидеть ночью на крыше и смотреть', fx: S => setFlag(S, 'dreamer'),
      result: 'Хвост тянется через полнеба, бледный, как молоко в воде. Вы потом всю жизнь будете помнить эту ночь — и что вам было не страшно.' },
  ],
});

// ================================================================ family pool
EV('family.america', {
  kind: 'pool', when: { from: 1907.0, to: 1914.4 }, age: [9, 16],
  needs: [{ as: 'brother', rel: 'sibling', pick: (S, p) => p.sex === 'm' && personAge(S, p) >= 18 && p.place === S.place }],
  // Russians emigrated far less; their story is Siberia and Moscow
  who: S => eth(S) !== 'russian' && hasMother(S),
  title: 'Америка',
  reads: ['people.*'], writes: ['people.*', 'wealth', 'flags.*'],
  text: (S, B) => {
    const b = person(S, B, 'brother');
    // the usual way out: Libau for the Baltic, Hamburg and Bremen for the rest (CONTENT.md §4.2)
    const port = eth(S) === 'latvian' ? 'из Либавы' : jewish(S) ? 'через Гамбург' : 'через Бремен';
    return `${b.first} показывает письмо от земляка из Америки: работа на заводе, доллар двадцать в день, мясо каждый день. Билет ${port} — сто двадцать рублей. Мать плачет на кухне${hasFather(S) ? ', отец молчит' : ''}. ${b.first} говорит, что всё равно поедет.`;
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
  who: hasFather,
  title: 'Сватовство',
  reads: ['people.*'], writes: ['people.*', 'flags.*'],
  text: (S, B) => {
    const s = person(S, B, 'sister');
    const who = jewish(S) ? 'Шадхен привёл жениха' : 'Пришли сваты';
    const groom = gentry(S) ? 'вдовец, статский советник, сорок пять лет, с имением в Тверской губернии'
      : `вдовец из соседнего ${village(S) ? 'села' : 'квартала'}, сорок лет, ${village(S) ? 'двор крепкий' : 'своя лавка'}`;
    return `${who}. Сестра ${s.first} — невеста, жених — ${groom}, трое детей от покойницы. Отец доволен. Ночью ${s.first} плачет ${village(S) ? 'в сенях' : 'на лестнице'} и просит вас: «Скажи им».`;
  },
  choices: [
    { id: 'speak', text: 'Заступиться за сестру перед отцом',
      roll: { p: 0.6,
        good: { fx: (S, B) => { S.people[B.sister].flags.match = true; S.people[B.sister].attitude = 2; setFlag(S, 'defiedFather'); }, text: 'Отец рявкнул, но жениху отказал. Сестра вам этого не забудет.' },
        bad: { fx: (S, B) => { const s = S.people[B.sister]; s.flags.married = true; s.flags.match = true; s.attitude = 1; setFlag(S, 'defiedFather'); }, text: 'Отец выставил вас за дверь. Свадьбу сыграли осенью.' } } },
    { id: 'silent', text: 'Промолчать: не детское дело',
      fx: (S, B) => { const s = S.people[B.sister]; s.flags.married = true; s.flags.match = true; s.attitude = Math.max(-2, s.attitude - 1); },
      result: 'Свадьбу сыграли осенью. Сестра на вас не смотрит.' },
  ],
});

// ================================================================ the path at thirteen
const servantCity = S => SERVICE_CITY[region(S)];
// where a village lad goes for wages: Ryazan has its own «в мальчики» to Moscow
const WAGE_CITY = { poltava: 'kiev.shtetl', lutsk: 'lutsk.town', livonia: 'riga.city', volga: null, siberia: null, ryazan: null };
const wageCity = S => (village(S) && male(S) ? WAGE_CITY[region(S)] : null);
const WAGE_WORDS = { 'kiev.shtetl': 'в Фастов, в железнодорожные мастерские', 'lutsk.town': 'в Луцк, на мельницу', 'riga.city': 'в Ригу, на завод' };

EV('youth.path', {
  kind: 'key', when: { from: 1911.5, to: 1912.4 }, age: [13, 14],
  title: 'Куда дальше',
  reads: ['edu', 'origin', 'flags.*'], writes: ['place', 'edu', 'skills', 'flags.*', 'wealth', 'faith'],
  text: S => {
    if (has(S, 'gymnasiast')) return `Вам тринадцать, вы в четвёртом классе гимназии. Латынь, алгебра, словесность. ${Elder(S)} считает плату за учение и вслух прикидывает, не забрать ли вас к делу.`;
    if (has(S, 'cadet')) return 'Корпус: подъём в шесть, строй, фехтование, тактика. Из старшего класса двое ушли в юнкерское, один застрелился. Вы привыкли.';
    if (S.edu === 'institute') return 'Институт: пелерины, реверансы, французский с утра до вечера. Через три года выпуск — замуж или в гувернантки.';
    if (S.edu === 'seminary' || S.edu === 'diocesan') return `Духовное училище позади. ${g(S, 'Дальше — семинария, и путь известен: попадья, приход, борода. Или нет.', 'Дальше — учительница в церковной школе или замуж за семинариста.')}`;
    if (jewish(S)) return male(S)
      ? `Вам тринадцать, бар-мицва позади: вы теперь взрослый по закону. ${S.edu === 'heder' ? 'Меламед говорит, что у вас голова для ешивы.' : ''} ${Elder(S)} говорит, что голова головой, а кормить семью кто-то должен. Об Америке говорят шёпотом.`
      : 'Вам тринадцать. Свахи уже приглядываются к вам на улице, а пока надо приносить в дом хоть что-то.';
    if (colonist(S)) return `Вам тринадцать. ${lutheran(S) ? 'Конфирмация в кирхе' : 'Первое причастие в костёле'}, новый сюртук. ${Elder(S)} хочет, чтобы вы остались на земле. ${lutheran(S) ? 'Пастор' : 'Патер'} говорит, что из вас вышел бы учитель — в Екатериненштадте есть центральное училище.`;
    if (village(S)) {
      if (S.place === 'ryazan.village') return `Вам тринадцать. В вашем селе ${g(S, 'парни', 'девки')} не засиживаются: ${g(S, 'одних отцы везут в Москву «в мальчики» к лавочникам, других отдают в ученье к кузнецу', 'одних отдают в люди, в прислуги к городским, другие сидят за прялкой до свадьбы')}. Решать надо до весны.`;
      return `Вам тринадцать. ${g(S, `${Elder(S)} говорит: пора работать по-взрослому.`, 'Пора думать о приданом.')}${wageCity(S) ? ' Парни постарше уходят на заработки и возвращаются с живыми деньгами.' : ''}`;
    }
    if (gentry(S)) return `Вам тринадцать. В гимназию вы не попали; ${Elder(S)} нанимает репетитора и говорит о реальном или коммерческом училище — там латыни нет, зато есть бухгалтерия.`;
    return `Вам тринадцать. ${literate(S) ? 'Начальное училище позади.' : 'Считать мелочь вы уже умеете, а читать так и не научились.'} ${Elder(S)} говорит: хватит штаны просиживать, пора кормиться самому.`;
  },
  choices: [
    { id: 'lessons', text: S => gentry(S) ? 'Заниматься счетоводством с домашним учителем' : 'Носить заказы из лавки, выучиться считать на костяшках',
      when: S => town(S) || gentry(S),
      fx: S => { addSkill(S, 'accounts'); },
      result: 'Положили перед вами счёты. К концу лета вы могли без ошибки свести дневную выручку. За недостачу, впрочем, по-прежнему отвечал старший.' },
    { id: 'music', text: 'Уговорить родных оставить вас дома, брать уроки музыки', when: S => gentry(S),
      fx: S => { addSkill(S, 'music'); S.edu = S.edu === 'none' ? 'primary' : S.edu; },
      result: 'В доме появился старенький инструмент. За стеной стучат в такт гаммам. Через год вам уже платят за первые уроки.' },
    { id: 'mend', text: 'Научиться кроить и чинить одежду у соседки', when: S => female(S) && village(S) && !gentry(S),
      fx: S => addSkill(S, 'sewing'),
      result: 'Распороли старую рубаху по швам, разложили на столе. Новую сшили к воскресенью. Соседка привела первую заказчицу.' },
    { id: 'land', text: S => `Остаться на земле, ${elder(S, 2)}`, when: S => village(S) && male(S),
      fx: S => { addSkill(S, 'plough'); setFlag(S, 'farmer'); },
      result: S => `Пахать, сеять, косить, молотить. Через два года вы работаете за взрослого, и ${elder(S)} советуется с вами, что сеять на дальнем клине.`,
      log: 'Остался на земле' },
    { id: 'wages', text: S => `На заработки — ${WAGE_WORDS[wageCity(S)]}`, when: S => !!wageCity(S),
      fx: S => { moveTo(S, wageCity(S)); addSkill(S, 'factory'); setFlag(S, 'factory'); S.wealth = Math.min(4, S.wealth + 1); },
      result: 'Артель земляков, нары в бараке, двенадцать часов работы. Половину заработка вы отсылаете домой, половину проедаете.',
      log: 'В 13 лет ушёл на заработки в город' },
    { id: 'otkhod', text: 'В Москву, «мальчиком» в лавку', when: S => S.place === 'ryazan.village' && male(S),
      fx: S => { moveTo(S, 'moscow.city'); addSkill(S, 'trade'); setFlag(S, 'otkhod'); },
      result: 'Дядя-земляк свёз вас в Зарядье, к купцу-галантерейщику. Спать под прилавком, вставать в пять, хозяин бьёт по уху за каждую разбитую лампу.',
      log: 'В 13 лет уехал в Москву «в мальчики»' },
    { id: 'craft', text: S => `В ученье к ${village(S) ? 'кузнецу' : 'мастеру'}`, when: S => male(S) && S.origin.estate !== 'noble' && !has(S, 'cadet'),
      fx: S => { addSkill(S, 'craft'); setFlag(S, 'apprentice'); },
      result: 'Пять лет ученья без жалованья: мести, раздувать горн, бегать за водкой мастеру. Потом — подмастерье.',
      log: 'Отдан в ученье к мастеру' },
    { id: 'factory', text: 'На фабрику', when: S => town(S) && !shtetl(S) && !['noble', 'merchant'].includes(S.origin.estate) && !has(S, 'cadet') && S.edu !== 'institute',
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
      fx: S => setFlag(S, 'seminarian'),
      result: 'Семинария в губернском городе: богословие, греческий, а по ночам — Писарев и Чернышевский под подушкой. Половина курса не собирается в попы.',
      log: 'Поступил в семинарию' },
    { id: 'yeshiva', text: 'В ешиву', when: S => jewish(S) && male(S) && S.edu === 'heder',
      fx: S => { S.edu = 'yeshiva'; setFlag(S, 'yeshiva'); S.faith = Math.min(3, S.faith + 1); },
      result: 'Ешива в соседнем городе. Еда — по «дням»: в понедельник кормит одна семья, во вторник другая. Спите на скамье в бет-мидраше.',
      log: 'Учился в ешиве' },
    { id: 'trade', text: 'Пойти в семейную торговлю', when: S => ['shopkeeper', 'trader'].includes(S.origin.family),
      fx: S => { addSkill(S, 'trade'); setFlag(S, 'familyTrade'); },
      result: S => `Счёты, накладные, поставщики. ${hasFather(S) ? 'Отец впервые берёт вас на ярмарку и знакомит с людьми: «Мой наследник».' : 'Дядя, который теперь ведёт дела семьи, впервые берёт вас на ярмарку.'}`,
      log: 'Пошёл в семейную торговлю' },
    { id: 'gymn', text: 'Учиться дальше в гимназии', when: S => has(S, 'gymnasiast'),
      req: S => S.wealth >= 1 || 'платить за учение больше нечем',
      fx: S => { S.wealth -= 1; setFlag(S, 'gymnasiumDone'); },
      result: 'Дома продали что-то, о чём вы так и не узнали, и заплатили за следующий год. Вы обещали себе, что не пожалеют.',
      log: 'Окончил гимназию' },
    { id: 'military', text: 'Дальше по военной линии', when: S => has(S, 'cadet'),
      fx: S => setFlag(S, 'officerPath'),
      result: 'Старшие классы корпуса, потом юнкерское. Вы уже различаете полки по выпушкам и знаете, в какой хотите.',
      log: 'Готовился в офицеры' },
    { id: 'zentral', text: 'В центральное училище в Екатериненштадте', when: S => colonist(S) && male(S),
      roll: { p: 0.5,
        good: { fx: S => { S.edu = 'primary'; setFlag(S, 'zentralschule'); addSkill(S, 'russian'); }, text: 'Приняли. Русский язык, арифметика, история — по-русски. Через три года можно в учителя.' },
        bad: { fx: S => { addSkill(S, 'plough'); setFlag(S, 'farmer'); }, text: 'Не взяли: мест мало. Осталась земля.' } } },
    { id: 'home', text: S => `${hasMother(S) ? 'Помогать матери' : 'Вести дом за хозяйку'}: ${village(S) ? 'прясть, нянчить младших' : 'хозяйство, шитьё на заказ'}`, when: S => female(S) && S.edu !== 'institute',
      fx: S => { addSkill(S, 'household'); setFlag(S, 'homeGirl'); },
      result: S => (village(S)
        ? 'Зимой прялка, летом поле, круглый год младшие. Понемногу собирается приданое в сундук.'
        : 'Шитьё, стирка, младшие. Деньги за заказы откладываются — на приданое.'),
      log: 'Осталась при матери' },
    { id: 'servant', text: 'В люди: в прислуги в город', when: S => female(S) && !!servantCity(S) && !['noble', 'merchant', 'clergy'].includes(S.origin.estate) && !jewish(S),
      fx: S => { const c = servantCity(S); if (c !== S.place) moveTo(S, c); addSkill(S, 'household'); setFlag(S, 'servant'); S.wealth = Math.min(4, S.wealth + 1); },
      result: 'Кухарка за всё у чиновничьей семьи: шесть рублей в месяц, угол за плитой, один выходной в две недели.',
      log: 'С 13 лет в прислугах' },
    { id: 'sewing', text: 'В швейную мастерскую', when: S => female(S) && town(S) && S.edu !== 'institute',
      fx: S => { addSkill(S, 'sewing'); setFlag(S, 'seamstress'); },
      result: 'Ученица у портнихи: год бесплатно, потом по рублю в неделю. Пальцы исколоты, зато вы видите, как одеваются дамы.',
      log: 'Ученица в швейной мастерской' },
    { id: 'graduate', text: 'Доучиться и выйти в свет', when: S => S.edu === 'institute',
      fx: S => setFlag(S, 'instituteDone'),
      result: 'Выпускной бал, шифр за отличие получила другая. Дома уже составляют список женихов.',
      log: 'Окончила институт' },
  ],
});

// ================================================================ youth pool, by path
EV('youth.master', {
  kind: 'pool', age: [13, 17], when: { from: 1911.6, to: 1916.0 },
  who: S => (has(S, 'otkhod') || has(S, 'apprentice')) && !has(S, 'ranAway'),
  title: 'Хозяин',
  reads: ['flags.*'], writes: ['flags.*', 'place', 'skills', 'health'],
  text: S => `${has(S, 'otkhod') ? 'Хозяин' : 'Мастер'} опять отходил вас ремнём — за чужую вину. Старший ${has(S, 'otkhod') ? 'приказчик' : 'подмастерье'} смеётся: «Терпи, сам хозяином будешь».`,
  choices: [
    { id: 'endure', text: 'Терпеть: выучиться и выйти в люди',
      fx: S => { addSkill(S, has(S, 'otkhod') ? 'accounts' : 'master'); setFlag(S, 'endured'); },
      result: S => (has(S, 'otkhod')
        ? 'Через год вас поставили за прилавок, через два — доверили кассу. Хозяин бить перестал: приказчика не бьют.'
        : 'Через два года мастер доверил вам заказ целиком. Заказчик похвалил. Мастер — нет, но и не бил больше.') },
    { id: 'run', text: 'Сбежать домой',
      fx: S => { if (S.place !== S.origin.place) moveTo(S, S.origin.place); setFlag(S, 'ranAway'); },
      result: S => `${S.origin.place === S.place ? 'Ушли домой.' : 'Шли пешком четыре дня.'} Дома встретили молча, потом всё-таки накормили.` },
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
  text: 'После расстрела на Лене завод стал. У ворот токарь читает листок: «Товарищи! Так было — так не будет!» Мастер переписывает тех, кто не вышел к станкам.',
  choices: [
    { id: 'join', text: 'Выйти со всеми',
      fx: S => { const p = addPerson(S, 'friend', 'm', 1888, { stranger: true }); p.place = S.place; p.attitude = 2; learns(S, p.id, 'striker'); p.flags.agitator = true; setFlag(S, 'striker'); },
      roll: { p: 0.2,
        good: { text: 'Через неделю дали прибавку — полкопейки в час. Токарь хлопнул по плечу: «Наш человек».' },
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
  text: S => {
    const mate = `Однокашник ${has(S, 'seminarian') ? 'по семинарии' : 'по классу'} зовёт на квартиру к студенту`;
    if (jewish(S)) return `${mate}: читают на идише бундовские листки, спорят, что лучше — Бунд или Палестина. Инспектор говорил, что за такое — волчий билет.`;
    if (eth(S) === 'polish') return `${mate}: читают «Роботника», спорят о независимой Польше, поют «Варшавянку» по-польски. Инспектор говорил, что за такое — волчий билет.`;
    if (colonist(S)) return `Учитель-латинист из Саратова собирает старших у себя: читают Шиллера и газеты, спорят, отберут ли у колонистов землю, если начнётся война с Германией. ${lutheran(S) ? 'Пастор' : 'Патер'} называет это вольнодумством.`;
    if (eth(S) === 'latvian') return `${mate}: читают Райниса, спорят о пятом годе и баронах, поют запрещённые песни. Инспектор говорил, что за такое — волчий билет.`;
    return `${mate}: читают Плеханова, спорят о народе, поют «Дубинушку». Инспектор говорил, что за такое — волчий билет.`;
  },
  choices: [
    { id: 'go', text: 'Ходить в кружок',
      fx: S => { const p = addPerson(S, 'friend', 'm', 1896, { stranger: true }); p.place = S.place; p.attitude = 1; learns(S, p.id, 'circle'); setFlag(S, 'circle'); S.faith = Math.max(0, S.faith - 1); },
      result: 'Накурено, тесно, спорят до хрипоты. Вам дают книжку на три дня. Вы читаете за ночь и приходите в следующий раз раньше всех.',
      log: 'Ходил в нелегальный кружок' },
    { id: 'read', text: 'Брать книжки, но не ходить', fx: S => setFlag(S, 'readsIllegal'),
      result: 'Брошюры в обёртке от учебника. Вы читаете, прячете под матрас и никому не говорите, что думаете.' },
    { id: 'inform', text: S => (colonist(S) ? `Сказать ${lutheran(S) ? 'пастору' : 'патеру'}` : 'Сказать инспектору'), fx: S => setFlag(S, 'informer'),
      result: S => (colonist(S) ? `${lutheran(S) ? 'Пастор' : 'Патер'} поблагодарил. Учителя через месяц перевели в другую колонию. Он так и не узнал, кто.` : 'Инспектор поблагодарил. Однокашника исключили. Он так и не узнал, кто.') },
  ],
});

EV('youth.yeshiva', {
  kind: 'pool', when: { from: 1912.0, to: 1915.0 }, age: [14, 17],
  who: S => has(S, 'yeshiva'),
  title: 'Ешива',
  reads: ['flags.*'], writes: ['flags.*', 'faith', 'skills'],
  text: 'В ешиве по ночам кто-то читает под Талмудом русскую книжку — Толстого, Писарева, а то и «Капитал». Если машгиах найдёт — выгонят.',
  choices: [
    { id: 'read', text: 'Читать тайком', fx: S => { S.faith = Math.max(0, S.faith - 1); setFlag(S, 'haskala'); addSkill(S, 'russian'); },
      result: 'Русская грамматика, потом Тургенев, потом брошюры без обложки. Вы начинаете думать по-русски и пугаетесь этого.' },
    { id: 'torah', text: 'Держаться Торы', fx: S => { S.faith = Math.min(3, S.faith + 1); },
      result: S => `Ребе говорит, что у вас светлая голова. Через несколько лет вы сможете сами учить. ${hasFather(S) ? 'Отец, когда слышит это, плачет.' : 'Дома, когда слышат это, плачут.'}` },
  ],
});

EV('youth.vechorki', {
  kind: 'pool', when: { from: 1912.0, to: 1915.0 }, age: [14, 17],
  who: S => village(S) && !jewish(S) && !Object.values(S.people).some(p => p.rel === 'beloved' || p.rel === 'spouse'),
  title: S => (colonist(S) || lutheran(S) ? 'Танцы' : ukrVillage(S) ? 'Вечорницы' : 'Посиделки'),
  reads: ['people.*'], writes: ['people.*', 'flags.*'],
  text: S => {
    if (colonist(S)) return `В воскресенье после ${lutheran(S) ? 'кирхи' : 'мессы'} молодёжь собирается у мельницы. Гармонь, вальс, строгие взгляды матерей. ${g(S, 'Одна девушка смотрит на вас дольше других.', 'Один парень приглашает вас третий танец подряд.')}`;
    if (lutheran(S)) return `У реки костры, венки из дубовых листьев, песни до утра. ${g(S, 'Девушка с соседнего хутора надела вам венок.', 'Парень с соседнего хутора прыгает через костёр и смотрит на вас.')}`;
    return `По вечерам девчата с прялками собираются в ${house(S, 2)} у вдовы. Парни приходят с гармонью. ${g(S, 'Одна смотрит на вас дольше других.', 'Один парень провожает вас уже третий вечер.')}`;
  },
  choices: [
    { id: 'yes', text: S => g(S, 'Проводить её до дома', 'Позволить ему проводить'),
      fx: S => { const b = addPerson(S, 'beloved', S.origin.sex === 'f' ? 'm' : 'f', S.birth + (female(S) ? -2 : 1), { stranger: true }); b.place = S.place; b.attitude = 2; setFlag(S, 'sweetheart'); },
      result: S => {
        const b = Object.values(S.people).find(p => p.rel === 'beloved');
        return `${g(S, 'Её', 'Его')} зовут ${b.first}. Шли самой длинной дорогой, молчали. На следующий вечер — опять.`;
      },
      log: 'Первая любовь' },
    { id: 'no', text: 'Сидеть в стороне', fx: S => setFlag(S, 'shy'),
      result: 'Вы ушли раньше всех. Дома долго не спали и не понимали, почему злитесь.' },
  ],
});

// ================================================================ war, 1914
function warText(S) {
  const going = mobilize(S, true).filter(p => p.place === S.place);
  const who = going.length
    ? `Уходят: ${going.map(p => `${({ father: 'отец', spouse: 'муж' })[p.rel] || (p.sex === 'f' ? 'сестра' : 'брат')} ${p.first}`).join(', ')}.`
    : 'Из вашей семьи пока никого не берут.';
  if (colonist(S)) return `Объявлена мобилизация. В колонию приехал волостной писарь со списками. Мужчины уходят воевать с Германией, откуда сто пятьдесят лет назад пришли их прадеды. ${who} В Саратове закрыли немецкую газету.`;
  if (eth(S) === 'german') return `Объявлена мобилизация. ${who} На улице вам вслед крикнули «немчура». В газетах пишут о «немецком засилье», немецкие вывески велят снимать.`;
  if (jewish(S)) return `Объявлена мобилизация. ${who} Раввин в синагоге читает молитву за победу русского оружия. Старики вспоминают, как было в японскую: евреев гнали на передовую, а потом их же винили в поражении.`;
  if (eth(S) === 'czech') return `Объявлена мобилизация. ${who} Чехи Волыни собирают добровольцев в Чешскую дружину: воевать с Австрией за свободную Чехию.`;
  if (catholic(S)) return `Объявлена мобилизация. ${who} Великий князь Николай Николаевич обещает полякам объединение «под скипетром русского царя». Одни верят, другие помнят, что обещали в шестьдесят третьем.`;
  if (lutheran(S)) return `Объявлена мобилизация. ${who} Латыши идут охотно: воевать с немцами — это воевать со своими баронами. Пастор в кирхе молится за государя на двух языках.`;
  if (village(S)) return `Объявлена мобилизация. Звонят колокола, у волостного правления толпа, ${women(S)} голосят. ${who}`;
  return `Объявлена мобилизация. На площади молебен, толпа поёт «Боже, царя храни», громят немецкие магазины. ${who}`;
}

EV('war.1914', {
  kind: 'key', when: { from: 1914.55, to: 1914.75 },
  who: S => region(S) !== 'abroad',
  title: 'Война',
  reads: ['people.*'], writes: ['people.*', 'service', 'place', 'flags.*', 'skills', 'faith'],
  text: warText,
  choices: [
    { id: 'volunteer', text: 'Проситься добровольцем на фронт', when: S => male(S),
      roll: { p: 0.5,
        good: { fx: S => { mobilize(S); S.service.push({ army: 'RIA', from: S.t, to: null }); moveTo(S, 'front.ww1'); setFlag(S, 'volunteer'); },
          text: 'Писарь посмотрел, хмыкнул и записал «охотником». Через месяц — маршевая рота.' },
        bad: { fx: S => { mobilize(S); setFlag(S, 'refusedVolunteer'); }, text: '«Мал ещё. Подрасти — успеешь». Война, говорят, к зиме кончится.' } },
      log: 'Ушёл добровольцем в 1914' },
    { id: 'head', text: S => (village(S) ? (hasFather(S) && !mobilize(S, true).some(p => p.rel === 'father') ? 'Взять на себя дальнее поле' : 'Остаться за хозяина в доме') : 'Пойти работать вместо ушедших'), when: S => male(S),
      fx: S => { mobilize(S); setFlag(S, 'headOfHouse'); addSkill(S, village(S) ? 'plough' : 'factory'); },
      result: S => (village(S)
        ? 'Вам шестнадцать, и вы теперь пашете за двоих. Соседские вдовы просят помочь — вы помогаете.'
        : 'На заводе берут всех: военные заказы, сверхурочные. Платят больше, чем платили до войны, но хлеб дорожает быстрее.') },
    { id: 'nurse', text: 'Записаться на курсы сестёр милосердия', when: S => female(S),
      req: S => literate(S) || 'на курсы берут только грамотных',
      roll: { p: 0.5,
        good: { fx: S => { mobilize(S); setFlag(S, 'nurse'); addSkill(S, 'medicine'); }, text: 'Взяли — в госпиталь при Красном Кресте, санитаркой, а там видно будет.' },
        bad: { fx: S => mobilize(S), text: 'Сказали — мала ещё, приходите через год.' } },
      log: 'Пошла в сёстры милосердия' },
    { id: 'laundry', text: 'Собирать и чинить бельё для госпиталя', when: female,
      fx: S => { mobilize(S); addSkill(S, 'sewing'); },
      result: 'В углу растёт гора подшитых простынь. К первой партии прикололи бумажку с адресом для ответа.' },
    { id: 'pray', text: S => (jewish(S) ? 'Ждать и читать псалмы' : 'Ждать и молиться'), fx: S => { mobilize(S); S.faith = Math.min(3, S.faith + 1); },
      result: S => `Каждый вечер — ${templeIn(S)}. Списков убитых в газетах всё больше, их читают вслух у ${temple(S) === 'синагога' ? 'синагоги' : 'ворот'}.` },
    { id: 'quiet', text: 'Не говорить больше по-немецки на людях', when: S => eth(S) === 'german' && !colonist(S),
      fx: S => { mobilize(S); setFlag(S, 'hidesGerman'); },
      result: 'Дома — по-немецки, на улице — только по-русски. Вывеску над мастерской сменили на русскую. Соседка всё равно перестала здороваться.' },
    { id: 'colony', text: 'Работать за ушедших, как все в колонии', when: S => colonist(S),
      fx: S => { mobilize(S); setFlag(S, 'headOfHouse'); addSkill(S, 'plough'); },
      result: 'Мужиков в колонии почти не осталось. Пашут подростки и женщины. Староста говорит, что к весне пригонят пленных австрийцев — те хоть по-немецки понимают.' },
  ],
});

// Men of the family called up in July 1914: brothers and husband 21–39, father if not
// over 43. With dryRun the list is returned without changing anything (for the text).
function mobilize(S, dryRun = false) {
  const going = Object.values(S.people).filter(p => p.alive && p.sex === 'm' && !['abroad.usa', 'front.ww1'].includes(p.place) &&
    ((['sibling', 'spouse'].includes(p.rel) && personAge(S, p) >= 21 && personAge(S, p) <= 39) || (p.rel === 'father' && personAge(S, p) <= 43)));
  if (!dryRun) for (const p of going) { p.flags.home = p.place; p.place = 'front.ww1'; p.flags.atWar = true; }
  return going;
}

// ================================================================ 1915: the great retreat
const volhynianGerman = S => eth(S) === 'german' && S.place === 'lutsk.village';

EV('evac.1915', {
  kind: 'key', when: { from: 1915.45, to: 1915.65 },
  // Lodz is not here: the Germans took it in December 1914 (CONTENT.md §4.4)
  where: ['warsaw.city', 'lutsk.village', 'lutsk.town', 'riga.city'],
  title: 'Беженство',
  reads: ['origin', 'people.*'], writes: ['place', 'people.*', 'flags.*', 'wealth'],
  text: S => {
    if (volhynianGerman(S)) return 'Приказ: немцев-колонистов Волынской губернии выселить вглубь России в двухнедельный срок. Землю — продать или бросить. Урядник ходит по дворам со списком.';
    if (region(S) === 'riga') return 'Немцы под Митавой. Из Риги вывозят заводы — станки грузят в вагоны вместе с рабочими, в Москву, в Харьков. Город пустеет.';
    if (jewish(S)) return 'Фронт рядом. Отступающие войска жгут хлеб на корню, угоняют скот. Евреев из прифронтовой полосы выселяют без разбора — «как неблагонадёжный элемент». Казаки уже прошли по соседним улицам.';
    return 'Фронт рядом. Отступающие войска жгут хлеб на корню, угоняют скот. Велено уходить на восток, всем, кто может. Говорят, немцы в деревнях не трогают тех, кто остался.';
  },
  choices: [
    { id: 'leave', text: S => (volhynianGerman(S) ? 'Ехать со всеми, куда пошлют' : 'Уходить на восток'),
      fx: S => {
        for (const p of Object.values(S.people)) {
          if (p.alive && p.place===S.place && !p.flags.atWar &&
              ['father','mother','sibling','spouse','child'].includes(p.rel)) p.place='moscow.city';
        }
        moveTo(S, 'moscow.city');
        setFlag(S, 'refugee'); S.wealth = Math.max(0, S.wealth - 1);
      },
      result: 'Теплушка, сорок человек, неделя пути. В Москве — барак для беженцев, комитет даёт по пятнадцать копеек на душу.',
      log: 'Беженство 1915 года' },
    { id: 'stay', text: S => (volhynianGerman(S) ? 'Спрятаться у соседей-чехов' : 'Остаться: будь что будет'),
      roll: { p: S => (volhynianGerman(S) ? 0.6 : 0),
        good: { fx: S => setFlag(S, 'stayedUnderOccupation'), text: S => (volhynianGerman(S) ? 'Пересидели в погребе. Урядник не нашёл, а потом стало не до вас.' : region(S)==='riga' ? 'Грузовые составы ушли. Заводской двор пуст, на полу цеха видны следы от станков. Фронт остановился за городом.' : `Остались. Через месяц в ${village(S) ? 'селе' : 'городе'} другие солдаты, другие приказы, другие деньги.`) },
        bad: { fx: S => { moveTo(S, 'moscow.city'); setFlag(S, 'refugee'); setFlag(S, 'deported1915'); S.wealth = 0; },
          text: 'Нашли. Выслали под конвоем, без вещей.' } } },
  ],
});

// ================================================================ front, 1914–1917
EV('front.retreat', {
  kind: 'key', when: { from: 1915.3, to: 1915.7 }, where: ['front.ww1'],
  title: 'Отступление',
  reads: ['service'], writes: ['place', 'service', 'flags.*', 'record'],
  text: 'Нет снарядов. Германская артиллерия бьёт по окопам, а наши отвечают одним выстрелом на десять. Полк отходит с весны: Галиция, Польша, Волынь. Из роты осталась треть.',
  choices: [
    { id: 'hold', text: 'Отступать с полком', fx: S => setFlag(S, 'veteran'),
      result: 'Четыре месяца пешком на восток. Жгли за собой деревни, гнали беженцев, хоронили своих в придорожных канавах. К осени фронт встал, и вы остались живы.',
      log: 'Великое отступление 1915' },
    { id: 'desert', text: 'Уйти ночью в лес, пробираться домой',
      roll: { p: 0.45,
        good: { fx: S => { S.service.at(-1).to = S.t; moveTo(S, homePlace(S)); setFlag(S, 'deserter'); },
          text: 'Шли ночами, днём спали в стогах. Дошли.' },
        bad: { fx: S => { S.record.push({ t: S.t, article: 'дезертирство', term: 0 }); setFlag(S, 'caughtDeserter'); },
          text: 'Поймал разъезд. Военно-полевой суд заменил расстрел штрафной ротой — людей не хватало.' } } },
  ],
});

EV('front.letter', {
  kind: 'pool', where: ['front.ww1'], once: true, weight: 2,
  needs: ['mother'],
  who: S => !S.done['front.letter'],
  title: 'Письмо домой',
  reads: ['people.*'], writes: ['people.*', 'flags.*'],
  text: (S, B) => `Затишье. Ротный писарь собирает письма — завтра уходит почта. Мать, ${person(S, B, 'mother').first}, с весны не знает, живы ли вы.`,
  choices: [
    { id: 'write', text: 'Написать самому', req: S => literate(S) || 'вы не умеете писать',
      fx: (S, B) => { S.people[B.mother].attitude = 2; },
      result: '«Жив, здоров, кормят хорошо». Про вшей, про Гнилую Липу, про Петьку из вашего взвода, которого больше нет, — не пишете.' },
    { id: 'ask', text: 'Попросить писаря, за махорку',
      fx: (S, B) => { S.people[B.mother].attitude = Math.min(2, S.people[B.mother].attitude + 1); setFlag(S, 'dictatedLetters'); },
      result: 'Писарь пишет быстро, своими словами: «Во первых строках моего письма…» Вы отдаёте махорку и ждёте, пока просохнут чернила.' },
    { id: 'skip', text: 'Не писать — сглазишь', fx: S => setFlag(S, 'silentSoldier'),
      result: 'Почта ушла без вашего письма. Дома ещё полгода будут ждать.' },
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
        : `Три недели на крыше вагона. ${['orthodox', 'oldbeliever', 'catholic'].includes(S.origin.confession) ? 'У калитки остановились, не решаясь постучать.' : 'Когда вы вошли, не сразу нашлись слова.'}`),
      log: 'Демобилизовался в конце 1917' },
    { id: 'city', text: 'Остаться в Москве: дома делать нечего',
      fx: S => { S.service.at(-1).to = S.t; moveTo(S, 'moscow.city'); setFlag(S, 'demobilized'); },
      result: 'Москва голодная и весёлая: на площадях митинги, в особняках — комитеты, на Хитровке продают солдатские шинели. Работы нет, но и уезжать некуда.',
      log: 'После фронта осел в Москве' },
  ],
});
