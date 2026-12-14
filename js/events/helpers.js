// Small predicates and word forms shared by event files.
import { controlAt, POWERS, PLACES, cutOff as cutOffNow } from '../data/world.js';
import { region, ageAt } from '../engine/state.js';

export const kindOf = S => S.place.split('.')[1];
export const village = S => ['village', 'colony'].includes(kindOf(S));
// a real town: not a village, not the front, not abroad
export const town = S => ['shtetl', 'town', 'city'].includes(kindOf(S));
export const orthodox = S => ['orthodox', 'oldbeliever'].includes(S.origin.confession);
export const jewish = S => S.origin.confession === 'judaism';
// the colony milieu: colonist families and the German farmhands who live among them
export const colonist = S => S.origin.family === 'colonist' || (S.origin.ethnicity === 'german' && ['colony', 'village'].includes(S.place.split('.')[1]));
export const male = S => S.origin.sex === 'm';
export const female = S => S.origin.sex === 'f';
export const literate = S => S.edu !== 'none';
export const powerHere = S => controlAt(region(S), S.t);
export const soviet = S => !!POWERS[powerHere(S)]?.soviet;
export const imperial = S => powerHere(S) === 'RE';
export const placeName = S => PLACES[S.place].name;
export const age = S => ageAt(S);
export const personAge = (S, p) => Math.floor(S.t - p.born);

// gendered word for the hero: g(S, 'пошёл', 'пошла')
export const g = (S, m, f) => (S.origin.sex === 'f' ? f : m);

// where a girl from this region goes «в люди»
export const SERVICE_CITY = {
  ryazan: 'moscow.city', spb: 'spb.city', moscow: 'moscow.city', livonia: 'riga.city', riga: 'riga.city',
  lutsk: 'lutsk.town', warsaw: 'warsaw.city', lodz: 'lodz.city',
};

// ---- the hero's milieu: words that change with faith, people and place -------------
export const eth = S => S.origin.ethnicity;
export const conf = S => S.origin.confession;
export const catholic = S => conf(S) === 'catholic';
export const lutheran = S => conf(S) === 'lutheran';
export const rusVillage = S => village(S) && eth(S) === 'russian';
export const ukrVillage = S => village(S) && eth(S) === 'ukrainian';
export const shtetl = S => S.place === 'kiev.shtetl';

// house in three cases: nominative, accusative, prepositional
export function house(S, c = 0) {
  if (rusVillage(S)) return ['изба', 'избу', 'избе'][c];
  if (ukrVillage(S)) return ['хата', 'хату', 'хате'][c];
  return ['дом', 'дом', 'доме'][c];
}
export const women = S => (['russian', 'ukrainian', 'polish', 'czech'].includes(eth(S)) ? 'бабы' : 'женщины');
// a Polish priest is a «ксёндз», a German one a «патер»
export const cleric = S => ({ orthodox: 'батюшка', oldbeliever: 'наставник', catholic: eth(S) === 'polish' ? 'ксёндз' : 'патер', lutheran: 'пастор', judaism: 'раввин' })[conf(S)];
export const clericAcc = S => ({ orthodox: 'батюшку', oldbeliever: 'наставника', catholic: eth(S) === 'polish' ? 'ксёндза' : 'патера', lutheran: 'пастора', judaism: 'раввина' })[conf(S)];
export const temple = S => ({ orthodox: 'церковь', oldbeliever: 'моленная', catholic: 'костёл', lutheran: 'кирха', judaism: 'синагога' })[conf(S)];
export const templeTo = S => ({ orthodox: 'в церковь', oldbeliever: 'в моленную', catholic: 'в костёл', lutheran: 'в кирху', judaism: 'в синагогу' })[conf(S)];
export const templeIn = S => ({ orthodox: 'в церкви', oldbeliever: 'в моленной', catholic: 'в костёле', lutheran: 'в кирхе', judaism: 'в синагоге' })[conf(S)];
export const holyThings = S => ({ orthodox: 'иконы', oldbeliever: 'старые иконы', catholic: eth(S) === 'polish' ? 'образ Матки Боской' : 'образ Богоматери', lutheran: 'семейную Библию', judaism: 'подсвечники и молитвенники' })[conf(S)];
// the neighbourhood, as people there call it
export function quarter(S) {
  if (shtetl(S)) return 'местечко';
  if (S.place === 'warsaw.city') return jewish(S) ? 'Налевки' : 'Воля';
  if (S.place === 'lodz.city') return jewish(S) ? 'Балуты' : 'фабричная окраина';
  if (S.place === 'spb.city') return 'Выборгская сторона';
  if (S.place === 'riga.city') return 'Московский форштадт';
  if (S.place === 'moscow.city') return 'Замоскворечье';
  if (village(S)) return colonist(S) ? 'колония' : 'село';
  return 'город';
}
// books a child would get hold of
export const childBooks = S => ({
  orthodox: '«Конёк-горбунок», «Робинзон», жития святых', oldbeliever: '«Конёк-горбунок», старый Псалтырь',
  catholic: '«Огнём и мечом» Сенкевича, тайком от русского учителя', lutheran: '«Робинзона», календарь, сборник песен',
  judaism: 'Шолом-Алейхема на идише, учебник русской грамматики',
})[conf(S)];

// ---- family at hand (CONTENT.md, Т2) ---------------------------------------------
// A parent is «at hand» when alive and in the same place as the hero.
export const kin = (S, rel) => Object.values(S.people).some(p => p.rel === rel && p.alive && p.place === S.place);
export const hasFather = S => kin(S, 'father');
export const hasMother = S => kin(S, 'mother');
// Who heads the house now, in three cases: nominative, dative, instrumental. Always
// grammatically singular, so «говорит», «хочет» fit any of them; past tense needs elderF.
export function elder(S, c = 0) {
  if (hasFather(S)) return ['отец', 'отцу', 'с отцом'][c];
  if (hasMother(S)) return ['мать', 'матери', 'с матерью'][c];
  return ['дядя', 'дяде', 'с дядей'][c];
}
export const elderF = S => !hasFather(S) && hasMother(S); // feminine past tense
export const Elder = (S, c = 0) => { const w = elder(S, c); return w[0].toUpperCase() + w.slice(1); };
// estates that do not run errands or work for wages as children
export const gentry = S => ['noble', 'merchant', 'honorary'].includes(S.origin.estate);
export const hasWorkshop = S => ['craftsman', 'shopkeeper', 'trader'].includes(S.origin.family);

// ---- 1917–1922 ------------------------------------------------------------------------
export const openService = S => S.service.find(s => s.to == null) || null;
export const addRole = (S, ev, role) => { S.roles.push({ ev, role, t: S.t }); };
export const hasRole = (S, role) => S.roles.some(r => r.role === role);
// Where the hero's family is, if a hero can get there now: the parents' place, else the
// birth place — unless a front line or a border lies between (letters do not pass either).
export function homeOf(S) {
  const parent = Object.values(S.people).find(p => p.alive && ['mother', 'father', 'spouse'].includes(p.rel)
    && !/^(front|abroad)/.test(p.place));
  const home = parent ? parent.place : S.origin.place;
  const from = /^(front|abroad)/.test(S.place) ? 'moscow' : PLACES[S.place].region;
  return cutOffNow(PLACES[home].region, from, S.t) ? null : home;
}
