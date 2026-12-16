import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import '../js/content.js';
import { createLife, addPerson, moveTo } from '../js/engine/state.js';
import { choose, nextScene } from '../js/engine/game.js';
import { keyFor, stream, next, weightedEvent } from '../js/engine/rng.js';
import { calendarRisks, riskMark } from '../js/engine/risks.js';
import { queueNews } from '../js/engine/knowledge.js';
import { checkState, prevOf } from '../js/engine/invariants.js';
import { liveOne } from '../js/engine/sim.js';
import { branchAt, fromInitialParams, initialParams } from '../js/branches.js';

// Recorded on 3107eae before splitting the random streams.
const legacy = [
  [6,'first',{place:'spb.city',sex:'f'},'e1675a6fe467fbd74beb92fcd88ce8e24a18b01962607d8b30deef7000dd9358'],
  [2,'last',{place:'spb.city',sex:'f'},'13a6ffed979081c3ad4b7251324178a5cef037a30ecb5de6be155e3736b54b4d'],
  [15,'first',{place:'ryazan.village',sex:'m'},'97cd6e37165e6bbdbe7b87fea13d5e337391047ed0e006ca3705e2e882992b99'],
  [27,'random',{},'589693ad7944a6c14ffd6ce9739d9d98c7a491ecef9cf7985fbe92ec82296130'],
  [10207,'first',{place:'ryazan.village',sex:'f'},'3933e1faa362f5aa982d43408a7ee3ff005346c8e86caa0769118ec285dd5905'],
];

test('old saves keep the recorded people, decisions, death and random stream', () => {
  for (const [seed, strategy, filters, hash] of legacy) {
    const {S} = liveOne(seed, strategy, filters, 1);
    const {trail, people, rng, death} = S;
    const data = JSON.stringify({trail, people, rng, death});
    assert.equal(createHash('sha256').update(data).digest('hex'), hash, String(seed));
    const fork = branchAt(JSON.parse(JSON.stringify(S)), trail.length-1);
    assert.equal(fork.v, 1);
    assert.equal(fork.scene.ev, trail.at(-1).ev);
  }
});

test('both rules give the same birth and a starting link restores the original rules', () => {
  for (const [seed, , filters] of legacy) {
    const old = createLife(seed, filters, 1), fresh = createLife(seed, filters);
    assert.equal(fresh.v, 2);
    assert.ok(!('rng' in fresh));
    assert.deepEqual({...old, rng:undefined, v:2}, {...fresh, rng:undefined});
    for (const S of [old, fresh]) {
      const params = initialParams(S);
      assert.equal(params.get('rng'), S.v === 1 ? null : '2');
      assert.deepEqual(fromInitialParams(params), S);
    }
  }
  for (const query of ['start=6&rng=3','start=6&rng=','start=6&rng=2&rng=1']) {
    assert.equal(fromInitialParams(new URLSearchParams(query)), null);
  }
});

function until(S, t) {
  const start = S.t;
  S.t = t;
  calendarRisks(S, start, 3);
}

test('adding a person does not displace a later acquaintance or family birth', () => {
  const A = createLife(34), B = structuredClone(A);
  addPerson(A, 'friend', 'm', 1898, {stranger:true, source:'early'});
  for (const S of [A,B]) {
    S.t = 1920;
    S.scene = {ev:'town.visit', t:S.t, B:{}};
  }
  for (const rel of ['friend','friend','child']) {
    const a=addPerson(A,rel,'m',rel==='child'?1920:1900);
    const b=addPerson(B,rel,'m',rel==='child'?1920:1900);
    assert.deepEqual(a,b);
    assert.ok(!a.id.includes('.'));
  }
  assert.equal(Object.keys(A.people).length, Object.keys(B.people).length+1);
});

test('weighting is independent of order and preserves the ranking of unaffected candidates', () => {
  const choices = [[{id:'a'},1], [{id:'b'},3], [{id:'c'},2]];
  let wins = 0;
  for(let seed=1;seed<=5000;seed++) {
    const S = {v:2,seed,t:1911.25};
    const pick = subset => weightedEvent(S,'moment',subset).id;
    const pair = pick(choices.slice(0,2));
    if (pair==='a') wins++;
    assert.equal(pick(choices), pick([...choices].reverse()));
    if (pick(choices)!=='c') assert.equal(pick(choices), pair);
    assert.equal(pick([...choices.slice(0,2),[{id:'never'},0]]),pair);
  }
  assert.ok(wins>1100 && wins<1400, String(wins));
});

test('calendar checks preserve annual probabilities and are monotone in exposure', () => {
  let total=0;
  for (let seed=1;seed<=10000;seed++) {
    const key=keyFor({seed},'health');
    let smallest=1;
    for(let m=0;m<12;m++)smallest=Math.min(smallest,riskMark(key,1910*12+m));
    if(smallest<0.25)total++;
  }
  assert.ok(total>2300 && total<2700, String(total));
  const S = createLife(13);
  const a=next(stream(S,'one','ab','c'));
  next(stream(S,'extra'));
  assert.equal(next(stream(S,'one','ab','c')),a);
  assert.notEqual(next(stream(S,'one','a','bc')),a);
});

test('split steps, different literacy and extra encounters preserve a remote parent’s death', () => {
  let deaths = 0;
  for (let seed=1;seed<=40;seed++) {
    const A=createLife(seed,{place:'poltava.village'});
    moveTo(A,'moscow.city');
    const B=structuredClone(A);
    A.edu='primary';
    addPerson(B,'friend','f',1896,{stranger:true});
    until(A,1940);
    for(const t of [1910.5,1918.5,1920,1932.67,1932.8,1933.17,1933.6,1940])until(B,t);
    for(const p of Object.values(A.people)) {
      assert.deepEqual(B.people[p.id],p);
      if(p.alive || p.cause==='infancy')continue;
      if(p.rel==='father'||p.rel==='mother')deaths++;
      const letter=S=>S.inbox.find(x=>x.person===p.id);
      assert.ok(letter(A).due<letter(B).due);
    }
    const first=S=>S.pending.find(x=>x.cause==='illness');
    assert.deepEqual(first(A),first(B));
  }
  assert.ok(deaths>20);
});

test('local reports and individual crises follow the map independently', () => {
  const A=createLife(1,{place:'poltava.village'});
  A.t=1932.67;
  const B=structuredClone(A), C=structuredClone(A);
  moveTo(B,'moscow.city');
  until(A,1933.6);
  until(B,1933.6);
  until(C,1932.8);
  until(C,1933.6);
  const famine=S=>S.pending.find(x=>x.crisis==='famine1932');
  assert.ok(famine(A));
  assert.deepEqual(famine(A),famine(C));
  assert.equal(famine(B),undefined);
  const report=S=>{
    queueNews(S,1932.67,1933.6);
    return S.inbox.find(x=>x.id==='local.famine1932');
  };
  assert.ok(report(A));
  assert.equal(report(B),undefined);
  const other=createLife(4,{place:'poltava.village'});
  other.t=1932.67;
  until(other,1933.6);
  assert.equal(famine(other),undefined);
  assert.deepEqual(report(other),A.inbox.find(x=>x.id==='local.famine1932'));
});

test('a different treatment can save the same patient, without a new draw on reload', () => {
  const S=liveOne(243,'first',{place:'spb.city',sex:'f'}).S;
  const i=S.trail.findIndex(x=>x.ev==='crisis.illness.child');
  assert.equal(i,4);
  const T=branchAt(S,i);
  assert.ok(Number.isInteger(T.scene.incident));
  const alternate=JSON.parse(JSON.stringify(T));
  choose(T,'doctor');
  choose(alternate,'home');
  assert.equal(T.alive,true);
  assert.deepEqual(T.trail[i].roll,S.trail[i].roll);
  assert.equal(alternate.death.cause,'illness');
  assert.equal(alternate.death.t,T.t);
  for(let seed=1;seed<=100;seed++) {
    const start=createLife(seed);
    start.wealth=2;
    start.pending.push({cause:'illness',incident:1906*12+6});
    nextScene(start);
    const outcomes=['doctor','hospital','home'].map(choice=>{
      const copy=structuredClone(start);
      choose(copy,choice);
      return Number(!copy.alive);
    });
    assert.deepEqual(outcomes, [...outcomes].sort());
  }
});

test('a gift changes the next winter without rerolling a brother in Moscow', () => {
  const A=liveOne(16,'first',{place:'ryazan.village',sex:'m'}).S;
  const i=A.trail.findIndex(x=>x.ev==='reserve.1932');
  const B=branchAt(A,i);
  assert.equal(B.people.sibling2.place,'moscow.city');
  assert.ok(B.people.sibling2.alive && B.place!==B.people.sibling2.place);
  choose(B,'give');
  while(B.alive){
    const sc=nextScene(B);
    if(sc.end)break;
    choose(B,sc.choices.find(x=>x.enabled).id);
  }
  assert.equal(A.trail[i+1].chosen,'open');
  assert.equal(B.trail[i+1].chosen,'accept');
  assert.equal(Object.values(B.people).filter(x=>x.flags.helped).length,1);
  assert.deepEqual(A.people.sibling2,B.people.sibling2);
  assert.equal(Math.floor(A.people.sibling2.died),1941);
  const letter=S=>S.known.find(x=>x.text==='Брат Фёдор умер.');
  assert.ok(letter(A));
  assert.deepEqual(letter(A),letter(B));
  const rolls=S=>S.trail.slice(i+1).filter(x=>x.roll).map(x=>[x.ev,x.t,x.roll]);
  assert.ok(rolls(A).length>=3);
  assert.deepEqual(rolls(A),rolls(B));
});

test('rules and seed cannot change mid-life', () => {
  const S=createLife(1), prev=prevOf(S);
  assert.throws(()=>checkState({...S,seed:2},prev));
  assert.throws(()=>checkState({...S,v:1,rng:{s:0}},prev));
  assert.throws(()=>checkState({...S,rng:{s:0}}));
  assert.throws(()=>createLife(1,{},3));
});

test('leaving Poltava in 1922 changes exposure in 1932 without erasing a separate illness', () => {
  const {S}=liveOne(1,'first',{place:'poltava.village',sex:'f'});
  const i=S.trail.findIndex(x=>x.ev==='famine.flee');
  const stay=branchAt(S,i);
  choose(stay,'stay');
  while(stay.alive && stay.t<1934) {
    const sc=nextScene(stay);
    stay.journal.push(...sc.passed);
    if(sc.end)break;
    choose(stay,sc.choices.find(x=>x.enabled).id);
  }
  assert.equal(S.trail[i].chosen,'east');
  const illness=s=>s.trail.find(x=>x.ev==='crisis.illness.adult' && Math.floor(x.t)===1933);
  assert.equal(illness(S).place,'siberia.village');
  assert.equal(illness(stay).place,'poltava.village');
  assert.equal(illness(S).t,illness(stay).t);
  assert.deepEqual(illness(S).roll,illness(stay).roll);
  assert.ok(stay.journal.some(x=>x.id==='local.famine1932'));
  assert.ok(stay.done.famine1932);
  assert.ok(!S.done.famine1932);
});
