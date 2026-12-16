// A comparison contains only scenes the player actually completed. Use no
// simulation, browser state, private NPC data or hypothetical consequences.
import { firstFork, sameDecision, chosenText, keepsakes, roles } from './branches.js';
import { placeTitle } from './data/world.js';
import { CAUSES } from './data/causes.js';
import { fmtDate } from './engine/game.js';
import { ageAt, fullName } from './engine/state.js';
import { years } from './panel.js';

export function comparisons(current,lives) {
  if(!current.death || current.alive)return [];
  const pairs=[];
  for(const other of lives) {
    if(other===current || other.alive || !other.death)continue;
    const fork=firstFork(current,other);
    if(fork>=0)pairs.push({current,other,fork});
  }
  return pairs;
}

// Pair repeated incidents by occurrence within each date. The merge preserves
// both sequences even if only one life received an additional scene.
export function differences({current,other,fork}) {
  const rows=[];
  const pending=new Map();
  for(const right of other.trail.slice(fork+1)){
    const k=right.t+'/'+right.ev;
    if(!pending.has(k))pending.set(k,[]);
    pending.get(k).push(right);
  }
  for(const left of current.trail.slice(fork+1)){
    const right=pending.get(left.t+'/'+left.ev)?.shift();
    if(!right||!sameDecision(left,right))rows.push({t:left.t,left,right});
  }
  for(const rest of pending.values()){
    for(const right of rest)rows.push({t:right.t,right});
  }
  return rows.sort((a,b)=>a.t-b.t);
}

function element(tag,cls='',text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!=null)el.textContent=text;
  return el;
}

// The two columns show the same categories. Shared items are intentionally
// excluded. Neither role membership nor a long life is a score.
export function onlyHere(S,other) {
  const absent=(a,b)=>[...new Set(a)].filter(item=>!b.includes(item));
  const things=life=>keepsakes(life).map(x=>x.label);
  const experiences=life=>life.roles.map(r=>roles[r.role]).filter(Boolean);
  return [
    ...absent(things(S),things(other)),
    ...absent(experiences(S),experiences(other)),
  ];
}

function endFacts(S,other,caption) {
  const el=element('div');
  const kids=Object.values(S.people).filter(p=>p.rel==='child').length;
  el.append(element('div','eyebrow',caption),
    element('h3','',years(ageAt(S,S.death.t))),
    element('small','',fmtDate(S.death.t)+' · '+placeTitle(S.death.place,S.death.t)),
    element('small','',(CAUSES[S.death.cause]||'Причина неизвестна')+' · Дети — '+kids));
  const items=onlyHere(S,other);
  if(items.length) {
    const list=element('div','parallel-unique');
    list.append(element('small','','Только в этой ветви'));
    for(const text of items.slice(0,2))list.append(element('div','',text));
    if(items.length>2){
      const more=element('details');
      more.append(element('summary','','Ещё '+(items.length-2)));
      for(const text of items.slice(2))more.append(element('div','',text));
      list.append(more);
    }
    el.append(list);
  }
  return el;
}

function decision(entry,life,t,caption){
  const box=element('div','path-cell');
  box.append(element('span','mobile-label',caption));
  if(!entry) {
    box.append(element('small','',t>life.death.t?'Жизнь уже окончилась':'Такого решения не было'));
    return box;
  }
  if(entry.place)box.append(element('small','',placeTitle(entry.place,t)));
  box.append(element('h3','',chosenText(entry)),element('p','',entry.result));
  return box;
}

function pairRow(pair,left,right,t,isFork=false){
  const el=element(isFork?'section':'details','parallel-row');
  const title=left && right && left.title!==right.title?left.title+' / '+right.title:(left||right).title;
  el.append(element(isFork?'h3':'summary','',fmtDate(t)+' · '+title));
  const grid=element('div','parallel-grid');
  grid.append(decision(left,pair.current,t,'Эта жизнь'),decision(right,pair.other,t,'Другая ветвь'));
  el.append(grid);
  return el;
}

function display(pair){
  const {current,other,fork}=pair;
  const body=element('div','parallel-body');
  const ends=element('div','parallel-grid parallel-ends');
  ends.append(endFacts(current,other,'Эта жизнь'),endFacts(other,current,'Другая ветвь'));
  body.append(ends,element('div','eyebrow','Первая развилка'),
    pairRow(pair,current.trail[fork],other.trail[fork],current.trail[fork].t,true));
  if(current.v===2)body.append(element('p','hint',
    'У каждого из близких свой жребий. Если вы уехали, а родные остались, их жизнь дома идёт своим чередом.'));
  const rows=differences(pair);
  if(rows.length){
    body.append(element('div','eyebrow','Дальнейшие различия'),
      element('p','hint','Совпавшие решения пропущены. На дальнейшие события влияли и другие поступки, и случай.'));
    for(const {left,right,t} of rows)body.append(pairRow(pair,left,right,t));
  } else body.append(element('p','hint','Других различий в принятых решениях и их исходах нет.'));
  return body;
}

// A separate native dialog leaves the diary and the save question untouched.
export function openComparison(root,pairs,initial,onJump){
  const dialog=element('dialog','parallel');
  dialog.setAttribute('aria-labelledby','parallel-title');
  const header=element('div','dialogbar');
  const title=element('h2','','Две судьбы');
  title.id='parallel-title';
  const close=element('button','link','Закрыть ×');
  close.onclick=()=>dialog.close();
  header.append(title,close);
  const controls=element('div','parallel-controls');
  const jump=element('button','link','К развилке в дереве ↓');
  const name=element('span','',fullName(pairs[0].current.hero));
  controls.append(name,jump);
  dialog.append(header,controls);
  let selected=initial;
  jump.onclick=()=>{
    dialog.close();
    onJump(pairs[selected].fork);
  };
  if(pairs.length>1){
    const select=element('select');
    select.setAttribute('aria-label','Выберите другую ветвь для сравнения');
    pairs.forEach(({other,fork},i)=>{
      const x=other.trail[fork];
      select.append(new Option((i+1)+'. '+fmtDate(x.t)+' · '+chosenText(x)+' · до '+Math.floor(other.death.t)+' г.',String(i)));
    });
    select.selectedIndex=initial;
    select.onchange=()=>{
      selected=select.selectedIndex;
      dialog.querySelector('.parallel-body').replaceWith(display(pairs[selected]));
      dialog.scrollTop=0;
    };
    dialog.append(select);
  }
  dialog.append(display(pairs[initial]));
  root.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
}
