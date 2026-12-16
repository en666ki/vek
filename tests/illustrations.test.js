import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../js/content.js';
import { createLife } from '../js/engine/state.js';
import { nextScene, choose } from '../js/engine/game.js';
import { branchAt } from '../js/branches.js';
import { reportArt, resultArt, sceneArt } from '../js/data/illustrations.js';
import { PLATES } from '../js/data/plates.js';
import { EVENTS } from '../js/engine/events.js';
import { PLACES } from '../js/data/world.js';

test('only the right school, evacuation and city can provide their artwork',()=>{
  const school={place:'ryazan.village',ev:'school.1906',options:[{id:'zemstvo'}]};
  assert.equal(sceneArt(school,[]).id,'ryazan-1906');
  assert.equal(sceneArt({...school,options:[...school.options,{id:'cadet'}]},[]),undefined);
  assert.equal(sceneArt({...school,place:'poltava.village'},[]),undefined);
  assert.equal(sceneArt({ev:'evac.1915',place:'warsaw.city'},[]).id,'vistula-1915');
  assert.equal(sceneArt({ev:'evac.1915',place:'riga.city'},[]).id,'riga-1915');
  for(const place of ['lutsk.village','lutsk.town',undefined])
    assert.equal(sceneArt({ev:'evac.1915',place},[]),undefined);
  const sky={ev:'sky.1961',place:'moscow.city',t:1961.28,chosen:'build'};
  assert.equal(sceneArt(sky,[]),undefined);
  assert.equal(resultArt({...sky,chosen:'tell'}),undefined);
  assert.equal(resultArt({...sky,place:'warsaw.city'}),undefined);
  assert.equal(sceneArt({ev:'newyear.1991',place:'abroad.europe'},[]),undefined);
  assert.equal(reportArt({kind:'news',id:'local.famine1932'}),undefined);
});

test('plates refer to real events and cannot reveal the next choice',()=>{
  assert.equal(new Set(PLATES.map(p=>p.id)).size,PLATES.length);
  for(const p of PLATES){
    const ev=EVENTS[p.ev];
    assert.ok(ev,p.ev);
    assert.match(p.id,/^[a-z]+-\d{4}$/);
    assert.ok(p.title && p.alt,p.id);
    assert.ok(['scene','result','feed'].includes(p.stage),p.id);
    assert.equal(p.stage==='feed',ev.kind==='moment',p.id);
    assert.equal(p.stage==='result',!!p.chosen,p.id);
    for(const place of p.places||[])assert.ok(Object.hasOwn(PLACES,place),place);
    for(const option of [p.offered,p.chosen].filter(Boolean)){
      assert.ok(ev.choices.some(c=>c.id===option),p.id);
    }
    const x={ev:p.ev,place:p.places?.[0]||'ryazan.village'};
    if(p.offered){
      assert.notEqual(sceneArt(x,[])?.id,p.id);
      x.options=[{id:p.offered,enabled:false}];
      assert.notEqual(sceneArt(x,[])?.id,p.id);
    }
    if(p.chosen){
      assert.notEqual(resultArt(x)?.id,p.id);
      assert.notEqual(sceneArt({...x,chosen:p.chosen},[])?.id,p.id);
    }
  }
});

test('the place and available route distinguish versions of the same event',()=>{
  const end={ev:'civil.end',place:'front.civil'};
  const route=id=>sceneArt({...end,options:[{id,enabled:true}]},[])?.id;
  assert.equal(route('evac'),'sevastopol-1920');
  assert.equal(route('east'),'baikal-1920');
  assert.equal(route('intern'),undefined);
  const dawn={ev:'m.1917.feb',kind:'power',place:'spb.city'};
  assert.equal(reportArt(dawn).id,'thaw-1917');
  assert.equal(reportArt({...dawn,place:'front.ww1'}),undefined);
  assert.equal(reportArt({...dawn,kind:'death'}),undefined);
  const letter={ev:'night.1923',place:'volga.colony'};
  assert.equal(sceneArt({...letter,options:[{id:'learn'}]},[]),undefined);
  assert.equal(sceneArt({...letter,options:[{id:'write'}]},[]).id,'dictation-1923');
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

// Replay births rather than building states with hand-picked flags.
// Pick the first available preference, then fall back to the first choice.
const paths={
  south: ['don','home','stay','zemstvo','down','keep','hold','go','wait','pay','doctor'],
  east: ['siberia','land','home','go','keep','stay','doctor'],
  yeshiva: ['heder','yeshiva','pay','doctor'],
  factory: ['factory','doctor'],
  craft: ['craft','doctor'],
  army: ['volunteer','down','doctor','hold','go'],
  refugee: ['leave','go','pay','doctor'],
  warsaw: ['courtyard','stay','home','down','keep','doctor'],
};

function decide(sc,strategy){
  const choices=sc.choices.filter(o=>o.enabled).map(o=>o.id);
  if(strategy==='last'||(strategy==='land'&&sc.id!=='land.1930'))return choices.at(-1);
  if(strategy==='house' && sc.id==='century.1998')return 'place';
  return paths[strategy]?.find(id=>choices.includes(id))||choices[0];
}

test('every illustration is reachable, and diary art equals the live scene after replay',()=>{
  const routes=[
    [3,'ryazan.village'],[4,'riga.city'],[3,'spb.city','land'],
    [4,'poltava.village','land'],[8,'poltava.village','land'],
    [3,'volga.colony','land'],[199,'kiev.shtetl','land'],
    [4,'poltava.village','last'],[8,'poltava.village','last'],
    [1,'kiev.shtetl','yeshiva',{sex:'m',ethnicity:'jewish'}],
    [1,'ryazan.village','east',{sex:'m',estate:'peasant'}],
    [1,'volga.colony','last',{sex:'f'}],
    [3185,'ryazan.village','house',{sex:'f'}],
    [1,'lodz.city','craft',{sex:'m'}],
    [1,'spb.city','south',{sex:'m',estate:'noble'}],
    [1,'spb.city','factory',{sex:'m'}],
    [1,'ryazan.village','last',{sex:'f'}],
    [1,'livonia.village','first',{sex:'f'}],
    [3,'spb.city','last',{sex:'f'}],
    [1,'spb.city','first',{sex:'f'}],
    [1,'spb.city','army',{sex:'m'}],
    [1,'warsaw.city','refugee',{sex:'f'}],
    [3,'warsaw.city','warsaw',{sex:'f'}],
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
  for(const [seed,place,strategy,locks] of routes){
    const S=createLife(seed,{place,...locks});
    const live=[],results=[],feed=[];
    while(S.alive){
      const sc=nextScene(S);
      for(const x of sc.passed){
        const art=reportArt(x);
        if(art)feed.push([x,art.id]);
        record(art);
      }
      if(sc.end)break;
      const art=sceneArt({ev:sc.id,place:S.place,t:S.t,options:sc.choices},S.trail);
      live.push(art?.id);
      record(art);
      choose(S,decide(sc,strategy));
      const result=resultArt(S.trail.at(-1));
      results.push(result?.id);
      record(result);
    }
    const saved=JSON.parse(JSON.stringify(S));
    assert.deepEqual(saved.trail.map(x=>sceneArt(x,saved.trail)?.id),live);
    assert.deepEqual(saved.trail.map(x=>resultArt(x)?.id),results);
    for(const [item,id] of JSON.parse(JSON.stringify(feed)))assert.equal(reportArt(item)?.id,id);
    const i=saved.trail.findIndex(x=>resultArt(x)?.id==='moscow-1961');
    if(i>=0){
      const branch=branchAt(saved,i);
      choose(branch,'tell');
      assert.equal(resultArt(branch.trail.at(-1)),undefined);
      assert.equal(resultArt(saved.trail[i]).id,'moscow-1961');
    }
    if(strategy==='house'){
      const index=saved.trail.findIndex(x=>x.ev==='century.1998');
      const branch=branchAt(saved,index);
      assert.equal(sceneArt(saved.trail[index],saved.trail),undefined);
      choose(branch,'name');
      assert.equal(resultArt(branch.trail.at(-1)),undefined);
      assert.equal(resultArt(saved.trail[index]).id,'window-1998');
    }
  }
  assert.deepEqual(seen,new Set(['ryazan-1906','riga-1915','volga-1932','leningrad-1942',
    'moscow-1961','kyiv-1991','leningrad-1930','poltava-1938','siberia-1942',
    'technical','clothing','parcel','dnieper',...PLATES.map(p=>p.id)]));
});
