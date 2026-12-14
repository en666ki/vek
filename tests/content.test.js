// Real content: lint is clean and Monte Carlo lives finish without invariant errors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import { EVENTS } from '../js/engine/events.js';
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
  assert.deepEqual(st.unseenEvents, []);
  assert.deepEqual(st.unseenChoices, []);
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
