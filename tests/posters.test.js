import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import '../js/content.js';
import { liveOne } from '../js/engine/sim.js';
import { postersFor } from '../js/data/posters.js';

const ids = S => postersFor(S).map(p=>p.id);
const work = {ev:'rent.1930',place:'spb.city',t:1930.2,chosen:'cut'};
const leave = {ev:'invasion.1941',place:'moscow.city',t:1941.78,chosen:'east'};
const rear = {ev:'rear.1942',place:'siberia.village',t:1942.56,chosen:'shop'};

test('a later address cannot unlock or erase period documents',()=>{
  const S={t:1930.98,trail:[work]};
  assert.deepEqual(ids(S),[]);
  S.t=1931;
  assert.deepEqual(ids(S),['technical']);
  S.trail=[{...work,place:'warsaw.city'},{...work,place:undefined}];
  assert.deepEqual(ids(S),[]);
  S.t=1950;
  S.place='moscow.city';
  assert.deepEqual(ids(S),[]);
  S.place='siberia.village';
  S.trail=[leave,rear];
  assert.deepEqual(ids(S),['clothing','parcel']);
  S.trail=[leave,{...rear,chosen:'ward'}];
  assert.deepEqual(ids(S),['clothing']);
});

test('the Dnieper sheet follows the 1943 campaign and the actual path',()=>{
  const S={t:1943.89,trail:[{...leave,place:'kiev.shtetl',chosen:'stay'}]};
  assert.deepEqual(ids(S),[]);
  S.t=1943.95;
  assert.deepEqual(ids(S),['dnieper']);
  S.trail[0].chosen='east';
  assert.deepEqual(ids(S),[]);
  for(const chosen of ['army','front']){
    assert.deepEqual(ids({...S,trail:[...S.trail,{...rear,chosen}]}),['dnieper']);
  }
});

test('real paths reach the four reviewed files without changing save data',()=>{
  const cases=[
    [8,'last','poltava.village',['technical','clothing','dnieper']],
    [4,'last','poltava.village',['dnieper']],
    [3,'first','ryazan.village',['parcel']],
  ];
  const expected={
    technical:'9c0f4123c59653393714e78c44956a6a168c16aefaa83acbbcd50c88e0d12781',
    clothing:'a0b2b346639d24b83a8d28cc61511d7e0ed611b6b7a748015954e146506eb51c',
    parcel:'8aa6fd177b6177e96c4d520b1463cb356b7dbd392175c51d32f84f2b1962d3c9',
    dnieper:'7f9ba3d896b63901d49f4832837e9f87570b6e2842d1eb8cc31982ddbea40fa7',
  };
  for(const [seed,strategy,place,want] of cases){
    const {S}=liveOne(seed,strategy,{place});
    const before=JSON.stringify(S);
    assert.deepEqual(ids(S),want);
    for(const p of postersFor(S)){
      const file=readFileSync(new URL('../assets/posters/'+p.file,import.meta.url));
      assert.equal(createHash('sha256').update(file).digest('hex'),expected[p.id]);
    }
    assert.equal(JSON.stringify(S),before);
  }
});
