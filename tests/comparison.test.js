import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import {liveOne} from '../js/engine/sim.js';
import {nextScene,choose} from '../js/engine/game.js';
import {branchAt,distinctLives,firstFork} from '../js/branches.js';
import {comparisons,differences,onlyHere} from '../js/compare.js';

const current=liveOne(23,'first',{place:'spb.city',sex:'f'}).S;
const fork=current.trail.findIndex(x=>x.ev==='keys.1959');
const other=branchAt(current,fork);
choose(other,'free');
while(other.alive){
  const scene=nextScene(other);
  if(scene.end)break;
  choose(other,scene.choices.find(x=>x.enabled).id);
}

test('two actual Thursday stories include different uses of the same roll of film',()=>{
  const before=JSON.stringify([current,other]);
  const pairs=comparisons(current,[current,other,branchAt(other,fork)]);
  assert.equal(pairs.length,1);
  assert.equal(pairs[0].fork,fork);
  const rows=differences(pairs[0]);
  assert.ok(rows.every(x=>x.t>=current.trail[fork].t));
  const photo=rows.find(x=>x.left?.ev==='parcel.1963');
  assert.equal(photo.left.chosen,'both');
  assert.equal(photo.right.chosen,'reconcile');
  assert.ok(rows.some(x=>x.left?.ev==='museum.1976'));
  assert.ok(!rows.some(x=>x.left?.ev==='sky.1961'));
  assert.equal(JSON.stringify([current,other]),before);
});

test('same names, old builds, truncated records and a disabled alternative cannot create false forks',()=>{
  const changes=[
    s=>s.origin.sex='m', s=>s.birth+=0.1, s=>s.seed++,s=>s.v=1,
    s=>s.trail[2].result='old prose',s=>s.trail[2].roll={bad:true},
    s=>s.trail[fork].t++,s=>s.trail[fork].place='warsaw.city',
    s=>s.trail[fork].options.find(o=>o.id===current.trail[fork].chosen).enabled=false,
    s=>s.trail.length=fork,
  ];
  for(const change of changes){
    const stale=structuredClone(other);
    change(stale);
    assert.equal(firstFork(current,stale),-1,String(change));
  }
  assert.equal(firstFork(current,current),-1);
  assert.equal(comparisons(branchAt(other,fork),[current]).length,0);
});

test('different endings and stored outcomes remain separate in the archive',()=>{
  const older=structuredClone(current);
  older.death.t+=1;
  const rewritten=structuredClone(current);
  rewritten.trail.at(-1).result='changed';
  assert.equal(distinctLives([current,structuredClone(current),older,rewritten]).length,3);
  assert.deepEqual(comparisons(current,[older,rewritten]),[]);
});

test('align incidents by date and occurrence, not by absolute array position',()=>{
  const entry=(ev,t,result)=>({ev,t,result,options:[{id:'one',text:'one'}],chosen:'one'});
  const a=entry('illness',1920,'first'),b=entry('illness',1920,'second');
  const extra=entry('job',1920,'extra'),late=entry('illness',1940,'late');
  const moved={...b,place:'moscow.city'};
  const rows=differences({
    current:{trail:[null,a,b,late]},other:{trail:[null,extra,a,moved]},fork:0,
  });
  assert.equal(rows.length,3);
  assert.ok(rows.some(r=>r.left===b && r.right===moved));
  assert.ok(rows.some(r=>!r.left && r.right===extra));
  assert.ok(rows.some(r=>r.left===late && !r.right));
  assert.deepEqual(differences({current:{trail:[null,a]},other:{trail:[null,a]},fork:0}),[]);
});

test('two similar endings can leave quite different keepsakes',()=>{
  assert.equal(current.death.t,other.death.t);
  assert.deepEqual(onlyHere(current,other),['Плёнка с общей съёмки']);
  assert.deepEqual(onlyHere(other,current),['Два портрета на одном листе']);
  const remade=structuredClone(current);
  remade.roles.push({role:'latStrelok'},{role:'latStrelok'});
  assert.deepEqual(onlyHere(remade,current),['Латышские стрелки']);
});
