import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allOrigins, sampleOrigin, optionsFor, ruleErrors, OriginError } from '../js/engine/origin.js';
import { makeRng } from '../js/engine/rng.js';

test('every enumerated origin satisfies the rules', () => {
  const all = allOrigins();
  assert.ok(all.length > 100);
  for (const [o] of all) assert.deepEqual(ruleErrors(o), [], JSON.stringify(o));
  const total = all.reduce((a, [, w]) => a + w, 0);
  assert.ok(Math.abs(total - 1) < 0.2, 'weights stay close to a distribution after rule filtering');
});

test('impossible combinations are rejected by rules', () => {
  const base = { place: 'kiev.shtetl', ethnicity: 'jewish', confession: 'judaism', estate: 'meshchane', family: 'craftsman', sex: 'm' };
  const cases = [
    ['non-Jew practising Judaism', { ethnicity: 'ukrainian' }],
    ['Jew who is Orthodox', { confession: 'orthodox' }],
    ['Jewish noble', { estate: 'noble' }],
    ['Cossack outside Poltava', { ethnicity: 'ukrainian', confession: 'orthodox', estate: 'cossack' }],
    ['Lutheran clergy', { ethnicity: 'latvian', confession: 'lutheran', estate: 'clergy' }],
    ['Jewish shopkeeper in Petersburg', { place: 'spb.city', family: 'shopkeeper' }],
    ['non-German in a Volga colony', { place: 'volga.colony', ethnicity: 'russian', confession: 'orthodox', estate: 'peasant' }],
  ];
  for (const [name, patch] of cases) {
    assert.notDeepEqual(ruleErrors({ ...base, ...patch }), [], name);
  }
  assert.deepEqual(ruleErrors(base), []);
});

test('sampling respects locks', () => {
  const r = makeRng(7);
  const locks = { ethnicity: 'latvian', sex: 'f' };
  for (let i = 0; i < 200; i++) {
    const o = sampleOrigin(r, locks);
    assert.equal(o.ethnicity, 'latvian');
    assert.equal(o.sex, 'f');
    assert.ok(['riga.city', 'livonia.village', 'spb.city'].includes(o.place), o.place);
  }
});

test('options narrow with locks: Judaism forces Jewish', () => {
  assert.deepEqual(optionsFor('ethnicity', { confession: 'judaism' }), ['jewish']);
  assert.deepEqual(optionsFor('confession', { ethnicity: 'jewish' }), ['judaism']);
  assert.ok(!optionsFor('place', { ethnicity: 'jewish' }).includes('ryazan.village'));
  assert.deepEqual(optionsFor('estate', { place: 'volga.colony' }), ['peasant']);
});

test('contradictory locks raise OriginError', () => {
  assert.throws(() => sampleOrigin(makeRng(1), { confession: 'judaism', place: 'volga.colony' }), OriginError);
});

test('demography: Ryazan is Russian and mostly Orthodox', () => {
  const r = makeRng(3);
  let old = 0;
  for (let i = 0; i < 2000; i++) {
    const o = sampleOrigin(r, { place: 'ryazan.village' });
    assert.equal(o.ethnicity, 'russian');
    if (o.confession === 'oldbeliever') old++;
  }
  assert.ok(old > 20 && old < 120, `old believers ${old}/2000`);
});
