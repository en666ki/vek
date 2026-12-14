// Minimal UI over the engine: origin screen, scene loop, end screen. ?debug shows ids.
import './content.js';
import { FIELDS, LABELS } from './data/origins.js';
import { optionsFor } from './engine/origin.js';
import { createLife, fullName, ageAt } from './engine/state.js';
import { nextScene, choose, fmtDate } from './engine/game.js';
import { panelHTML } from './panel.js';

const app = document.getElementById('app');
const DEBUG = new URLSearchParams(location.search).has('debug');
const SAVE = 'vek.save.v1';
const FIELD_NAMES = { place: 'Место рождения', ethnicity: 'Народность', confession: 'Вероисповедание',
  estate: 'Сословие', family: 'Чем живёт семья', sex: 'Пол' };

const ETH_F = { russian: 'русская', ukrainian: 'украинка', jewish: 'еврейка', polish: 'полька',
  latvian: 'латышка', german: 'немка', czech: 'чешка' };

function years(n) {
  const a = n % 10, b = n % 100;
  const w = a === 1 && b !== 11 ? 'год' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'года' : 'лет';
  return `${n} ${w}`;
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let locks = {};
let S = null;

function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* storage blocked: play on without saves */ }
}

function load() {
  try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; }
}

// ---------------------------------------------------------------- origin
function originScreen() {
  const rows = FIELDS.map(f => {
    const avail = new Set(optionsFor(f, locks));
    const opts = Object.entries(LABELS[f]).map(([v, label]) =>
      `<option value="${v}" ${locks[f] === v ? 'selected' : ''} ${avail.has(v) ? '' : 'disabled'}>${esc(label)}</option>`).join('');
    return `<label for="f-${f}">${FIELD_NAMES[f]}</label>
      <select id="f-${f}" data-f="${f}"><option value="">— жребий —</option>${opts}</select>`;
  }).join('');
  const saved = load();
  app.innerHTML = `
    <h1>Век</h1>
    <div class="sub">Жизнь человека, родившегося в 1898 году</div>
    <div class="grid">${rows}</div>
    <div class="row">
      <button id="go">Бросить жребий и начать</button>
      ${saved?.alive ? '<button id="cont">Продолжить сохранённую жизнь</button>' : ''}
    </div>`;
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
  if (cont) cont.onclick = () => { S = saved; sceneScreen(); };
}

function familyList() {
  return `<ul class="family">${Object.values(S.people).map(p => {
    const rel = { father: 'отец', mother: 'мать', sibling: p.sex === 'f' ? 'сестра' : 'брат' }[p.rel] || p.rel;
    const died = p.sex === 'f' ? 'умерла' : 'умер';
    const fate = p.alive ? years(Math.floor((S.alive ? S.t : S.death.t) - p.born))
      : p.cause === 'infancy' ? `${died} во младенчестве` : `${died} в ${Math.floor(p.died)}`;
    return `<li class="${p.alive ? '' : 'dead'}">${rel} — ${esc(fullName(p))}, ${fate}</li>`;
  }).join('')}</ul>`;
}

function introScreen() {
  const o = S.origin;
  app.innerHTML = `
    <h1>${esc(fullName(S.hero))}</h1>
    <div class="sub">${LABELS.place[o.place]}</div>
    <p>${o.sex === 'f' ? 'Девочка' : 'Мальчик'}, ${o.sex === 'f' ? ETH_F[o.ethnicity] : LABELS.ethnicity[o.ethnicity]},
      ${LABELS.confession[o.confession]}. Сословие: ${LABELS.estate[o.estate]}. Семья: ${LABELS.family[o.family]}.</p>
    <h2>Семья летом 1906 года</h2>
    ${familyList()}
    <div class="row"><button id="start">Начать</button><button id="back">Другая судьба</button></div>
    ${DEBUG ? `<div class="dbg">seed ${S.seed}</div>` : ''}`;
  app.querySelector('#start').onclick = sceneScreen;
  app.querySelector('#back').onclick = originScreen;
}

// ---------------------------------------------------------------- scenes
const paras = t => String(t).split(/\n\s*\n/).map(x => `<p>${esc(x.trim())}</p>`).join('');

function layout(story) {
  app.innerHTML = `<div class="layout"><section class="story">${story}</section><aside class="panel">${panelHTML(S)}</aside></div>`;
}

function sceneScreen() {
  const sc = nextScene(S);
  save();
  if (sc.end) return endScreen();
  const news = sc.news.length ? `<div class="news">${sc.news.map(n =>
    `<p><span class="when">${fmtDate(n.t)}${n.src ? ' · ' + esc(n.src) : ''}.</span> ${esc(n.text)}</p>`).join('')}</div>` : '';
  layout(`
    <div class="head"><span>${sc.date}</span><span>${esc(sc.place)}</span></div>
    ${news}
    <h2>${esc(sc.title)}</h2>
    ${paras(sc.text)}
    <div class="choices">${sc.choices.map(c => `
      <button data-c="${c.id}" ${c.enabled ? '' : 'disabled'}>${esc(c.text)}${c.reason ? `<span class="why">${esc(c.reason)}</span>` : ''}</button>`).join('')}
    </div>
    ${DEBUG ? `<div class="dbg">${sc.id} · ${sc.kind}</div>` : ''}`);
  app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => resultScreen(choose(S, b.dataset.c)));
}

function resultScreen(res) {
  save();
  if (!res.text) return sceneScreen();
  layout(`<div class="result">${paras(res.text)}</div><div class="row"><button id="next">Дальше</button></div>`);
  app.querySelector('#next').onclick = sceneScreen;
}

// ---------------------------------------------------------------- end
const CAUSES = { illness: 'болезнь', oldage: 'старость', typhus: 'сыпной тиф', famine: 'голод' };

function endScreen() {
  const d = S.death;
  const trail = S.trail.map(x => {
    const alts = x.options.filter(o => o.id !== x.chosen)
      .map(o => esc(o.text) + (o.enabled ? '' : ` (${esc(o.reason)})`)).join('; ');
    const chosen = x.options.find(o => o.id === x.chosen);
    return `<li><b>${fmtDate(x.t)}. ${esc(x.title)}:</b> ${esc(chosen.text)}${x.roll ? (x.roll.bad ? ' — не повезло' : ' — повезло') : ''}
      ${alts ? `<div class="alt">Можно было: ${alts}</div>` : ''}</li>`;
  }).join('');
  app.innerHTML = `
    <h1>${esc(fullName(S.hero))}</h1>
    <div class="sub">${Math.floor(S.birth)} — ${Math.floor(d.t)}. Прожито: ${years(ageAt(S, d.t))}. Причина: ${CAUSES[d.cause] || d.cause}.</div>
    ${d.text ? `<p>${esc(d.text)}</p>` : ''}
    <h2>Путь</h2><ol class="trail">${trail}</ol>
    <h2>Близкие</h2>${familyList()}
    <div class="row"><button id="again">Прожить другую жизнь</button></div>`;
  app.querySelector('#again').onclick = () => { localStorage.removeItem(SAVE); originScreen(); };
}

originScreen();
