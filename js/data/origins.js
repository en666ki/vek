// Origin data: who the hero can be born as. Weights follow docs/HISTORY.md §1
// (1897 census by mother tongue, rounded). All weights are relative within their table.

export const FIELDS = ['place', 'ethnicity', 'confession', 'estate', 'family', 'sex'];

export const LABELS = {
  place: {
    'ryazan.village': 'Рязанская губерния, село',
    'spb.city': 'Санкт-Петербург',
    'kiev.shtetl': 'Киевская губерния, местечко Фастов',
    'poltava.village': 'Полтавская губерния, село',
    'lutsk.village': 'Волынская губерния, Луцкий уезд, село',
    'lutsk.town': 'Волынская губерния, Луцк',
    'riga.city': 'Рига',
    'livonia.village': 'Лифляндская губерния, Венденский уезд, волость',
    'warsaw.city': 'Варшава',
    'lodz.city': 'Лодзь',
    'volga.colony': 'Самарская губерния, немецкая колония на Волге',
  },
  ethnicity: {
    russian: 'русский', ukrainian: 'украинец', jewish: 'еврей', polish: 'поляк',
    latvian: 'латыш', german: 'немец', czech: 'чех',
  },
  confession: {
    orthodox: 'православие', oldbeliever: 'старообрядчество', judaism: 'иудаизм',
    catholic: 'католицизм', lutheran: 'лютеранство',
  },
  estate: {
    peasant: 'крестьяне', cossack: 'малороссийские казаки', meshchane: 'мещане',
    merchant: 'купечество', clergy: 'духовенство', noble: 'дворянство', honorary: 'почётные граждане',
  },
  family: {
    farmer: 'хлебопашество', otkhodnik: 'отход на заработки', farmhand: 'батрачество',
    worker: 'фабричный рабочий', craftsman: 'ремесло', shopkeeper: 'лавка, мелкая торговля',
    trader: 'оптовая торговля', priest: 'приходской священник', official: 'государственная служба',
    landowner: 'имение', melamed: 'учительство в хедере', colonist: 'хлеб и сарпинка',
  },
  sex: { m: 'мальчик', f: 'девочка' },
};

// Region of each place: the key for world history (control, crises).
export const PLACE_REGION = {
  'ryazan.village': 'ryazan', 'spb.city': 'spb', 'kiev.shtetl': 'kiev', 'poltava.village': 'poltava',
  'lutsk.village': 'lutsk', 'lutsk.town': 'lutsk', 'riga.city': 'riga', 'livonia.village': 'livonia',
  'warsaw.city': 'warsaw', 'lodz.city': 'lodz', 'volga.colony': 'volga',
};

// Prior over places. Uniform by region (gameplay choice, not demography): Volhynia and Poland
// have two places each, so each place gets half the region weight.
export const PLACE_W = {
  'ryazan.village': 2, 'spb.city': 2, 'kiev.shtetl': 2, 'poltava.village': 2,
  'lutsk.village': 1, 'lutsk.town': 1, 'riga.city': 1, 'livonia.village': 1,
  'warsaw.city': 1, 'lodz.city': 1, 'volga.colony': 2,
};

// P(ethnicity | place). Approximate shares, ~ marks in HISTORY.md.
export const ETH_W = {
  'ryazan.village': { russian: 100 },
  'spb.city': { russian: 82, german: 4, polish: 3, latvian: 1, jewish: 1.5 },
  'kiev.shtetl': { jewish: 60, ukrainian: 30, polish: 5, russian: 5 },
  'poltava.village': { ukrainian: 93, jewish: 4, russian: 3 },
  'lutsk.village': { ukrainian: 66, german: 14, polish: 11, czech: 2, russian: 3 },
  'lutsk.town': { jewish: 55, ukrainian: 15, polish: 15, russian: 15 },
  'riga.city': { latvian: 42, german: 25, russian: 17, jewish: 6, polish: 5 },
  'livonia.village': { latvian: 90, german: 5, russian: 5 },
  'warsaw.city': { polish: 60, jewish: 33, russian: 4, german: 2 },
  'lodz.city': { polish: 35, jewish: 30, german: 30 },
  'volga.colony': { german: 100 },
};

// P(confession | ethnicity), optionally overridden per place.
export const CONF_W = {
  russian: { orthodox: 97, oldbeliever: 3 },
  ukrainian: { orthodox: 100 },
  jewish: { judaism: 100 },
  polish: { catholic: 100 },
  latvian: { lutheran: 85, orthodox: 15 },
  german: { lutheran: 85, catholic: 15 },
  czech: { catholic: 80, orthodox: 20 },
};
export const CONF_W_PLACE = {
  'volga.colony': { german: { lutheran: 67, catholic: 33 } },
  'riga.city': { russian: { orthodox: 75, oldbeliever: 25 } },
};

// P(estate | ethnicity, place kind). Place kind = suffix after the dot.
export const ESTATE_W = {
  russian: {
    village: { peasant: 94, clergy: 6 },
    city: { peasant: 60, meshchane: 20, noble: 8, merchant: 5, honorary: 4, clergy: 3 },
    town: { meshchane: 60, peasant: 20, noble: 10, clergy: 10 },
    shtetl: { meshchane: 50, peasant: 30, clergy: 20 },
  },
  ukrainian: {
    village: { peasant: 60, cossack: 34, clergy: 6 },
    shtetl: { peasant: 70, meshchane: 25, clergy: 5 },
    town: { meshchane: 60, peasant: 35, clergy: 5 },
  },
  jewish: {
    shtetl: { meshchane: 92, merchant: 8 },
    town: { meshchane: 90, merchant: 10 },
    city: { meshchane: 85, merchant: 12, honorary: 3 },
    village: { meshchane: 100 },
  },
  polish: {
    city: { meshchane: 55, peasant: 25, noble: 12, merchant: 5, honorary: 3 },
    village: { peasant: 60, noble: 40 }, // petty szlachta was common in Volhynia
    town: { meshchane: 60, noble: 40 },
    shtetl: { meshchane: 60, noble: 40 },
  },
  latvian: { village: { peasant: 100 }, city: { peasant: 55, meshchane: 40, merchant: 5 } },
  german: {
    colony: { peasant: 100 },
    village: { peasant: 100 },
    city: { meshchane: 50, merchant: 20, noble: 20, honorary: 10 },
  },
  czech: { village: { peasant: 100 } },
};

// P(family occupation | estate, ethnicity). '*' is the default for any ethnicity.
export const FAMILY_W = {
  peasant: {
    '*': { farmer: 70, otkhodnik: 20, farmhand: 10 },
    latvian: { farmer: 50, farmhand: 50 },
    german: { colonist: 85, farmhand: 15 },
    _city: { worker: 80, craftsman: 20 }, // peasants by estate living in a city
  },
  cossack: { '*': { farmer: 100 } },
  meshchane: {
    '*': { craftsman: 50, shopkeeper: 30, worker: 20 },
    jewish: { craftsman: 50, shopkeeper: 35, melamed: 10, worker: 5 },
  },
  merchant: { '*': { trader: 70, shopkeeper: 30 } },
  honorary: { '*': { trader: 50, official: 50 } },
  clergy: { '*': { priest: 100 } },
  noble: { '*': { official: 60, landowner: 40 }, polish: { landowner: 50, official: 20, craftsman: 30 } },
};

export const SEX_W = { m: 51, f: 49 };

// Hard rules. Each returns an error string for an impossible combination, or null.
// The generator never yields a combination that violates them (tests enforce it).
export const ORIGIN_RULES = [
  o => (o.confession === 'judaism') !== (o.ethnicity === 'jewish') ? 'иудаизм ⇔ еврей' : null,
  o => o.estate === 'cossack' && !(o.ethnicity === 'ukrainian' && o.place === 'poltava.village')
    ? 'казаки — только украинцы Полтавщины' : null,
  o => o.estate === 'clergy' && o.confession !== 'orthodox' ? 'духовное сословие в срезе — только православное' : null,
  o => o.ethnicity === 'jewish' && ['noble', 'cossack', 'peasant', 'clergy'].includes(o.estate)
    ? 'еврей не может быть дворянином, казаком, крестьянином или духовным лицом' : null,
  o => o.ethnicity === 'jewish' && o.place === 'spb.city' && o.estate === 'meshchane' && o.family !== 'craftsman'
    ? 'еврею вне черты оседлости жить можно только по праву: купец, ремесленник, почётный гражданин' : null,
  o => o.place === 'volga.colony' && o.ethnicity !== 'german' ? 'колония — немецкая' : null,
  o => o.family === 'colonist' && o.place !== 'volga.colony' && o.place !== 'lutsk.village'
    ? 'колонисты — Поволжье и Волынь' : null,
];

// Name pools by ethnicity and sex. Surnames are shared by the family.
export const NAMES = {
  russian: {
    m: ['Иван', 'Василий', 'Пётр', 'Николай', 'Михаил', 'Алексей', 'Фёдор', 'Григорий', 'Степан', 'Яков', 'Егор', 'Сергей', 'Дмитрий', 'Андрей', 'Семён'],
    f: ['Мария', 'Анна', 'Пелагея', 'Евдокия', 'Татьяна', 'Прасковья', 'Агафья', 'Анастасия', 'Ольга', 'Матрёна', 'Варвара', 'Ксения', 'Дарья', 'Акулина', 'Василиса'],
    sur: ['Кузнецов', 'Сорокин', 'Ермаков', 'Белоусов', 'Лапин', 'Голубев', 'Никитин'],
  },
  ukrainian: {
    m: ['Остап', 'Грицько', 'Тарас', 'Охрим', 'Панас', 'Семён', 'Василь', 'Андрий', 'Петро', 'Данило', 'Мыкола', 'Опанас', 'Трохим', 'Лука', 'Корній'],
    f: ['Оксана', 'Ганна', 'Одарка', 'Явдоха', 'Параска', 'Горпина', 'Катря', 'Мотря', 'Христя', 'Олена', 'Марина', 'Текля', 'Устя', 'Килина', 'Приська'],
    sur: ['Кравченко', 'Шевчук', 'Бондаренко', 'Ткаченко', 'Гуменюк', 'Лысенко', 'Пономаренко'],
  },
  jewish: {
    m: ['Мойше', 'Хаим', 'Борух', 'Янкель', 'Лейб', 'Шмуэль', 'Арон', 'Ицхок', 'Беньямин', 'Залман', 'Нухим', 'Гершл', 'Велвл', 'Шлойме'],
    f: ['Двойра', 'Хая', 'Ривка', 'Сура', 'Малка', 'Фейга', 'Брайна', 'Эстер', 'Рохл', 'Песя', 'Голда', 'Лея', 'Хана', 'Бейла', 'Цирл'],
    sur: ['Рабинович', 'Каган', 'Гольдберг', 'Фридман', 'Шапиро', 'Лившиц', 'Зильберман'],
  },
  polish: {
    m: ['Ян', 'Станислав', 'Юзеф', 'Казимир', 'Владислав', 'Антоний', 'Франциск', 'Тадеуш', 'Збигнев', 'Болеслав', 'Мечислав', 'Игнаций', 'Вацлав'],
    f: ['Мария', 'Зофья', 'Гелена', 'Ядвига', 'Станислава', 'Ванда', 'Янина', 'Ирена', 'Барбара', 'Леокадия', 'Францишка', 'Агнешка', 'Стефания'],
    sur: ['Ковальский', 'Новак', 'Вишневский', 'Зелинский', 'Левандовский', 'Домбровский'],
  },
  latvian: {
    m: ['Янис', 'Карлис', 'Петерис', 'Андрейс', 'Арвидс', 'Фрицис', 'Эдуардс', 'Вилис', 'Екабс', 'Мартиньш', 'Кришьянис', 'Роберт', 'Юлийс', 'Альфредс'],
    f: ['Анна', 'Мария', 'Эмилия', 'Лизе', 'Милда', 'Эльза', 'Катрина', 'Лавиза', 'Минна', 'Берта', 'Аустра', 'Зента', 'Велта', 'Лиена', 'Марта'],
    sur: ['Берзиньш', 'Калниньш', 'Озолиньш', 'Лиепиньш', 'Круминьш', 'Зариньш'],
  },
  german: {
    m: ['Иоганн', 'Генрих', 'Якоб', 'Фридрих', 'Георг', 'Конрад', 'Петер', 'Адам', 'Давид', 'Вильгельм', 'Кристиан', 'Филипп', 'Андреас', 'Эмануэль'],
    f: ['Катарина', 'Элизабет', 'Мария', 'Маргарета', 'Анна', 'Кристина', 'Амалия', 'Доротея', 'Сусанна', 'Барбара', 'Луиза', 'Регина', 'Паулина', 'Эмилия'],
    sur: ['Шмидт', 'Мюллер', 'Вебер', 'Беккер', 'Шефер', 'Вагнер', 'Леман'],
  },
  czech: {
    m: ['Йозеф', 'Вацлав', 'Франтишек', 'Карел', 'Антонин', 'Ян', 'Ярослав', 'Иржи', 'Вацлав', 'Людвик', 'Богумил', 'Франц', 'Станислав', 'Томаш'],
    f: ['Мария', 'Анна', 'Божена', 'Людмила', 'Ружена', 'Йозефа', 'Барбора', 'Катержина', 'Терезие', 'Власта', 'Зденка', 'Франтишка', 'Алжбета', 'Ганна'],
    sur: ['Новак', 'Дворжак', 'Свобода', 'Черный', 'Прохазка'],
  },
};

// Female form of a family surname.
export function femSurname(eth, sur) {
  if (/(ов|ев|ин|ёв)$/.test(sur)) return sur + 'а';
  if (/ский$/.test(sur)) return sur.replace(/ский$/, 'ская');
  if (eth === 'latvian') return sur.replace(/ньш$/, 'ня').replace(/ш$/, 'а');
  if (eth === 'czech' && /ый$/.test(sur)) return sur.replace(/ый$/, 'ая');
  if (eth === 'czech' && !/а$/.test(sur)) return sur + 'ова';
  return sur;
}

// Infant mortality (per 1000 born) by group, HISTORY.md §2. Mortality from 1 to 8 is taken
// as half of infant mortality on top (rough; to be calibrated).
export function infantMortality(o) {
  if (o.confession === 'judaism') return 135;
  if (o.confession === 'lutheran') return 145;
  if (o.confession === 'catholic') return 190;
  if (o.ethnicity === 'ukrainian') return 215;
  if (o.place === 'spb.city') return o.estate === 'noble' || o.estate === 'merchant' ? 150 : 250;
  return 300; // Orthodox / Old Believer, central Russia
}

// Children a mother bears, inclusive range.
export function birthsRange(o) {
  if (o.place.endsWith('.city')) return [3, 7];
  if (o.confession === 'lutheran') return [4, 8];
  if (o.confession === 'judaism') return [5, 9];
  return [6, 11];
}
