// Fixed cohort and gates from docs/AUDIT.md. No claim of census accuracy.
import '../js/content.js';
import { liveOne, mean, median } from '../js/engine/sim.js';

const gaps=[], adult=[], totals=[], lateTotals=[], length=[], singles={}, causes={};
let repeatedMarriage=0, underageParent=0, frontMarriage=0;
for(let seed=1;seed<=1000;seed++){
  const { S, decisions }=liveOne(seed,['random','first','last'][(seed-1)%3]);
  const people=Object.values(S.people);
  const mother=people.find(p=>p.rel==='mother');
  if(people.some(p=>p.rel==='sibling' && p.born-mother.born<16))underageParent++;
  if(S.trail.filter(x=>x.ev==='life.marriage').length>2)repeatedMarriage++;
  for(const x of S.trail){
    if(x.options.filter(o=>o.enabled).length<2)singles[x.ev]=(singles[x.ev]||0)+1;
    if(x.ev==='life.marriage' && x.place?.startsWith('front.'))frontMarriage++;
  }
  totals.push(decisions);
  causes[S.death.cause]=(causes[S.death.cause]||0)+1;
  if(S.death.t>=1968)length.push(decisions);
  if(S.death.t>=1946){
    lateTotals.push(decisions);
    const late=S.trail.filter(x=>x.t>=1923);
    const times=[1923,...late.map(x=>x.t),S.death.t];
    gaps.push(Math.max(...times.slice(1).map((v,j)=>v-times[j])));
    adult.push(late.filter(x=>!x.ev.startsWith('crisis.') && x.ev!=='life.marriage').length);
  }
}
const p90=gaps.sort((a,b)=>a-b)[Math.floor(.9*gaps.length)];
console.log({lives:totals.length, decisions:mean(totals), survived1946:adult.length,
  decisionsIf1946:mean(lateTotals), decisionsIf1968:mean(length),
  after1922WithoutCrisesOrMarriage:mean(adult), medianLongestGap:median(gaps), p90,
  singles,repeatedMarriage,frontMarriage,underageParent,causes});
if(!adult.length || p90>6 || mean(adult)<12 || Object.keys(singles).length ||
   repeatedMarriage || underageParent || frontMarriage)process.exitCode=1;
