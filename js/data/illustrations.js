import { POSTERS } from './posters.js';
import { PLATES } from './plates.js';
import { PLACES, controlAt } from './world.js';

function painting(id,title,alt) {
  return {id,title,alt,src:'assets/scenes/'+id+'.webp',size:[1536,1024]};
}

const byEvent=new Map();
for(const p of PLATES){
  if(!byEvent.has(p.ev))byEvent.set(p.ev,[]);
  byEvent.get(p.ev).push(p);
}

function routeArt(x,stage){
  if(!Object.hasOwn(PLACES,x.place))return;
  const entry=byEvent.get(x.ev)?.find(p=>p.stage===stage &&
    (!p.places || p.places.includes(x.place)) &&
    (!p.offered || x.options?.some(o=>o.id===p.offered && o.enabled!==false)) &&
    (!p.chosen || (stage==='result' && x.chosen===p.chosen)));
  if(entry)return painting(entry.id,entry.title,entry.alt);
}

const school=painting('ryazan-1906','У школы','Ребёнок с холщовой сумкой остановился у крыльца школы.');
const factory=painting('riga-1915','Вывоз фабрики','В опустевшем дворе у реки двое рабочих грузят ящик.');
const tram=painting('leningrad-1942','Трамвай стоит','Двое тянут санки с вёдрами мимо застывшего трамвая.');
const balcony=painting('moscow-1961','Подзорная труба','На балконе мальчик и взрослый смотрят в вечернее небо.');
const midnight=painting('kyiv-1991','До полуночи','В комнате работает телевизор. На столе осталась кожура мандарина.');
const curtain=painting('siberia-1942','Двумя семьями','В избе развешивают простыню поперёк комнаты. У печки стоят детские валенки.');
const posters=Object.fromEntries(POSTERS.map(p=>[p.id,{...p,src:'assets/posters/'+p.file}]));

// News delivery already checked the address, date and history. The reader
// may have moved by the time the journal is reopened.
const reports=new Map([
  ['local.famine1932v',painting('volga-1932','После базара','Женщина везёт швейную машинку обратно через пустую площадь.')],
  ['local.literacy',painting('leningrad-1930','После смены','Учительница наклонилась над тетрадью женщины в красной косынке.')],
  ['local.factory',posters.technical],
  ['local.hayfield',painting('poltava-1938','Привезли обед','В тени ивы с телеги передают бидон. Дорога тянется через скошенное поле.')],
]);
export function reportArt(x){
  if(x.kind==='news')return reports.get(x.id);
  if(x.kind==='moment'||x.kind==='power')return routeArt(x,'feed');
}

const sovietCity=(place,t)=>place.endsWith('.city') && controlAt(PLACES[place].region,t)==='USSR';

// Only the scene's own place, options and earlier actions are available
// before the decision. Reuse the same rule for its entry in a past life.
export function sceneArt(x,trail) {
  if(!Object.hasOwn(PLACES,x.place)) return;
  const prior=fn=>trail.some(y=>y.t<x.t && fn(y));
  switch(x.ev){
    case 'school.1906':
      if(x.place==='ryazan.village' && x.options?.some(o=>o.id==='zemstvo') &&
        !x.options.some(o=>o.id==='cadet'||o.id==='institute')) return school;
      break;
    case 'evac.1915':
      if(x.place==='riga.city')return factory;
      break;
    case 'invasion.1941':
      if(x.t>=posters.clothing.from && posters.clothing.matches(x))return posters.clothing;
      break;
    case 'siege.1942':
      if(x.place==='spb.city')return tram;
      break;
    case 'rear.1942':
      if(x.place==='siberia.village' && prior(y=>(y.ev==='invasion.1941' && y.chosen==='east') ||
        (y.ev==='siege.1942' && y.chosen==='ice' && !y.roll?.bad)))return curtain;
      break;
    case 'winter.1944':
      if(x.t>=posters.dnieper.from && controlAt(PLACES[x.place].region,x.t)==='USSR' &&
        prior(posters.dnieper.matches) && !prior(y=>y.ev==='persecution.1941'))return posters.dnieper;
      break;
    case 'newyear.1991':
      if(sovietCity(x.place,1990)||x.place==='kiev.shtetl'||x.place==='lutsk.town')return midnight;
  }
  return routeArt(x,'scene');
}

export function resultArt(x) {
  if(!Object.hasOwn(PLACES,x.place))return;
  if(x.ev==='sky.1961' && x.chosen==='build' && sovietCity(x.place,x.t))return balcony;
  if(x.t>=posters.parcel.from && posters.parcel.matches(x))return posters.parcel;
  return routeArt(x,'result');
}
