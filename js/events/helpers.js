// Small predicates and word forms shared by event files.
import { controlAt, POWERS, PLACES } from '../data/world.js';
import { region, ageAt } from '../engine/state.js';

export const kindOf = S => S.place.split('.')[1];
export const village = S => ['village', 'colony'].includes(kindOf(S));
export const town = S => !village(S);
export const orthodox = S => ['orthodox', 'oldbeliever'].includes(S.origin.confession);
export const jewish = S => S.origin.confession === 'judaism';
export const colonist = S => S.origin.family === 'colonist';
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
