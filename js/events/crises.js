// Crises: what the background risk turns into. Every crisis offers at least two real
// options (the engine enforces it); money, faith, place and age change what is possible.
// Several variants per cause keep repeated illnesses from reading the same.

import { EV } from '../engine/events.js';
import { die, setFlag, addPerson, learns, ageAt, has } from '../engine/state.js';

const village = S => /\.(village|colony)$/.test(S.place);
// in an army there is no home to lie in and no doctor to pay: the infirmary and the baggage train
const army = S => /^front\./.test(S.place);
// zemstvo hospitals: CONTENT.md Т4
const zemstvoHere = S => S.t < 1918 && (['ryazan.village', 'poltava.village', 'volga.colony'].includes(S.place) || (S.place === 'lutsk.village' && S.t >= 1911.5));
const faithWord = S => ({ orthodox: 'батюшку', oldbeliever: 'начётчика', judaism: 'раввина', catholic: S.origin.ethnicity === 'polish' ? 'ксёндза' : 'патера', lutheran: 'пастора' })[S.origin.confession];

// A deadly roll: survive with health loss, or die with the given text.
const deadly = (p, cause, deathText, okText = 'Выжили. Сил стало меньше.') => ({
  p,
  good: { fx: S => { S.health = Math.max(1, S.health - 1); }, text: okText },
  bad: { fx: S => die(S, cause, deathText), text: deathText },
});

// Healers available everywhere: a doctor for money, the zemstvo hospital for free but far,
// prayer and home remedies.
function careChoices(cause, base, deathText) {
  return [
    { id: 'doctor', text: 'Звать доктора, отдать последние деньги', when: S => !army(S), req: S => S.wealth >= 1 || 'денег на доктора нет',
      fx: S => { S.wealth -= 1; }, roll: deadly(base * 0.55, cause, deathText) },
    { id: 'hospital', text: S => (army(S) ? 'Проситься в лазарет' : zemstvoHere(S) ? 'Везти в земскую больницу' : village(S) ? 'Везти в больницу в город' : 'В больницу'),
      roll: deadly(base * 0.75, cause, deathText, 'Фельдшер ругался, что поздно привезли, но выходили.') },
    { id: 'pray', text: S => `Звать ${faithWord(S)}, молиться`,
      fx: S => { S.faith = Math.min(3, S.faith + 1); }, roll: deadly(base, cause, deathText, 'Долго лежали без сна. К рассвету жар спал.') },
    { id: 'home', text: S => (army(S) ? 'Отлёживаться в обозе' : 'Отлёживаться дома, травами'), roll: deadly(base, cause, deathText) },
  ];
}

EV('crisis.illness.child', {
  kind: 'crisis', cause: 'illness', age: [8, 14],
  title: 'Горячка',
  reads: ['wealth', 'faith'], writes: ['alive', 'death', 'health', 'wealth', 'faith'],
  text: S => `Горло обложило, жар такой, что от вас не отходят ни днём ни ночью. ${S.t < 1918 ? 'В соседнем доме двое ребят уже от дифтерита померли.' : ''}`,
  choices: careChoices('illness', 0.3, 'Не выходили.'),
});

EV('crisis.illness.adult', {
  kind: 'crisis', cause: 'illness', age: [15, 49],
  title: 'Болезнь',
  reads: ['wealth', 'faith'], writes: ['alive', 'death', 'health', 'wealth', 'faith'],
  text: S => (S.health <= 2
    ? 'С утра не подняться с постели. Работать не можете, а работать надо.'
    : 'Простыли на работе. Кашель с кровью, ночью жар. Соседи шепчутся: чахотка.'),
  choices: careChoices('illness', 0.35, 'Болезнь взяла своё.'),
});

EV('crisis.illness.elder', {
  kind: 'crisis', cause: 'illness', age: [50, 66], // A two-year step can present an illness that began at 64.
  title: 'Сердце',
  reads: ['wealth', 'faith'], writes: ['alive', 'death', 'health', 'wealth', 'faith'],
  text:S=>S.done['crisis.illness.elder']?'На лестнице снова пришлось остановиться. Вы уже знаете, сколько ступенек осталось до площадки.':'Схватило за грудиной так, что сели прямо на улице. Говорят — грудная жаба.',
  choices: careChoices('illness', 0.35, 'Сердце не выдержало.'),
});

EV('crisis.oldage', {
  kind: 'crisis', cause: 'oldage', age: [65, 120],
  title: 'Старость',
  reads: ['people.*'], writes: ['alive', 'death', 'faith'],
  text: S => `Вам ${ageAt(S)}. ${S.done['century.1998']?'На тумбочке лежит сложенный вчетверо лист со столетием вашей жизни.':has(S,'bundle')?'На тумбочке лежит узелок со старыми бумагами.':has(S,'played')?'На тумбочке забыли кассету.':'На тумбочке остыл чай.'} ${Object.values(S.people).some(p => p.alive && p.place === S.place && ['spouse','child','sibling'].includes(p.rel)) ? 'За дверью шепчутся свои. Ступают тихо, обходят скрипучую половицу.' : 'В коридоре слышны шаги. У вашей двери они замедляются и снова идут дальше.'}`,
  choices: [
    { id: 'family', text: 'Собрать своих, сказать, что хотели',
      when: S => Object.values(S.people).some(p => p.alive && p.place === S.place && ['spouse', 'child', 'sibling'].includes(p.rel)),
      fx: S => die(S, 'oldage', 'Умерли в своей постели, при своих.'),
      result: S => `Пришли все, кто был рядом: ${Object.values(S.people).filter(p => p.alive && p.place === S.place && ['spouse', 'child', 'sibling'].includes(p.rel)).map(p => p.first).join(', ')}. Вы сказали, что хотели. Не всё.` },
    { id: 'faith', text: S => `Позвать ${faithWord(S)}`,
      fx: S => { S.faith = 3; die(S, 'oldage', 'Умерли с молитвой.'); },
      result: S => (S.t > 1930 && S.t < 1990 && ['ryazan','volga','spb','siberia','moscow','kiev','poltava'].includes(S.place.split('.')[0]) ? 'Пришёл тайком, к ночи, без облачения. Прочитал что положено. Ушёл до света.' : 'Пришёл, прочитал что положено. Вы слушали и не боялись.') },
    { id: 'remember', text: 'Перебрать старые письма и карточки',
      fx: S => die(S, 'oldage', 'Умерли над старыми письмами.'),
      result: S => has(S,'original') ? 'Старая плёнка остановилась. Последнее, что было на ней слышно, — ваш смех.' :
        has(S,'confided') ? 'Между карточками нашёлся лист с вопросами. На все вы успели ответить.' :
        'Между бумагами — обрывок календаря. На нём карандашом выведено одно слово: «'+S.hero.first+'».' },
    { id: 'alone', text: 'Никого не звать',
      fx: S => die(S, 'oldage', 'Умерли тихо, никого не потревожив.'),
      result: 'Вы лежите и слушаете, как за стеной живут другие. Это не страшно.' },
  ],
});

EV('crisis.cholera', {
  kind: 'crisis', cause: 'cholera',
  title: 'Холера',
  reads: ['wealth', 'faith'], writes: ['alive', 'death', 'health', 'wealth', 'faith'],
  text: 'Холера. Утром человек на ногах, к вечеру синий. Городская управа велит воду кипятить и белить нужники известью; кто попроще — не верят, что от воды.',
  choices: [
    { id: 'boil', text: 'Кипятить воду, мыть руки, как велят доктора', roll: deadly(0.05, 'cholera', 'Не уберегла и кипячёная вода.', 'Обошло стороной.') },
    { id: 'leave', text: 'Уехать к родне, пока не уймётся', req: S => S.wealth >= 1 || 'не на что ехать',
      fx: S => { S.wealth -= 1; }, roll: deadly(0.03, 'cholera', 'Холера доехала вместе с вами.', 'Переждали.') },
    { id: 'pray', text: S => (['orthodox', 'oldbeliever'].includes(S.origin.confession) ? 'Ходить крестным ходом, как все' : 'Молиться вместе со всеми'), fx: S => { S.faith = Math.min(3, S.faith + 1); },
      roll: deadly(0.15, 'cholera', 'Умерли от холеры через три дня.', 'Обошло стороной.') },
  ],
});

EV('crisis.flu', {
  kind: 'crisis', cause: 'flu',
  title: 'Испанка',
  reads: ['wealth'], writes: ['alive', 'death', 'health', 'wealth'],
  text: 'Испанская болезнь. Сначала как простуда, потом лицо синеет. Молодых косит хуже стариков.',
  choices: [
    { id: 'lie', text: 'Лечь и не вставать, пока не отпустит', roll: deadly(0.12, 'flu', 'Испанка.') },
    { id: 'work', text: 'Работать дальше — некому больше',
      roll: deadly(0.25, 'flu', 'Свалились прямо на работе и больше не встали.', 'Перемогли на ногах. Сердце с тех пор шалит.') },
  ],
});

EV('crisis.typhus', {
  kind: 'crisis', cause: 'epidemic',
  title: 'Тиф',
  reads: [], writes: ['alive', 'death', 'health', 'wealth'],
  text: 'Сыпной тиф. Вошь на воротнике — и через неделю бред. Бараки переполнены, на вокзалах лежат вповалку.',
  choices: [
    { id: 'barrack', text: 'В тифозный барак', roll: deadly(0.22, 'typhus', 'Умерли в бараке на третьей неделе.') },
    { id: 'home', text: S => (army(S) ? 'Ехать дальше с эшелоном, в теплушке' : 'Отлёживаться дома'), roll: deadly(0.32, 'typhus', 'Умерли от сыпного тифа.') },
    { id: 'burn', text: 'Сжечь одежду, обрить голову — и не ложиться', req: S => S.health >= 3 || 'нет сил держаться на ногах',
      roll: deadly(0.18, 'typhus', 'Тиф догнал через месяц.', 'Обошлось. Вы сами не верите.') },
  ],
});

EV('crisis.famine', {
  kind: 'crisis', cause: 'famine',
  title: 'Голод',
  reads: ['wealth'], writes: ['alive', 'death', 'health', 'wealth', 'record'],
  text: S => `Хлеба нет с осени. Едят лебеду, кору, жмых. ${S.t < 1923 ? 'Говорят, американцы открыли столовые для детей.' : 'Последние вещи уже отнесли на базар.'}`,
  choices: [
    { id: 'cow', text: 'Резать последнюю скотину', when: village, req: S => S.wealth >= 1 || 'скотины не осталось',
      fx: S => { S.wealth -= 1; }, roll: deadly(0.1, 'famine', 'Не хватило и этого.') },
    { id: 'share', text: 'Сложить припасы с соседями и варить на всех',
      roll: deadly(S => has(S, 'reserve') || has(S, 'fed') ? 0.05 : has(S, 'sharedTable') ? 0.08 : 0.19, 'famine', 'На всех не хватило.', 'По очереди ходили за водой. Миску выскребали деревянной ложкой до бела.') },
    { id: 'beg', text: 'Менять вещи на хлеб, ходить по дворам', roll: deadly(0.3, 'famine', 'Вас нашли на дороге весной.') },
    { id: 'glean', text: 'Ночью резать колоски на колхозном поле', when: S => village(S) && S.t >= 1932,
      roll: { p: 0.3,
        good: { fx: S => { S.health = Math.max(1, S.health - 1); }, text: 'Не поймали. Дотянули до нового хлеба.' },
        bad: { fx: S => { S.record.push({ t: S.t, article: 'подозрение в хищении зерна', term: 0 }); S.health = Math.max(1, S.health - 1); },
          text: 'Составили протокол. До суда дело не дошло, но фамилия осталась в книге.' } } },
    { id: 'go', text: 'Уйти туда, где есть хлеб', when: S => S.t < 1932,
      roll: deadly(0.22, 'famine', 'Не дошли.', 'Дошли и вернулись, когда отпустило.') },
  ],
});

// -------------------------------------------------------------- war
EV('crisis.battle', {
  kind: 'crisis', cause: 'battle',
  title: 'Бой',
  reads: ['service', 'flags.*'], writes: ['alive', 'death', 'health', 'flags.*', 'people.*'],
  text: S => (has(S, 'veteran')
    ? 'Опять наступление. Немецкая артиллерия бьёт по окопам с утра, а патронов выдали по пятнадцать штук.'
    : 'Первый бой. Германские пушки бьют так, что земля прыгает. Взводный кричит что-то, слов не разобрать.'),
  choices: [
    { id: 'attack', text: 'Подняться в атаку вместе со всеми',
      roll: { p: 0.2,
        good: { fx: S => { setFlag(S, 'veteran'); setFlag(S, 'georgeCross'); S.health = Math.max(1, S.health - 1); },
          text: 'Взяли первую линию. Ротный представил к Георгию. Осколок в плече вынули в лазарете.' },
        bad: { fx: S => die(S, 'battle', 'Убиты в атаке. Похоронка дошла до дома через два месяца.'), text: 'Убиты в атаке.' } } },
    { id: 'down', text: 'Залечь и переждать огонь',
      roll: { p: 0.12,
        good: { fx: S => setFlag(S, 'veteran'), text: 'Отлежались. Взводного убило, вас — нет.' },
        bad: { fx: S => die(S, 'battle', 'Снаряд лёг прямо в окоп.'), text: 'Снаряд лёг прямо в окоп.' } } },
    { id: 'carry', text: 'Вытащить раненого товарища',
      roll: { p: 0.18,
        good: { fx: S => {
          setFlag(S, 'veteran');
          const p = addPerson(S, 'friend', 'm', 1888 + Math.floor((S.t * 7) % 9), { stranger: true, ethnicity: 'russian' });
          p.place = S.place; p.attitude = 2; learns(S, p.id, 'ww1');
        }, text: 'Дотащили его до перевязочного. Он запомнит.' },
        bad: { fx: S => die(S, 'battle', 'Убиты, вынося раненого.'), text: 'Не дотащили — ни его, ни себя.' } } },
  ],
});


// -------------------------------------------------------------- the civil war
// A battle in any army of 1918–1921. Surrender may mean a bullet or a new army: men went over
// to the other side by whole companies.
// Whom an army faces depends on the year: the Red Army fought the Czechs and the Volga Whites
// in 1918, Kolchak and Denikin in 1919, the Poles and Wrangel in 1920.
function enemyOf(S, a) {
  if (a !== 'RKKA') return { army: 'RKKA', word: 'красные' };
  if (S.t < 1918.95) return { army: 'WHITE_E', word: 'чехи и белые' };
  if (S.t < 1920.0) return /^(siberia|volga)/.test(S.origin.place) ? { army: 'WHITE_E', word: 'колчаковцы' } : { army: 'WHITE_S', word: 'добровольцы' };
  // a text may be rendered twice: the choice of front is drawn from the date, not the RNG
  if (S.t >= 1920.3 && S.t < 1920.75 && Math.floor(S.t * 365) % 2 === 0) return { army: 'PL', word: 'поляки' };
  return { army: 'WHITE_S', word: 'врангелевцы' };
}

EV('crisis.civilbattle', {
  kind: 'crisis', cause: 'civilbattle',
  title: 'Бой',
  reads: ['service', 'flags.*'], writes: ['alive', 'death', 'health', 'service', 'roles', 'flags.*', 'place'],
  text: S => {
    const a = S.service.find(s => s.to == null)?.army;
    return `${has(S, 'civilVeteran') ? 'Опять бой.' : 'Первый бой этой войны.'} С той стороны — ${enemyOf(S, a).word}. ${has(S, 'civilVeteran') ? 'За рекой остался обоз. В суматохе потерялся паренёк, с которым вы делили хлеб. Никто даже фамилии его не знает.' : 'Свои и чужие одеты одинаково. Вы впервые разбираете в криках с той стороны каждое слово.'}`;
  },
  choices: [
    { id: 'attack', text: 'Подняться в атаку вместе со всеми',
      roll: { p: 0.16,
        good: { fx: S => { setFlag(S, 'civilVeteran'); S.health = Math.max(1, S.health - 1); }, text: 'Выбили их из села. Через три дня отдали обратно.' },
        bad: { fx: S => die(S, 'battle', 'Убиты в атаке. Где похоронены — не знает никто.'), text: 'Убиты в атаке.' } } },
    { id: 'down', text: 'Залечь и переждать',
      roll: { p: 0.1,
        good: { fx: S => setFlag(S, 'civilVeteran'), text: 'Отлежались в овраге до темноты. Половина роты разбежалась.' },
        bad: { fx: S => die(S, 'battle', 'Пулемёт нашёл вас в овраге.'), text: 'Пулемёт нашёл вас в овраге.' } } },
    // after the Whites are gone, a Red soldier has nobody to go over to
    // a Jew taken by the Whites or the Poles was not offered a place in their ranks
    { id: 'surrender', text: 'Поднять руки', when: S => !(S.service.find(x => x.to == null)?.army === 'RKKA' && (S.t >= 1920.75 || S.origin.confession === 'judaism')),
      roll: { p: 0.3,
        good: { fx: S => {
          const s = S.service.find(x => x.to == null);
          const other = enemyOf(S, s.army).army;
          s.to = S.t;
          S.service.push({ army: other, from: S.t + 0.01, to: null });
          S.roles.push({ ev: 'crisis.civilbattle', role: 'switchedSides', t: S.t });
          setFlag(S, 'switchedSides');
        }, text: 'Пленных построили. Офицеров отвели в сторону. Остальным сказали: «Кто с нами — шаг вперёд». Вы шагнули.' },
        bad: { fx: S => die(S, 'terror', 'Пленных в тот день не брали.'), text: 'Пленных в тот день не брали.' } } },
  ],
});
