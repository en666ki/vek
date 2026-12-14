import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLife, ageAt, fillAnketa, lied, exposure, learns, person, InvariantError } from '../js/engine/state.js';
import { START_T } from '../js/data/world.js';
import { checkState } from '../js/engine/invariants.js';

test('a new life is 8 years old in July 1906 and passes invariants', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const S = createLife(seed);
    assert.equal(ageAt(S), 8);
    checkState(S);
  }
});

test('family: siblings are born before the start and have distinct names', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const S = createLife(seed);
    const sibs = Object.values(S.people).filter(p => p.rel === 'sibling');
    for (const s of sibs) assert.ok(s.born < START_T);
    const living = [S.hero.first, ...Object.values(S.people).filter(p => p.rel === 'sibling').map(p => p.first)];
    assert.equal(new Set(living).size, living.length, `seed ${seed}: ${living}`);
  }
});

test('infant deaths among siblings are higher for Orthodox Ryazan than for Jews', () => {
  const share = locks => {
    let dead = 0, all = 0;
    for (let seed = 1; seed <= 800; seed++) {
      const S = createLife(seed, locks);
      for (const p of Object.values(S.people)) if (p.rel === 'sibling') { all++; if (!p.alive) dead++; }
    }
    return dead / all;
  };
  const ryazan = share({ place: 'ryazan.village' });
  const jews = share({ ethnicity: 'jewish' });
  assert.ok(ryazan > jews * 1.5, `ryazan ${ryazan.toFixed(3)} vs jews ${jews.toFixed(3)}`);
});

test('anketa: a false answer is recorded as a lie, a true one is not', () => {
  const S = createLife(5, { estate: 'clergy' });
  fillAnketa(S, 'socialOrigin', 'peasant');
  assert.ok(lied(S, 'socialOrigin'));
  checkState(S);
  fillAnketa(S, 'socialOrigin');
  assert.ok(!lied(S, 'socialOrigin'));
  checkState(S);
});

test('exposure counts only living people nearby who know, weighted by attitude', () => {
  const S = createLife(9);
  const [father, mother] = ['father', 'mother'].map(r => Object.values(S.people).find(p => p.rel === r));
  assert.equal(exposure(S, 'x'), 0);
  learns(S, father.id, 'x');
  father.attitude = -1;
  assert.equal(exposure(S, 'x'), 2);
  learns(S, mother.id, 'x');
  mother.alive = false; mother.died = S.t;
  assert.equal(exposure(S, 'x'), 2);
});

test('person() refuses unbound and dead roles', () => {
  const S = createLife(11);
  const f = Object.values(S.people).find(p => p.rel === 'father');
  assert.equal(person(S, { father: f.id }, 'father'), f);
  assert.throws(() => person(S, {}, 'father'), InvariantError);
  f.alive = false; f.died = S.t;
  assert.throws(() => person(S, { father: f.id }, 'father'), InvariantError);
});
