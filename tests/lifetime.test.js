import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import { createLife, addPerson, moveTo, fillAnketa, learns } from '../js/engine/state.js';
import { EVENTS, eligible } from '../js/engine/events.js';
import { nextScene, choose, render, fmtDate } from '../js/engine/game.js';
import { lint } from '../js/engine/lint.js';
import { liveOne } from '../js/engine/sim.js';
import { placeTitle } from '../js/data/world.js';

test('parents, siblings and spouses have consistent ages and addresses', () => {
  for (let i=1; i<=1000; i++) {
    const S = createLife(i);
    const family = Object.values(S.people);
    for (const p of family.slice(2)) assert.ok(p.born >= family[1].born + 16);
    moveTo(S, 'moscow.city');
    assert.equal(addPerson(S, 'friend', 'm', 1898).place, S.place);
    S.t = 1920;
    S.place = 'front.civil';
    assert.ok(!eligible(S, EVENTS['life.marriage']));
  }
});

test('the name of the city and the displayed month follow the date', () => {
  assert.equal(fmtDate(EVENTS['draft.1917'].when.from), 'февраль 1917');
  assert.equal(fmtDate(1919.725), 'сентябрь 1919');
  assert.equal(fmtDate(1914.55), 'июль 1914');
  assert.equal(placeTitle('spb.city', 1923), 'Петроград');
  assert.equal(placeTitle('spb.city', 1941), 'Ленинград');
  assert.equal(placeTitle('spb.city', 1992), 'Санкт-Петербург');
});

test('the rifle committee and the executive committee of Latvia are distinct', () => {
  const sc = EVENTS['strelki.1918'];
  assert.match(sc.text, /Исколастрел/);
  assert.match(sc.text, /Исколат[а-яё]*[ ,.—]/);
});

test('grave choices are last, never pay, and leave a witness and a role', () => {
  const fake = { ...EVENTS['volga.1921'], choices: [
    { id:'grave', text:'...', result:'...', grave:true, fx:S=>S.wealth++ },
    { id:'pass', text:'...', result:'...' },
  ]};
  assert.ok(lint({ ...EVENTS, fake }).errors.some(x => x.includes('Т13')));
});

test('no false decisions, no repeated harvest crisis and no lost outcomes', () => {
  for (let seed=1;seed<=180;seed++) {
    const {S}=liveOne(seed, ['first','random','last'][seed%3]);
    assert.ok(S.trail.filter(x=>x.ev==='life.marriage').length<=2);
    const famines=new Set();
    for (const x of S.trail) {
      assert.ok(x.options.filter(o=>o.enabled).length>=2, x.ev);
      assert.ok(x.result, x.ev);
      if (x.ev==='crisis.famine') {
        const wave = Math.floor(x.t/10);
        assert.ok(!famines.has(wave)); famines.add(wave);
      }
    }
  }
});

function atEvent(id, locks, modify = () => {}) {
  const S = createLife(42, locks);
  const event = EVENTS[id];
  S.t = event.when.from;
  modify(S);
  assert.ok(eligible(S, event), id);
  S.scene = { ev:id, t:S.t, B:{} };
  return S;
}

test('a lie, living witnesses and patronage affect the case, even with identical origin', () => {
  const S = atEvent('file.1937', {place:'spb.city', estate:'noble'});
  const risk = EVENTS['file.1937'].choices[0].roll.p;
  const before = risk(S);
  fillAnketa(S,'socialOrigin','worker');
  assert.ok(risk(S)>before);
  const hidden = risk(S);
  const p = Object.values(S.people)[0];
  learns(S,p.id,'falseOrigin');
  assert.ok(risk(S)>hidden);
  p.place = 'abroad.usa';
  assert.equal(risk(S),hidden);
  S.patrons.push({figure:'tukhachevsky'});
  assert.ok(risk(S)>hidden);
});

test('evacuation changes the war a family lives through', () => {
  const S = atEvent('invasion.1941', {place:'spb.city'},s=>{s.t=1941.52;});
  const spouse = addPerson(S,'spouse','f',1899);
  const stayed = structuredClone(S);
  choose(S,'east'); choose(stayed,'stay');
  assert.equal(spouse.place,S.place);
  S.t = stayed.t = 1942;
  assert.ok(!eligible(S,EVENTS['siege.1942']));
  assert.ok(eligible(stayed,EVENTS['siege.1942']));
});

test('Warsaw and Łódź face different dates, and bystanders have a different role', () => {
  for (const [place,date] of [['warsaw.city',1940.87],['lodz.city',1940.34]]) {
    const S = createLife(6, {place,ethnicity:'jewish'});
    S.t = date;
    assert.ok(eligible(S,EVENTS['ghetto.1940']));
    assert.ok(!eligible(S,EVENTS['shelter.1942']));
    S.t = 1940.5;
    assert.equal(eligible(S,EVENTS['ghetto.1940']),place==='lodz.city');
  }
});

test('the second slot cannot duplicate the first one and a journey cannot reset the bag', () => {
  const S=atEvent('bag.first',{place:'warsaw.city'},s=>{s.t=1939.68;});
  choose(S,'food');
  const sc=nextScene(S);
  assert.equal(sc.id,'bag.second');
  assert.ok(!sc.choices.some(c=>c.id==='food'));
  choose(S,'papers');
  assert.deepEqual(S.flags.bag,['food','papers']);
  S.t=1941.5; moveTo(S,'moscow.city');
  assert.ok(!eligible(S,EVENTS['bag.first']));
});

test('the deportation of a Volga German moves local kin but not absent people', () => {
  const S = atEvent('volga.1941',{place:'volga.colony'});
  const kin=Object.values(S.people);
  kin[0].place='abroad.usa';
  choose(S,'family');
  assert.equal(kin[0].place,'abroad.usa');
  assert.equal(kin[1].place,'siberia.village');
  assert.equal(S.place,kin[1].place);
  assert.ok(S.flags.exile);
});

test('adults can only ask a living grown child in the same place', () => {
  const S=createLife(12);
  S.t=1954;
  const ev=EVENTS['child.1954'];
  assert.ok(!eligible(S,ev));
  const child=addPerson(S,'child','f',1939);
  assert.ok(!eligible(S,ev));
  child.born=1930;
  assert.ok(eligible(S,ev));
  child.place='abroad.usa';
  assert.ok(!eligible(S,ev));
  child.place=S.place; child.alive=false;
  assert.ok(!eligible(S,ev));
});

test('the 1925 visitor has to be alive and know what took place', () => {
  const S=createLife(42);
  S.t=1925.25;
  const ev=EVENTS['visitor.1925'];
  const friend=addPerson(S,'friend','m',1889);
  assert.ok(!eligible(S,ev));
  learns(S,friend.id,'ww1');
  assert.ok(eligible(S,ev));
  friend.alive=false;
  assert.ok(!eligible(S,ev));
});

test('adult literacy is a decision, not an automatic conversion', () => {
  const S=atEvent('night.1923',{place:'ryazan.village'});
  const other=structuredClone(S);
  choose(S,'learn'); choose(other,'pay');
  S.t=other.t=1924;
  assert.ok(eligible(S,EVENTS['anketa.1924']));
  assert.ok(!eligible(other,EVENTS['anketa.1924']));
  assert.ok(!EVENTS['m.likbez']);
});

test('a stockpile can be used once or kept for a worse day',()=>{
  const S=atEvent('shortage.1933',{place:'poltava.village'},s=>s.flags.reserve=true);
  assert.ok(render(S).choices.find(c=>c.id==='open').enabled);
  choose(S,'open');
  assert.ok(!S.flags.reserve);
  assert.ok(S.health>3);
});
