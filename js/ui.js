// The reader, its temporary bookmark and the opt-in collection of completed lives.
import './content.js';
import { CAUSES } from './data/causes.js';
import { FIELDS, LABELS } from './data/origins.js';
import { optionsFor } from './engine/origin.js';
import { createLife, fullName, ageAt } from './engine/state.js';
import { flow, choose, fmtDate, render } from './engine/game.js';
import { voiceConfig } from './engine/voice.js';
import { placeTitle } from './data/world.js';
import { POSTERS, postersFor } from './data/posters.js';
import { sceneArt, resultArt, reportArt } from './data/illustrations.js';
import { checkState } from './engine/invariants.js';
import { panelHTML, years } from './panel.js';
import { introText } from './intro.js';
import { contactCards,markNames } from './contacts.js';
import { luggage,purposes } from './events/war.js';
import { threads } from './threads.js';
import { comparisons, openComparison } from './compare.js';
import { initialParams, fromInitialParams, branchAt, distinctLives, keepsakes, roles } from './branches.js';

voiceConfig.strict = false;
const app = document.querySelector('#app');
const $ = selector => app.querySelector(selector);
const DEBUG = new URLSearchParams(location.search).has('debug');
const SAVE = 'vek.save.v2', ARCHIVE = 'vek.archive.1';
const FIELD_NAMES = {place:'Место рождения',ethnicity:'Народность',confession:'Вероисповедание',
  estate:'Сословие',family:'Занятие семьи',sex:'Пол'};
const speeds = [1,3,8];
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const paras = t => String(t).split(/\n\s*\n/).map(x=>'<p>'+esc(x.trim())+'</p>').join('');
const year = t=>Math.floor(t+1e-8);
let locks={}, S, timer, speed=0, paused=false, recent=[], live=false, unavailable=false;

function read(key) {
  try {return JSON.parse(localStorage.getItem(key));} catch {return null;}
}
function valid(s) {
  try {
    if(!s || !Array.isArray(s.trail) || !Number.isFinite(s.t) || !s.origin) return false;
    checkState(s);
    if(s.scene) render(s);
    return true;
  } catch {return false;}
}
const collection = read(ARCHIVE);
let archive=Array.isArray(collection)?collection.filter(s=>valid(s)&&!s.alive):[];
function bookmark() {
  const s=read(SAVE);
  return s?.alive && valid(s) ? s : null;
}
function save() {
  if(!live) return;
  try {
    if(!S.alive) localStorage.removeItem(SAVE);
    else localStorage.setItem(SAVE,JSON.stringify(S));
  } catch {unavailable=true;}
}
function stop(){clearTimeout(timer);timer=null;}
function top(){window.scrollTo({top:0,behavior:'instant'});}
function chapter(t) {
  return t<1914.55?'Детство':t<1918?'Большая война':t<1923?'Новые границы':t<1930?'Своя жизнь':
    t<1939.67?'Тридцатые':t<1945.36?'Война':t<1960?'После войны':t<1970?'Шестидесятые':t<1991?'Память':'Конец века';
}
function masthead(sub='Книга судеб',home=true){
  return '<header class="mast"><span class="brand">Век</span><span class="rubric">'+sub+'</span>'+
    (home?'<button id="shelf" class="link">К началу</button>':'<span class="edition">1898 — 1998</span>')+'</header>';
}
function nav(){
  const home=$('#shelf');
  if(home)home.onclick=originScreen;
  top();
}
function originScreen(){
  stop();live=false;paused=false;
  const rows=FIELDS.map(f=>{
    const avail=new Set(optionsFor(f,locks));
    return '<label for="f-'+f+'">'+FIELD_NAMES[f]+'</label><select id="f-'+f+'" data-f="'+f+'"><option value="">Как выпадет</option>'+
      Object.entries(LABELS[f]).map(([v,label])=>'<option value="'+v+'" '+(locks[f]===v?'selected ':'')+(avail.has(v)?'':'disabled')+'>'+esc(label)+'</option>').join('')+'</select>';
  }).join('');
  const saved=bookmark(), locked=Object.values(locks).some(Boolean);
  app.innerHTML=masthead('Историческая игра',false)+
    '<div class="cover"><section><div class="eyebrow">Российская империя · 1898</div><h1>Век</h1>'+
    '<p class="lead">Одна жизнь на исходе империи.<br>Кем вы станете, когда сменится власть, пройдёт война и вырастут дети?</p>'+
    '<div class="row"><button id="go" class="primary">Родиться <span>→</span></button>'+
    (saved?'<button id="cont">Продолжить · '+esc(saved.hero.first)+' · '+year(saved.t)+'</button>':'')+'</div></section>'+
    '<section class="lot"><div class="eyebrow">Запись о рождении</div><p>Место и семью определит жребий. Можно закрепить любой пункт, а остальное оставить случаю.</p>'+
    '<details class="pick" '+(locked?'open':'')+'><summary>Выбрать самому</summary><div class="grid">'+rows+'</div>'+
    (locked?'<button id="reset" class="link">Снять все условия</button>':'')+'</details></section></div>'+
    '<div class="era-rule"><span>1898</span><i></i><span>1917</span><i></i><span>1941</span><i></i><span>1991</span></div>'+
    (archive.length?'<h2>Сохранённые жизни</h2><div class="shelf">'+archive.map((s,i)=>'<button data-book="'+i+'">'+esc(fullName(s.hero))+' <small>1898 — '+year(s.death.t)+' · '+s.trail.length+' '+plural(s.trail.length)+'</small></button>').join('')+'</div>':'');
  top();
  app.querySelectorAll('select').forEach(el=>el.onchange=()=>{
    locks[el.dataset.f]=el.value||null;
    originScreen();
    $('#'+el.id).focus();
  });
  if($('#reset'))$('#reset').onclick=()=>{locks={};originScreen();};
  $('#go').onclick=()=>{S=createLife(Math.floor(Math.random()*2**31),locks);introScreen();};
  if(saved)$('#cont').onclick=()=>{S=saved;S.journal??=[];live=true;lifeScreen();};
  app.querySelectorAll('[data-book]').forEach(b=>b.onclick=()=>{S=archive[+b.dataset.book];endScreen(false);});
}
function introScreen(){
  const it=introText(S);
  app.innerHTML=masthead('Запись о рождении')+'<article class="intro"><div class="eyebrow">'+esc(LABELS.place[S.origin.place])+'</div><h1>'+esc(it.title)+'</h1>'+
    '<div class="sub">'+['sex','estate','confession'].map(k=>esc(LABELS[k][S.origin[k]])).join(' · ')+'</div>'+
    paras(it.text)+
    (S.v===1?'<p class="hint">Старая ссылка. Нажмите «Жить», чтобы сохранить прежний порядок событий. По новым правилам у каждого из близких свой жребий.</p>':'')+
    '<div class="row"><button id="start" class="primary">Жить →</button>'+
    (S.v===1?'<button id="new-rules">Та же семья, новые правила</button>':'')+
    '<button id="back">Другая судьба</button></div>'+
    (bookmark()?'<p class="hint">Начав эту жизнь, вы замените незавершённое прохождение.</p>':'')+
    (DEBUG?'<small>seed '+S.seed+'</small>':'')+'</article>';
  nav();
  markNames($('.intro'),S);
  if(S.v===1) $('#new-rules').onclick=()=>{S=createLife(S.seed,S.origin);introScreen();};
  $('#start').onclick=()=>{S.journal=[];live=true;save();lifeScreen();};
  $('#back').onclick=originScreen;
}
function illustration(art, lazy=false) {
  if(!art)return '';
  const type=art.link?'poster':'painting';
  return '<button type="button" class="plate '+type+'" data-art="'+art.id+'" aria-haspopup="dialog" '+
    'aria-label="Рассмотреть · '+esc(art.title)+'" title="'+esc(art.title)+'">'+
    '<img src="'+art.src+'" width="'+art.size[0]+'" height="'+art.size[1]+'" '+
    (lazy?'loading="lazy" ':'')+'alt="'+esc(art.alt)+'"></button>';
}

// Keep the journal open underneath the viewer. Only resume a clock that
// was running when this particular image was opened.
function viewPlate(button){
  const running=live && !paused && !S.scene && timer!=null;
  if(running)stop();
  const viewer=document.createElement('dialog');
  viewer.className='viewer';
  viewer.setAttribute('aria-labelledby','art-title');
  const poster=POSTERS.find(p=>p.id===button.dataset.art);
  const img=button.querySelector('img');
  viewer.innerHTML='<div class="dialogbar"><h2 id="art-title">'+esc(button.title)+'</h2>'+
    '<button class="link" autofocus>Закрыть ×</button></div>'+
    '<figure data-art="'+esc(button.dataset.art)+'"><a href="'+esc(img.src)+'" target="_blank" rel="noopener" title="Открыть в полном размере">'+
    '<img src="'+esc(img.src)+'" alt="'+esc(img.alt)+'"></a><figcaption>'+
    (poster?esc(poster.text)+' <a target="_blank" rel="noopener noreferrer" href="'+poster.link+'">Источник</a>':
      'Иллюстрация к игре · создана с помощью ИИ')+'</figcaption></figure>';
  viewer.querySelector('button').onclick=()=>viewer.close();
  viewer.onclick=e=>{if(e.target===viewer)viewer.close();};
  viewer.onclose=()=>{
    viewer.remove();
    if(running && live && !paused && !S.scene) timer=setTimeout(tick,1600/speeds[speed]);
  };
  document.body.append(viewer);
  viewer.showModal();
}
app.addEventListener('click',e=>{
  const button=e.target.closest('button.plate');
  if(button)viewPlate(button);
});
app.addEventListener('error',e=>{
  if(e.target.matches?.('button.plate img'))e.target.closest('button').remove();
},true);
function feedItem(x,lazy=false){
  const cls={news:'fn',death:'fd',power:'fp'}[x.kind]||'fm';
  return '<li class="'+cls+'">'+illustration(reportArt(x),lazy)+'<span class="when">'+fmtDate(x.t)+(x.src?' · '+esc(x.src):'')+'</span>'+esc(x.text)+'</li>';
}
function outcome(x,history=false){
  if(!x) return '';
  const c=x.options.find(o=>o.id===x.chosen);
  const object=keepsakes(S).find(o=>S.trail[o.i]===x);
  return '<div class="result">'+(history?illustration(sceneArt(x,S.trail),true):'')+
    '<div class="when">'+fmtDate(x.t)+' · '+esc(x.title)+'</div><div class="chosen">'+esc(c.text)+'</div>'+
    illustration(resultArt(x),history)+
    (x.result?paras(x.result):'')+(object?'<div class="found">✧ В шкатулке · '+esc(object.label)+'</div>':'')+'</div>';
}
function archiveImages() {
  const school=S.t>=1908 && S.trail.some(x=>x.ev==='school.1906' && x.chosen==='zemstvo');
  const station=S.t>=1942.25 && (S.flags.evacuated || S.flags.sentFamily || S.flags.blockade || S.flags.host);
  const pictures=[];
  if(school)pictures.push({
    id:'school',title:'Земская школа',file:'zemstvo-school.jpg',size:[1200,775],
    alt:'Учительница с пособием перед классом',
    text:'Урок ведёт Серафима Александровна Мышкина. 1908–1912 годы. Фотограф неизвестен.',
    link:'https://commons.wikimedia.org/wiki/File:Zemskaya_shkola.jpg',
  });
  if(station)pictures.push({
    id:'station',title:'Эвакуация',file:'finland-station.jpg',size:[908,663],
    alt:'Люди с вещами у вагона на Финляндском вокзале',
    text:'Ленинград. Посадка в поезд на Финляндском вокзале. Март 1942 года. Георгий Коновалов, ТАСС.',
    link:'https://goskatalog.ru/portal/#/collections?id=25341900',
  });
  return pictures.map(x=>archiveSheet(x,false)).join('')+postersFor(S).map(x=>archiveSheet(x,true)).join('');
}
function archiveSheet(x,poster){
  const src=(poster?'assets/posters/':'assets/')+x.file;
  const kind=poster?'Плакат':'Снимок эпохи';
  return '<details class="archive-photo" data-photo="'+x.id+'"><summary>'+kind+' · '+esc(x.title)+'</summary><figure>'+
    '<a href="'+src+'" target="_blank" rel="noopener" title="Открыть оригинал в полном размере">'+
    '<img src="'+src+'" width="'+x.size[0]+'" height="'+x.size[1]+'" loading="lazy" alt="'+esc(x.alt)+'"></a>'+
    '<figcaption>'+esc(x.text)+' <a href="'+x.link+'" target="_blank" rel="noopener noreferrer">Источник</a></figcaption></figure></details>';
}
function summary(){
  const items=keepsakes(S);
  const bag=S.flags.bag||[];
  const packedAt=S.trail.find(x=>x.ev==='bag.first')?.t;
  const unpacked=S.t>=1945.38 && packedAt;
  const bagTitle=unpacked?'Что взяли с собой · '+year(packedAt):'Чемодан · '+bag.length+' из 2';
  const contents=bag.map(id=>{
    if(unpacked) {
      const entry=S.trail.find(x=>x.ev.startsWith('bag.') && x.chosen===id);
      return '<li>'+esc(luggage[id])+'<small>'+esc(entry?.result||'')+'</small></li>';
    }
    const spent=id==='food' && (S.flags.sentFood || S.flags.fledPoland || S.flags.evacuated || S.flags.exile || S.flags.blockade);
    const note=spent?(S.flags.sentFood?'Передано родным на перроне':'Запас израсходован'):purposes[id];
    return '<li>'+esc(luggage[id])+'<small>'+esc(note)+'</small></li>';
  }).join('');
  return archiveImages()+(bag.length?'<details class="keepsakes bag" '+(S.t<1942?'open':'')+'><summary>'+bagTitle+'</summary><ul>'+contents+'</ul></details>':'')+
    (items.length?'<details class="keepsakes"><summary>Шкатулка · '+items.length+'</summary>'+items.map(x=>'<details><summary>'+year(x.t)+' · '+esc(x.label)+'</summary>'+esc(x.story)+'</details>').join('')+'</details>':'');
}
function diary(){
  const entries=[...(S.journal||[]),...S.trail].sort((a,b)=>a.t-b.t);
  const dialog=$('dialog');
  const wasRunning=live&&!paused&&!S.scene;
  stop();
  dialog.innerHTML='<div class="dialogbar"><h2>Дневник</h2><button class="link" id="close">Закрыть ×</button></div><ol class="feed">'+
    entries.map(x=>x.chosen?'<li>'+outcome(x,true)+'</li>':feedItem(x,true)).join('')+'</ol>'+archiveImages();
  $('#close').onclick=()=>dialog.close();
  dialog.onclose=()=>{if(wasRunning)tick();};
  markNames(dialog,S);
  dialog.showModal();
  dialog.scrollTop=dialog.scrollHeight;
}
// Preserve this year's earlier news even across several decisions on the same day.
// The journal is authoritative on reload, and items are never copied into it twice.
function yearFeed(last) {
  return (S.journal||[]).filter((x,i)=>i>=(last?.journalAt??0)||year(x.t)===year(S.t));
}
function updateFeed() {
  const items=yearFeed(S.trail.at(-1));
  const feed=$('#feed');
  feed.innerHTML=items.map(x=>feedItem(x)).join('');
  markNames(feed,S);
  const expand=$('#more-news');
  expand.hidden=feed.scrollHeight<=feed.clientHeight+1;
  const label='Показать все записи · '+items.length+(items.some(reportArt)?' · с иллюстрациями':'');
  // Fit whole entries at the bottom, not the last half of the previous line.
  if(!expand.hidden){
    const bounds=feed.lastElementChild.getBoundingClientRect();
    let height=bounds.height;
    for(const li of [...feed.children].reverse()){
      const extent=bounds.bottom-li.getBoundingClientRect().top;
      if(extent>feed.clientHeight-3)break;
      height=extent;
    }
    feed.style.setProperty('--reading-height',Math.ceil(height+3)+'px');
  }
  feed.scrollTop=feed.scrollHeight;
  expand.onclick=()=>{
    const full=feed.classList.toggle('full');
    expand.textContent=full?'Свернуть записи':label;
    expand.setAttribute('aria-expanded',String(full));
    feed.scrollTop=full?0:feed.scrollHeight;
  };
  expand.textContent=label;
}
function lifeScreen(){
  stop();paused=false;
  const last=S.trail.at(-1);
  const previous=yearFeed(last);
  app.innerHTML=masthead('Жизнь · '+esc(fullName(S.hero)))+
    '<div class="layout"><section class="story"><div class="flowbar"><span id="clock"></span><span class="ctl">'+
    '<button id="pause" class="mini">Ⅱ Пауза</button><button id="speed" class="mini" aria-label="Скорость">×'+speeds[speed]+'</button>'+
    '<button id="skip" class="mini">До выбора ›</button></span><button class="link" id="journal">Дневник</button></div>'+
    '<div class="ruler"><i></i></div>'+outcome(last)+'<ol class="feed" id="feed">'+previous.map(x=>feedItem(x)).join('')+'</ol>'+
    '<button id="more-news" class="link" aria-expanded="false" hidden></button><div id="scene" aria-live="polite"></div></section><aside class="panel"><div id="status"></div><div id="things"></div><div id="panel"></div></aside></div><dialog></dialog>';
  nav();
  markNames($('.story'),S);
  $('#journal').onclick=diary;
  $('#things').addEventListener('click',e=>{
    if(e.target.closest('summary') && !S.scene && !paused)$('#pause').click();
  });
  $('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'▶ Дальше':'Ⅱ Пауза';if(paused)stop();else tick();};
  $('#speed').onclick=()=>{speed=(speed+1)%speeds.length;$('#speed').textContent='×'+speeds[speed];};
  $('#skip').onclick=()=>{stop();paused=false;step(true);};
  refresh();
  if(last&&!S.scene) timer=setTimeout(tick,(resultArt(last)?4600:1800)/speeds[speed]); else tick();
}
function refresh(){
  $('#clock').textContent=fmtDate(S.t);
  $('.ruler i').style.width=Math.min(100,(S.t-1898))+'%';
  $('#status').innerHTML='<div class="eyebrow">'+chapter(S.t)+'</div>'+(unavailable?'<small>Автосохранение недоступно</small>':'');
  const openPhotos=new Set([...app.querySelectorAll('#things [data-photo][open]')].map(n=>n.dataset.photo));
  $('#things').innerHTML=summary();
  for(const node of app.querySelectorAll('#things [data-photo]'))node.open=openPhotos.has(node.dataset.photo);
  $('#panel').innerHTML=panelHTML(S);
  markNames($('#panel'),S);
  markNames($('#things'),S);
}
function step(skip=false){
  const items=[];
  let r;
  do{
    r=flow(S);
    if(r.items)items.push(...r.items);
  }while(skip&&!r.scene&&!r.end);
  S.journal.push(...items);
  save();
  const feed=$('#feed');
  if(items.length){feed.insertAdjacentHTML('beforeend',items.map(x=>feedItem(x)).join(''));markNames(feed,S);}
  refresh();
  if(r.end){endScreen(true);return;}
  if(r.scene){showScene(r.scene);return;}
  if(items.length) feed.lastElementChild.scrollIntoView({block:'nearest'});
  const delay=items.some(reportArt)?5200:items.length?Math.min(6000,items.length*2100):240;
  timer=setTimeout(tick,delay/speeds[speed]);
}
function tick(){stop();if(!paused)step();}
function showScene(sc){
  stop();
  $('.ctl').hidden=true;
  const el=$('#scene');
  const art=sceneArt({ev:sc.id,t:S.t,place:S.place,options:sc.choices},S.trail);
  el.innerHTML='<article class="scene">'+illustration(art)+'<div class="eyebrow">'+esc(sc.place)+' · '+years(sc.age)+'</div><h2>'+esc(sc.title)+'</h2>'+
    paras(sc.text)+'<div class="choices">'+sc.choices.map((c,i)=>'<button data-c="'+esc(c.id)+'" '+(c.enabled?'':'disabled')+'><span class="index">'+
      (c.enabled?String(i+1).padStart(2,'0'):'—')+'</span><span>'+esc(c.text)+(c.detail?'<small>'+esc(c.detail)+'</small>':'')+(c.reason?'<small>'+esc(c.reason)+'</small>':'')+'</span></button>').join('')+'</div>'+
    (DEBUG?'<small class="dbg">'+esc(sc.id)+'</small>':'')+'</article>';
  markNames(el,S);
  $('.story').classList.add('stopped');
  updateFeed();
  // Keep the preceding outcome and the last lines of news above the question.
  if(scrollY>0)top();
  el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>decide(b.dataset.c));
}
function decide(id){
  choose(S,id);
  S.trail.at(-1).journalAt=S.journal.length;
  save();
  if(!S.alive)endScreen(true);else lifeScreen();
}
function familyList(){
  const rels={father:['отец'],mother:['мать'],spouse:['муж','жена'],child:['сын','дочь'],sibling:['брат','сестра']};
  return Object.values(S.people).filter(p=>rels[p.rel]).map(p=>{
    const f=p.sex==='f';
    const fate=p.alive?(f?'пережила вас':'пережил вас'):p.cause==='infancy'?(f?'умерла во младенчестве':'умер во младенчестве'):(f?'умерла':'умер')+' в '+year(p.died);
    return '<li>'+rels[p.rel][f&&rels[p.rel][1]?1:0]+' · '+esc(fullName(p))+' <small>'+fate+'</small></li>';
  }).join('');
}
// A compact overview of the actual decision graph. Points navigate to a
// choice, never spend it. The player can inspect its result before branching.
function otherPaths(pairs,index,choice){
  return pairs.filter(p=>p.fork===index && p.other.trail[index].chosen===choice).map(p=>p.other);
}
function atlas(pairs){
  const stops = S.trail.map((x,i)=>{
    const alternatives=x.options.filter(o=>o.id!==x.chosen);
    const path = alternatives.map(o=>{
      const seen=otherPaths(pairs,i,o.id).length>0;
      const cls=!o.enabled?'locked':seen?'seen':'unseen';
      const label=esc(o.text+(o.reason?' · '+o.reason:''));
      return '<button class="dot '+cls+'" data-jump="'+i+'" title="'+label+'" aria-label="'+label+'"></button>';
    }).join('');
    const caption=esc(fmtDate(x.t)+' · '+x.title);
    return '<div class="stop"><time>'+year(x.t)+'</time><button class="dot main" data-jump="'+i+'" title="'+caption+'" aria-label="'+caption+'"></button><div class="forks">'+path+'</div></div>';
  }).join('');
  return '<div class="atlas"><div class="mapbar"><div class="eyebrow">Путь · '+S.trail.length+' '+plural(S.trail.length)+'</div>'+
    '<div class="mapnav"><button class="mini" id="earlier" aria-label="Ранние годы">←</button> <button class="mini" id="later" aria-label="Поздние годы">→</button></div></div>'+
    '<div class="graph" tabindex="0" aria-label="Карта развилок">'+stops+'</div>'+
    '<div class="legend"><span>Ваш путь</span><span>Другая ветвь</span><span>Пройдено иначе</span><span>Недоступно</span></div></div>';
}
function mapControls(){
  const graph=$('.graph');
  const earlier=$('#earlier'), later=$('#later');
  const sync=()=>{
    const end=graph.scrollWidth-graph.clientWidth;
    $('.mapnav').hidden=end<=1;
    earlier.disabled=graph.scrollLeft<=1;
    later.disabled=graph.scrollLeft>=end-1;
  };
  const page=direction=>{ graph.scrollLeft+=direction*Math.max(60,graph.clientWidth-60); sync(); };
  earlier.onclick=()=>page(-1);
  later.onclick=()=>page(1);
  graph.onscroll=sync;
  const observer=new ResizeObserver(()=>{if(graph.isConnected) sync(); else observer.disconnect();});
  observer.observe(graph);
  sync();
}
function plural(n){
  return n%10===1 && n%100!==11?'решение':n%10>=2 && n%10<=4 && !(n%100>=12 && n%100<=14)?'решения':'решений';
}
function treeRow(x,i,lives,pairs){
  const chosen=x.options.find(o=>o.id===x.chosen);
  const role=S.roles.filter(r=>r.ev===x.ev&&r.t===x.t).map(r=>esc(roles[r.role]||r.role)).join(' · ');
  const alternatives=x.options.filter(o=>o!==chosen).map(o=>{
    if(!o.enabled)return '<li class="closed">'+esc(o.text)+'<small>Было недоступно · '+esc(o.reason)+'</small></li>';
    const paths=otherPaths(pairs,i,o.id);
    return '<li><button class="branch" data-i="'+i+'" data-alt="'+esc(o.id)+'">↳ '+esc(o.text)+'</button>'+
      paths.map(l=>'<div class="explored"><button class="view" data-path="'+lives.indexOf(l)+'">'+esc(l.trail[i].result)+'<small>Открыть этот путь · до '+year(l.death.t)+' →</small></button>'+
        '<button class="link" data-compare="'+pairs.findIndex(pair=>pair.other===l)+'">Сравнить с этой жизнью</button></div>').join('')+'</li>';
  }).join('');
  return '<li id="node-'+i+'" class="node"><div class="when">'+fmtDate(x.t)+(x.place?' · '+esc(placeTitle(x.place,x.t)):'')+'</div><h3>'+esc(x.title)+'</h3>'+
    '<div class="taken">'+esc(chosen.text)+'</div>'+ (x.result?paras(x.result):'')+(role?'<span class="role">'+role+'</span>':'')+
    '<details '+(i===0||x.options.some(o=>o!==chosen && otherPaths(pairs,i,o.id).length)?'open':'')+'><summary>Другие пути · '+x.options.filter(o=>o!==chosen&&o.enabled).length+'</summary><ul>'+alternatives+'</ul></details></li>';
}
// The first row shows a complete consequence. Other stories unfold on demand.
function consequences(){
  const rows=threads(S);
  if(!rows.length)return '';
  const row=({label,indices},i)=>{
    const from=year(S.trail[indices[0]].t), to=year(S.trail[indices.at(-1)].t);
    const buttons=indices.map(index=>{
      const x=S.trail[index];
      const option=x.options.find(o=>o.id===x.chosen);
      return '<li><button data-jump="'+index+'"><time>'+year(x.t)+'</time><span>'+esc(option.text)+'</span></button></li>';
    }).join('');
    return '<details '+(i===0?'open':'')+'><summary>'+esc(label)+'<small>'+from+' — '+to+
      '</small></summary><ol>'+buttons+'</ol></details>';
  };
  return '<section class="threads"><h2>Что изменили ваши решения</h2>'+
    '<p class="hint">Нажмите на поступок, чтобы открыть его в дереве и выбрать другой путь.</p>'+
    rows.map(row).join('')+'</section>';
}

function askSave(){
  const box=$('#save-life');
  box.innerHTML='<h3>Хотите ли сохранить прожитую жизнь?</h3><div class="row"><button class="primary" id="keep">Да, сохранить</button><button id="decline">Нет, не сохранять</button></div>'+
    '<small>Архив хранится в этом браузере. Дерево решений доступно при любом ответе.</small>';
  $('#decline').onclick=()=>{box.textContent='В архив не добавлено. До перезагрузки страницы можно сравнивать ветви этой жизни.';};
  $('#keep').onclick=()=>{
    const books=distinctLives([S,...archive]);
    try {
      localStorage.setItem(ARCHIVE,JSON.stringify(books));
      archive=books;
      box.textContent='Сохранено в архиве этого браузера.';
    }catch{box.textContent='Не удалось сохранить жизнь в этом браузере. Дерево доступно до закрытия страницы.';}
  };
}
function comparisonLink(pairs){
  if(!pairs.length)return '<p class="hint">Пройдите другую ветвь до конца, чтобы сравнить две судьбы. Без сохранения сравнение доступно до перезагрузки страницы.</p>';
  const {fork,other}=pairs[0];
  return '<div class="compare-entry"><div><div class="eyebrow">Две судьбы</div><span>'+esc(fmtDate(other.trail[fork].t))+' · '+
    esc(other.trail[fork].title)+'</span></div><button data-compare="0">Сравнить ветви →</button></div>';
}
function jumpToDecision(i){
  const node=$('#node-'+i);
  node.querySelector('details').open=true;
  app.querySelectorAll('.node.current').forEach(n=>n.classList.remove('current'));
  node.classList.add('current');
  node.tabIndex=-1;
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'center'});
}
function endScreen(fresh){
  stop();live=false;
  const d=S.death;
  const last=S.trail.at(-1);
  recent=distinctLives([S,...recent]).slice(0,12);
  const lives=distinctLives([...recent,...archive]);
  const pairs=comparisons(S,lives);
  const ending=last?.t===d.t ? last.result : '';
  const finalChoice=ending && last.options.find(o=>o.id===last.chosen)?.text;
  const cause=CAUSES[d.cause]||'';
  app.innerHTML=masthead('Книга судеб')+
    '<section class="epilogue"><div class="eyebrow">1898 — '+year(d.t)+' · '+years(ageAt(S,d.t))+'</div><h1>'+esc(fullName(S.hero))+'</h1>'+
    (finalChoice?'<div class="chosen">'+esc(finalChoice)+'</div>':'')+
    (ending?paras(ending):'')+(d.text&&d.text!==ending?paras(d.text):'')+'<div class="sub">'+esc(placeTitle(d.place,d.t))+' · '+esc(cause)+'</div></section>'+
    (fresh?'<section id="save-life"></section>':'')+
    comparisonLink(pairs)+atlas(pairs)+'<div class="layout"><section>'+consequences()+'<h2>Дерево решений</h2><p class="hint">Выберите другую ветвь, чтобы прожить жизнь с этой развилки. Пройденные варианты покажут, как сложилась судьба.</p>'+
    '<div class="row"><button id="expand" class="link">Показать все ветви</button><button id="journal" class="link">Дневник</button></div>'+
    '<p id="replay-error" role="status"></p><ol class="tree">'+S.trail.map((x,i)=>treeRow(x,i,lives,pairs)).join('')+'</ol></section>'+
    '<aside class="panel"><button class="primary" id="again">Прожить другую жизнь</button>'+
    '<p class="hint"><a id="from-birth" href="?'+esc(initialParams(S).toString())+'">Ссылка на то же детство</a><br>Тот же человек и та же семья. Все решения заново.</p>'+summary()+'<h3>Близкие</h3><ul class="family">'+familyList()+'</ul></aside></div><dialog></dialog>';
  nav();
  markNames(app,S);
  mapControls();
  if(fresh)askSave();
  $('#again').onclick=originScreen;
  $('#from-birth').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const birth=fromInitialParams(initialParams(S));
    if(!birth)return;
    e.preventDefault();
    S=birth;
    introScreen();
  };
  $('#journal').onclick=diary;
  app.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>jumpToDecision(+b.dataset.jump));
  app.querySelectorAll('[data-compare]').forEach(b=>b.onclick=()=>openComparison(app,pairs,+b.dataset.compare,jumpToDecision));
  $('#expand').onclick=()=>{
    const expand=!!$('.tree details:not([open])');
    app.querySelectorAll('.tree details').forEach(el=>el.open=expand);
    $('#expand').textContent=expand?'Свернуть все ветви':'Показать все ветви';
  };
  app.querySelectorAll('[data-path]').forEach(b=>b.onclick=()=>{S=lives[+b.dataset.path];endScreen(false);});
  app.querySelectorAll('[data-alt]').forEach(b=>b.onclick=()=>{
    if(bookmark()&&!confirm('Заменить незавершённое прохождение новой веткой?'))return;
    const original=S;
    try{
      const fork=branchAt(S,+b.dataset.i);
      S=fork;live=true;
      decide(b.dataset.alt);
    }catch{
      S=original;live=false;
      $('#replay-error').textContent='Не удалось точно воспроизвести эту развилку. Исходная жизнь осталась без изменений.';
      $('#replay-error').scrollIntoView();
    }
  });
}
contactCards(app,()=>S,()=>{
  const playing=live&&!paused&&!S.scene&&!!timer;
  if(playing)stop();
  return playing;
},()=>{if(live&&!paused&&!S.scene)timer=setTimeout(tick,1200/speeds[speed]);});
const launch=new URL(location.href);
S=fromInitialParams(launch.searchParams);
if(S){
  launch.searchParams.delete('start');
  launch.searchParams.delete('rng');
  for(const field of FIELDS)launch.searchParams.delete(field);
  history.replaceState(null,'',launch);
  introScreen();
} else originScreen();
