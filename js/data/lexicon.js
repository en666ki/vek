// Words that only fit some heroes. Every text the player sees is checked against these
// rules at the moment it is shown (js/engine/voice.js); the Monte Carlo bots read
// thousands of lives and fail on any mismatch.
//
// A rule: { re, ok(S) -> bool, why }. The hero S is the state when the text is shown.

// \b is ASCII-only in JS: word edges for Cyrillic are spelled out.
const w = (src, f = 'i') => new RegExp(src.replace(/\\b/g, '(?<![а-яёА-ЯЁ])').replace(/\\e/g, '(?![а-яёА-ЯЁ])'), f);

import { controlAt, POWERS, PLACES } from './world.js';

const conf = S => S.origin.confession;
const reg = S => PLACES[S.place].region;
const soviet = S => !!POWERS[controlAt(reg(S), S.t)]?.soviet;
const village = S => ['village', 'colony'].includes(S.place.split('.')[1]);
// zemstvo: central and left-bank governorates from the 1860s, the western ones from 1911;
// none in Poland, the Baltic or Siberia; abolished in 1918
const zemstvo = S => S.t < 1918.2 && (['ryazan', 'poltava', 'volga', 'moscow', 'spb'].includes(reg(S))
  || (['lutsk', 'kiev'].includes(reg(S)) && S.t >= 1911.5));
const eth = S => S.origin.ethnicity;
const orth = S => ['orthodox', 'oldbeliever'].includes(conf(S));
const kind = S => S.place.split('.')[1];
const rusVillage = S => ['russian', 'belarusian'].includes(eth(S)) && ['village'].includes(kind(S));

// a parent the text speaks of must be alive and in the same place as the hero — or be bound
// to the event by role, which means the event speaks of them on purpose, near or far
const kinNear = rel => (S, B = {}) => Object.values(S.people).some(p => p.rel === rel && p.alive && p.place === S.place)
  || Object.values(B).some(id => S.people[id]?.rel === rel && S.people[id].alive);

export const VOICE = [
  // family: texts never speak of a dead parent as living
  { re: w('\\bмат(ь|ери|ерью)\\e'), ok: kinNear('mother'), why: 'мать умерла или далеко' },
  { re: w('\\bот(ец|ца|цу|цом|це)\\e|\\bотцовск'), ok: kinNear('father'), why: 'отец умер или далеко' },
  // places
  { re: /местечк/i, ok: S => S.place === 'kiev.shtetl', why: 'местечко — только Фастов' },
  { re: w('\\bизб[аыуеой]?\\e|\\bизбу\\e|\\bизбе\\e'), ok: rusVillage, why: 'изба — русская деревня' },
  { re: w('\\bхат[аыуеой]\\e'), ok: S => ['ukrainian'].includes(eth(S)) || ['poltava', 'lutsk', 'kiev'].includes(S.place.split('.')[0]), why: 'хата — Украина' },
  { re: w('\\bтят[яиеюь]'), ok: S => eth(S) === 'russian' && S.origin.estate === 'peasant', why: 'тятя — русский крестьянин' },
  // faith
  { re: w('батюшк|\\bобедн|\\bикон|\\bжити[яйе]|попад[ья]|на Покров|крестн[а-яё]* ход'), ok: orth, why: 'православные слова' },
  { re: /кирх|пастор|кистер|конфирмац|хорал/i, ok: S => conf(S) === 'lutheran', why: 'лютеранские слова' },
  { re: /шульмейстер/i, ok: S => eth(S) === 'german', why: 'шульмейстер — у немцев' },
  { re: /костёл|костел/i, ok: S => conf(S) === 'catholic', why: 'католические слова' },
  { re: /ксёндз|ксендз|Матк[аиу] Боск/i, ok: S => conf(S) === 'catholic' && eth(S) === 'polish', why: 'ксёндз, Матка Боска — у поляков' },
  { re: /\bЛиго\b|Лиго,/, ok: S => eth(S) === 'latvian', why: 'Лиго — латышский праздник' },
  { re: /лапт/i, ok: S => ['russian', 'belarusian', 'ukrainian'].includes(eth(S)), why: 'лапти — русская, белорусская, украинская деревня' },
  { re: w('синагог|хедер|меламед|\\bешив|раввин|бар-мицв|машгиах|Талмуд|\\bТор[аеуы]\\e|шадхен|субботн'), ok: S => conf(S) === 'judaism', why: 'еврейские слова' },
  { re: w('\\bсвечк'), ok: S => conf(S) !== 'judaism', why: 'свечка в церкви — у христиан' },
  // a funeral service is sung by an Orthodox or Catholic priest; Jews and Lutherans bury otherwise
  { re: w('отпел|отпева'), ok: S => ['orthodox', 'oldbeliever', 'catholic'].includes(conf(S)), why: 'отпевание — православное и католическое' },
  { re: /Закон Божий/i, ok: S => conf(S) !== 'judaism', why: 'Закон Божий — у христиан' },
  // village life
  { re: w('\\bсен(и|ях|ей)\\e|сеновал|посиделк'), ok: village, why: 'сени, сеновал, посиделки — село' },
  // institutions by power, not only by date
  { re: w('\\bземск'), ok: zemstvo, why: 'земство: не в Польше и Прибалтике, на Волыни и в Киевской губ. — с 1911, до 1918' },
  { re: w('\\bзагс|сельсовет|октябрят|\\bпионер'), ok: soviet, why: 'загс, сельсовет, пионеры — советская власть' },
  // the civil war: words that belong to one power or one stretch of years (CONTENT.md §6.5)
  { re: /комбед|комитет[а-яё]* бедноты/i, ok: S => soviet(S) && S.t >= 1918.45 && S.t < 1919.5, why: 'комбеды — советская власть, лето 1918 — 1919' },
  { re: /развёрстк|развёрстк|развертк/i, ok: S => S.t >= 1919.0, why: 'продразвёрстка — с 1919' },
  { re: /продналог/i, ok: S => S.t >= 1921.2, why: 'продналог — с весны 1921' },
  { re: w('\\bнэп'), ok: S => S.t >= 1921.2, why: 'нэп — с весны 1921' },
  { re: /ревком/i, ok: soviet, why: 'ревком — советская власть' },
  { re: /гетман/i, ok: S => S.t >= 1918.32, why: 'гетман — с конца апреля 1918' },
  { re: /Колчак|колчаков/i, ok: S => S.t >= 1918.88, why: 'Колчак у власти — с 18.XI.1918' },
  { re: /Петлюр/i, ok: S => S.t >= 1918.9, why: 'Петлюра — с Директории, XII 1918' },
  { re: /Деникин|деникин/i, ok: S => S.t >= 1918.3, why: 'Деникин — с 1918' },
  { re: /карбован/i, ok: S => S.t >= 1917.95 && S.t < 1925, why: 'карбованцы — 1918–1924' },
  { re: /злот/i, ok: S => S.t >= 1924.3, why: 'злотый — с 1924' },
  { re: /шадхен/i, ok: S => S.t < 1918 || !soviet(S), why: 'шадхен — до революции или вне СССР' },
  // people
  { re: /немчур/i, ok: S => !(S.origin.family === 'colonist' && kind(S) === 'colony'), why: 'в колонии некому кричать «немчура»' },
  { re: w('\\bбабы\\e|\\bдевки\\e|\\bдевок\\e'), ok: S => !['jewish', 'german', 'latvian'].includes(eth(S)), why: 'бабы/девки — не в еврейской, немецкой, латышской среде' },
  // sex
  // only words that are about the hero himself or herself
  { re: /фуражк|бар-мицва позади/i, ok: S => S.origin.sex === 'm', why: 'мужское' },
  { re: /пелерин|реверанс/i, ok: S => S.origin.sex === 'f', why: 'женское' },
  // time
  { re: /урядник|становой|исправник|городов[оы]/i, ok: S => S.t < 1917.6, why: 'полиция империи — до весны 1917' },
  { re: /Петроград/i, ok: S => S.t >= 1914.63, why: 'Петроград — с августа 1914' },
  { re: /Ленинград/i, ok: S => S.t >= 1924.07, why: 'Ленинград — с 1924' },
  { re: /колхоз/i, ok: S => S.t >= 1918.5, why: 'колхозы — после 1918' },
  { re: /комсомол/i, ok: S => S.t >= 1918.8, why: 'комсомол — с осени 1918' },
  { re: w('\\bЧК\\e|чекист'), ok: S => S.t >= 1917.95, why: 'ЧК — с декабря 1917' },
];
