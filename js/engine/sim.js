// Monte Carlo: bots live many lives through the same engine the UI uses
// (docs/DESIGN.md §6.3). Any InvariantError is collected, not thrown.

import { createLife } from './state.js';
import { nextScene, choose } from './game.js';
import { EVENTS } from './events.js';
import { makeRng, pick } from './rng.js';

export const STRATEGIES = {
  random: (r, sc) => pick(r, sc.choices.filter(c => c.enabled)).id,
  first: (r, sc) => sc.choices.find(c => c.enabled).id,
  last: (r, sc) => sc.choices.filter(c => c.enabled).at(-1).id,
};

export function liveOne(seed, strategy = 'random', locks = {}) {
  const S = createLife(seed, locks);
  const bot = makeRng(Math.imul(seed, 2654435761)); // bot's own randomness, separate from the game's
  let decisions = 0;
  for (;;) {
    const sc = nextScene(S);
    if (sc.end) break;
    choose(S, STRATEGIES[strategy](bot, sc));
    decisions++;
  }
  return { S, decisions };
}

const groupOf = o => `${o.ethnicity}/${o.sex}`;
const ERA_BINS = [[1906, 1914], [1914, 1923], [1923, 1941], [1941, 1946], [1946, 1954], [1954, 2000]];

export function simulate({ n = 1000, seed0 = 1, strategies = Object.keys(STRATEGIES), locks = {} } = {}) {
  const st = {
    lives: 0, errors: [], decisions: [], deathAges: [], causes: {},
    evSeen: {}, choiceSeen: {}, groups: {},
  };
  for (let i = 0; i < n; i++) {
    const strategy = strategies[i % strategies.length];
    const seed = seed0 + i;
    let res;
    try {
      res = liveOne(seed, strategy, locks);
    } catch (e) {
      st.errors.push({ seed, strategy, message: e.message });
      continue;
    }
    const { S, decisions } = res;
    st.lives++;
    st.decisions.push(decisions);
    const age = Math.floor(S.death.t - S.birth);
    st.deathAges.push(age);
    st.causes[S.death.cause] = (st.causes[S.death.cause] || 0) + 1;
    for (const x of S.trail) {
      st.evSeen[x.ev] = (st.evSeen[x.ev] || 0) + 1;
      const k = `${x.ev}/${x.chosen}`;
      st.choiceSeen[k] = (st.choiceSeen[k] || 0) + 1;
    }
    const g = st.groups[groupOf(S.origin)] ||= { n: 0, died: ERA_BINS.map(() => 0) };
    g.n++;
    const bin = ERA_BINS.findIndex(([a, b]) => S.death.t >= a && S.death.t < b);
    if (bin >= 0) g.died[bin]++;
  }
  st.unseenEvents = Object.keys(EVENTS).filter(id => !st.evSeen[id]);
  st.unseenChoices = Object.values(EVENTS).flatMap(e => e.choices.map(c => `${e.id}/${c.id}`))
    .filter(k => !st.choiceSeen[k]);
  st.eraBins = ERA_BINS;
  return st;
}

export const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
