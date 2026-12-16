// A branch is identified by its complete prefix, never merely by date/event.
// The original seed and fully locked origin consume the same initial RNG draw.
import { FIELDS } from './data/origins.js';
import { OriginError } from './engine/origin.js';
import { createLife } from './engine/state.js';
import { nextScene, choose } from './engine/game.js';

export function branchAt(life, index) {
  if (!Number.isInteger(index) || index < 0 || !life.trail[index]) throw Error('Invalid branch');
  const S=createLife(life.seed,life.origin);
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

const matches = (x,y)=>x.ev===y?.ev && x.t===y.t && x.chosen===y.chosen;
const same = (a,b)=>a.seed===b.seed && FIELDS.every(k=>a.origin[k]===b.origin[k]) &&
  a.hero.first===b.hero.first && a.surname===b.surname;

export function distinctLives(lives) {
  const unique=[];
  for(const S of lives) {
    if(!unique.some(l=>same(S,l) && S.trail.length===l.trail.length && S.trail.every((x,j)=>matches(x,l.trail[j])))) unique.push(S);
  }
  return unique;
}

export function branchOutcomes(life,lives,i,choice) {
  return lives.filter(l=>same(life,l) && l.trail[i]?.chosen===choice &&
    l.trail[i].ev===life.trail[i].ev && l.trail[i].t===life.trail[i].t && life.trail.slice(0,i).every((x,j)=>matches(x,l.trail[j])));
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
  for(const field of FIELDS) params.set(field,S.origin[field]);
  return params;
}

export function fromInitialParams(params) {
  const seed=params.get('start');
  if(!seed || !/^\d{1,10}$/.test(seed) || Number(seed)>=2**31)return null;
  const filters=Object.fromEntries(FIELDS.filter(f=>params.has(f)).map(f=>[f,params.get(f)]));
  try {return createLife(Number(seed),filters);}
  catch(err){if(err instanceof OriginError)return null;throw err;}
}
