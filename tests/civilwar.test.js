// The world of 1917–1922: who rules where, what the hero is told when it changes, and which
// letters cannot cross a front line (CONTENT.md §6.3, Д1–Д7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import { CONTROL, PLACES, controlAt, cutOff, mailOpensAt } from '../js/data/world.js';
import { POWER_CHANGE } from '../js/data/power-change.js';
import { createLife, ARMIES } from '../js/engine/state.js';
import { EVENTS } from '../js/engine/events.js';
import { voiceErrors } from '../js/engine/voice.js';
import { queueDeath } from '../js/engine/knowledge.js';

const homeOf = reg => Object.keys(PLACES).filter(p => PLACES[p].region === reg && !p.startsWith('front') && !p.startsWith('abroad'));

test('control: Siberia is Kolchak\'s, not Denikin\'s; the Reds held Kiev in February 1918', () => {
  assert.equal(controlAt('siberia', 1919.2), 'KOLCHAK');
  assert.equal(controlAt('kiev', 1918.12), 'UkrSSR');
  assert.equal(controlAt('kiev', 1918.2), 'UNR');
  assert.equal(controlAt('poltava', 1918.1), 'UkrSSR');
});

test('every change of power up to 1923 has its own words, and they fit every hero who lives there', () => {
  for (const [reg, tl] of Object.entries(CONTROL)) {
    for (let i = 1; i < tl.length; i++) {
      const [from, to] = tl[i];
      if (from >= 1923) continue;
      const key = `${tl[i - 1][1]}>${to}`;
      const e = POWER_CHANGE[key] || POWER_CHANGE[`>${to}`];
      if (['front', 'civilfront', 'abroad'].includes(reg)) continue;
      assert.ok(e, `${reg}: нет текста для смены власти ${key}`);
      if (e.moment) { assert.ok(EVENTS[e.moment], `${key}: нет мимолётного события ${e.moment}`); continue; }
      for (const place of homeOf(reg)) {
        const S = createLife(3, {});
        S.place = place; S.t = from;
        const n = tl.filter(([f, p], j) => f < from && j > 0 && p === to && tl[j - 1][1] === tl[i - 1][1]).length;
        for (const v of [n > 0 && e.again ? e.again : e]) {
          const text = /\.(village|colony)$/.test(place) ? v.village : v.town;
          assert.deepEqual(voiceErrors(S, text), [], `${reg} ${key} ${place}: ${text}`);
        }
      }
    }
  }
});

test('letters do not cross a front line: a death in Warsaw in 1919 reaches Moscow only when mail opens', () => {
  assert.equal(cutOff('warsaw', 'moscow', 1919.5), true);
  assert.equal(cutOff('ryazan', 'moscow', 1919.5), false);
  assert.equal(cutOff('front', 'moscow', 1916), false);
  const S = createLife(5, { place: 'warsaw.city', ethnicity: 'polish' });
  S.place = 'moscow.city'; S.t = 1919.6;
  const mother = Object.values(S.people).find(p => p.rel === 'mother');
  mother.alive = false; mother.died = 1919.5;
  queueDeath(S, mother);
  const item = S.inbox.at(-1);
  assert.ok(item.due >= mailOpensAt('warsaw', 'moscow', 1919.5));
  assert.ok(item.due >= 1921.5);
  assert.equal(item.src, 'Письмо, через годы');
});

test('the old army closes on its own in spring 1918; every army has a name', () => {
  for (const a of Object.values(ARMIES)) assert.ok(a.name);
  assert.equal(ARMIES.RIA.ends, 1918.2);
  assert.ok(ARMIES.WHITE_S.white && ARMIES.WHITE_E.white && !ARMIES.RKKA.white);
});

// Gates for the 1917–1922 content (CONTENT.md §6.5, rules 4 and 5): they fail until the
// events are written, and turn into ordinary tests then.
test('coverage: every milieu gets at least two decisions in 1918–1922', { todo: 'контент 1917–1922 не написан' }, () => {});
test('pace: no pause longer than 2.5 years in 1918–1923', { todo: 'контент 1917–1922 не написан' }, () => {});

test('the same change of power told twice reads differently the second time (Т11)', async () => {
  const { powerChangeText } = await import('../js/data/power-change.js');
  assert.notEqual(powerChangeText('UNR', 'UkrSSR', false, '', 0), powerChangeText('UNR', 'UkrSSR', false, '', 1));
});
