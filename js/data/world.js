// World model: who controls each region when, how fast time runs, crises, figures.
// Time is a decimal year: 1917.0 = 1 January 1917, month m starts at year + (m-1)/12.
// Dates of power changes: HISTORY.md §5 and §7 (round 2). Unconfirmed dates are marked ❓.

export const BIRTH_YEAR = 1898;
export const START_T = 1906.5;   // July 1906, hero is 8
export const END_T = 1999;       // hard stop: nobody born in 1898 plays past this

// Powers. `soviet` marks the states where Soviet campaigns (anketa, purges, kolkhoz) apply.
export const POWERS = {
  RE: { name: 'Российская империя', talk: 'Государь император' },
  RR: { name: 'Российская республика (Временное правительство)', talk: 'Временное правительство' },
  RSFSR: { name: 'РСФСР', soviet: true, talk: 'большевики, Совнарком' },
  UkrSSR: { name: 'Украинская ССР', soviet: true, talk: 'большевики' },
  LSSR: { name: 'Советская Латвия', soviet: true, talk: 'красные, Стучка' },
  USSR: { name: 'СССР', soviet: true, talk: 'советская власть' },
  UNR: { name: 'Украинская Народная Республика', talk: 'Рада, Директория' },
  HETMAN: { name: 'Украинская держава', talk: 'гетман Скоропадский и немцы' },
  WHITE: { name: 'Вооружённые силы Юга России', talk: 'добровольцы, Деникин' },
  SIB: { name: 'Временное Сибирское правительство', talk: 'сибирское правительство, чехословаки' },
  KOLCHAK: { name: 'Российское государство (Колчак)', talk: 'Верховный правитель, адмирал Колчак' },
  PL: { name: 'Польская Республика', talk: 'Польша' },
  LV: { name: 'Латвийская Республика', talk: 'латвийское правительство' },
  DE_OCC: { name: 'германская оккупация', talk: 'немцы' },
  AH_OCC: { name: 'австро-венгерская оккупация', talk: 'австрийцы' },
  RF: { name: 'Российская Федерация', talk: 'Россия' },
  UA: { name: 'Украина', talk: 'Украина' },
  ABROAD: { name: 'заграница', talk: 'чужая страна' },
  ARMY: { name: 'действующая армия', talk: 'фронт, начальство' },
};

// Control timelines per region: [[from, power], ...], sorted.
export const CONTROL = {
  ryazan: [[1906, 'RE'], [1917.17, 'RR'], [1917.83, 'RSFSR'], [1922.96, 'USSR'], [1991.95, 'RF']],
  spb: [[1906, 'RE'], [1917.17, 'RR'], [1917.83, 'RSFSR'], [1922.96, 'USSR'], [1991.95, 'RF']],
  moscow: [[1906, 'RE'], [1917.17, 'RR'], [1917.83, 'RSFSR'], [1922.96, 'USSR'], [1991.95, 'RF']],
  // Kiev: the Reds (Muravyov) 8.II–1.III.1918 NS, then the UNR returns with the Germans
  kiev: [[1906, 'RE'], [1917.17, 'RR'], [1918.0, 'UNR'], [1918.105, 'UkrSSR'], [1918.16, 'UNR'], [1918.32, 'HETMAN'], [1918.95, 'UNR'],
    [1919.1, 'UkrSSR'], [1919.67, 'WHITE'], [1919.96, 'UkrSSR'], [1920.35, 'PL'], [1920.45, 'UkrSSR'],
    [1922.96, 'USSR'], [1941.71, 'DE_OCC'], [1943.87, 'USSR'], [1991.65, 'UA']],
  // Poltava: the Reds from 19–20.I.1918; the UNR and the Germans back in spring (❓ date)
  poltava: [[1906, 'RE'], [1917.17, 'RR'], [1918.0, 'UNR'], [1918.05, 'UkrSSR'], [1918.25, 'UNR'], [1918.32, 'HETMAN'], [1918.95, 'UNR'],
    [1919.1, 'UkrSSR'], [1919.55, 'WHITE'], [1919.96, 'UkrSSR'], [1922.96, 'USSR'],
    [1941.72, 'DE_OCC'], [1943.72, 'USSR'], [1991.65, 'UA']],
  // ❓ Lutsk under the Red Army in summer 1920 — dates not confirmed, not modelled yet
  lutsk: [[1906, 'RE'], [1915.67, 'AH_OCC'], [1916.45, 'RE'], [1917.17, 'RR'], [1918.15, 'UNR'],
    [1919.37, 'PL'], [1939.71, 'USSR'], [1941.48, 'DE_OCC'], [1944.12, 'USSR'], [1991.65, 'UA']],
  riga: [[1906, 'RE'], [1917.17, 'RR'], [1917.67, 'DE_OCC'], [1919.0, 'LSSR'], [1919.39, 'LV'],
    [1940.46, 'USSR'], [1941.5, 'DE_OCC'], [1944.78, 'USSR'], [1991.65, 'LV']],
  livonia: [[1906, 'RE'], [1917.17, 'RR'], [1918.13, 'DE_OCC'], [1919.0, 'LSSR'], [1919.4, 'LV'],
    [1940.46, 'USSR'], [1941.5, 'DE_OCC'], [1944.75, 'USSR'], [1991.65, 'LV']],
  warsaw: [[1906, 'RE'], [1915.6, 'DE_OCC'], [1918.86, 'PL'], [1939.75, 'DE_OCC'], [1945.05, 'PL']],
  lodz: [[1906, 'RE'], [1914.93, 'DE_OCC'], [1918.86, 'PL'], [1939.7, 'DE_OCC'], [1945.05, 'PL']],
  volga: [[1906, 'RE'], [1917.17, 'RR'], [1917.9, 'RSFSR'], [1922.96, 'USSR'], [1991.95, 'RF']],
  // Siberia: the Czechoslovak revolt (June 1918), the Omsk coup of 18.XI.1918, the Reds by January 1920
  siberia: [[1906, 'RE'], [1917.17, 'RR'], [1918.0, 'RSFSR'], [1918.45, 'SIB'], [1918.88, 'KOLCHAK'], [1920.0, 'RSFSR'],
    [1922.96, 'USSR'], [1991.95, 'RF']],
  front: [[1914.55, 'ARMY'], [1918.2, 'ARMY']],
  civilfront: [[1918.3, 'ARMY']],
  abroad: [[1906, 'ABROAD']],
};

// All places, birth places included. `from`/`to` limit when a place can hold the hero.
export const PLACES = {
  'ryazan.village': { region: 'ryazan', name: 'село в Рязанской губернии' },
  'spb.city': { region: 'spb', name: 'Петербург' },
  'kiev.shtetl': { region: 'kiev', name: 'Фастов' },
  'poltava.village': { region: 'poltava', name: 'село на Полтавщине' },
  'lutsk.village': { region: 'lutsk', name: 'село под Луцком' },
  'lutsk.town': { region: 'lutsk', name: 'Луцк' },
  'riga.city': { region: 'riga', name: 'Рига' },
  'livonia.village': { region: 'livonia', name: 'волость в Лифляндии' },
  'warsaw.city': { region: 'warsaw', name: 'Варшава' },
  'lodz.city': { region: 'lodz', name: 'Лодзь' },
  'volga.colony': { region: 'volga', name: 'колония на Волге' },
  'moscow.city': { region: 'moscow', name: 'Москва' },
  'siberia.village': { region: 'siberia', name: 'переселенческий посёлок в Сибири' },
  'front.ww1': { region: 'front', name: 'фронт', from: 1914.55, to: 1918.2 },
  'front.civil': { region: 'civilfront', name: 'армия', from: 1918.3, to: 1921.5 },
  'abroad.usa': { region: 'abroad', name: 'Америка' },
  'abroad.europe': { region: 'abroad', name: 'эмиграция', from: 1918.0 },
};

export function placeTitle(id, t) {
  if (id === 'spb.city') return t < 1914.63 ? 'Санкт-Петербург' : t < 1924.07 ? 'Петроград'
    : t < 1991.68 ? 'Ленинград' : 'Санкт-Петербург';
  if (id === 'ryazan.village' && t >= 1929) return 'село под Рязанью';
  if (id === 'livonia.village' && t >= 1919) return 'хутор в Видземе';
  return PLACES[id].name;
}

export function controlAt(region, t) {
  const tl = CONTROL[region];
  if (!tl) throw new Error(`no control timeline for region ${region}`);
  let p = null;
  for (const [from, power] of tl) if (t >= from) p = power;
  return p;
}

// Which side a power is on, for letters across the lines (1914–1921): within one side mail
// goes, across a front line it does not. Abroad and the armies' own field post are never cut.
const CAMP = { RE: 'ru', RR: 'ru', ARMY: 'any', RSFSR: 'ru', UkrSSR: 'ru', LSSR: 'ru', USSR: 'ru',
  UNR: 'ua', HETMAN: 'ua', WHITE: 'white', SIB: 'white', KOLCHAK: 'white',
  DE_OCC: 'central', AH_OCC: 'central', PL: 'pl', LV: 'lv', ABROAD: 'any', RF: 'ru', UA: 'ua' };
export const LINES = { from: 1914.6, to: 1921.5 };

export function cutOff(regionA, regionB, t) {
  if (t >= 1939.67 && t < 1945.4) {
    return (controlAt(regionA, t) === 'DE_OCC') !== (controlAt(regionB, t) === 'DE_OCC');
  }
  if (t < LINES.from || t >= LINES.to) return false;
  const a = CAMP[controlAt(regionA, t)], b = CAMP[controlAt(regionB, t)];
  return a !== 'any' && b !== 'any' && a !== b;
}

// The first moment from t on when a letter can pass between the two regions.
export function mailOpensAt(regionA, regionB, t) {
  let u = t;
  while (cutOff(regionA, regionB, u) && u < 1945.4) u += 1 / 24;
  return u;
}

export function placeExistsAt(placeId, t) {
  const pl = PLACES[placeId];
  if (!pl) return false;
  if (pl.from != null && t < pl.from) return false;
  if (pl.to != null && t > pl.to) return false;
  return controlAt(pl.region, t) != null;
}

// Time step (in months) per era. Turbulent years run slow, quiet years fast.
export const ERAS = [
  { id: 'childhood', from: 1906, to: 1914.5, step: 12 },
  { id: 'war', from: 1914.5, to: 1917.0, step: 6 },
  { id: 'revolution', from: 1917.0, to: 1922.5, step: 3 },
  { id: 'nep', from: 1922.5, to: 1929.0, step: 12 },
  { id: 'break', from: 1929.0, to: 1934.0, step: 6 },
  { id: 'terror', from: 1934.0, to: 1941.4, step: 6 },
  { id: 'ww2', from: 1941.4, to: 1945.5, step: 4 },
  { id: 'late', from: 1945.5, to: 1953.3, step: 12 },
  { id: 'thaw', from: 1953.3, to: 1965, step: 24 },
  { id: 'old', from: 1965, to: END_T, step: 36 },
];

export function eraAt(t) {
  return ERAS.find(e => t >= e.from && t < e.to) || ERAS[ERAS.length - 1];
}

// Crises: when a hero is in a listed region during the window, each step there is a chance
// (pYear scaled by step) that the crisis touches them: an event with cause `cause` is queued.
// `npcMult` multiplies background mortality of NPCs living there.
export const CRISES = [
  { id: 'typhus1918', cause: 'epidemic', regions: ['ryazan', 'spb', 'moscow', 'kiev', 'poltava', 'volga', 'siberia'],
    from: 1918.5, to: 1922.5, pYear: 0.12, npcMult: 3 },
  { id: 'cholera1908', cause: 'cholera', regions: ['spb', 'kiev', 'volga', 'poltava'], from: 1908.6, to: 1910.9, pYear: 0.04, npcMult: 1.5 },
  { id: 'war1914', cause: 'battle', regions: ['front'], from: 1914.6, to: 1917.9, pYear: 0.45, npcMult: 6 },
  // the civil war: battles and typhus in the armies of every side
  { id: 'civilwar', cause: 'civilbattle', regions: ['civilfront'], from: 1918.3, to: 1921.2, pYear: 0.35, npcMult: 5 },
  { id: 'armytyphus', cause: 'epidemic', regions: ['civilfront'], from: 1918.6, to: 1921.3, pYear: 0.2, npcMult: 3 },
  { id: 'flu1918', cause: 'flu', regions: ['ryazan', 'spb', 'moscow', 'kiev', 'poltava', 'volga', 'siberia', 'lutsk', 'riga', 'livonia', 'warsaw', 'lodz', 'abroad'],
    from: 1918.65, to: 1919.3, pYear: 0.12, npcMult: 2 },
  { id: 'famine1921', cause: 'famine', regions: ['volga'], from: 1921.5, to: 1922.75, pYear: 0.7, npcMult: 8 },
  { id: 'famine1921u', cause: 'famine', regions: ['poltava'], from: 1921.8, to: 1922.6, pYear: 0.25, npcMult: 3 },
  { id: 'famine1932', cause: 'famine', regions: ['poltava'], from: 1932.75, to: 1933.6, pYear: 0.85, npcMult: 10 },
  { id: 'famine1932v', cause: 'famine', regions: ['volga'], from: 1932.75, to: 1933.6, pYear: 0.4, npcMult: 4 },
  { id: 'famine1946', cause: 'famine', regions: ['poltava', 'kiev'], from: 1946.7, to: 1947.6, pYear: 0.3, npcMult: 3 },
];

// Key figures of the era. They never appear on screen; their fixed fates drive patron chains.
// `fall` — when their people become dangerous to know.
export const FIGURES = {
  yagoda: { name: 'Г. Г. Ягода', fall: 1936.75, death: 1938.2 },
  yezhov: { name: 'Н. И. Ежов', fall: 1938.9, death: 1940.1 },
  postyshev: { name: 'П. П. Постышев', fall: 1938.05, death: 1939.15 },
  kosior: { name: 'С. В. Косиор', fall: 1938.3, death: 1939.15 },
  tukhachevsky: { name: 'М. Н. Тухачевский', fall: 1937.4, death: 1937.45 },
  kirov: { name: 'С. М. Киров', fall: null, death: 1934.92 },
  beria: { name: 'Л. П. Берия', fall: 1953.5, death: 1953.98 },
};

// Background annual mortality q(age), early-20th-century European Russia, rough. Interpolated.
// Calibrate against HISTORY.md §3 with tools/simulate.js.
const Q = [[0, 0.25], [1, 0.06], [5, 0.012], [10, 0.005], [20, 0.007], [30, 0.009],
  [40, 0.012], [50, 0.02], [60, 0.035], [70, 0.07], [80, 0.14], [90, 0.27], [100, 0.45]];

export function baseMortality(age, sex, t) {
  let q = Q[Q.length - 1][1];
  for (let i = 0; i < Q.length - 1; i++) {
    const [a0, q0] = Q[i], [a1, q1] = Q[i + 1];
    if (age >= a0 && age < a1) { q = q0 + (q1 - q0) * (age - a0) / (a1 - a0); break; }
  }
  if (sex === 'm' && age >= 15) q *= 1.25;
  if (t >= 1950 && age < 70) q *= 0.6;    // antibiotics, end of famines
  return Math.min(q, 0.9);
}
