// Fixture events that break rules on purpose: the engine must catch each one.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { EV, EVENTS, clearEvents } from '../js/engine/events.js';
import { createLife, InvariantError, die, person } from '../js/engine/state.js';
import { nextScene, choose } from '../js/engine/game.js';
import { checkState, prevOf } from '../js/engine/invariants.js';
import { lint } from '../js/engine/lint.js';

beforeEach(() => clearEvents());

const once = (def) => EV('fx', { kind: 'key', when: { from: 1906.5, to: 1907 }, title: 't', text: 't', ...def,
  choices: [...def.choices, { id: 'b', text: 'b', req: def.choices[0].req }] });

function play(choiceId = 'a') {
  const S = createLife(1);
  nextScene(S);
  return () => choose(S, choiceId);
}

test('undeclared write is caught', () => {
  once({ writes: [], choices: [{ id: 'a', text: 'a', fx: S => { S.wealth = 4; } }] });
  assert.throws(play(), /необъявленные изменения: wealth/);
});

test('declared write passes', () => {
  once({ writes: ['wealth'], choices: [{ id: 'a', text: 'a', fx: S => { S.wealth = 4; } }] });
  play()();
});

test('resurrection is caught', () => {
  once({ writes: ['people.*'], choices: [{ id: 'a', text: 'a', fx: S => {
    const f = Object.values(S.people).find(p => p.rel === 'father');
    f.alive = true; f.died = null;
  } }] });
  const S = createLife(1);
  const f = Object.values(S.people).find(p => p.rel === 'father');
  f.alive = false; f.died = 1906; f.cause = 'test';
  nextScene(S);
  assert.throws(() => choose(S, 'a'), /воскрес/);
});

test('changing origin is caught', () => {
  once({ writes: ['origin'], choices: [{ id: 'a', text: 'a', fx: S => { S.origin.sex = S.origin.sex === 'm' ? 'f' : 'm'; } }] });
  assert.throws(play(), /врождённое поле origin/);
});

test('anketa answer with a forged lie record is caught', () => {
  once({ writes: ['anketa.*'], choices: [{ id: 'a', text: 'a', fx: S => { S.anketa.socialOrigin = { v: 'noble', truth: 'peasant', t: S.t }; } }] });
  assert.throws(play(), /анкета/);
});

test('dead end (no enabled choice) is caught', () => {
  once({ choices: [{ id: 'a', text: 'a', req: () => 'никогда' }] });
  const S = createLife(1);
  assert.throws(() => nextScene(S), /тупик/);
});

test('mentioning a dead person in a text is caught', () => {
  once({ needs: ['father'], text: (S, B) => person(S, B, 'father').first, choices: [{ id: 'a', text: 'a' }] });
  const S = createLife(1);
  nextScene(S);
  const f = Object.values(S.people).find(p => p.rel === 'father');
  f.alive = false; f.died = S.t;
  assert.throws(() => nextScene(S), InvariantError);
});

test('hero dead without a death record is caught', () => {
  const S = createLife(1);
  const prev = prevOf(S);
  S.alive = false;
  assert.throws(() => checkState(S, prev), /без записи о смерти/);
  die(S, 'test');
  checkState(S, prev);
});

test('lint: catches broken events', () => {
  clearEvents();
  EV('bad.when', { kind: 'key', when: { from: 1950, to: 1940 }, title: 't', text: 't', choices: [{ id: 'a', text: 'a' }] });
  EV('bad.age', { kind: 'key', when: { from: 1910, to: 1911 }, age: [40, 50], title: 't', text: 't', choices: [{ id: 'a', text: 'a' }] });
  EV('bad.where', { kind: 'key', where: ['nowhere.city'], title: 't', text: 't', choices: [{ id: 'a', text: 'a' }] });
  EV('bad.flag', { kind: 'pool', who: S => S.flags.neverSet, title: 't', text: 't', choices: [{ id: 'a', text: 'a', fx: S => setFlagLike(S) }] });
  EV('bad.goto', { kind: 'pool', title: 't', text: 't', choices: [{ id: 'a', text: 'a', goto: 'missing' }, { id: 'a', text: 'b' }] });
  EV('bad.write', { kind: 'pool', title: 't', text: 't', writes: ['origin.sex', 'nonsense'], choices: [{ id: 'a', text: 'a' }] });
  EV('bad.silent', { kind: 'pool', title: 't', text: 't', choices: [{ id: 'quiet', text: 'a' }] });
  EV('bad.moment', { kind: 'moment', text: 't', choices: [{ id: 'a', text: 'a', result: 'r' }] });
  EV('bad.case', { kind: 'moment', text: (S, B) => `Сватается за ${S.people[B.s].first}` });
  EV('bad.season', { kind: 'moment', text: 'Пасха. Звон.' });
  const { errors } = lint(EVENTS);
  const has = re => assert.ok(errors.some(e => re.test(e)), `expected ${re} in\n${errors.join('\n')}`);
  has(/bad\.when: окно дат пустое/);
  has(/bad\.age: возраст/);
  has(/bad\.where: where/);
  has(/флаг neverSet читается/);
  has(/bad\.goto: вариант a: goto/);
  has(/bad\.goto: вариант a повторяется/);
  has(/bad\.write: writes: происхождение/);
  has(/bad\.write: writes: неизвестное поле nonsense/);
  has(/нет кризисного события для причины famine/);
  has(/bad\.silent: вариант quiet: нет текста последствий/);
  has(/bad\.moment: у мимолётного события не бывает вариантов/);
  has(/bad\.case: имя после предлога «за»/);
  has(/bad\.season: сезонное мимолётное событие без month/);
});
function setFlagLike() {}

test('flow: steps time without a decision and reports what happened', async () => {
  clearEvents();
  const { flow } = await import('../js/engine/game.js');
  EV('m.test', { kind: 'moment', cooldown: 0.5, text: 'Шёл дождь.' });
  const S = createLife(3);
  const t0 = S.t;
  let items = [];
  for (let i = 0; i < 10; i++) { const r = flow(S); items = items.concat(r.items || []); }
  assert.ok(S.t > t0);
  assert.ok(items.some(x => x.kind === 'moment' && x.text === 'Шёл дождь.'));
  assert.ok(items.every((x, i) => i === 0 || x.t >= items[i - 1].t - 1e-9 || x.kind !== items[i - 1].kind));
});
