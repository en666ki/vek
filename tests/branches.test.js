import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import { liveOne } from '../js/engine/sim.js';
import { branchAt, distinctLives, branchOutcomes, keepsakes, initialParams, fromInitialParams } from '../js/branches.js';
import { choose, nextScene } from '../js/engine/game.js';

test('branching restores the exact state and lets an alternative diverge without erasing history', () => {
  const {S} = liveOne(15,'first',{place:'ryazan.village',sex:'m'});
  const copy = structuredClone(S);
  for (const i of [0, Math.floor(S.trail.length/2), S.trail.length-1]) {
    const replay = branchAt(JSON.parse(JSON.stringify(S)),i);
    const x=S.trail[i];
    assert.equal(replay.scene.ev,x.ev);
    assert.deepEqual(nextScene(replay).choices,x.options);
    choose(replay,x.chosen);
    assert.deepEqual(replay.trail[i],x);
  }
  const fork = branchAt(S,0);
  const c=nextScene(fork).choices.find(o=>o.enabled && o.id!==S.trail[0].chosen);
  choose(fork,c.id);
  const all=distinctLives([fork,S,copy]);
  assert.equal(all.length,2);
  assert.equal(branchOutcomes(S,all,0,c.id)[0],fork);
  assert.equal(branchOutcomes(S,all,1,c.id).length,0);
  assert.deepEqual(copy,S);
});

test('invalid replays fail safely, and keepsakes require a real choice', () => {
  const {S}=liveOne(100,'last');
  assert.deepEqual(keepsakes(branchAt(S,0)),[]);
  assert.throws(()=>branchAt(S,-1));
  S.trail[0].ev='missing';
  assert.throws(()=>branchAt(S,0));
});

test('namesakes with the same seed but different backgrounds do not share paths', () => {
  const { S } = liveOne(15, 'first', { place:'ryazan.village', sex:'m' });
  const other = structuredClone(S);
  other.origin.estate = S.origin.estate === 'peasant' ? 'noble' : 'peasant';
  assert.equal(distinctLives([S, other]).length, 2);
  assert.deepEqual(branchOutcomes(S, [other], 0, S.trail[0].chosen), []);
});

test('a starting link recreates birth, without exposing choices or injecting progress',()=>{
  const {S}=liveOne(1,'first',{sex:'f',place:'spb.city'});
  const params=initialParams(S);
  assert.equal(params.has('trail'),false);
  params.set('t','1937');params.set('office','nkvd');
  const birth=fromInitialParams(params);
  assert.deepEqual(birth.hero,S.hero);
  assert.deepEqual(birth.origin,S.origin);
  assert.equal(birth.t,1906.5);
  assert.equal(birth.office,null);
  assert.deepEqual(birth.trail,[]);
  for (const bad of ['start=0.1','start=-2','start=3&place=bogus','start=2147483648','start=2&place=spb.city&ethnicity=invalid','']){
    assert.equal(fromInitialParams(new URLSearchParams(bad)),null);
  }
});
