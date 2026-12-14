// UI over the engine: birth screen, the flowing life, end screen. ?debug shows ids.
//
// Time runs like a player: each tick advances the engine one step (flow) and the moments,
// news and deaths of that step appear in the feed. The player stops when a decision is
// due; after the choice its consequence is shown and time runs again.

import './content.js';
import { FIELDS, LABELS } from './data/origins.js';
import { optionsFor } from './engine/origin.js';
import { createLife, fullName, ageAt } from './engine/state.js';
import { flow, choose, fmtDate } from './engine/game.js';
import { voiceConfig } from './engine/voice.js';
import { panelHTML, years } from './panel.js';
import { introText } from './intro.js';

voiceConfig.strict = false; // a wording slip is logged, never breaks a life in the browser

const app = document.getElementById('app');
const DEBUG = new URLSearchParams(location.search).has('debug');
const SAVE = 'vek.save.v2';
const FIELD_NAMES = { place: 'Место рождения', ethnicity: 'Народность', confession: 'Вероисповедание',
  estate: 'Сословие', family: 'Чем живёт семья', sex: 'Пол' };
const SPEEDS = [1, 3, 8];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const paras = t => String(t).split(/\n\s*\n/).map(x => `<p>${esc(x.trim())}</p>`).join('');

let locks = {};
let S = null;
let timer = null;
let speedIdx = 0;
let paused = false;

function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* storage blocked: play on without saves */ }
}
function load() {
  try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; }
}
function stop() { clearTimeout(timer); timer = null; }

// ---------------------------------------------------------------- birth
function originScreen() {
  stop();
  const rows = FIELDS.map(f => {
    const avail = new Set(optionsFor(f, locks));
    const opts = Object.entries(LABELS[f]).map(([v, label]) =>
      `<option value="${v}" ${locks[f] === v ? 'selected' : ''} ${avail.has(v) ? '' : 'disabled'}>${esc(label)}</option>`).join('');
    return `<label for="f-${f}">${FIELD_NAMES[f]}</label>
      <select id="f-${f}" data-f="${f}"><option value="">— как выпадет —</option>${opts}</select>`;
  }).join('');
  const saved = load();
  const anyLock = Object.values(locks).some(Boolean);
  app.innerHTML = `
    <h1>Век</h1>
    <div class="sub">Жизнь человека, родившегося в 1898 году в Российской империи</div>
    <p class="lead">Кем вы родитесь, решит жребий — по тому, кто на самом деле рождался в этих местах.
      Дальше годы пойдут сами. Остановятся они там, где придётся выбирать.</p>
    <div class="row">
      <button id="go" class="primary">Родиться</button>
      ${saved?.alive ? '<button id="cont">Продолжить прерванную жизнь</button>' : ''}
    </div>
    <details class="pick" ${anyLock ? 'open' : ''}><summary>Выбрать самому</summary>
      <div class="grid">${rows}</div></details>`;
  app.querySelectorAll('select').forEach(sel => sel.addEventListener('change', () => {
    locks[sel.dataset.f] = sel.value || null;
    originScreen();
  }));
  app.querySelector('#go').onclick = () => {
    S = createLife((Math.random() * 2 ** 31) >>> 0, locks);
    save();
    introScreen();
  };
  const cont = app.querySelector('#cont');
  if (cont) cont.onclick = () => { S = saved; lifeScreen(); };
}

function introScreen() {
  const it = introText(S);
  app.innerHTML = `
    <h1>${esc(it.title)}</h1>
    <div class="sub">${esc(LABELS.place[S.origin.place])}</div>
    <div class="story intro">${paras(it.text)}</div>
    <div class="row"><button id="start" class="primary">Жить</button><button id="back">Другая судьба</button></div>
    ${DEBUG ? `<div class="dbg">seed ${S.seed}</div>` : ''}`;
  app.querySelector('#start').onclick = () => lifeScreen();
  app.querySelector('#back').onclick = originScreen;
}

// ---------------------------------------------------------------- the flowing life
function feedItem(x) {
  const cls = { moment: 'fm', news: 'fn', death: 'fd', power: 'fp' }[x.kind] || 'fm';
  const src = x.kind !== 'moment' && x.src ? ` · ${esc(x.src)}` : '';
  return `<li class="${cls}"><span class="when">${fmtDate(x.t)}${src}</span>${esc(x.text)}${DEBUG && x.ev ? ` <span class="dbg">${x.ev}</span>` : ''}</li>`;
}

function controls() {
  return `<div class="flowbar">
    <span id="clock">${fmtDate(S.t)}</span>
    <span class="ctl">
      <button id="pause" class="mini">${paused ? '▶ дальше' : '❚❚ пауза'}</button>
      <button id="speed" class="mini">×${SPEEDS[speedIdx]}</button>
      <button id="skip" class="mini">до выбора »</button>
    </span></div>`;
}

// prefix: the consequence of the last choice, shown above the feed
function lifeScreen(prefix = '') {
  stop();
  app.innerHTML = `<div class="layout">
    <section class="story">
      ${prefix ? `<div class="result">${prefix}</div>` : ''}
      ${controls()}
      <ol class="feed" id="feed"></ol>
      <div id="scene"></div>
    </section>
    <aside class="panel" id="panel">${panelHTML(S)}</aside></div>`;
  bindControls();
  tick();
}

function bindControls() {
  const p = app.querySelector('#pause'), sp = app.querySelector('#speed'), sk = app.querySelector('#skip');
  p.onclick = () => { paused = !paused; p.textContent = paused ? '▶ дальше' : '❚❚ пауза'; if (paused) stop(); else tick(); };
  sp.onclick = () => { speedIdx = (speedIdx + 1) % SPEEDS.length; sp.textContent = `×${SPEEDS[speedIdx]}`; };
  sk.onclick = () => { paused = false; p.textContent = '❚❚ пауза'; stop(); runToDecision(); };
}

function append(items) {
  const feed = app.querySelector('#feed');
  if (!feed || !items?.length) return;
  for (const x of items) feed.insertAdjacentHTML('beforeend', feedItem(x));
  feed.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function refresh() {
  const c = app.querySelector('#clock');
  if (c) c.textContent = fmtDate(S.alive ? S.t : S.death.t);
  const pn = app.querySelector('#panel');
  if (pn) pn.innerHTML = panelHTML(S);
}

// One step of time: 'stop' at a decision or death, 'items' if something happened.
function step() {
  const r = flow(S);
  save();
  append(r.items);
  refresh();
  if (r.end) { finish(); return 'stop'; }
  if (r.scene) { showScene(r.scene); return 'stop'; }
  return r.items?.length ? 'items' : 'empty';
}

function tick() {
  stop();
  if (paused) return;
  const r = step();
  if (r === 'stop') return;
  timer = setTimeout(tick, (r === 'items' ? 1400 : 220) / SPEEDS[speedIdx]);
}

function runToDecision() {
  for (let i = 0; i < 2000; i++) if (step() === 'stop') return;
}

function showScene(sc) {
  stop();
  const ctl = app.querySelector('.flowbar .ctl');
  if (ctl) ctl.style.visibility = 'hidden';
  const el = app.querySelector('#scene');
  el.innerHTML = `
    <div class="scene">
      <div class="head"><span>${sc.date}</span><span>${esc(sc.place)}</span></div>
      <h2>${esc(sc.title)}</h2>
      ${paras(sc.text)}
      <div class="choices">${sc.choices.map(c => `
        <button data-c="${c.id}" ${c.enabled ? '' : 'disabled'}>${esc(c.text)}${c.reason ? `<span class="why">${esc(c.reason)}</span>` : ''}</button>`).join('')}
      </div>
      ${DEBUG ? `<div class="dbg">${sc.id} · ${sc.kind}</div>` : ''}
    </div>`;
  el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    const chosen = sc.choices.find(c => c.id === b.dataset.c);
    const res = choose(S, b.dataset.c);
    save();
    const prefix = `<div class="head"><span>${sc.date}</span><span>${esc(sc.title)}</span></div>
      <p class="chosen">${esc(chosen.text)}</p>${paras(res.text)}`;
    if (!S.alive) return endScreen(prefix);
    lifeScreen(prefix);
  });
}

function finish() {
  stop();
  const ctl = app.querySelector('.flowbar .ctl');
  if (ctl) ctl.style.visibility = 'hidden';
  const el = app.querySelector('#scene');
  el.innerHTML = '<div class="row"><button id="tomb" class="primary">Дальше</button></div>';
  el.querySelector('#tomb').onclick = () => endScreen();
}

// ---------------------------------------------------------------- end
const CAUSES = { illness: 'болезнь', oldage: 'старость', typhus: 'сыпной тиф', famine: 'голод', cholera: 'холера',
  flu: 'испанка', battle: 'гибель в бою' };

function familyList() {
  const REL = { father: ['отец'], mother: ['мать'], spouse: ['муж', 'жена'], child: ['сын', 'дочь'], sibling: ['брат', 'сестра'] };
  return `<ul class="family">${Object.values(S.people).filter(p => REL[p.rel]).map(p => {
    const r = REL[p.rel];
    const rel = r[p.sex === 'f' && r[1] ? 1 : 0];
    const died = p.sex === 'f' ? 'умерла' : 'умер';
    const fate = p.alive ? `пережил${p.sex === 'f' ? 'а' : ''} вас`
      : p.cause === 'infancy' ? `${died} во младенчестве` : `${died} в ${Math.floor(p.died)}`;
    return `<li class="${p.alive ? '' : 'dead'}">${rel} — ${esc(fullName(p))}, ${fate}</li>`;
  }).join('')}</ul>`;
}

function endScreen(prefix = '') {
  stop();
  try { localStorage.removeItem(SAVE); } catch { /* ignore */ }
  const d = S.death;
  const trail = S.trail.map(x => {
    const alts = x.options.filter(o => o.id !== x.chosen)
      .map(o => esc(o.text) + (o.enabled ? '' : ` (${esc(o.reason)})`)).join('; ');
    const chosen = x.options.find(o => o.id === x.chosen);
    return `<li><b>${fmtDate(x.t)}. ${esc(x.title)}:</b> ${esc(chosen.text)}${x.roll ? (x.roll.bad ? ' — не повезло' : ' — повезло') : ''}
      ${alts ? `<div class="alt">Можно было: ${alts}</div>` : ''}</li>`;
  }).join('');
  app.innerHTML = `
    ${prefix ? `<div class="result story">${prefix}</div>` : ''}
    <h1>${esc(fullName(S.hero))}</h1>
    <div class="sub">${Math.floor(S.birth)} — ${Math.floor(d.t)}. Прожито: ${years(ageAt(S, d.t))}.${CAUSES[d.cause] ? ' Причина: ' + CAUSES[d.cause] + '.' : ''}</div>
    ${d.text ? `<p>${esc(d.text)}</p>` : ''}
    <h2>Путь</h2><ol class="trail">${trail}</ol>
    <h2>Близкие</h2>${familyList()}
    <div class="row"><button id="again" class="primary">Прожить другую жизнь</button></div>`;
  app.querySelector('#again').onclick = originScreen;
}

originScreen();
