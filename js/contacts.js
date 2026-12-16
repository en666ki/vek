// Render only information available in the hero's own account.
import { placeTitle } from './data/world.js';
import { fullName } from './engine/state.js';
import { believedFate, relWord } from './panel.js';

const meetings = {
  'youth.strike':'Вы познакомились у заводских ворот во время стачки.',
  'youth.circle':'Вы познакомились на собраниях кружка.',
  'youth.vechorki':'После того вечера вы ещё долго ходили домой самой длинной дорогой.',
  'crisis.battle':'В первую войну вы вынесли его к перевязочному пункту.',
  'shtetl.pogrom.1919':'Вы знаете друг друга с тех дней, когда в Фастове шёл погром.',
  'lv.1919':'Ваши пути пересеклись в дни борьбы за Ригу.',
  'volga.1921':'Вы встретились во время волнений на Волге.',
  'office.1921':'Соседка по столу в губернской ЧК. Показала, как вести книгу входящих.',
  'leave.1922':'Вы познакомились в Москве, когда ваш полк стоял в казармах.',
  'night.1923':'Вы записали с её слов письмо у почтового окошка.',
  'party.1925':'На собрании ячейки он предложил поручиться за вас.',
  'table.1926':'Соседка, с которой вы договорились делить расходы на еду.',
  'address.1928':'При устройстве на новое место вы поручились друг за друга.',
  'reception.1930':'В приёмной вы записали её жалобу о лошади и выдали расписку.',
  'reserve.1932':'Однажды вы отнесли ей часть своих припасов.',
  'file.1937':'Сосед по дому. Вы помните тёмные окна квартиры напротив.',
  'invasion.1941':'Вы отвели её семье половину дома после приезда эшелона.',
  'search.1947':'Узнала на вашей фотографии знакомые ворота и написала в ответ.',
  'apprentice.1952':'Ваш ученик. В первый день явился на полчаса раньше.',
  'sky.1961':'Соседский мальчишка. Вы вместе собирали подзорную трубу.',
};

export function biography(S,p) {
  const fate=believedFate(S,p), m=p.met;
  const lines=[fullName(p),relWord(S,p)+' · '+fate.text];
  if (m && !['father','mother','sibling','child'].includes(m.rel)) {
    lines.push(Math.floor(m.t)+' · '+placeTitle(m.place,m.t));
    if(m.ev==='apprentice.1952' && S.flags.lesson?.person===p.id) {
      lines.push((p.sex==='f'?'Ваша ученица.':'Ваш ученик.')+' По четвергам вы вместе '+p.flags.firstTask+'.');
    } else if(meetings[m.ev]) lines.push(meetings[m.ev]);
  } else if (['father','mother','sibling','child'].includes(p.rel)) {
    lines.push('Год рождения — '+Math.floor(p.born)+'.');
    if (p.rel==='child' && m) lines.push('Место рождения — '+placeTitle(m.place,m.t)+'.');
  }
  if(p.flags.wed && p.rel==='spouse') lines.push('Ваша свадьба состоялась в '+Math.floor(p.flags.wed)+' году.');
  if(p.flags.match && S.flags.defiedFather) lines.push('Когда решался её брак, вы за неё заступились.');
  if(p.rel==='mother' && S.done['letter.1925']) lines.push(S.flags.toldAtHome?
    'В 1925 году вы рассказали ей о службе на фронте.':'За разговором о военных годах вы впервые узнали, как жилось дома.');
  if(p.flags.partySponsor && S.party?.admitted && p.flags.presented)
    lines.push('Он читал вашу характеристику при вступлении в партию.');
  if(p.flags.partner) lines.push('Вы уступили часть комнаты под мастерскую.');
  if(p.flags.away1941) lines.push('В 1941 году вы расстались на вокзале. Последний адрес — в Сибири.');
  if(p.flags.hasKey)lines.push('В 1980 году вы доверили ему запасной ключ.');
  if(p.flags.onTape)lines.push('Его голос остался на обороте кассеты.');
  if(p.flags.lessonSide)lines.push(p.flags.lessonSide==='together'?
    'В 1959 году вы поддержали новое начинание.':'В 1959 году после спора вы перестали работать вместе.');
  if(p.flags.reconciled)lines.push('В 1963 году вы помирились. Два портрета напечатали на одном листе.');
  else if(p.flags.madePicture)lines.push('В 1963 году вы вместе снимали на одну плёнку.');
  else if(p.flags.broughtCamera)lines.push('В 1963 году '+(p.sex==='f'?'принесла':'принёс')+' коробку с фотоаппаратом.');
  return lines;
}

// Keep plain text intact. Resolve only unambiguous whole names. Family lists
// already carry an id, so they also work for namesakes and for older saves.
export function markNames(root,S) {
  const names=new Map();
  for(const p of [S.hero,...Object.values(S.people)]){
    for(const key of [p.first,fullName(p)])
      names.set(key,names.has(key)||p===S.hero?null:p);
  }
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const nodes=[];
  while(walker.nextNode()) {
    const n=walker.currentNode;
    if(!n.parentElement.closest('[data-person],.when,.eyebrow,.pn-name,h1,h2,.index,.atlas,.threads,.bio,.archive-photo')) nodes.push(n);
  }
  for(const n of nodes){
    let start=0;
    const chunks=[];
    for(const match of n.data.matchAll(/[А-ЯЁа-яё]+(?:-[А-ЯЁа-яё]+)*/gu)){
      if(match.index<start || !names.has(match[0]))continue;
      const pair=n.data.slice(match.index).match(/^[А-ЯЁа-яё-]+ [А-ЯЁа-яё-]+/u)?.[0];
      const label=names.has(pair)?pair:match[0];
      const p=names.get(label);
      if(!p) continue;
      const span=document.createElement('span');
      span.dataset.person=p.id;
      span.textContent=label;
      if(!n.parentElement.closest('button')){span.tabIndex=0;span.setAttribute('role','button');}
      chunks.push(n.data.slice(start,match.index),span);
      start=match.index+label.length;
    }
    if(chunks.length)n.replaceWith(...chunks,n.data.slice(start));
  }
}

export function contactCards(app,state,hold,resume) {
  const card=document.createElement('div');
  card.className='bio';card.id='bio';card.setAttribute('role','tooltip');
  let anchor, pinned=false, held=false;
  function hide(){
    if(!anchor)return;
    anchor.removeAttribute('aria-describedby');
    card.remove();anchor=null;pinned=false;
    if(held)resume();
    held=false;
  }
  function show(el){
    const S=state(),p=S.people[el.dataset.person];
    if(!p)return;
    if(anchor!==el) {
      if(anchor)anchor.removeAttribute('aria-describedby');
      else held=hold();
      anchor=el;
      el.setAttribute('aria-describedby','bio');
      card.replaceChildren(...biography(S,p).map((text,i)=>{
        const line=document.createElement(i===0?'strong':'div');line.textContent=text;return line;
      }));
      (el.closest('dialog')||document.body).append(card);
    }
    const a=el.getBoundingClientRect();
    const x=Math.max(9,Math.min(a.left,innerWidth-card.offsetWidth-12));
    const y=a.bottom+8+card.offsetHeight<innerHeight?a.bottom+8:Math.max(8,a.top-card.offsetHeight-8);
    card.style.left=x+'px';card.style.top=y+'px';
  }
  const who=e=>e.target.closest?.('[data-person]');
  app.addEventListener('pointerover',e=>{if(!pinned && e.pointerType!=='touch' && who(e))show(who(e));});
  app.addEventListener('pointerout',e=>{if(!pinned && who(e)===anchor)hide();});
  app.addEventListener('focusin',e=>{if(who(e)&&!pinned)show(who(e));});
  app.addEventListener('focusout',e=>{if(who(e)===anchor)hide();});
  document.addEventListener('click',e=>{
    const el=who(e);
    if(!el){hide();return;}
    e.preventDefault();e.stopPropagation();
    if(anchor===el&&pinned)hide();else{show(el);pinned=true;}
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && anchor){e.preventDefault();hide();}
    if(['Enter',' '].includes(e.key)&&who(e)){e.preventDefault();who(e).click();}
  });
  document.addEventListener('scroll',()=>{
    if(!anchor)return;
    const rect=anchor.getBoundingClientRect();
    if(anchor.isConnected && (pinned || anchor.matches(':hover,:focus')) &&
       rect.bottom>0 && rect.top<innerHeight)show(anchor);
    else hide();
  },true);
  window.addEventListener('resize',hide);
}
