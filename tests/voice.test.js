// Text consistency: the lexicon flags words that do not fit the hero, and only those.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voiceErrors } from '../js/engine/voice.js';
import { createLife } from '../js/engine/state.js';
import { allOrigins } from '../js/engine/origin.js';
import { introText } from '../js/intro.js';

const hero = (locks, t = 1910) => { const S = createLife(1, locks); S.t = t; return S; };

test('voice: a Warsaw Jew does not live in a «местечко», a Fastov Jew does', () => {
  assert.equal(voiceErrors(hero({ place: 'warsaw.city', ethnicity: 'jewish' }), 'Местечко шумит').length, 1);
  assert.deepEqual(voiceErrors(hero({ place: 'kiev.shtetl', ethnicity: 'jewish' }), 'Местечко шумит'), []);
});

test('voice: faith words fit only their faith', () => {
  const luth = hero({ place: 'livonia.village', confession: 'lutheran' });
  assert.equal(voiceErrors(luth, 'Батюшка после обедни').length, 1);
  assert.deepEqual(voiceErrors(luth, 'Пастор в кирхе'), []);
  const jew = hero({ place: 'warsaw.city', ethnicity: 'jewish' });
  assert.equal(voiceErrors(jew, 'Учили Закон Божий').length, 1);
});

test('voice: word edges work for Cyrillic (no «ешива» inside «отвешивать», no «обедня» inside «победный»)', () => {
  const S = hero({ place: 'ryazan.village', estate: 'peasant' });
  assert.deepEqual(voiceErrors(S, 'Вы научились отвешивать товар. Победный марш.'), []);
  assert.equal(voiceErrors(S, 'Пошли в ешиву').length, 1);
});

test('voice: dates — no «урядник» under the Soviets, no «Петроград» before August 1914', () => {
  const S = hero({ place: 'ryazan.village' }, 1925);
  assert.equal(voiceErrors(S, 'Урядник приехал').length, 1);
  assert.equal(voiceErrors(hero({ place: 'spb.city' }, 1912), 'В Петрограде').length, 1);
});

test('voice: the opening paragraph fits every possible origin', () => {
  for (const o of allOrigins()) {
    const S = createLife(7, o);
    const { text } = introText(S);
    assert.deepEqual(voiceErrors(S, text), [], `${JSON.stringify(o)}: ${text}`);
    assert.ok(!/undefined|null/.test(text), text);
  }
});

// CONTENT.md §5: each new rule fails on the very error that the paper desk-check found.
test('voice: a parent is spoken of only when alive and in the same place (Т2)', () => {
  const S = hero({ place: 'ryazan.village', estate: 'peasant' });
  assert.deepEqual(voiceErrors(S, 'Мать три дня не выходит из кухни'), []);
  const mother = Object.values(S.people).find(p => p.rel === 'mother');
  mother.place = 'moscow.city';
  assert.equal(voiceErrors(S, 'Мать три дня не выходит из кухни').length, 1);
  mother.place = S.place; mother.alive = false;
  assert.equal(voiceErrors(S, 'Мать три дня не выходит из кухни').length, 1);
});

test('voice: zemstvo only where and when it existed (Т4)', () => {
  assert.deepEqual(voiceErrors(hero({ place: 'ryazan.village' }, 1908), 'земская школа'), []);
  assert.equal(voiceErrors(hero({ place: 'lutsk.village' }, 1908), 'земская школа').length, 1);
  assert.deepEqual(voiceErrors(hero({ place: 'lutsk.village' }, 1912), 'земская школа'), []);
  assert.equal(voiceErrors(hero({ place: 'livonia.village' }, 1912), 'земская больница').length, 1);
});

test('voice: registry office under Soviet power only; matchmaker not in the Soviet 1930s (Т4)', () => {
  assert.deepEqual(voiceErrors(hero({ place: 'ryazan.village' }, 1925), 'Записались в сельсовете'), []);
  assert.equal(voiceErrors(hero({ place: 'warsaw.city' }, 1925), 'Расписались в загсе').length, 1);
  assert.equal(voiceErrors(hero({ place: 'kiev.shtetl', ethnicity: 'jewish' }, 1932), 'Шадхен пришёл').length, 1);
  assert.deepEqual(voiceErrors(hero({ place: 'warsaw.city', ethnicity: 'jewish' }, 1932), 'Шадхен пришёл'), []);
});

test('voice: village words stay in the village; a candle is Christian (Т3)', () => {
  assert.equal(voiceErrors(hero({ place: 'warsaw.city' }), 'плачет в сенях').length, 1);
  assert.equal(voiceErrors(hero({ place: 'spb.city' }), 'нашёл на сеновале').length, 1);
  assert.equal(voiceErrors(hero({ place: 'warsaw.city', ethnicity: 'jewish' }), 'поставила свечку').length, 1);
});

test('voice: only an Orthodox or Catholic home sings a funeral service (front.1917)', () => {
  assert.equal(voiceErrors(hero({ place: 'kiev.shtetl', ethnicity: 'jewish' }), 'Дома вас уже отпели.').length, 1);
  assert.equal(voiceErrors(hero({ place: 'livonia.village', confession: 'lutheran' }), 'Дома вас уже отпели.').length, 1);
  assert.deepEqual(voiceErrors(hero({ place: 'ryazan.village', ethnicity: 'russian' }), 'Дома вас уже отпели.'), []);
});

test('voice: a parent bound to the event by role may be spoken of from afar (Т2)', () => {
  const S = hero({ place: 'ryazan.village', estate: 'peasant' });
  const mother = Object.values(S.people).find(p => p.rel === 'mother');
  S.place = 'front.ww1';
  assert.equal(voiceErrors(S, 'Мать не знает, живы ли вы').length, 1);
  assert.deepEqual(voiceErrors(S, 'Мать не знает, живы ли вы', { mo: mother.id }), []);
  mother.alive = false;
  assert.equal(voiceErrors(S, 'Мать не знает, живы ли вы', { mo: mother.id }).length, 1);
  assert.equal(voiceErrors(S, 'в отцовской библиотеке').length, 1);
});

test('voice: a Polish priest is a «ксёндз», a German one is not; Līgo is Latvian (Т3)', () => {
  assert.equal(voiceErrors(hero({ place: 'volga.colony', confession: 'catholic' }), 'Ксёндз не знает').length, 1);
  assert.deepEqual(voiceErrors(hero({ place: 'warsaw.city', ethnicity: 'polish' }), 'Ксёндз не знает'), []);
  assert.equal(voiceErrors(hero({ place: 'spb.city', confession: 'lutheran', ethnicity: 'german' }), 'Лиго, Иванов день').length, 1);
});

test('voice: civil-war words fit their power and years (CONTENT.md §6.5)', () => {
  assert.equal(voiceErrors(hero({ place: 'ryazan.village' }, 1917.5), 'Продразвёрстка').length, 1);
  assert.deepEqual(voiceErrors(hero({ place: 'ryazan.village' }, 1919.5), 'Продразвёрстка'), []);
  assert.deepEqual(voiceErrors(hero({ place: 'ryazan.village' }, 1918.7), 'В волости ревком'), []);
  assert.equal(voiceErrors(hero({ place: 'kiev.shtetl' }, 1918.5), 'В волости ревком').length, 1); // hetman
  const settler = hero({ place: 'ryazan.village' }, 1918.6);
  settler.place = 'siberia.village'; // Siberia is where people moved, not where they were born
  assert.equal(voiceErrors(settler, 'адмирал Колчак').length, 1);
  settler.t = 1919.2;
  assert.deepEqual(voiceErrors(settler, 'адмирал Колчак'), []);
});
