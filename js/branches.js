// A branch is identified by its complete prefix, never merely by date/event.
// The original seed and fully locked origin consume the same initial RNG draw.
import { FIELDS } from './data/origins.js';
import { OriginError } from './engine/origin.js';
import { createLife } from './engine/state.js';
import { nextScene, choose } from './engine/game.js';

export function branchAt(life, index) {
  if (!Number.isInteger(index) || index < 0 || !life.trail[index]) throw Error('Invalid branch');
  const S=createLife(life.seed,life.origin,life.v);
  S.journal=[];
  for(let i=0;i<=index;i++){
    const sc=nextScene(S);
    const old=life.trail[i];
    if(sc.end || sc.id!==old.ev || S.t!==old.t || !sc.choices.some(c=>c.id===old.chosen && c.enabled)){
      throw Error('Timeline changed');
    }
    S.journal.push(...sc.passed);
    if(i===index) return S;
    const r=choose(S,old.chosen);
    if(old.journalAt!=null) S.trail.at(-1).journalAt=S.journal.length;
    if (r.text!==old.result || S.trail[i].roll?.bad!==old.roll?.bad) throw Error('Outcome changed');
  }
}

function sameScene(x,y) {
  return x.ev===y.ev && x.t===y.t && x.title===y.title && x.place===y.place;
}

export const chosenText = x => x.options.find(o=>o.id===x.chosen)?.text;

export function sameDecision(x,y) {
  return sameScene(x,y) && x.chosen===y.chosen && chosenText(x)===chosenText(y) &&
    x.result===y.result && x.roll?.bad===y.roll?.bad;
}

const sameBirth = (a,b)=>a.v===b.v && a.seed===b.seed && a.birth===b.birth &&
  FIELDS.every(k=>a.origin[k]===b.origin[k]) && a.hero.first===b.hero.first && a.surname===b.surname;

function sameLife(a,b) {
  return sameBirth(a,b) && a.death?.t===b.death?.t && a.death?.cause===b.death?.cause &&
    a.death?.place===b.death?.place && a.trail.length===b.trail.length &&
    a.trail.every((x,j)=>sameDecision(x,b.trail[j]));
}

export function distinctLives(lives) {
  const unique=[];
  for(const S of lives) if(!unique.some(l=>sameLife(S,l))) unique.push(S);
  return unique;
}

// Stop at the first discrepancy. Different dates or incompatible historical
// builds do not prove that the player changed a decision.
export function firstFork(a,b) {
  if(!sameBirth(a,b))return -1;
  for(let i=0;i<Math.min(a.trail.length,b.trail.length);i++){
    const x=a.trail[i], y=b.trail[i];
    if(sameDecision(x,y))continue;
    if(!sameScene(x,y) || x.chosen===y.chosen)return -1;
    const compatible=[x,y].every(row=>[x,y].every(selected=>row.options.some(o=>
      o.enabled && o.id===selected.chosen && o.text===chosenText(selected))));
    return compatible?i:-1;
  }
  return -1;
}

export function branchOutcomes(life,lives,i,choice) {
  return lives.filter(l=>l.trail[i]?.chosen===choice && firstFork(life,l)===i);
}

export const roles = {
  cheka:'Канцелярия губернской ЧК',ogpu:'Служба в ОГПУ',nkvd:'Управление НКВД',
  partyMember:'Приём в ВКП(б)',partyStaff:'Работа в райкоме',
  latStrelok:'Латышские стрелки', leftSRRevolt:'Июль 1918-го в Москве', whiteVolunteer:'Добровольческая армия',
  crimeaEvac:'Эвакуация из Крыма',emigrant:'Эмиграция',nurse:'Сестра милосердия',kombed:'Комитет бедноты',
  partisan:'Партизанское движение',greens:'Зелёные',insurgent:'Восстание против гетмана',insurgentHelper:'Помощь повстанцам',
  victim:'Погром в Фастове',rescuer:'Укрытие соседей',witness:'Свидетель погрома',grave:'То, о чём молчали',
  redArmy:'Красная армия',kalpak:'Батальон Калпака',jablonna:'Яблонна',warsaw1920:'Оборона Варшавы',
  partisanHelper:'Помощь партизанам',volgaRising:'Восстание на Волге',redVolunteer:'Доброволец с Волыни',
  optant:'Оптация',switchedSides:'Переход на другую сторону',collective:'Коллективизация',names:'Розыск в гетто',
  evacuee:'Эвакуация',deportee:'Выселение с Волги',ladoga:'Дорога жизни',labour:'Трудовая мобилизация',
  medic:'Госпиталь',train:'Санитарный поезд',frontVeteran:'Фронт',wartimeRescue:'Укрытие преследуемых',
  upa:'УПА',search:'Розыск пропавших',testimony:'Записанный голос',
};

// Objects refer to actual narrative outcomes. Never give a token for violence.
const objects = {
  'letter.1925/tell':'Листок из жестяной коробки', 'reception.1930/hear':'Номер прошения',
  'party.1927/join':'Партийный билет',
  'child.town/papers':'Жестянка с копейками', 'work.1923/shop':'Ключ от мастерской',
  'address.1928/accept':'Записка с адресом', 'land.1930/account':'Книга трудодней',
  'evenings.1935/aid':'Косынка с курсов', 'record.1956/name':'Лист из дела',
  'parcel.1963/both':'Плёнка с общей съёмки', 'parcel.1963/reconcile':'Два портрета на одном листе',
  'sky.1961/build':'Подзорная труба', 'tape.1968/record':'Катушка с голосом',
  'tape.1968/song':'Катушка с песней', 'open.1988/reply':'Вырезка из газеты',
};
export function keepsakes(S) {
  return S.trail.flatMap((x,i)=>{
    const label=objects[x.ev+'/'+x.chosen];
    if(!label || (x.ev==='work.1923' && !x.result?.includes('ключ'))) return [];
    return [{label,i,t:x.t,story:x.result}];
  });
}

// A starting link shares only the initial draw. Never import game state from a URL.
export function initialParams(S) {
  const params=new URLSearchParams({start:String(S.seed)});
  if(S.v !== 1) params.set('rng',String(S.v));
  for(const field of FIELDS) params.set(field,S.origin[field]);
  return params;
}

export function fromInitialParams(params) {
  const seed=params.get('start');
  // Unversioned links predate the keyed streams.
  const rules=params.get('rng') ?? '1';
  if(!['1','2'].includes(rules) || params.getAll('rng').length>1)return null;
  if(!seed || !/^\d{1,10}$/.test(seed) || Number(seed)>=2**31)return null;
  const filters=Object.fromEntries(FIELDS.filter(f=>params.has(f)).map(f=>[f,params.get(f)]));
  try {return createLife(Number(seed),filters,Number(rules));}
  catch(err){if(err instanceof OriginError)return null;throw err;}
}
