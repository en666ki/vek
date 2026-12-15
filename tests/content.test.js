// Real content: lint is clean and Monte Carlo lives finish without invariant errors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import { EVENTS } from '../js/engine/events.js';
import { branchAt } from '../js/branches.js';
import { choose, nextScene } from '../js/engine/game.js';
import { lint } from '../js/engine/lint.js';
import { simulate, liveOne } from '../js/engine/sim.js';

test('lint has no errors', () => {
  const { errors } = lint(EVENTS);
  assert.deepEqual(errors, []);
});

test('Monte Carlo: 3000 lives, no invariant errors, every event and choice reachable', () => {
  const st = simulate({ n: 3000 });
  assert.deepEqual(st.errors, []);
  assert.equal(st.lives, 3000);
  // The main sample need not contain a centenarian. This additional route uses
  // ordinary choices from birth, without changing time, health or the RNG.
  const oldest = liveOne(10207, 'first', { place: 'ryazan.village', sex: 'f' }).S;
  assert.ok(oldest.done['boxes.1995'] && oldest.done['century.1998']);
  assert.ok(oldest.death.t - oldest.birth >= 100);
  assert.equal(oldest.death.t, 1998.5);
  assert.deepEqual(oldest.trail.slice(-2).map(x=>x.ev), ['century.1998','crisis.oldage']);
  assert.deepEqual(st.unseenEvents.filter(id => !oldest.done[id]), []);
  for (const key of st.unseenChoices) {
    const example = st.examples[key];
    const life = example ? liveOne(example.seed, example.strategy).S : oldest;
    const index = example?.index ?? life.trail.findIndex(x => x.ev === key.split('/')[0]);
    assert.ok(index >= 0, 'unreachable: ' + key);
    const S = branchAt(life, index);
    choose(S,key.split('/')[1]);
    while (S.alive) {
      const sc = nextScene(S);
      if (sc.end) break;
      choose(S,sc.choices.find(c=>c.enabled).id);
    }
    assert.ok(S.death);
  }
});

test('every life ends in death with a cause', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { S } = liveOne(seed);
    assert.equal(S.alive, false);
    assert.ok(S.death.cause);
    assert.ok(S.death.t >= 1906.5 && S.death.t <= 1999);
  }
});

test('same seed and strategy give the same life', () => {
  const a = liveOne(77, 'random').S, b = liveOne(77, 'random').S;
  assert.deepEqual(a.trail, b.trail);
  assert.deepEqual(a.death, b.death);
});

test('locked origins reach their own key events (Ryazan peasant boy meets Stolypin and the 1917 draft)', () => {
  const locks = { place: 'ryazan.village', estate: 'peasant', sex: 'm' };
  const st = simulate({ n: 200, locks });
  assert.ok(st.evSeen['stolypin.1908'] > 0);
  assert.ok(st.evSeen['draft.1917'] > 0);
});

test('Warsaw is under German occupation in February 1917: only those who fled east are drafted', () => {
  let stayed = 0, fled = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { S } = liveOne(seed, 'random', { place: 'warsaw.city', sex: 'm' });
    const drafted = S.trail.some(x => x.ev === 'draft.1917');
    if (S.flags.stayedUnderOccupation) { stayed++; assert.ok(!drafted, `seed ${seed}: drafted under German occupation`); }
    if (drafted) { fled++; assert.ok(S.flags.refugee, `seed ${seed}: drafted without having fled`); }
  }
  assert.ok(stayed > 0 && fled > 0, `stayed ${stayed}, fled ${fled}`);
});

test('volunteers of 1914 come home from the front before it disappears', () => {
  const st = simulate({ n: 600, locks: { sex: 'm' }, strategies: ['first'] });
  assert.deepEqual(st.errors, []);
  assert.ok(st.evSeen['front.1917'] > 0, 'some volunteer survives to 1917');
});

test('time flows: lives are full of moments, and before 1923 no stretch of silence is long', () => {
  const st = simulate({ n: 800 });
  const sorted = [...st.gaps].sort((a, b) => a - b);
  const p90 = sorted[Math.floor(sorted.length * 0.9)];
  assert.ok(p90 <= 2.5, `90% of lives have no pause longer than 2.5 years before 1923, got ${p90}`);
  assert.ok(st.moments.reduce((a, b) => a + b, 0) / st.moments.length >= 15);
});

test('a hero can marry and have children, and they show up as people', () => {
  let married = 0, children = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { S } = liveOne(seed, 'first');
    const ppl = Object.values(S.people);
    if (ppl.some(p => p.rel === 'spouse')) married++;
    children += ppl.filter(p => p.rel === 'child').length;
  }
  assert.ok(married > 60, `married: ${married}`);
  assert.ok(children > married, `children: ${children}`);
});

// Т1, CONTENT.md §4.5: at the front only what belongs to the front — no family photos, no fairs.
test('at the front only front events happen', () => {
  const st = simulate({ n: 1500 });
  const wrong = [...st.atFront].filter(id => {
    const ev = EVENTS[id];
    return !(ev.where || []).includes('front.ww1') && ev.kind !== 'crisis' && !ev.atFront;
  });
  assert.deepEqual(wrong, []);
});

// CONTENT.md §2.3: the readthrough heroes live whole lives without a single error
import { READTHROUGH } from './readthrough-heroes.js';
test('readthrough heroes: 60 lives each, no errors', () => {
  for (const locks of READTHROUGH) {
    const st = simulate({ n: 60, locks });
    assert.deepEqual(st.errors, [], JSON.stringify(locks));
  }
});
