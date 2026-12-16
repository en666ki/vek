// Fixed calendar draws. Simulation steps may be split by a key date or by
// the end of a particular army without rerolling anyone's health.
import { baseMortality, CRISES, PLACES, placeExistsAt } from '../data/world.js';
import { ageAt, npcDie, region } from './state.js';
import { keyFor, monthlyDraw } from './rng.js';
import { queueDeath } from './knowledge.js';

const midpoint = m => (m + 0.5) / 12;
const nextMonth = t => Math.floor(t * 12 + 0.5);

// The same mark is tested against every possible annual risk for this month.
// P(mark < q) = 1 - (1 - q)^(1/12).
export function riskMark(key, month) {
  return 1 - (1 - monthlyDraw(key, month)) ** 12;
}

function returnHome(S, p, t) {
  if (!placeExistsAt(p.place, t)) {
    p.place = p.flags.home || S.origin.place;
    delete p.flags.atWar;
  }
}

function agePerson(S, p, first, end, waves) {
  const key = keyFor(S, 'mortality', p.id);
  for (let m = first; m < end; m++) {
    const at = midpoint(m);
    returnHome(S, p, at);
    const reg = PLACES[p.place].region;
    let mult = 1;
    for (const c of waves) {
      if (at >= c.from && at < c.to && c.regions.includes(reg)) mult = Math.max(mult, c.npcMult);
    }
    const q = baseMortality(at - p.born, p.sex, at) * mult;
    if (riskMark(key, m) < Math.min(q, 0.95)) {
      npcDie(S, p.id, mult > 1 ? 'crisis' : 'natural');
      p.died = at;
      queueDeath(S, p);
      return;
    }
  }
  returnHome(S, p, S.t);
}

function illness(S, first, end, scale) {
  const key = keyFor(S, 'health');
  const frailty = 1 + (3 - S.health) * 0.12;
  const last = S.trail.findLast(x => x.ev.startsWith('crisis.illness'));
  for (let m = first; m < end; m++) {
    const at = midpoint(m);
    if (last && at - last.t < 2) continue;
    const age = ageAt(S, at);
    const q = baseMortality(age, S.origin.sex, at) * frailty * (age >= 65 ? 1 : scale);
    if (riskMark(key, m) < Math.min(q, 0.95)) {
      S.pending.push({ cause: age >= 65 ? 'oldage' : 'illness', incident: m });
      return;
    }
  }
}

export function calendarRisks(S, t0, scale) {
  const first = nextMonth(t0), end = nextMonth(S.t);
  const waves = CRISES.filter(c => S.t >= c.from && t0 < c.to);
  for (const p of Object.values(S.people)) {
    if (p.alive) agePerson(S, p, first, end, waves);
  }
  illness(S, first, end, scale);
  const reg = region(S);
  for (const c of waves) {
    if (!c.regions.includes(reg)) continue;
    const key = keyFor(S, 'exposure', c.id, reg);
    for (let m = first; m < end; m++) {
      const at = midpoint(m);
      if (at < c.from || at >= c.to) continue;
      if (riskMark(key, m) < c.pYear) {
        S.pending.push({ cause: c.cause, crisis: c.id, incident: m });
        break;
      }
    }
  }
}
