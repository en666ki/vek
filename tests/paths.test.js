import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import {createLife, addPerson, moveTo} from '../js/engine/state.js';
import {EVENTS, eligible} from '../js/engine/events.js';
import {render, choose, nextScene} from '../js/engine/game.js';
import {checkState} from '../js/engine/invariants.js';
import {branchAt} from '../js/branches.js';
import {biography} from '../js/contacts.js';
import {liveOne} from '../js/engine/sim.js';
import {panelHTML} from '../js/panel.js';

function town(){
  const S=createLife(12,{place:'spb.city',sex:'m'});
  S.edu='primary';
  return S;
}
function play(S,id,action){
  const ev=EVENTS[id];
  S.t=ev.when.from;
  assert.ok(eligible(S,ev),id);
  S.scene={ev:id,t:S.t,B:{}};
  assert.ok(render(S).choices.some(x=>x.id===action && x.enabled),id+'/'+action);
  return choose(S,action);
}

test('civilian office service has dates and never overlaps an army posting',()=>{
  const S=town();
  S.t=1921.8;
  const ev=EVENTS['office.1921'];
  S.service.push({army:'RKKA',from:1919,to:null});
  assert.ok(!eligible(S,ev));
  S.service[0].to=1921;
  S.edu='none';assert.ok(!eligible(S,ev));S.edu='primary';
  play(S,'office.1921','enter');
  assert.match(panelHTML(S),/ЧК/);
  S.t=1922.4;assert.match(panelHTML(S),/ГПУ/);
  play(S,'office.1923','keep');
  assert.match(panelHTML(S),/ОГПУ/);
  assert.equal(S.party,null);
  play(S,'office.1934','transfer');
  assert.match(panelHTML(S),/НКВД/);
  S.service.push({army:'RKKA',from:1933,to:null});
  assert.throws(()=>checkState(S),/служб/);
});

test('membership, salaried work and a later referral are separate decisions',()=>{
  const S=town();
  play(S,'party.1925','apply');
  assert.equal(S.party.status,'candidate');
  play(S,'party.1927','join');
  assert.equal(S.party.status,'member');
  assert.ok(!S.party.staff);
  play(S,'party.1929','staff');
  assert.ok(S.party.staff);
  play(S,'office.1934','transfer');
  assert.ok(!S.party.staff);
  assert.equal(S.office.since,S.t);
  assert.ok(!S.done['office.1921']);
  const abroad=town();moveTo(abroad,'warsaw.city');abroad.t=1925.1;
  assert.ok(!eligible(abroad,EVENTS['party.1925']));
});

test('an ordinary wedding waits for release even in a city and infants need time',()=>{
  const S=town();S.t=1922;S.service.push({army:'RKKA',from:1919,to:null});
  assert.ok(!eligible(S,EVENTS['life.marriage']));
  S.service[0].to=1922;
  S.scene={ev:'life.marriage',B:{},t:S.t};choose(S,'yes');
  S.t+=0.25;assert.ok(!eligible(S,EVENTS['life.child']));
  S.t+=1;assert.ok(eligible(S,EVENTS['life.child']));
});

test('the 1915 convoy leaves from the present address, bringing only local kin',()=>{
  const S=town();moveTo(S,'riga.city');
  const sibling=addPerson(S,'sibling','m',1902);
  const friend=addPerson(S,'friend','m',1898,{stranger:true});
  play(S,'evac.1915','leave');
  assert.equal(sibling.place,'moscow.city');
  assert.equal(friend.place,'riga.city');
  assert.equal(Object.values(S.people)[0].place,'spb.city');
});

test('the suitcase has a local reason, and the receiving village does not pack',()=>{
  const S=town();S.t=1941.52;
  assert.ok(eligible(S,EVENTS['bag.first']));
  for(const place of ['siberia.village','abroad.europe']){
    moveTo(S,place);
    assert.ok(!eligible(S,EVENTS['bag.first']));
  }
});

test('two surviving cohabitants marry during approved leave, not in the field',()=>{
  const S=town();moveTo(S,'moscow.city');S.t=1922.25;
  S.service.push({army:'RKKA',from:1919,to:null});S.flags.cadreSoldier=true;
  const T=structuredClone(S);moveTo(T,'front.civil');
  assert.ok(!eligible(T,EVENTS['leave.1922']));
  play(S,'leave.1922','yes');
  assert.equal(S.service.at(-1).to,null);
  S.t+=1;
  assert.ok(!eligible(S,EVENTS['life.child']));
});

test('the 1941 journey can split a household and use the exact same people in 1945',()=>{
  const S=town();S.t=1941.52;
  const child=addPerson(S,'child','f',1933);
  const adult=addPerson(S,'spouse','f',1900);
  S.flags.bag=['food','papers'];
  S.scene={ev:'invasion.1941',B:{},t:S.t};
  choose(S,'send');
  assert.equal(S.place,'spb.city');
  assert.equal(child.place,'siberia.village');
  assert.ok(S.flags.sentFood);
  assert.equal(adult.place,'spb.city');
  assert.ok(S.flags.sentFamily.includes(child.id));
  play(S,'reunion.1945','call');
  assert.equal(child.place,S.place);
  assert.ok(!child.flags.away1941);
});

test('a late family conversation needs the exact letter decision and a present mother',()=>{
  const S=town();S.t=1925.25;
  const mother=Object.values(S.people).find(x=>x.rel==='mother');
  const ev=EVENTS['letter.1925'];
  assert.ok(!eligible(S,ev));
  S.trail.push({ev:'front.letter',chosen:'skip',t:1915});
  assert.ok(eligible(S,ev));
  S.scene={ev:ev.id,t:S.t,B:{parent:mother.id}};
  assert.match(render(S).text,/не написал/);
  mother.place='siberia.village';
  assert.ok(!eligible(S,ev));
});

test('an in-world biography does not know of a death before the news arrives',()=>{
  const S=town();
  S.t=1925.1;
  play(S,'party.1925','apply');
  const p=S.people[S.party.sponsor];
  p.place='siberia.village';p.alive=false;p.died=1925.5;
  p.knows.push('falseOrigin');p.attitude=-2;
  S.t=1926;
  const lines=biography(S,p).join(' ');
  assert.match(lines,/поручиться/);
  assert.doesNotMatch(lines,/умер|falseOrigin|-2/);
  S.knownDeaths[p.id]=true;
  assert.match(biography(S,p).join(' '),/умер в 1925/);
});

test('full lives demonstrate both the appointment and an alternative history',()=>{
  const {S}=liveOne(1,'first',{place:'spb.city',sex:'f'});
  assert.deepEqual(S.office.stages.map(x=>x.agency),['cheka','ogpu','nkvd']);
  assert.ok(S.office.until && S.party.admitted);
  const alternative=branchAt(S,S.trail.findIndex(x=>x.ev==='office.1921'));
  choose(alternative,'decline');
  for(let scene=nextScene(alternative);!scene.end;scene=nextScene(alternative)){
    choose(alternative,scene.choices.find(x=>x.enabled).id);
  }
  assert.ok(!alternative.office?.stages.some(x=>x.agency==='cheka'));
  assert.ok(!alternative.done['office.1923']);
  assert.equal(S.office.stages.length,3);
});

test('a former clerk can take a second posting without erasing the interruption',()=>{
  const S=town();
  play(S,'office.1921','enter');
  play(S,'office.1923','resign');
  assert.doesNotMatch(panelHTML(S),/Служба<\/dt>/);
  play(S,'party.1925','apply');
  play(S,'party.1927','join');
  play(S,'party.1929','staff');
  play(S,'office.1934','transfer');
  assert.equal(S.office.previous.until,EVENTS['office.1923'].when.from);
  assert.ok(S.office.previous.until<S.office.since);
  assert.ok(!S.office.until && !S.party.staff);
  assert.match(panelHTML(S),/НКВД/);
});

test('a deceased sponsor is never made to read a recommendation',()=>{
  const S=town();
  play(S,'party.1925','apply');
  const p=S.people[S.party.sponsor];
  p.alive=false;p.died=1926;
  S.t=1927.2;S.scene={ev:'party.1927',t:S.t,B:{}};
  assert.ok(!render(S).text.includes(p.first));
});
