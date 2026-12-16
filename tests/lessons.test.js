import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import { createLife, moveTo, npcDie } from '../js/engine/state.js';
import { checkState } from '../js/engine/invariants.js';
import { render, choose, nextScene } from '../js/engine/game.js';
import { EVENTS, eligible } from '../js/engine/events.js';
import { liveOne } from '../js/engine/sim.js';
import { biography } from '../js/contacts.js';
import { branchAt } from '../js/branches.js';
import { threads } from '../js/threads.js';
import { lessons, pupil } from '../js/events/lessons.js';

function start(kind,seed=12) {
  const S=createLife(seed,{place:'warsaw.city'});
  if(kind!=='courtyard')moveTo(S,'spb.city');
  S.edu='primary';
  const need={school:'teacherPath',visits:'train',requests:'booksJob',platform:'wounded',stage:'theatre',bench:'workshop'};
  if(need[kind])S.flags[need[kind]]=true;
  return S;
}
function show(S,id) {
  S.t=EVENTS[id].when.from;
  assert.ok(eligible(S,EVENTS[id]),id);
  S.scene={ev:id,t:S.t,B:{}};
  const sc=render(S);
  assert.doesNotMatch(JSON.stringify(sc),/undefined|\bnull\b[^,}]/);
  return sc;
}
const ids=(S,id)=>show(S,id).choices.map(c=>c.id);

for(const [kind,l] of Object.entries(lessons)) {
  test('the complete '+kind+' story, with two distinct photo routes',()=>{
    const S=start(kind);
    assert.deepEqual(ids(S,'apprentice.1952'),[kind,'leave']);
    choose(S,kind);
    const p=pupil(S);
    assert.match(biography(S,p).join(' '),/Ваша ученица/);
    assert.ok(biography(S,p).some(t=>t.includes(l.task)));
    const copy=structuredClone(S);
    for(const [life,choice,photo] of [[S,'stay','both'],[copy,'free','reconcile']]) {
      const question=show(life,'keys.1959');
      assert.ok(question.text.includes(p.first));
      assert.equal(question.title,l.title);
      choose(life,choice);
      assert.deepEqual(ids(life,'parcel.1963'),[photo,'street','people']);
      choose(life,photo);
      const sc=show(life,'museum.1976');
      assert.ok(sc.text.includes(photo==='both'?l.picture:'два портрета'));
      const result=choose(life,'return');
      assert.ok(photo==='both'?result.text===l.after:result.text.includes('альбом'));
      assert.deepEqual(threads(life)[0].indices,[0,1,2,3]);
      assert.equal(life.people[p.id].attitude,2);
      assert.equal(!!life.people[p.id].flags.reconciled,photo==='reconcile');
    }
  });
}

test('multiple trades coexist. Place, literacy, training and working in a ward are separate',()=>{
  const S=start('courtyard');
  Object.assign(S.flags,{teacherPath:true,booksJob:true,aidCourse:true,rearWork:true,theatre:true});
  assert.deepEqual(ids(S,'apprentice.1952'),['courtyard','school','requests','stage','bench','leave']);
  S.edu='none';
  moveTo(S,'siberia.village');
  assert.deepEqual(ids(S,'apprentice.1952'),['stage','bench','leave']);
  S.flags.hospital=true;
  assert.ok(ids(S,'apprentice.1952').includes('visits'));
});

test('no apprentice by substitution, no posthumous visit, no photo on an unused branch',()=>{
  for(const away of ['death','moved','paid']) {
    const S=start('bench',13);
    show(S,'apprentice.1952');
    choose(S,away==='paid'?'leave':'bench');
    const p=pupil(S);
    if(p) {
      if(away==='death')npcDie(S,p.id,'natural');
      else p.place='moscow.city';
    }
    assert.ok(!pupil(S));
    const later=show(S,'keys.1959');
    assert.equal(later.title,'Свободный вечер');
    if(p)assert.ok(!later.text.includes(p.first));
    choose(S,'stay');
    assert.deepEqual(ids(S,'parcel.1963'),['street','people']);
    choose(S,'street');
    assert.deepEqual(ids(S,'museum.1976'),['public','private']);
    assert.ok(!threads(S).length);
  }
});

test('a picture can survive the pupil. A photograph cannot be invented or used twice',()=>{
  const S=start('platform');
  show(S,'apprentice.1952');choose(S,'platform');
  show(S,'keys.1959');choose(S,'stay');
  show(S,'parcel.1963');choose(S,'both');
  npcDie(S,pupil(S).id,'natural');
  assert.ok(ids(S,'museum.1976').includes('return'));
  choose(S,'return');
  S.flags.groupPhoto=true;
  assert.throws(()=>checkState(S),/несовместимые/);
  delete S.flags.groupPhoto;
  delete S.flags.jointPhoto;
  assert.throws(()=>checkState(S),/снимка/);
});

test('replay of a complete life follows only the recorded cause and stops at the last actual choice',()=>{
  const {S}=liveOne(10207,'first',{place:'ryazan.village',sex:'f'});
  const path=threads(S).find(r=>r.label==='По четвергам');
  assert.deepEqual(path.indices.map(i=>S.trail[i].ev),
    ['party.1929','apprentice.1952','keys.1959','parcel.1963','museum.1976']);
  const T=branchAt(S,path.indices[2]);
  choose(T,'free');
  while(!T.done['parcel.1963']) {
    const sc=nextScene(T);
    assert.ok(!sc.end);
    choose(T,sc.choices.find(c=>c.enabled).id);
  }
  assert.equal(T.trail.at(-1).chosen,'reconcile');
  assert.equal(S.trail[path.indices[3]].chosen,'both');
  assert.equal(threads(T)[0].indices.length,4);
  assert.equal(threads(T)[0].indices.at(-1),T.trail.length-1);
});

test('a lost roll cannot be credited as training, and a declined placement has no office chain',()=>{
  const S={flags:{lesson:{kind:'visits',side:'apart'}},roles:[],trail:[
    {ev:'war.1914',chosen:'nurse',roll:{bad:true}},
    {ev:'office.1921',chosen:'decline'},
    {ev:'apprentice.1952',chosen:'visits'},
    {ev:'keys.1959',chosen:'free'},
  ]};
  assert.deepEqual(threads(S),[{label:'По четвергам',indices:[2,3]}]);
});

test('the 1961 neighbour can return at 31, receive the key and add his own voice',()=>{
  const {S}=liveOne(2,'last',{place:'spb.city',sex:'f'});
  const p=S.people[S.flags.keyHolder];
  assert.ok(p.flags.sky && p.flags.hasKey && p.flags.onTape);
  assert.match(biography(S,p).join(' '),/голос остался/);
  const path=threads(S).find(r=>r.label==='Подзорная труба');
  assert.deepEqual(path.indices.map(i=>S.trail[i].chosen),['build','sky','listen']);
  const T=branchAt(S,path.indices[1]);
  choose(T,'knock');
  assert.ok(!T.flags.keyHolder);
  assert.ok(!ids(T,'copy.1984').includes('listen'));
});

test('the key is personal and never summons a missing neighbour',()=>{
  const life=liveOne(2,'last',{place:'spb.city',sex:'f'}).S;
  for(const away of ['death','moved']) {
    const S=branchAt(life,life.trail.findIndex(x=>x.ev==='copy.1984'));
    const p=S.people[S.flags.keyHolder];
    if(away==='death')npcDie(S,p.id,'natural');
    else p.place='moscow.city';
    const sc=show(S,'copy.1984');
    assert.doesNotMatch(sc.text,/отпер своим ключом/);
    assert.deepEqual(sc.choices.map(c=>c.id),['names','original']);
  }
});

test('a joint portrait cannot be attributed to the child with the same first name',()=>{
  const {S}=liveOne(6,'first',{place:'spb.city',sex:'f'});
  const T=branchAt(S,S.trail.findIndex(x=>x.ev==='keys.1959'));
  const student=pupil(T);
  assert.ok(Object.values(T.people).some(p=>p.rel==='child' && student.first===p.first));
  assert.ok(render(T).text.startsWith(student.first+' '+student.last));
});

test('all eight kinds can be taken from birth through the exhibition with normal game rules',()=>{
  const routes={
    visits:[50,'first'], bench:[50,'first'], requests:[56,'first'], school:[75,'last'],
    platform:[105,'last'], stage:[121,'random'], courtyard:[378,'last'], table:[1441,'random'],
  };
  assert.deepEqual(Object.keys(routes).sort(),Object.keys(lessons).sort());
  for(const [kind,[seed,strategy]] of Object.entries(routes)){
    const {S}=liveOne(seed,strategy);
    const i=S.trail.findIndex(x=>x.ev==='apprentice.1952');
    const T=branchAt(S,i);
    choose(T,kind);
    while(T.alive&&!T.done['museum.1976']){
      const sc=nextScene(T);
      if(sc.end)break;
      choose(T,sc.choices.find(c=>c.enabled).id);
    }
    assert.ok(T.flags.returnedPrint,kind);
    assert.equal(T.trail.at(-1).result,lessons[kind].after);
  }
});
