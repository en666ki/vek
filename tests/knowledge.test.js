import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLife } from '../js/engine/state.js';
import { channel, queueNews, queueDeath, flushInbox } from '../js/engine/knowledge.js';

const at = (S, t, patch = {}) => Object.assign(S, { t, ...patch });

test('channel depends on literacy, place and age', () => {
  const cases = [
    { name: 'illiterate Ryazan peasant hears it from the priest, late', locks: { place: 'ryazan.village' }, edu: 'none', t: 1912, via: 'talk', src: /Батюшка/, slow: true },
    { name: 'literate Ryazan peasant reads the peasants\' paper, a little late', locks: { place: 'ryazan.village' }, edu: 'zemstvo', t: 1912, via: 'paper', src: /Сельский вестник/, slow: true },
    { name: 'literate Petersburger reads Novoe Vremya at once', locks: { place: 'spb.city', ethnicity: 'russian' }, edu: 'primary', t: 1912, via: 'paper', src: /Новое время/, slow: false },
    { name: 'a Jewish boy in Fastov hears it in the synagogue', locks: { place: 'kiev.shtetl', ethnicity: 'jewish' }, edu: 'none', t: 1912, via: 'talk', src: /синагоге/, slow: false },
    { name: 'a child hears the grown-ups', locks: { place: 'spb.city' }, edu: 'primary', t: 1907, via: 'talk', src: /Взрослые/, slow: false },
  ];
  for (const c of cases) {
    const S = at(createLife(3, c.locks), c.t, { edu: c.edu });
    const ch = channel(S);
    assert.equal(ch.via, c.via, c.name);
    assert.match(ch.src, c.src, c.name);
    assert.equal(ch.delay > 0.05, c.slow, c.name);
  }
});

test('news arrives through the inbox at the right time and only where it belongs', () => {
  const S = createLife(4, { place: 'ryazan.village' });
  S.edu = 'none';
  queueNews(S, 1910.0, 1911.0);
  assert.ok(S.inbox.some(x => x.id === 'tolstoy.death'));
  assert.ok(!S.inbox.some(x => x.id === 'song.festival.1910'), 'a Riga festival is not news in a Ryazan village');
  S.t = 1910.86;
  assert.ok(!flushInbox(S).some(x => x.id === 'tolstoy.death'), 'not yet: talk takes months to reach the village');
  S.t = 1911.2;
  flushInbox(S);
  assert.ok(S.known.some(k => /Толстой/.test(k.text)));
});

test('a relative\'s death far away reaches the hero later, nearby at once', () => {
  const S = createLife(6);
  S.edu = 'none';
  const [father, mother] = ['father', 'mother'].map(r => Object.values(S.people).find(p => p.rel === r));
  S.t = 1912;
  father.alive = false; father.died = 1912; father.cause = 'natural';
  queueDeath(S, father);
  flushInbox(S);
  assert.ok(S.knownDeaths[father.id], 'same place: known at once');
  mother.place = 'abroad.usa'; mother.alive = false; mother.died = 1912; mother.cause = 'natural';
  queueDeath(S, mother);
  flushInbox(S);
  assert.ok(!S.knownDeaths[mother.id], 'abroad: not yet known');
  S.t = 1915;
  flushInbox(S);
  assert.ok(S.knownDeaths[mother.id]);
});

test('postwar reports follow the current address and the kind of source',()=>{
  const S=createLife(19,{place:'warsaw.city'});
  S.edu='primary';
  queueNews(S,1946,1956);
  assert.deepEqual(S.inbox.filter(x=>x.id.startsWith('warsaw.')).map(x=>x.id),['warsaw.wz','warsaw.market']);
  assert.ok(S.inbox.every(x=>x.src==='Местная газета'));
  assert.ok(!S.inbox.some(x=>x.id==='cards.end'));
  S.inbox=[]; S.place='riga.city'; S.edu='none';
  queueNews(S,1946,1961);
  assert.ok(S.inbox.some(x=>x.id==='cards.end'));
  assert.ok(S.inbox.some(x=>x.id==='riga.tv'&&x.src==='От соседей'));
  assert.ok(!S.inbox.some(x=>x.id.startsWith('warsaw.') || x.id.endsWith('.metro')));
  S.inbox=[]; S.place='abroad.europe'; S.edu='primary';
  queueNews(S,1946,1955);
  assert.ok(!S.inbox.some(x=>x.id==='cards.end'));
});
