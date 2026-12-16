import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../js/content.js';
import { createLife } from '../js/engine/state.js';
import { nextScene, choose } from '../js/engine/game.js';
import { branchAt } from '../js/branches.js';
import { reportArt, resultArt, sceneArt } from '../js/data/illustrations.js';

test('only the right school, evacuation and city can provide their artwork',()=>{
  const school={place:'ryazan.village',ev:'school.1906',options:[{id:'zemstvo'}]};
  assert.equal(sceneArt(school,[]).id,'ryazan-1906');
  assert.equal(sceneArt({...school,options:[...school.options,{id:'cadet'}]},[]),undefined);
  assert.equal(sceneArt({...school,place:'poltava.village'},[]),undefined);
  for(const place of ['warsaw.city','lutsk.town',undefined])
    assert.equal(sceneArt({ev:'evac.1915',place},[]),undefined);
  const sky={ev:'sky.1961',place:'moscow.city',t:1961.28,chosen:'build'};
  assert.equal(sceneArt(sky,[]),undefined);
  assert.equal(resultArt({...sky,chosen:'tell'}),undefined);
  assert.equal(resultArt({...sky,place:'warsaw.city'}),undefined);
  assert.equal(sceneArt({ev:'newyear.1991',place:'abroad.europe'},[]),undefined);
  assert.equal(reportArt({kind:'news',id:'local.famine1932'}),undefined);
});

test('a later move or choice cannot illustrate an earlier scene',()=>{
  const rear={t:1942.56,ev:'rear.1942',place:'siberia.village',chosen:'ward'};
  const hosted={ev:'invasion.1941',chosen:'east',place:'siberia.village',t:1941.74};
  assert.equal(sceneArt(rear,[{...hosted,t:1943}]),undefined);
  assert.equal(sceneArt(rear,[{...hosted,chosen:'stay'}]),undefined);
  assert.equal(sceneArt(rear,[hosted]).id,'siberia-1942');
  assert.equal(resultArt(rear),undefined);
  const winter={ev:'winter.1944',place:'lutsk.town',t:1944.073};
  assert.equal(sceneArt(winter,[{...rear,chosen:'army'}]),undefined);
});

// Use real paths. No fabricated flags, dates, locations or journal items.
test('every illustration is reachable, and diary art equals the live scene after replay',()=>{
  const routes=[
    ['ryazan.village',3,true],['riga.city',4,true],['spb.city',3,false],
    ['poltava.village',4,false],['poltava.village',8,false],
    ['volga.colony',3,false],['kiev.shtetl',199,false],
  ];
  const seen=new Set();
  function record(art){
    if(!art)return;
    const bytes=readFileSync(new URL('../'+art.src,import.meta.url));
    if(!art.link){
      assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ');
      assert.deepEqual([bytes.readUInt16LE(26),bytes.readUInt16LE(28)],art.size);
    }
    seen.add(art.id);
  }
  for(const [place,seed,first] of routes){
    const S=createLife(seed,{place});
    const live=[];
    while(S.alive){
      const sc=nextScene(S);
      sc.passed.forEach(x=>record(reportArt(x)));
      if(sc.end)break;
      const art=sceneArt({ev:sc.id,place:S.place,t:S.t,options:sc.choices},S.trail);
      live.push(art?.id);
      record(art);
      const enabled=sc.choices.filter(o=>o.enabled);
      choose(S,(first||sc.id==='land.1930'?enabled[0]:enabled.at(-1)).id);
      record(resultArt(S.trail.at(-1)));
    }
    const saved=JSON.parse(JSON.stringify(S));
    assert.deepEqual(saved.trail.map(x=>sceneArt(x,saved.trail)?.id),live);
    const i=saved.trail.findIndex(x=>resultArt(x)?.id==='moscow-1961');
    if(i>=0){
      const branch=branchAt(saved,i);
      choose(branch,'tell');
      assert.equal(resultArt(branch.trail.at(-1)),undefined);
      assert.equal(resultArt(saved.trail[i]).id,'moscow-1961');
    }
  }
  assert.deepEqual(seen,new Set(['ryazan-1906','riga-1915','volga-1932','leningrad-1942',
    'moscow-1961','kyiv-1991','leningrad-1930','poltava-1938','siberia-1942',
    'technical','clothing','parcel','dnieper']));
});
