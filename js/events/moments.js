// Moments: what happens while time flows between decisions. No choice, one or two lines,
// sometimes a small change of state. They are drawn by weight from those that fit the hero
// now — faith, place, age, the path taken, who is alive and where — so two lives of the
// same years read differently.

import { EV } from '../engine/events.js';
import { has, ageAt, region, addPerson } from '../engine/state.js';
import { chance } from '../engine/rng.js';
import {
  village, town, orthodox, jewish, colonist, male, female, literate, g, personAge, eth, catholic,
  lutheran, rusVillage, ukrVillage, shtetl, house, women, cleric, templeIn, soviet, powerHere,
  hasFather, hasMother, Elder, gentry, templeTo,
} from './helpers.js';

const M = (id, def) => EV(id, { kind: 'moment', ...def });
const alive = (S, rel, f = () => true) => Object.values(S.people).filter(p => p.alive && p.rel === rel && f(p));
const cap = s => s[0].toUpperCase() + s.slice(1);
const pre1914 = { from: 1906.5, to: 1914.55 };
const war = { from: 1914.6, to: 1917.9 };
const bigCity = S => ['spb.city', 'moscow.city', 'warsaw.city', 'riga.city', 'lodz.city'].includes(S.place);

// ================================================================ the year turns
M('m.feast', {
  cooldown: 3, weight: 2, age: [8, 17], who: S => village(S) || town(S),
  // Easter and Passover in April, Christmas in December, Līgo in June
  month: S => ({ orthodox: 3.4, oldbeliever: 3.4, judaism: 3.3, catholic: 11.8, lutheran: eth(S) === 'latvian' ? 5.7 : 11.8 })[S.origin.confession],
  text: S => ({
    orthodox: rusVillage(S) || ukrVillage(S)
      ? 'Пасха. Всю ночь в церкви, потом разговляться: кулич, крашеные яйца, все в праздничном. Мальчишки катают яйца с горки.'
      : 'Пасха. Звон со всех колоколен, христосуются даже с дворником. Три дня перед праздником в доме пекли и красили.',
    oldbeliever: 'Пасха. Служба до утра, двумя перстами, по старым книгам. Никонианских в дом не пускают даже в праздник.',
    catholic: colonist(S) ? 'Рождество: ночная месса, ёлка со свечами, по домам ходит Пельцникель с розгой и спрашивает молитвы.' : 'Рождество: облатка с сеном под скатертью, пустая тарелка для путника, ночью — пастерка в костёле.',
    lutheran: eth(S) !== 'latvian' ? (colonist(S) ? 'Рождество: в кирхе ёлка со свечами, по домам ходит Пельцникель с розгой и спрашивает катехизис.' : 'Рождество: ёлка со свечами, хорал в кирхе, на столе штолле и пряники из Риги.') : 'Лиго, Иванов день: костры до утра, сыр с тмином, пиво, венки из дубовых листьев.',
    judaism: `Пейсах. Неделю скоблили дом, вытряхивали каждую крошку квасного. ${hasFather(S) ? 'Отец' : 'Старший за столом'} читает Агаду, младший спрашивает: «Чем отличается эта ночь?»`,
  })[S.origin.confession],
});

M('m.winter', {
  cooldown: 4, month: 0.6, when: pre1914, who: S => village(S) && !jewish(S),
  text: S => (colonist(S)
    ? `Зима. ${S.place === 'volga.colony' ? 'Мужчины возят хлеб на пристань в Покровскую слободу, женщины ткут сарпинку на продажу.' : 'Мужчины рубят лес на продажу и возят его в Луцк, женщины прядут и ткут.'} Вечерами в доме читают вслух ${lutheran(S) ? 'Библию' : 'о святых из старой книги'}.`
    : ['polish', 'czech'].includes(eth(S)) ? 'Зима. Скотина в хлеву, в доме пахнет капустой и дымом. Вечерами женщины дерут перо на перины, мужчины чинят сбрую и спорят о ценах на хлеб.'
    : eth(S) === 'latvian' ? 'Зима на хуторе: лён мнут и треплют, по вечерам поют дайны, чинят упряжь.'
      : `Зима. Скотина в ${house(S, 2)} у печи, телёнок спит под лавкой. Вечерами ${women(S)} прядут, мужики плетут лапти и рассказывают про Москву и про японскую войну.`),
});

M('m.harvest', {
  cooldown: 2, month: 8.4, weight: 2, when: { from: 1906.5, to: 1917.9 }, who: S => village(S) && S.place !== 'front.ww1',
  reads: ['wealth'], writes: ['wealth'],
  fx: S => {
    const good = chance(S.rng, 0.55);
    S.wealth = Math.max(0, Math.min(4, S.wealth + (good ? (S.wealth < 2 ? 1 : 0) : (S.wealth > 0 ? -1 : 0))));
    return good;
  },
  text: (S, B, good) => (good
    ? 'Урожай в этот год вышел добрый. Впервые за много лет не пришлось занимать хлеба до весны.'
    : `Недород: весна сухая, рожь не встала. Корову пришлось продать, хлеб ${orthodox(S) ? 'с Масленицы' : 'с февраля'} покупной.`),
});

// ================================================================ family
M('m.sibling.born', {
  cooldown: 2, weight: 2, when: { from: 1906.5, to: 1916 },
  needs: [{ as: 'mo', rel: 'mother', pick: (S, p) => p.place === S.place && personAge(S, p) <= 43 }],
  who: S => alive(S, 'father', p => p.place === S.place).length > 0,
  reads: ['people.*'], writes: ['people.*'],
  fx: S => {
    const p = addPerson(S, 'sibling', chance(S.rng, 0.51) ? 'm' : 'f', S.t);
    p.place = S.place;
    return p;
  },
  text: (S, B, sib) => `${sib.sex === 'f' ? 'Родилась сестра' : 'Родился брат'} — ${sib.first}. ${village(S) ? 'Мать встала на третий день: работа не ждёт.' : 'В доме опять тесно и шумно.'}`,
});


M('m.sibling.wed', {
  cooldown: 1.5, month: S => (village(S) ? 9.5 : 5.5), weight: 2,
  needs: [{ as: 'sib', rel: 'sibling', pick: (S, p) => p.place === S.place && !p.flags.married && personAge(S, p) >= 18 && personAge(S, p) <= 26 }],
  who: S => S.place !== 'front.ww1',
  reads: ['people.*'], writes: ['people.*'],
  fx: (S, B) => { S.people[B.sib].flags.married = true; return S.people[B.sib]; },
  text: (S, B, p) => (p.sex === 'f'
    ? `Сестра ${p.first} вышла замуж${village(S) ? ' в соседнее село' : ''}. ${jewish(S) ? 'Под хупой она плакала, потом смеялась.' : 'На свадьбе плясали до утра.'}`
    : `Брат ${p.first} женился. ${village(S) ? 'Молодые пока живут с вами, в тесноте.' : 'Молодые сняли угол через улицу.'}`),
});

M('m.brother.leaves', {
  once: true, weight: 2, when: pre1914,
  needs: [{ as: 'b', rel: 'sibling', pick: (S, p) => p.sex === 'm' && p.place === S.place && personAge(S, p) >= 16 && personAge(S, p) <= 30 }],
  who: rusVillage,
  reads: ['people.*'], writes: ['people.*'],
  fx: (S, B) => { S.people[B.b].place = 'moscow.city'; return S.people[B.b]; },
  text: (S, B, p) => `Брат ${p.first} уехал в Москву на заработки — в извозчики, к земляку. Обещал присылать по три рубля в месяц.`,
});

M('m.father.drink', {
  once: true, when: { from: 1906.5, to: 1914.6 }, needs: [{ as: 'f', rel: 'father', pick: (S, p) => p.place === S.place }],
  who: S => (rusVillage(S) || ukrVillage(S) || S.origin.family === 'worker') && !jewish(S) && hasMother(S),
  text: (S, B) => `${S.people[B.f].first}, отец, ${village(S) ? 'после ярмарки' : 'после получки'} запил на неделю. Мать спрятала деньги в ${rusVillage(S) ? 'печурке' : 'сундуке'}, он нашёл. Потом ходил тихий, чинил всё подряд.`,
});

M('m.parent.old', {
  cooldown: 6,
  needs: [{ as: 'p', rel: 'mother', pick: (S, p) => personAge(S, p) >= 62 }],
  who: S => ageAt(S) >= 25,
  text: (S, B) => {
    const m = S.people[B.p];
    return m.place === S.place
      ? `Мать совсем сдала: путает имена внуков, по ночам разговаривает с покойными.`
      : 'Из дома пишут: совсем сдала старая, путает имена и всё спрашивает про вас.';
  },
});

M('m.child.grows', {
  cooldown: 3, weight: 2,
  needs: [{ as: 'c', rel: 'child', pick: (S, p) => p.place === S.place && personAge(S, p) >= 1 && personAge(S, p) <= 9 }],
  text: (S, B) => {
    const c = S.people[B.c];
    const a = personAge(S, c);
    if (a <= 2) return `${c.first} ${c.sex === 'f' ? 'пошла' : 'пошёл'} — сразу к двери.`;
    if (a <= 6) return soviet(S) && S.t > 1928
      ? `${c.first} ${c.sex === 'f' ? 'спросила' : 'спросил'}, почему нельзя рассказывать чужим, о чём говорят дома.`
      : `${c.first} ${c.sex === 'f' ? 'выучила' : 'выучил'} ${soviet(S) ? 'первую песню' : 'первую молитву'} и путает в ней слова.`;
    return `${c.first} ${c.sex === 'f' ? 'пошла' : 'пошёл'} в школу. ${S.t >= 1925 && soviet(S) ? `Через месяц ${c.sex === 'f' ? 'принесла' : 'принёс'} домой октябрятскую звёздочку и стишок про Ленина.` : 'Тетрадки, чернильница, сумка через плечо.'}`;
  },
});

// ================================================================ childhood
M('m.letters', {
  once: true, age: [9, 12], who: S => ['parish', 'zemstvo', 'primary', 'church', 'gymnasium'].includes(S.edu),
  text: S => (village(S)
    ? `Вы впервые прочитали вслух письмо — соседке от сына-солдата. Соседка плакала и дала вам пряник. Теперь к вам ходят все неграмотные с того конца.`
    : `Вы впервые прочитали газету целиком, от названия до объявлений. ${hasFather(S) ? 'Отец с тех пор просит читать ему вслух.' : 'Теперь вас просят читать вслух всем домом.'}`),
});

M('m.heder', {
  once: true, who: S => S.edu === 'heder', age: [8, 12],
  text: 'Меламед уснул над Гемарой. Вы с мальчишками удрали к реке и вернулись к вечеру. Попало всем — и вам, и меламеду от отцов.',
});

M('m.pogrom.memory', {
  once: true, when: { from: 1906.5, to: 1908 }, who: S => jewish(S) && ['kiev', 'poltava', 'lutsk'].includes(region(S)),
  text: 'Взрослые до сих пор говорят про октябрь пятого года: в Киеве громили три дня, полиция смотрела. У соседей на дверях ещё видны следы от топора.',
});

M('m.beilis', {
  once: true, when: { from: 1911.7, to: 1913.85 }, who: jewish, age: [12, 20],
  text: S => `${shtetl(S) ? 'В местечке' : 'В синагоге'} только и разговоров что о Бейлисе. ${literate(S) ? 'Газеты читают вслух, передают из рук в руки.' : 'Кто умеет читать, пересказывает газеты остальным.'} Старики говорят: если его осудят, нас будут бить везде.`,
});

M('m.uryadnik', {
  once: true, when: pre1914, who: S => village(S) && !colonist(S),
  text: S => `Урядник приезжал за недоимкой. У соседа вывели корову со двора, ${women(S)} выли на всю улицу. ${hasFather(S) ? 'Отец полдня сидел на завалинке и молчал.' : 'Вас обошло — пока.'}`,
});

M('m.fair', {
  once: true, month: 8.8, when: pre1914, age: [8, 15], who: S => village(S) || S.place === 'lutsk.town' || shtetl(S),
  text: S => `Ярмарка${village(S) ? ' в уездном городе' : ''}: карусель, балаган с Петрушкой, цыгане с лошадьми, ${jewish(S) ? 'мужики с возами' : 'евреи-коробейники'} с лентами и иголками. Вам купили ${g(S, 'картуз', 'ленту')} и леденец на палочке.`,
});

M('m.photo', {
  once: true, when: { from: 1908, to: 1916 }, who: S => town(S) && S.wealth >= 1 && (hasFather(S) || hasMother(S)),
  text: 'Всей семьёй ходили к фотографу. Велели не шевелиться, магний вспыхнул. Карточку повесили над комодом.',
});

M('m.cinema', {
  once: true, when: { from: 1909.5, to: 1916.5 }, age: [10, 25], who: bigCity,
  text: 'Иллюзион: в темноте на простыне едет поезд, прямо на вас. Барышни визжат, тапёр играет польку. Билет — десять копеек, вы ходили три раза.',
});

M('m.russify', {
  once: true, when: pre1914, age: [9, 15], who: S => ['polish', 'latvian'].includes(eth(S)) && S.edu !== 'none',
  text: S => (eth(S) === 'polish'
    ? 'Учитель-русак поймал вас с польской книжкой на перемене. Книжку в печку, вас — в угол на горох. Дома сказали: «Терпи. Запоминай».'
    : 'Инспектор приезжал в школу: латышских книжек чтобы не было, говорить только по-русски. Учитель кланялся, а после его отъезда спел с вами «Bēdu manu, lielu bēdu».'),
});

M('m.siberia', {
  cooldown: 3, where: ['siberia.village'],
  text: S => ['Корчуете тайгу: пень за пнём, всей семьёй. Старожилы-чалдоны смотрят на «самоходов» свысока.',
    'Зимой минус сорок, волки подходят к самым воротам. Зато хлеба вволю, и никто не считает землю.',
    `Пришла почта: из ${S.origin.place.startsWith('poltava') ? 'Полтавской' : 'Рязанской'} губернии пишут, что там голодно. Читают и крестятся: правильно уехали.`][Math.floor(S.t) % 3],
});

// ================================================================ youth paths
M('m.otkhod', {
  once: true, who: S => has(S, 'otkhod') && S.place === 'moscow.city', when: { from: 1912, to: 1917 },
  text: 'Хозяин послал вас с выручкой в банк на Ильинку. Двести рублей за пазухой, полчаса пешком, сердце в пятках. Донесли до копейки. Вечером он дал вам двугривенный.',
});

M('m.factory', {
  once: true, who: S => has(S, 'factory'), when: { from: 1911.6, to: 1918 },
  text: S => `Опоздали к гудку на три минуты — штраф полдня. Мастер записывает в книжку, не глядя. ${g(S, 'Старый слесарь', 'Старая ткачиха')} сказал${g(S, '', 'а')}: «Привыкай, тут за всё платишь».`,
});

M('m.servant', {
  once: true, who: S => has(S, 'servant'), when: { from: 1911.6, to: 1918 },
  text: S => `Хозяйка подарила старое платье и велела ходить ${templeTo(S)} в нём, чтобы видели, что прислуга у неё приличная. Хозяйский сын-студент смотрит на вас так, что вы запираетесь на ночь.`,
});

M('m.gymnasium', {
  once: true, who: S => has(S, 'gymnasiast') && hasFather(S), when: { from: 1911, to: 1916 },
  text: S => `${g(S, 'Латинист', 'Классная дама')} поставил${g(S, '', 'а')} вам единицу за то, что видел${g(S, '', 'а')} с книгой не из программы. Отец на собрании извинялся, дома не сказал ни слова — только забрал книгу и дочитал сам.`,
});

M('m.seminary', {
  once: true, who: S => has(S, 'seminarian'), when: { from: 1912, to: 1917 },
  text: 'В семинарии бунт: требуют убрать инспектора и разрешить читать газеты. Зачинщиков исключили, остальным — карцер. Вы сидели в карцере вместе с будущим архиереем.',
});

M('m.teacher', {
  once: true, who: S => has(S, 'teacherPath'), when: { from: 1913, to: 1918 },
  text: 'Практика в сельской школе: сорок детей, один букварь на троих, в классе дымит печь. Девочка с последней парты читает лучше всех и через год выйдет замуж.',
});

// ================================================================ the war years
M('m.war.letter', {
  cooldown: 1, weight: 3, when: war,
  needs: [{ as: 'w', rel: 'sibling', pick: (S, p) => p.place === 'front.ww1' }],
  who: S => S.place !== 'front.ww1',
  text: (S, B) => {
    const p = S.people[B.w];
    const from = ['из-под Перемышля', 'из Галиции', 'с Двины', 'из-под Барановичей', 'с Карпат'][Math.floor(S.t * 2) % 5];
    const read = literate(S) ? 'Вы читаете вслух всей семье' : `Письмо читает ${orthodox(S) ? 'дьячок' : 'сосед'}`;
    return `Письмо с фронта, ${from}: ${p.first} ${p.sex === 'f' ? 'жива' : 'жив'}. ${read}: «Во первых строках… жив, здоров, чего и вам желаю». Про остальное — ни слова.`;
  },
});

M('m.war.prices', {
  once: true, when: { from: 1915.4, to: 1917.15 }, who: S => town(S) && S.place !== 'front.ww1' && powerHere(S) === 'RE',
  text: 'Хлеб подорожал вдвое, сахар пропал совсем. У лавок «хвосты» с ночи. Жалованье прибавили, но на него теперь можно купить меньше, чем до войны.',
});

M('m.war.wounded', {
  once: true, when: war, who: S => town(S) && S.place !== 'front.ww1' && powerHere(S) === 'RE',
  text: 'В гимназии устроили лазарет. Раненых привозят ночью, чтобы не видели. Гимназистки читают им вслух и пишут за них письма.',
});

M('m.war.pow', {
  once: true, when: { from: 1915.2, to: 1917.9 }, who: S => village(S) && ['ryazan', 'volga', 'siberia', 'poltava'].includes(region(S)),
  text: S => (colonist(S)
    ? 'В колонию пригнали пленных австрийцев — работать за ушедших мужиков. Один из Тироля, говорит почти как вы. Женщины кормят их лучше, чем велено.'
    : 'В село пригнали пленных австрийцев — работать за ушедших мужиков. Чехи, мадьяры, один русин понимает по-нашему. Работают справно.'),
});

M('m.war.samogon', {
  once: true, when: { from: 1914.6, to: 1917.15 }, who: S => (rusVillage(S) || ukrVillage(S)) && S.place !== 'front.ww1',
  text: 'Казённую винную лавку закрыли на всю войну. Через месяц в каждом третьем дворе гонят самогон из хлеба. Урядник берёт бутылкой.',
});

M('m.war.refugees', {
  once: true, when: { from: 1915.6, to: 1916.8 }, who: S => ['ryazan', 'volga', 'moscow', 'siberia'].includes(region(S)) && !has(S, 'refugee'),
  text: S => `Пришли беженцы с запада — из Холмщины, из Польши, с Волыни. Худые, с узлами, говорят ${region(S) === 'volga' ? 'по-русски, по-польски, по-еврейски' : 'не по-нашему'}. ${village(S) ? 'Двоих поселили у вас.' : 'Их размещают в казармах и школах.'}`,
});

M('m.war.widow', {
  // the death notice comes through the Russian administration only
  once: true, when: { from: 1915, to: 1917.9 }, who: S => (village(S) || town(S)) && ['RE', 'RR'].includes(powerHere(S)),
  text: S => `Соседке пришла бумага: «пал смертью храбрых». ${women(S) === 'бабы' ? 'Бабы' : 'Женщины'} сидят у неё до ночи. Утром она пошла на работу — детей кормить надо.`,
});

M('m.front.lice', {
  cooldown: 1.2, weight: 2, where: ['front.ww1'],
  text: S => ['Вши. Рубаху жарят над костром — трещит, как сало. Через день опять.',
    'Дождь неделю. В окопе вода по колено, ноги не чувствуете. Ротный простудился и уехал в тыл.',
    'Затишье. Немцы в двухстах шагах тоже варят кашу, ветер приносит запах. Вечером с той стороны играет губная гармошка.'][Math.floor(S.t * 2) % 3],
});

M('m.front.gas', {
  once: true, where: ['front.ww1'], when: { from: 1915.4, to: 1917.9 },
  text: 'Газы. Зелёное облако ползёт по низине. Кто успел — мочился на портянку и дышал через неё. Из соседней роты вынесли сорок человек, синих.',
});

M('m.front.1917', {
  once: true, where: ['front.ww1'], when: { from: 1917.3, to: 1917.85 },
  text: 'Солдатский комитет. Офицеров выбирают, честь не отдают, в окопах митинги. Немцы выходят брататься, приносят шнапс. Наступать никто не хочет.',
});

M('m.1917.feb', {
  once: true, weight: 6, atFront: true, when: { from: 1917.17, to: 1917.6 }, who: S => powerHere(S) === 'RR' || S.place === 'front.ww1',
  text: S => {
    if (S.place === 'front.ww1') return 'Зачитали манифест: государь отрёкся. Полк молчал, потом кто-то крикнул «ура», потом разошлись по землянкам курить. Что теперь будет, никто не знает.';
    if (village(S)) return `Царя больше нет. ${cleric(S) ? cap(cleric(S)) + ' не знает, за кого теперь молиться.' : ''} Мужики на сходе говорят: теперь землю поделят. ${women(S) === 'бабы' ? 'Бабы' : 'Женщины'} спрашивают, вернут ли теперь мужей.`;
    return 'Царя больше нет. На улицах красные банты, незнакомые люди обнимаются, городовых разоружили и ведут куда-то. Говорят все сразу, и никто не слушает.';
  },
});

// ================================================================ later years
M('m.likbez', {
  weight: 5, when: { from: 1920, to: 1935 }, age: [16, 50],
  who: S => soviet(S) && S.edu === 'none',
  reads: ['edu'], writes: ['edu'],
  fx: S => { S.edu = 'likbez'; },
  text: S => `Ликбез: вечером в ${rusVillage(S) ? 'избе-читальне' : village(S) ? 'школе' : 'красном уголке'} учат грамоте взрослых. «Мы не рабы, рабы не мы». К весне вы читаете вывески, к осени — газету, по складам.`,
});

M('m.nep', {
  once: true, when: { from: 1922.5, to: 1927.5 }, who: S => soviet(S) && town(S),
  text: 'На рынке снова всего вдоволь: булки, колбаса, ситец. Нэпманы в каракулевых шапках, на углу частная пивная. Старики говорят: как при царе, только цены другие.',
});

M('m.cards', {
  once: true, when: { from: 1929.5, to: 1934.9 }, who: S => soviet(S) && town(S),
  text: S => `Опять карточки: хлеб по норме, в «Торгсине» за золото всё что хочешь. ${alive(S, 'spouse').length ? 'Сдали в Торгсин обручальные кольца' : 'Сдали в Торгсин серебряный крестик, ещё дедовский'} — за пуд муки и два кило сахара.`.replace('серебряный крестик, ещё дедовский', jewish(S) ? 'серебряные подсвечники' : 'серебряный крестик, ещё дедовский'),
});

M('m.radio', {
  once: true, when: { from: 1930, to: 1941 }, who: S => soviet(S),
  text: S => (village(S)
    ? 'В сельсовете повесили репродуктор, чёрную тарелку. Вечером полсела стоит под окном и слушает Москву.'
    : 'В комнате повесили репродуктор — чёрную тарелку. Утром гимн, потом зарядка, вечером последние известия. Выключать его не принято.'),
});

M('m.portraits', {
  once: true, when: { from: 1937.3, to: 1938.9 }, who: S => soviet(S) && ageAt(S) >= 20,
  text: S => `${alive(S, 'child', p => personAge(S, p) >= 8 && p.place === S.place).length ? 'Дети пришли из школы с заданием' : 'В конторе всем раздали распоряжение'}: в учебниках и брошюрах заклеить портреты бывших вождей. Вчера ещё героев. Клей выдали казённый.`,
});

M('m.interwar.pl', {
  once: true, when: { from: 1920.5, to: 1939 }, who: S => powerHere(S) === 'PL',
  text: S => (jewish(S)
    ? `Польша. Вывески на польском, злотый вместо рубля. ${S.t >= 1937.8 ? 'В университетах евреев сажают на отдельные скамьи. ' : ''}Но торговать можно, газеты на идише выходят свободно, и никто не выселяет.`
    : 'Польша. Вывески на польском, злотый вместо рубля, в школах — польская история, которую раньше учили тайком. Старики плакали на параде.'),
});

M('m.interwar.lv', {
  once: true, when: { from: 1920.5, to: 1940.4 }, who: S => powerHere(S) === 'LV',
  text: 'Латвия. Баронские имения поделили, у многих теперь свой хутор. В Риге поют на Празднике песни, в школах учат по-латышски.',
});

M('m.pension', {
  // the 1956 pension law left out collective farmers: they got pensions from 1965
  once: true, when: { from: 1956.5, to: 1999 }, age: [60, 120], who: S => soviet(S) && (town(S) || S.t >= 1965),
  text: S => `Назначили пенсию — ${S.origin.sex === 'f' ? 'с пятидесяти пяти' : 'с шестидесяти'}, по новому закону. Немного, но каждый месяц. Почтальонша приносит её на дом.`,
});
