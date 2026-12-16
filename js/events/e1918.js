// 1918–1922: the civil war, new borders, hunger. Registry and paper check: CONTENT.md §6.
//
// The hero is twenty: every power in turn calls him up, and two thirds of heroes live away
// from where they were born. Texts read the power on the date (controlAt), never a date
// written by hand; history anchors are in HISTORY.md §7, round 2.

import { EV } from '../engine/events.js';
import { setFlag, has, moveTo, addPerson, learns, die } from '../engine/state.js';
import { queueDeath } from '../engine/knowledge.js';
import { chance, stream } from '../engine/rng.js';
import { PLACES, controlAt } from '../data/world.js';
import {
  village, town, jewish, colonist, male, female, literate, eth, soviet, powerHere, gentry,
  openService, addRole, homeOf,
} from './helpers.js';

const ARMY_OF = { RSFSR: 'RKKA', UkrSSR: 'RKKA', SIB: 'WHITE_E', KOLCHAK: 'WHITE_E', WHITE: 'WHITE_S', UNR: 'UNR', PL: 'PL', LV: 'LV' };
// when each power's call-up can reach a twenty-year-old (CONTENT.md §6.2 ❓4–5: no numbers in texts)
const MOB_FROM = { RKKA: 1918.45, WHITE_E: 1918.58, WHITE_S: 1919.5, UNR: 1918.95, PL: 1919.5, LV: 1919.45 };
const armyHere = S => ARMY_OF[powerHere(S)];
const away = S => /^(front|abroad)/.test(S.place);
const enlist = (S, army) => { S.service.push({ army, from: S.t, to: null }); moveTo(S, 'front.civil'); };
const closeService = S => { const s = openService(S); if (s) s.to = S.t; };
// where an army lets its men go when home is beyond a front line
const ARMY_TOWN = { PL: 'warsaw.city', LV: 'riga.city', BLW: 'riga.city' };
const goHome = (S, army) => moveTo(S, homeOf(S) || ARMY_TOWN[army] || (S.origin.place.startsWith('siberia') ? 'siberia.village' : 'moscow.city'));

// =========================================================================== call-up
EV('civil.mobilize', {
  kind: 'key', sex: 'm', age: [19, 23], when: { from: 1918.45, to: 1920.7 },
  // the Whites and the Directory did not call up Jews
  // a man home from one army of this war is not taken by the next (the engine has one end per life)
  who: S => !openService(S) && !away(S) && !S.done['civil.end'] && !!armyHere(S) && S.t >= MOB_FROM[armyHere(S)]
    && !(jewish(S) && ['WHITE_S', 'UNR', 'WHITE_E'].includes(armyHere(S))),
  title: 'Мобилизация',
  reads: ['service', 'flags.*', 'edu', 'origin'], writes: ['service', 'place', 'flags.*', 'roles', 'record', 'alive', 'death'],
  text: S => {
    const a = armyHere(S);
    const where = village(S) ? 'В списках волости' : 'В списках домового комитета';
    if (a === 'RKKA') return `Мобилизация в Красную армию. ${where} — и ваше имя. Кто не явится — дезертир: семью лишат пайка${village(S) ? ' и надела' : ''}.`;
    // the Provisional Siberian Government called up those born in 1898–1899 in summer 1918 (HISTORY.md, ⚠️)
    if (a === 'WHITE_E') return powerHere(S) === 'SIB'
      ? 'Сибирское правительство объявило призыв: девяносто восьмого и девяносто девятого годов рождения. Ваш год.'
      : 'Верховный правитель объявил новый призыв. По сёлам ездят с плетьми, ищут уклонившихся.';
    if (a === 'WHITE_S') return 'Добровольцы объявили мобилизацию. На станции пишут в полк всех, кто не служил у красных; кто служил — тех отдельно, в контрразведку.';
    if (a === 'UNR') return `Директория объявила мобилизацию. ${village(S) ? 'В волости читают универсал, атаман составляет списки.' : 'На площади читают универсал, у управы пишут списки.'}`;
    if (a === 'PL') return 'Призыв в Войско Польское. Повестка пришла и вам.';
    return 'Латвийская армия объявила призыв. Повестка пришла и вам.';
  },
  choices: [
    { id: 'go', text: 'Явиться',
      fx: S => enlist(S, armyHere(S)),
      result: S => ({
        RKKA: 'Остригли, выдали ботинки с обмотками и винтовку без штыка. Через месяц — эшелон на фронт; какой — не говорят.',
        WHITE_E: 'Выдали английскую шинель и японскую винтовку. Офицеры — из бывших, солдаты — такие же, как вы.',
        WHITE_S: 'Погоны, трёхцветный шеврон, винтовка. Унтер говорит: «Через месяц в Москве».',
        UNR: 'Шапка со шлыком, жёлто-голубая лента на рукаве. Оружия на всех не хватает.',
        PL: 'Конфедератка, французские ботинки, винтовка Манлихера. Учат командам по-польски.',
        LV: 'Английские шинели, латышские команды. Офицер — бывший стрелок, воевавший под Ригой.',
      })[S.service.at(-1).army],
      log: S => `Мобилизован в ${Math.floor(S.t)}` },
    { id: 'don', text: 'Пробираться на юг, к добровольцам',
      // the Volunteer Army did not take Jews (HISTORY.md §7)
      when: S => armyHere(S) === 'RKKA' && S.t < 1920.0 && !jewish(S) && (gentry(S) || ['gymnasium', 'cadet'].includes(S.edu)),
      roll: { p: 0.3,
        good: { fx: S => { enlist(S, 'WHITE_S'); addRole(S, 'civil.mobilize', 'whiteVolunteer'); },
          text: 'Три недели с чужими документами, через два фронта. В Новочеркасске вас записали в офицерскую роту — рядовым.' },
        bad: { fx: S => die(S, 'terror', 'Взяли на станции с чужими документами. Расстреляны.'),
          text: 'Взяли на станции с чужими документами. Расстреляны.' } },
      log: 'Ушёл к добровольцам' },
    { id: 'partisan', text: 'Уйти в тайгу, к партизанам',
      when: S => ['SIB', 'KOLCHAK'].includes(powerHere(S)),
      fx: S => { enlist(S, 'RKKA'); setFlag(S, 'redPartisan'); addRole(S, 'civil.mobilize', 'partisan'); },
      result: 'Землянка, охотничья берданка, командир — бывший фронтовик из соседнего села. Для белых вы теперь «бандит».',
      log: 'Ушёл к красным партизанам' },
    { id: 'factory', text: 'Просить бронь от завода', when: S => has(S, 'factory') && town(S),
      roll: { p: 0.5,
        good: { fx: S => setFlag(S, 'draftExempt'), text: 'Завод дал бумагу: нужен у станка. Вас оставили.' },
        bad: { fx: S => enlist(S, armyHere(S)), text: 'Бумагу не дали: станки стоят, работы нет. Через неделю вы в эшелоне.' } } },
    { id: 'hide', text: S => (village(S) ? 'Уйти в лес, к «зелёным»' : 'Скрыться: жить у знакомых, без документов'),
      roll: { p: 0.4,
        good: { fx: S => { setFlag(S, 'civilDeserter'); if (village(S)) addRole(S, 'civil.mobilize', 'greens'); },
          text: S => (village(S) ? 'Землянка в лесу, сорок таких же. Хлеб носят из села по ночам. Власти меняются, а вы всё в лесу.' : 'Ночуете по чужим углам. Через полгода власть сменилась, и списки потерялись.') },
        bad: { fx: S => { S.record.push({ t: S.t, article: 'дезертирство', term: 0 }); enlist(S, armyHere(S)); },
          text: 'Облава. Взяли вместе с другими — в штрафную роту, на фронт.' } } },
  ],
});

// The end of an army: the Whites in Siberia (January 1920) and in the Crimea (November 1920),
// the Directory interned in Poland, the Poles and Latvians making peace, the Red Army sending
// its older soldiers home (1921).
const END_AT = { WHITE_E: 1919.95, WHITE_S: 1920.85, UNR: 1920.85, PL: 1920.8, LV: 1920.6, BLW: 1919.95, RKKA: 1921.0 };
const openArmy = S => openService(S)?.army;

EV('civil.end', {
  kind: 'key', when: { from: 1919.95, to: 1921.45 }, where: ['front.civil'],
  who: S => !!openArmy(S) && S.t >= END_AT[openArmy(S)],
  at: S => (openArmy(S) ? END_AT[openArmy(S)] : null),
  title: 'Конец войны',
  reads: ['service'], writes: ['service', 'place', 'abroad', 'flags.*', 'roles', 'alive', 'death', 'people.*'],
  text: S => ({
    WHITE_E: 'Зима. Армия Колчака уходит на восток по льду Байкала. Остающихся обещают пощадить — красные обещают.',
    WHITE_S: 'Ноябрь двадцатого. Перекоп взят, в Севастополе грузятся на пароходы — кто куда, лишь бы прочь. Красные обещают амнистию тем, кто останется.',
    UNR: 'Ноябрь двадцатого. Армию Директории оттеснили за Збруч, к полякам. Там обещают лагеря и, может быть, когда-нибудь — возвращение.',
    PL: 'Перемирие. Полк возвращается в казармы, рекрутов распускают по домам.',
    LV: 'Мир с Советской Россией. Резервистов распускают по домам.',
    BLW: 'Ландесвер распускают. Остзейские бароны остались без имений, а их солдаты — без войны.',
    RKKA: 'Война кончилась. Старшие возрасты увольняют в запас; кто хочет, может остаться в армии.',
  })[openArmy(S)],
  choices: [
    { id: 'home', text: 'Домой', when: S => ['PL', 'LV', 'RKKA', 'UNR', 'BLW'].includes(openArmy(S)),
      fx: S => { const a = openArmy(S); closeService(S); goHome(S, a); if (a === 'UNR') setFlag(S, 'unrVeteran'); },
      result: S => (homeOf(S) === S.place ? 'Дошли пешком с последней станции. Дома вас узнали не сразу.' : 'Домой не пробраться: там другая власть. Остались там, куда довёз эшелон.'),
      log: 'Вернулся с Гражданской' },
    { id: 'stay', text: 'Остаться в армии', when: S => openArmy(S) === 'RKKA',
      fx: S => { moveTo(S, 'moscow.city'); setFlag(S, 'cadreSoldier'); },
      result: 'Полк перевели в казармы под Москвой. Паёк, сапоги, политграмота по вечерам.',
      log: 'Остался в Красной армии' },
    { id: 'rail', text: 'Взять расчёт и наняться на железную дорогу', when: S => ['PL', 'LV', 'BLW'].includes(openArmy(S)),
      fx: S => { const a = openArmy(S); closeService(S); moveTo(S, ARMY_TOWN[a]); setFlag(S, 'railway'); },
      result: 'На станции нужны люди. Первую ночь после расчёта вы проспали в пустом вагоне, подложив под голову свёрнутую шинель.' },
    { id: 'east', text: 'Уходить с армией на восток', when: S => openArmy(S) === 'WHITE_E',
      roll: { p: 0.45,
        good: { fx: S => { closeService(S); moveTo(S, 'abroad.europe'); addRole(S, 'civil.end', 'emigrant'); },
          text: 'Байкал перешли по льду, в мороз под сорок. Через полгода — Харбин: русский город на чужой земле.' },
        bad: { fx: S => die(S, 'cold', 'Остались на льду Байкала.'),
          text: 'Остались на льду Байкала.' } } },
    { id: 'evac', text: 'Грузиться на пароход', when: S => openArmy(S) === 'WHITE_S',
      fx: S => { closeService(S); moveTo(S, 'abroad.europe'); addRole(S, 'civil.end', 'crimeaEvac'); },
      result: 'Палуба забита так, что не сесть. Константинополь, потом лагерь в Галлиполи — голое поле и палатки.',
      log: 'Эвакуировался из Крыма в 1920' },
    { id: 'intern', text: 'Уйти за Збруч, в лагерь', when: S => openArmy(S) === 'UNR',
      fx: S => { closeService(S); moveTo(S, 'abroad.europe'); setFlag(S, 'unrVeteran'); addRole(S, 'civil.end', 'emigrant'); },
      result: 'Колючая проволока, бараки, жёлто-голубой флаг над комендатурой. Домой — нельзя.' },
    { id: 'surrender', text: 'Остаться и сдаться', when: S => ['WHITE_E', 'WHITE_S'].includes(openArmy(S)),
      roll: { p: 0.35,
        good: { fx: S => { closeService(S); setFlag(S, 'whiteSurrendered'); goHome(S); },
          text: 'Анкета, фильтрационная комиссия, месяц в лагере. Отпустили — с отметкой, которую придётся носить всю жизнь.' },
        bad: { fx: S => die(S, 'terror', 'Зарегистрировались, как велели. Через неделю расстреляны.'),
          text: 'Зарегистрировались, как велели. Через неделю расстреляны.' } } },
  ],
});

// =========================================================================== cities
EV('city.hunger.1918', {
  kind: 'key', when: { from: 1918.3, to: 1918.9 }, where: ['spb.city', 'moscow.city'],
  who: S => !openService(S),
  title: 'Голод',
  reads: ['wealth', 'edu', 'people.*'], writes: ['wealth', 'place', 'flags.*', 'health'],
  text: S => (S.place === 'spb.city'
    ? 'Восемнадцатый год. Хлеб по карточкам — осьмушка фунта в день, по категориям: рабочим больше, «бывшим» меньше всех. Правительство уехало в Москву, заводы стоят.'
    : 'Восемнадцатый год. Хлеб по карточкам, на Сухаревке — за любые деньги. Из деревень везут муку мешочники, на вокзалах их обыскивают заградотряды.'),
  choices: [
    { id: 'village', text: 'Уехать к родне, в деревню',
      when: S => /\.(village|colony)$/.test(homeOf(S) || '') ,
      fx: S => moveTo(S, homeOf(S)),
      result: 'Дома не голодно, но лишний рот — лишний рот. Вас поставили к работе с первого дня.',
      log: 'В 1918 уехал от голода в деревню' },
    { id: 'canteen', text: 'Наняться в столовую за обед',
      fx: S => { S.health = Math.min(5, S.health + 1); },
      result: 'Целый день вы мыли котлы. Вечером кухарка налила супу до краёв и отвернулась, пока вы прятали хлеб.' },
    { id: 'bag', text: 'Ездить мешочником за хлебом',
      roll: { p: 0.35,
        good: { fx: S => setFlag(S, 'bagman'), text: 'Три дня на крыше вагона, туда и обратно. Довезли два пуда — полгода жизни.' },
        bad: { fx: S => { S.wealth = Math.max(0, S.wealth - 1); setFlag(S, 'bagman'); }, text: 'Заградотряд на станции вытряхнул мешок. Вернулись пустые, без денег и без сапог.' } } },
    { id: 'office', text: 'Поступить на службу в советское учреждение', req: S => literate(S) || 'нужна грамота',
      fx: S => setFlag(S, 'sovService'),
      result: 'Паёк, ордер на дрова, машинка с новой орфографией. Все вокруг теперь «товарищи», и вы тоже.' },
    { id: 'sell', text: 'Продавать вещи на рынке', req: S => S.wealth >= 2 || 'продавать уже нечего',
      fx: S => { S.wealth -= 1; },
      result: 'Фарфор, шуба, часы — за муку, за сало, за полено дров. Квартира пустеет, как зимний лес.' },
  ],
});

EV('civil.women', {
  kind: 'key', sex: 'f', age: [19, 26], when: { from: 1918.35, to: 1920.5 },
  who: S => !away(S) && (town(S) || ['livonia.village', 'lutsk.village'].includes(S.place)),
  title: 'Работа',
  reads: ['edu', 'wealth'], writes: ['flags.*', 'roles', 'wealth'],
  text: S => {
    const p = powerHere(S);
    if (['PL', 'DE_OCC'].includes(p) && /^(warsaw|lodz)/.test(S.place)) return 'Фабрики стоят с пятнадцатого года: станки немцы вывезли. Американский комитет кормит детей, в госпиталях не хватает сестёр.';
    if (['LV', 'LSSR', 'DE_OCC'].includes(p)) return `${village(S) ? 'Хутора разорены войной, мужчин нет.' : 'Город пустой и холодный.'} В госпиталях ищут сестёр, в конторах — тех, кто знает два языка.`;
    if (p === 'PL') return 'Новая польская власть ищет людей: в госпитали — сестёр, в гмину — писарей. На рынке всё меняют на всё.';
    if (soviet(S)) return 'Город голодает. Женщин зовут всюду: в санпоезда сёстрами, в учреждения машинистками, на курсы. На рынке меняют вещи на хлеб.';
    return 'Власть меняется каждые несколько месяцев. Сёстры нужны любой: раненых привозят со всех сторон.';
  },
  choices: [
    { id: 'nurse', text: 'Пойти сестрой милосердия',
      fx: S => { setFlag(S, 'nurse'); addRole(S, 'civil.women', 'nurse'); },
      result: 'Белая косынка, вши, карболка. Раненые зовут вас «сестрица» — и свои, и чужие.',
      log: 'Сестра милосердия в Гражданскую' },
    { id: 'office', text: S => (soviet(S) ? 'Служить в учреждении' : 'Служить в конторе'), req: S => literate(S) || 'нужна грамота',
      fx: S => setFlag(S, soviet(S) ? 'sovService' : 'clerk'),
      result: S => (soviet(S) ? 'Паёк второй категории, стул в нетопленой комнате, бумаги с печатями. Начальник — бывший матрос.' : 'Контора, счёты, жалованье бумажками, которые дешевеют к вечеру.') },
    { id: 'trade', text: 'Торговать на рынке',
      roll: { p: 0.4,
        good: { fx: S => { S.wealth = Math.min(4, S.wealth + 1); }, text: 'Сахарин, спички, керосин — из-под полы. Научились считать в любых деньгах.' },
        bad: { fx: S => { S.wealth = Math.max(0, S.wealth - 1); }, text: 'Облава на рынке: товар отобрали, вас продержали ночь.' } } },
    { id: 'home', text: 'Держаться дома, при своих',
      result: 'Топить, стирать, стоять в очередях. Война идёт мимо окон, и вы стараетесь не смотреть.' },
  ],
});

// =========================================================================== villages
EV('village.kombed.1918', {
  kind: 'key', when: { from: 1918.5, to: 1918.95 },
  who: S => powerHere(S) === 'RSFSR' && village(S) && !colonist(S) && !openService(S),
  title: 'Комбед',
  reads: ['wealth'], writes: ['wealth', 'flags.*', 'roles', 'record', 'people.*'],
  text: 'Из уезда приехали с наганами: в селе учреждён комитет бедноты. Беднота переписывает, у кого хлеб «излишний». Кто вчера батрачил, сегодня решает, у кого забрать.',
  choices: [
    { id: 'join', text: 'Войти в комбед', req: S => S.wealth <= 1 || 'вы для них — справные, а не беднота',
      fx: S => { setFlag(S, 'kombed'); addRole(S, 'village.kombed.1918', 'kombed'); },
      result: 'Вы ходите по дворам с уездными. Хлеб находите там, где его прятали ваши же соседи. На свадьбы вас больше не зовут.',
      log: 'Состоял в комбеде' },
    { id: 'hide', text: 'Спрятать хлеб', req: S => S.wealth >= 1 || 'прятать нечего',
      roll: { p: 0.35,
        good: { fx: S => setFlag(S, 'hidGrain'), text: 'Зарыли в яме за огородом, сверху навоз. Не нашли.' },
        bad: { fx: S => { S.wealth = Math.max(0, S.wealth - 1); setFlag(S, 'hidGrain'); }, text: 'Нашли — щупом, с первого раза. Забрали всё, записали в кулаки.' } } },
    { id: 'give', text: 'Отдать, что потребуют',
      fx: S => { S.wealth = Math.max(0, S.wealth - 1); },
      result: 'Отдали. Зиму ели пополам с мякиной. Зато в списках вы — «сознательные».' },
  ],
});

EV('village.razverstka', {
  kind: 'key', when: { from: 1919.1, to: 1920.95 },
  who: S => soviet(S) && village(S) && !openService(S),
  title: 'Развёрстка',
  reads: ['wealth', 'origin'], writes: ['wealth', 'flags.*', 'record', 'place'],
  text: S => {
    if (colonist(S)) return 'В колонии продотряд: развёрстка по едокам, до последнего мешка. Комиссар говорит по-русски, переводит учитель. Пастор молчит.'.replace('Пастор молчит.', S.origin.confession === 'lutheran' ? 'Пастор молчит.' : 'Патер молчит.');
    if (S.place === 'siberia.village') return 'Колчака прогнали — пришла развёрстка: хлеб, мясо, масло, шерсть, всё по списку. Мужики, что ходили в партизаны, говорят: «Не за это воевали».';
    if (S.place === 'poltava.village') return 'Продотряд из России: развёрстка на хлеб. В селе ревком, на сходе — пулемёт.';
    return 'Продразвёрстка: по едокам, до семян. Продотряд стоит в школе, у околицы — застава.';
  },
  choices: [
    { id: 'hide', text: 'Спрятать хлеб',
      roll: { p: 0.35,
        good: { fx: S => setFlag(S, 'hidGrain'), text: 'Спрятали в двух местах: одну яму нашли, другую нет. До весны дотянули.' },
        bad: { fx: S => { S.wealth = Math.max(0, S.wealth - 1); S.record.push({ t: S.t, article: 'укрывательство хлеба', term: 0 }); },
          text: 'Нашли всё. Ночь в холодной, штраф, запись в протокол — «злостный укрыватель».' } } },
    { id: 'give', text: 'Сдать',
      fx: S => { S.wealth = Math.max(0, S.wealth - 1); },
      result: 'Сдали по списку. Квитанцию дали — на серой бумаге, без печати.' },
    { id: 'treat', text: 'Поставить продотрядовцам самогону',
      roll: { p: 0.5,
        good: { fx: () => {}, text: 'Выпили, взяли половину, записали всё. Так и живут.' },
        bad: { fx: S => { S.wealth = Math.max(0, S.wealth - 1); }, text: 'Выпили — и взяли вдвое, «за самогоноварение».' } } },
  ],
});

EV('ukr.hetman.1918', {
  kind: 'key', when: { from: 1918.4, to: 1918.94 },
  who: S => powerHere(S) === 'HETMAN' && (S.place === 'poltava.village' || (S.place === 'kiev.shtetl' && !jewish(S))) && !openService(S),
  title: 'Гетман',
  reads: ['origin'], writes: ['flags.*', 'roles', 'alive', 'death', 'health', 'wealth'],
  text: 'Лето восемнадцатого. Гетманская варта и немцы ездят по сёлам: забирают хлеб, панам возвращают землю, за потраву — порют. В лесах собираются повстанцы.',
  choices: [
    { id: 'rebel', text: 'Уйти к повстанцам', when: male,
      roll: { p: 0.25,
        good: { fx: S => { setFlag(S, 'insurgent'); addRole(S, 'ukr.hetman.1918', 'insurgent'); }, text: 'Атаман — бывший прапорщик. Ночью жгли экономию, днём прятались в балке. Осенью гетман бежал.' },
        bad: { fx: S => die(S, 'terror', 'Немецкий карательный отряд. Повешены у волости.'), text: 'Немецкий карательный отряд. Повешены у волости.' } } },
    { id: 'feed', text: 'Носить хлеб повстанцам в лес', when: female,
      roll: { p: 0.2,
        good: { fx: S => addRole(S, 'ukr.hetman.1918', 'insurgentHelper'), text: 'Носили всё лето. Вас не выдали.' },
        bad: { fx: S => { S.health = Math.max(1, S.health - 1); S.wealth = Math.max(0, S.wealth - 1); }, text: 'Варта узнала. Выпороли при всём селе, корову свели.' } } },
    { id: 'varta', text: 'Пойти служить в варту', when: male,
      fx: S => { setFlag(S, 'varta'); },
      result: 'Жалованье, сапоги, винтовка. Соседи с вами больше не здороваются, а при красных это вспомнят.' },
    { id: 'low', text: 'Не высовываться',
      result: 'Хлеб забрали, но не весь. Вы ни во что не вмешались — и это тоже запомнили.' },
  ],
});

// =========================================================================== Fastov, 23–26.IX.1919
// The violence stays outside the text (DESIGN §6, CONTENT.md Т13): what is shown is before
// and after. Relatives killed are picked among those who live in Fastov on that day.
const POGROM_T = 1919.725;
const killKin = S => {
  const dead = [];
  for (const p of Object.values(S.people)) {
    if (!p.alive || p.place !== 'kiev.shtetl' || !chance(stream(S, 'pogrom', p.id), 0.15)) continue;
    p.alive = false; p.died = S.t; p.cause = 'pogrom';
    queueDeath(S, p); // same place: the hero knows at once
    dead.push(p.id);
  }
  return dead;
};

EV('shtetl.pogrom.1919', {
  kind: 'key', when: { from: POGROM_T, to: POGROM_T + 0.04 }, where: ['kiev.shtetl'],
  title: 'Двадцать третье сентября',
  reads: ['origin', 'people.*'], writes: ['alive', 'death', 'health', 'people.*', 'roles', 'flags.*'],
  text: S => (jewish(S)
    ? 'В местечко вошли терские казаки добровольцев. К вечеру на еврейских улицах кричат, к ночи — горит. Соседи-христиане закрывают ставни.'
    : 'В местечко вошли терские казаки добровольцев. К вечеру на еврейских улицах кричат, к ночи — горит. В вашу дверь стучат соседи-евреи, с детьми.'),
  choices: [
    { id: 'cellar', text: 'Спрятаться в погребе', when: jewish,
      roll: { p: 0.25,
        good: { fx: S => { killKin(S); addRole(S, 'shtetl.pogrom.1919', 'victim'); }, text: 'Четыре дня в погребе, без воды. Когда вылезли, улицы не было.' },
        bad: { fx: S => die(S, 'pogrom', 'Погреб нашли.'), text: 'Погреб нашли.' } } },
    { id: 'field', text: 'Бежать полем, в сторону Киева', when: jewish,
      roll: { p: 0.2,
        good: { fx: S => { killKin(S); addRole(S, 'shtetl.pogrom.1919', 'victim'); }, text: 'Ночь в поле, день в овраге. Вернулись через неделю — на пепелище.' },
        bad: { fx: S => die(S, 'pogrom', 'Разъезд догнал в поле.'), text: 'Разъезд догнал в поле.' } } },
    { id: 'neighbours', text: 'Просить укрытия у соседей-христиан', when: jewish,
      roll: { p: 0.15,
        good: { fx: S => {
          killKin(S); addRole(S, 'shtetl.pogrom.1919', 'victim');
          const n = addPerson(S, 'friend', 'f', S.birth - 20, { stranger: true, ethnicity: 'ukrainian' });
          n.place = S.place; n.attitude = 2;
        }, text: 'Соседка спрятала вас на чердаке, за трубой. Когда стучали, она сказала: «Нет тут никого». Вы запомнили её имя.' },
        bad: { fx: S => die(S, 'pogrom', 'Соседи не открыли.'), text: 'Соседи не открыли.' } } },
    { id: 'hide', text: 'Открыть и спрятать их', when: S => !jewish(S),
      roll: { p: 0.12,
        good: { fx: S => {
          addRole(S, 'shtetl.pogrom.1919', 'rescuer'); setFlag(S, 'rescuer');
          const n = addPerson(S, 'friend', chance(stream(S, 'rescue.sex'), 0.5) ? 'm' : 'f', S.birth + 1, { stranger: true, ethnicity: 'jewish' });
          n.place = S.place; n.attitude = 2; learns(S, n.id, 'rescued1919');
        }, text: 'Четыре дня они сидели у вас в подполе. Когда стучали, вы сказали: «Нет тут никого». Вам поверили.' },
        bad: { fx: S => { S.health = Math.max(1, S.health - 1); setFlag(S, 'rescuer'); addRole(S, 'shtetl.pogrom.1919', 'rescuer'); },
          text: 'Их нашли. Вас избили прикладами и оставили во дворе. Что было с ними, вы знаете.' } } },
    { id: 'shut', text: 'Не открывать', when: S => !jewish(S),
      fx: S => { addRole(S, 'shtetl.pogrom.1919', 'witness'); setFlag(S, 'pogromWitness'); },
      result: 'Вы не открыли. Стук перешёл к соседней двери. Четыре дня вы не выходили из дома и не смотрели в окно.' },
    // Т13: a grave deed — no gain, known to those who saw, last on the list
    { id: 'grave', grave: true, text: 'Пойти туда, куда пошли все', when: S => !jewish(S),
      fx: S => {
        addRole(S, 'shtetl.pogrom.1919', 'grave'); setFlag(S, 'pogrom1919');
        const n = addPerson(S, 'neighbor', 'f', S.birth - 15, { stranger: true });
        n.place = S.place; n.attitude = -2; learns(S, n.id, 'pogrom1919');
      },
      result: 'Вы вернулись под утро. Об этой ночи вы не расскажете никому. Соседка через улицу видела вас и тоже молчит — пока.' },
  ],
});

// =========================================================================== Latvians
// Iskolastrel represented the rifle regiments. Iskolat was a separate executive committee. In March 1918 the
// government moved to Moscow and Latvian riflemen guarded the Kremlin; in April the Latvian
// Soviet Rifle Division was formed.
EV('strelki.1918', {
  kind: 'key', sex: 'm', when: { from: 1918.27, to: 1918.45 }, where: ['moscow.city', 'spb.city'],
  who: S => eth(S) === 'latvian' && !openService(S),
  title: 'Стрелки',
  reads: ['origin'], writes: ['service', 'place', 'flags.*', 'roles'],
  text: 'В очереди за хлебом слышна родная речь. Спорят, куда теперь податься. В Видземе, где ещё зимой распоряжался Исколат, уже немцы. А у стрелков свой комитет, Исколастрел. В Москве латыши стоят в карауле у Кремля. Земляки зовут: «Дома немцы, а здесь — свои». Записывают в советскую латышскую дивизию.',
  choices: [
    { id: 'join', text: 'Записаться в стрелки',
      fx: S => { S.service.push({ army: 'RKKA', from: S.t, to: null }); moveTo(S, 'moscow.city'); setFlag(S, 'latStrelok'); addRole(S, 'strelki.1918', 'latStrelok'); },
      result: 'Вам выдали винтовку и номер. Караул у Троицких ворот, паёк, какого нет ни у кого в городе. На вас смотрят как на опору новой власти — и как на чужих.',
      log: 'Латышский стрелок, 1918' },
    { id: 'no', text: 'Не идти: хватит войны',
      result: 'Земляки пожали плечами. Через месяц половина из них уже на Волге, против чехов.' },
  ],
});

EV('strelki.july', {
  kind: 'key', when: { from: 1918.51, to: 1918.56 }, where: ['moscow.city'],
  who: S => has(S, 'latStrelok') && openService(S)?.army === 'RKKA',
  title: 'Шестое июля',
  reads: ['flags.*'], writes: ['place', 'roles', 'alive', 'death', 'health'],
  text: 'Левые эсеры убили германского посла и подняли мятеж; их штаб — в Трёхсвятительском переулке, у них в плену Дзержинский. Ночью латышские полки стягивают к центру.',
  choices: [
    { id: 'storm', text: 'Идти со своим полком',
      roll: { p: 0.1,
        good: { fx: S => { addRole(S, 'strelki.july', 'leftSRRevolt'); moveTo(S, 'front.civil'); },
          text: 'К полудню били из пушек прямой наводкой — мятеж кончился. Через неделю дивизию погрузили в эшелоны: на Волгу, против чехов.' },
        bad: { fx: S => die(S, 'battle', 'Убиты у Трёхсвятительского переулка, в Москве, в июле восемнадцатого.'),
          text: 'Убиты у Трёхсвятительского переулка.' } } },
    { id: 'guard', text: 'Стоять в карауле у Кремля',
      fx: S => moveTo(S, 'front.civil'),
      result: 'Вы простояли ночь у ворот, слушая стрельбу. Через неделю дивизию погрузили в эшелоны: на Волгу, против чехов.' },
  ],
});

EV('lv.1919', {
  kind: 'key', when: { from: 1919.02, to: 1919.35 }, where: ['riga.city', 'livonia.village'],
  who: S => powerHere(S) === 'LSSR' && !openService(S),
  title: 'Советская Латвия',
  reads: ['origin'], writes: ['service', 'place', 'abroad', 'flags.*', 'roles', 'alive', 'death', 'people.*'],
  text: S => (village(S)
    ? 'В волости исполком: имения национализированы, хутора обложены хлебом. В лесах — отряды против красных, на западе — Калпак и ландесвер.'
    : 'Советская Латвия: Стучка, ревтрибунал, хлеб по карточкам. Домовладельцев выселяют, «баронов» берут в заложники.'),
  choices: [
    { id: 'red', text: 'В красные стрелки', when: male,
      fx: S => { S.service.push({ army: 'RKKA', from: S.t, to: null }); moveTo(S, 'front.civil'); addRole(S, 'lv.1919', eth(S) === 'latvian' ? 'latStrelok' : 'redArmy'); },
      result: S => (eth(S) === 'latvian'
        ? 'Своих в полку больше, чем русских. Воюете против своих же — тех, кто у Калпака.'
        : 'Команды — по-латышски, вы понимаете через слово. Против вас — латыши Калпака и немцы ландесвера.') },
    { id: 'kalpak', text: 'Пробраться к Калпаку, в латышский батальон', when: S => male(S) && eth(S) === 'latvian',
      roll: { p: 0.25,
        good: { fx: S => { S.service.push({ army: 'LV', from: S.t, to: null }); moveTo(S, 'front.civil'); addRole(S, 'lv.1919', 'kalpak'); },
          text: 'Через линию — ночью, по льду. В батальоне — гимназисты и бывшие стрелки. Есть нечего, патронов мало, зато все свои.' },
        bad: { fx: S => die(S, 'terror', 'Схватили на линии. Ревтрибунал.'), text: 'Схватили на линии. Ревтрибунал.' } } },
    { id: 'landeswehr', text: 'К ландесверу', when: S => male(S) && eth(S) === 'german',
      fx: S => { S.service.push({ army: 'BLW', from: S.t, to: null }); moveTo(S, 'front.civil'); },
      result: 'Офицеры — остзейские бароны, солдаты — гимназисты из Риги. Говорят только по-немецки.' },
    { id: 'shelter', text: 'Взять к себе семью без крова', when: female,
      fx: S => { const p = addPerson(S, 'friend', 'f', S.birth - 3, { stranger: true }); p.attitude = 2; },
      result: 'Отгородили простынёй угол у окна. По ночам соседка качает ребёнка, а днём ходит за хлебом на всех.' },
    { id: 'office', text: 'Служить в исполкоме', when: S => female(S) && literate(S),
      fx: S => setFlag(S, 'lsrClerk'),
      result: 'Протоколы, списки, печати. Весной красные уйдут, а списки — останутся.' },
    { id: 'wait', text: 'Переждать',
      result: 'Вы переждали. Весной власть сменилась, а вы — нет.' },
  ],
});

// =========================================================================== Poland, August 1920
EV('pl.1920', {
  kind: 'key', when: { from: 1920.55, to: 1920.63 }, where: ['warsaw.city', 'lodz.city'],
  who: S => powerHere(S) === 'PL' && !openService(S),
  title: 'Август двадцатого',
  reads: ['origin'], writes: ['service', 'place', 'flags.*', 'roles'],
  text: S => (S.place === 'warsaw.city'
    ? 'Красные у Радзимина, в двадцати километрах. На стенах «К оружию!», в храмах молятся всю ночь, добровольцы — гимназисты и рабочие.'
    : 'Красные под Варшавой. Лодзь притихла: фабрики стоят, на сборных пунктах очереди добровольцев.'),
  choices: [
    { id: 'volunteer', text: 'Записаться добровольцем', when: male,
      fx: S => {
        if (jewish(S)) { setFlag(S, 'jablonna'); addRole(S, 'pl.1920', 'jablonna'); }
        else { S.service.push({ army: 'PL', from: S.t, to: null }); moveTo(S, 'front.civil'); addRole(S, 'pl.1920', 'warsaw1920'); }
      },
      result: S => (jewish(S)
        ? 'Вас взяли в полк, а через неделю всех евреев полка отвели в лагерь в Яблонне — «для проверки». Война кончилась без вас.'
        : 'Винтовка, конфедератка, два дня учений. Через неделю — Радзимин.'),
      log: 'Доброволец 1920 года' },
    { id: 'nurse', text: 'Пойти сестрой в госпиталь', when: female,
      fx: S => { setFlag(S, 'nurse'); addRole(S, 'pl.1920', 'nurse'); },
      result: 'Раненых везут прямо с поля, на подводах. Вы не спите третьи сутки.' },
    { id: 'stay', text: 'Ждать, что будет',
      result: 'Вы ждали. Через неделю красных отбросили — и все заговорили о чуде на Висле.' },
  ],
});

// =========================================================================== Siberia, 1919
EV('siberia.1919', {
  kind: 'key', when: { from: 1919.05, to: 1919.9 }, where: ['siberia.village'],
  who: S => powerHere(S) === 'KOLCHAK' && !openService(S),
  title: 'Каратели',
  reads: ['wealth'], writes: ['service', 'place', 'flags.*', 'roles', 'health', 'wealth'],
  text: 'По сёлам ходят каратели: ищут дезертиров и партизан, за укрывательство — порка и постой. Ночью в окно стучат из тайги: просят хлеба.',
  choices: [
    { id: 'feed', text: 'Дать хлеба',
      roll: { p: 0.25,
        good: { fx: S => addRole(S, 'siberia.1919', 'partisanHelper'), text: 'Давали всю зиму. Никто не выдал.' },
        bad: { fx: S => { S.health = Math.max(1, S.health - 1); S.wealth = Math.max(0, S.wealth - 1); }, text: 'Кто-то донёс. Выпороли шомполами при всём селе, двор разорили.' } } },
    { id: 'go', text: 'Уйти в тайгу самому', when: male,
      fx: S => { S.service.push({ army: 'RKKA', from: S.t, to: null }); moveTo(S, 'front.civil'); setFlag(S, 'redPartisan'); addRole(S, 'siberia.1919', 'partisan'); },
      result: 'Землянка, костёр без дыма, командир с маузером. Вы теперь «бандит».' },
    { id: 'shut', text: 'Не открывать никому',
      result: 'Вы не открыли ни тем, ни другим. Зиму пережили — тихо, как мышь.' },
  ],
});

// =========================================================================== Volga, 1921
EV('volga.1921', {
  kind: 'key', when: { from: 1921.15, to: 1921.33 }, where: ['volga.colony'],
  who: S => soviet(S) && !openService(S),
  title: 'Набат',
  reads: ['origin'], writes: ['alive', 'death', 'record', 'flags.*', 'roles', 'people.*'],
  text: 'Развёрстку выбрали до семян. Весной колонии поднялись: бьют в набат, разоружают продотряды, жгут бумаги в сельсоветах. Из Саратова идут красные части.',
  choices: [
    { id: 'rise', text: 'Идти со всеми',
      roll: { p: 0.3,
        good: { fx: S => { addRole(S, 'volga.1921', 'volgaRising'); setFlag(S, 'rising1921'); },
          text: 'Две недели колония была свободна. Потом пришли части с пулемётами; вы успели уйти в степь и вернулись, когда всё утихло.' },
        bad: { fx: S => die(S, 'terror', 'Расстреляны по приговору трибунала.'),
          text: 'Расстреляны по приговору трибунала.' } } },
    { id: 'aside', text: 'Остаться в стороне',
      result: 'Вы не вышли. После усмирения половину мужчин колонии увезли; вас среди них нет.' },
    { id: 'grave', grave: true, text: 'Взять на душу то, о чём потом молчат',
      fx: S => {
        addRole(S, 'volga.1921', 'grave'); setFlag(S, 'informer1921');
        const n = addPerson(S, 'neighbor', 'm', S.birth - 10, { stranger: true });
        n.place = S.place; n.attitude = -2; learns(S, n.id, 'informer1921');
      },
      result: 'С тех пор при вас замолкают, едва речь зайдёт о набате.' },
  ],
});

// =========================================================================== hunger, 1921–1922
EV('famine.flee', {
  kind: 'key', when: { from: 1921.6, to: 1922.4 }, where: ['volga.colony', 'poltava.village'],
  who: S => soviet(S) && !openService(S) && (S.place === 'volga.colony' || S.t >= 1921.8),
  title: 'Голод',
  reads: ['people.*'], writes: ['place', 'alive', 'death', 'health', 'flags.*'],
  text: S => (S.place === 'volga.colony'
    ? 'Голод. В колонии хоронят каждый день, без гробов. Американцы открыли столовые — для детей. По дорогам уходят на юг, в Туркестан, и в Сибирь.'
    : 'Голод и здесь: засуха, а развёрстку взяли до зерна. Едят лебеду и жмых. Говорят, в Сибири хлеб есть.'),
  choices: [
    { id: 'east', text: 'Уходить в Сибирь',
      roll: { p: 0.2,
        good: { fx: S => { moveTo(S, 'siberia.village'); setFlag(S, 'famineRefugee'); }, text: 'Два месяца в теплушках и пешком. Дошли. Работаете за хлеб у старожилов.' },
        bad: { fx: S => die(S, 'famine', 'Не дошли: сняли с поезда в Самаре, в тифозный барак.'),
          text: 'Не дошли.' } } },
    { id: 'stay', text: 'Оставаться и ждать помощи',
      fx: S => { S.health = Math.max(1, S.health - 1); },
      result: 'Зиму прожили на американской кукурузе и на том, что не успели продать. Весной сеять было нечем.' },
    { id: 'kids', text: 'Отвести детей в американскую столовую',
      when: S => Object.values(S.people).some(p => p.alive && p.rel === 'child' && p.place === S.place),
      result: 'Детей кормят какао и белым хлебом. Вас — нет. Вы ждёте у дверей.' },
  ],
});

// =========================================================================== Volhynia, 1920
EV('volyn.1920', {
  kind: 'key', when: { from: 1920.45, to: 1920.75 }, where: ['lutsk.village', 'lutsk.town'],
  who: S => !openService(S),
  title: 'Фронт',
  reads: ['wealth'], writes: ['wealth', 'service', 'place', 'flags.*', 'roles'],
  text: 'Летом фронт прошёл через вас туда и обратно: сначала красная конница, потом снова поляки. Каждая армия забирала лошадей и хлеб, каждая искала тех, кто помогал другой.',
  choices: [
    { id: 'hide', text: 'Прятать коня и хлеб от всех',
      roll: { p: 0.4,
        good: { fx: () => {}, text: 'Коня продержали в лесу два месяца. Сберегли.' },
        bad: { fx: S => { S.wealth = Math.max(0, S.wealth - 1); }, text: 'Коня нашли — не те, так другие.' } } },
    { id: 'reds', text: 'Уйти с красными', when: S => male(S) && !jewish(S),
      fx: S => { S.service.push({ army: 'RKKA', from: S.t, to: null }); moveTo(S, 'front.civil'); addRole(S, 'volyn.1920', 'redVolunteer'); },
      result: 'Ушли с обозом на восток. Обратно, говорят, теперь не пустят: там Польша.' },
    { id: 'wait', text: 'Отсидеться',
      result: 'Отсиделись. Осенью граница легла восточнее вас: вы теперь в Польше.' },
  ],
});

// =========================================================================== going home, 1920–1922
// Riga peace (18.III.1921, art. 6) and the Latvian–Soviet treaty (11.VIII.1920): those born
// on the other side of the new border could opt for its citizenship and go. Audience: the birth
// place is now in Poland or Latvia, the hero lives under Soviet power. (❓1: terms of option.)
const OVER_BORDER = { warsaw: 'PL', lodz: 'PL', lutsk: 'PL', riga: 'LV', livonia: 'LV' };
const birthRegion = S => PLACES[S.origin.place].region;

EV('return.1921', {
  kind: 'key', when: { from: 1920.7, to: 1922.5 },
  who: S => {
    const target = OVER_BORDER[birthRegion(S)];
    if (!target || !soviet(S) || openService(S) || away(S)) return false;
    return controlAt(birthRegion(S), S.t) === target && S.t >= (target === 'LV' ? 1920.7 : 1921.3);
  },
  title: 'Оптация',
  reads: ['origin', 'people.*'], writes: ['place', 'flags.*', 'roles', 'people.*'],
  text: S => `Объявили: родившиеся там, где теперь ${OVER_BORDER[birthRegion(S)] === 'PL' ? 'Польша' : 'Латвия'}, могут просить о приёме в её гражданство и выезде. Нужно подать бумаги, пройти комиссию и ждать эшелона. Что дома — никто толком не знает.`,
  choices: [
    { id: 'go', text: S => `Ехать — ${PLACES[S.origin.place].name === 'Варшава' ? 'в Варшаву' : `туда, где родились`}`,
      fx: S => {
        const kin = Object.values(S.people).filter(p => p.alive && ['spouse', 'child'].includes(p.rel) && p.place === S.place);
        moveTo(S, S.origin.place);
        for (const p of kin) p.place = S.place;
        setFlag(S, 'optant'); addRole(S, 'return.1921', 'optant');
      },
      result: S => (Object.values(S.people).some(p => p.alive && ['mother', 'father', 'sibling'].includes(p.rel) && p.place === S.place)
        ? 'Эшелон шёл три недели. На вокзале вас никто не встречал, но дома дверь открыли, и вас узнали.'
        : 'Эшелон шёл три недели. Дома живут чужие люди; где родня — соседи не знают.'),
      log: 'Вернулся на родину по оптации' },
    { id: 'stay', text: 'Остаться',
      fx: S => setFlag(S, 'stayedSoviet'),
      result: 'Вы остались. Через несколько лет о том, что вы могли уехать, лучше не вспоминать вслух.',
      log: 'Не воспользовался оптацией' },
  ],
});
