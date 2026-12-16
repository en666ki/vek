// The second war follows the current address. Changing it changes the remaining route.
import { addRole, hasRole, jewish, male, powerHere, soviet, village } from './helpers.js';
import { addPerson, die, has, moveTo, npcDie, region, setFlag } from '../engine/state.js';
import { queueDeath } from '../engine/knowledge.js';
import { chance, stream } from '../engine/rng.js';
import { closest, earn, key, rest } from './adult.js';

const poland = S => ['warsaw','lodz'].includes(region(S));
const occupied = S => powerHere(S)==='DE_OCC';
const germanVolga = S => region(S)==='volga' && S.origin.ethnicity==='german';
const localKin = S => Object.values(S.people).filter(p => p.alive && p.place===S.place &&
  ['mother','father','spouse','child','sibling'].includes(p.rel));
const escort = S => localKin(S).find(p=>p.rel!=='child' && S.t-p.born>=18);
const children = S => localKin(S).filter(p=>p.rel==='child' && S.t-p.born<16);
export function relocate(S, place, kin=localKin(S)) {
  for (const p of kin) p.place=place;
  moveTo(S,place);
}
export const luggage = {papers:'Папка документов',food:'Хлеб и сухари',tools:'Рабочие инструменты',photos:'Семейные снимки'};
export const packed = (S,k) => S.flags.bag?.includes(k) && !(k==='food' && (S.flags.sentFood || S.flags.fledPoland));
const ready = S => has(S,'clinic') || trained(S);
const trained = S => S.skills.includes('medicine') || hasRole(S,'nurse') || has(S,'nurse');
const departure = S => ({
  moscow:1941.78,spb:1941.52,poltava:1941.62,kiev:1941.57,ryazan:1941.74,
  siberia:1941.74,volga:1941.61,
})[region(S)] ?? 1941.475;
const packDate = S => poland(S) ? 1939.67 : germanVolga(S) ? 1941.69 : departure(S);
const mayPack = S => !S.abroad && !has(S,'exile') && !has(S,'evacuated') &&
  region(S)!=='siberia' && (poland(S) || soviet(S)) && !S.service.some(x=>x.to==null);
export const purposes = {
  papers:'Подтвердить личность и место работы при устройстве на новом месте',
  food:'Сохранить силы, если в дороге не будет еды',
  tools:'Чинить вещи и зарабатывать в пути или в тылу',
  photos:'Узнать прежний дом по снимку, когда начнут искать пропавших',
};
function packingText(S) {
  if (germanVolga(S)) return 'В селе объявили о выселении. Сроку дали до утра. Везти в руках придётся всё, вплоть до смены белья.';
  if (poland(S)) return 'Началась война. К восточной дороге тянутся люди. Часть соседей останется в подвале, но узлы собирают все.';
  if (region(S)==='ryazan') return 'Для сопровождения эвакуированных детей набирают взрослых. Уехать можно уже сегодня. Собираться потом будет некогда.';
  if (region(S)==='spb') return 'В Ленинграде записывают на эвакуацию. Места в поезде ещё нет. Сказали, что повестку могут принести за час до отправки.';
  return 'На станции составляют списки на выезд в тыл. Придётся выбирать между домом и дорогой. Соседи уже поставили узлы у порога.';
}
for (const slot of ['first','second']) {
  key('bag.'+slot,1939.67,1941.84,{
    at:packDate,who:S=>mayPack(S) && S.t>=packDate(S) && (slot==='first' ? !S.flags.bag : S.flags.bag?.length===1),
    title:slot==='first'?'Что унести с собой':'Последнее место',
    writes:['flags.*'],
    text:S=>slot==='first' ? packingText(S)+' В старенький чемодан войдут только две вещи. Что положите первым?'
      :'В чемодане уже есть '+luggage[S.flags.bag[0]].toLowerCase()+'. Сверху остаётся место для одного свёртка. Что ещё возьмёте?',
    choices:Object.entries(luggage).map(([id,label])=>({id,text:label+' · '+purposes[id],when:S=>!packed(S,id),
      fx:S=>setFlag(S,'bag',[...(S.flags.bag||[]),id]),
      result:{papers:'Метрики, справки, свидетельства. Папку завернули в клеёнку.',food:'Хлеб нарезали тонко. Крошки с доски ссыпали в тот же мешок.',tools:'Самое тяжёлое осталось на столе. Мелкий инструмент лёг в рукав старой рубашки.',photos:'Сняли со стены рамку. Карточки выскользнули одна за другой. На обороте — даты карандашом.'}[id],
    })),
  });
}

key('poland.1939',1939.675,1939.70,{
  who:poland,title:'Восточная дорога',writes:['place','people.*','wealth','flags.*','health'],
  text:S=>(region(S)==='lodz'?'Из Лодзи на восток тянутся подводы. ':'Из Варшавы уходят целыми дворами. ')+
    'На вокзале под ногами хрустит стекло. Знакомые идут к восточной границе. До неё ещё надо добраться. Ключ в руке нагрелся, как монета.',
  choices:[
    {id:'flee',text:'Уходить вместе с домашними',fx:S=>{relocate(S,'lutsk.town');earn(S,-1);if(!packed(S,'food'))rest(S,-1);setFlag(S,'fledPoland');},
      result:S=>(S.flags.bag?.includes('food')?'Последний сухарь разделили у переправы. ':'Последние два дня шли голодными. ')+'До Луцка добрались с обозом. Спать устроились на полу у знакомых знакомых.'},
    {id:'stay',text:'Вернуться домой и открыть подвал для соседей',fx:S=>setFlag(S,'cellar'),
      result:'Ключ повернулся с трудом. Внизу сели в кружок, посреди поставили лампу. Дверь с улицы оставили открытой.'},
  ],
});

key('ghetto.1940',1940.33,1941,{
  at:S=>region(S)==='warsaw'?1940.86:1940.33,
  who:S=>jewish(S)&&poland(S)&&occupied(S)&&S.t>=(region(S)==='warsaw'?1940.86:1940.33),
  title:'За оградой',writes:['flags.*','health','roles'],
  text:S=>(region(S)==='warsaw'?'Варшавское гетто отрезано стеной. Сквозь ворота ещё видно прежнюю трамвайную остановку.':'Гетто в Лодзи закрыли. На Балуты свезли людей со всего города. Под окнами тянется проволока.')+
    ' В комнате спят по очереди. Во дворе устроили кухню, в соседней комнате собирают одежду и обувь для тех, кому нечего надеть.',
  choices:[
    {id:'soup',text:'Остаться у котла, делить суп',fx:S=>{setFlag(S,'kitchen');rest(S,-1);},
      result:'На дне котла блеснула картофелина. Вы растёрли её ложкой о стенку, чтобы хватило ещё на две миски.'},
    {id:'names',text:'Вместе с соседями разыскивать пропавших',fx:S=>{setFlag(S,'tracing');addRole(S,'ghetto.1940','names');},
      result:'С утра до вечера приходили спрашивать. Кто-то мелом написал у вашей двери часы приёма.'},
  ],
});

key('invasion.1941',1941.475,1941.84,{
  at:departure,who:S=>soviet(S)&&S.t>=departure(S)&&!germanVolga(S)&&!has(S,'exile')&&!has(S,'evacuated'),
  title:S=>region(S)==='siberia'?'Постояльцы':'Гудок',writes:['people.*','flags.*','place','wealth','roles','health'],
  text:S=>{
    if(region(S)==='siberia') return 'Станция принимает составы с запада. На путях стоят станки под брезентом. Люди пока ночуют тут же, под открытым небом. К вам пришли насчёт постоя.';
    if(region(S)==='ryazan') return 'Из города привезли детей с фанерными бирками на шее. На ночлег их уложили в школе. Нужны взрослые в дорогу на восток и здесь, на месте.';
    return 'У станции тесно. Состав идёт на восток, мест не обещают. '+(packed(S,'papers')?'В папке нашлась справка с места работы. Её принимают в окошке без очереди. ':'В окошке требуют справку. За спиной шумят, очередь напирает. ')+
      (localKin(S).length?'Кто-то из своих уже держит ваше место в очереди.':'Некому постоять за вас. До отправления осталось два часа.');
  },
  choices:[
    {id:'east',text:S=>region(S)==='siberia'?'Уступить полдома приезжим':
      region(S)==='ryazan'?'Сопровождать детей в Сибирь и взять с собой домашних':localKin(S).length?'Уехать с домашними в Сибирь':'Ехать с эшелоном в Сибирь',
      fx:S=>{
        if(region(S)==='siberia'){setFlag(S,'host');addPerson(S,'friend','f',1901,{stranger:true});return;}
        setFlag(S,'fromTown',S.place);
        relocate(S,'siberia.village');setFlag(S,'evacuated');addRole(S,'invasion.1941','evacuee');
        if(!packed(S,'papers'))earn(S,-1);
        if(!packed(S,'food'))rest(S,-1);
      },result:S=>has(S,'host')?'За занавеской поселились трое. Утром у вас починили дверь, скрипевшую десять лет.':
        (packed(S,'food')?'До первой столовой продержались на сухарях из чемодана. ':'За двое суток без горячего вы обессилели. ')+
        (packed(S,'papers')?'По справке из чемодана выдали направление. ':'Пришлось отдать пальто за место на подводе от станции. ')+'В Сибири на всех дали один угол. Адрес написали на внутренней стороне крышки чемодана.'},
    {id:'send',text:S=>'Остаться на работе. В Сибирь поедут '+[escort(S),...children(S)].map(p=>p.first).join(', '),
      when:S=>['spb','moscow','ryazan'].includes(region(S)) && children(S).length>0 && !!escort(S),
      fx:S=>{
        const party=[escort(S),...children(S)];
        for (const p of party) {p.place='siberia.village';p.flags.away1941=true;}
        setFlag(S,'sentFamily',party.map(p=>p.id));
        setFlag(S,'station');
        if(packed(S,'food'))setFlag(S,'sentFood');
        else earn(S,-1);
      },
      result:S=>S.people[S.flags.sentFamily[0]].first+' у окна вагона. Рядом — '+S.flags.sentFamily.slice(1).map(id=>S.people[id].first).join(', ')+'. '+
        (has(S,'sentFood')?'Хлеб из чемодана вы передали через форточку. ':'Последние деньги ушли на еду в дорогу. ')+
        'Вы остались у пустого пути. Теперь в письмах придётся указывать два обратных адреса.'},
    {id:'stay',text:S=>region(S)==='siberia'?'Помогать на станции, не брать жильцов':'Остаться. Помогать на станции',fx:S=>{setFlag(S,'station');rest(S,-1);},
      result:'Последний вагон проплыл мимо. На скамье осталось детское пальтишко. За ним вернулись только к вечеру.'},
  ],
});

key('volga.1941',1941.69,1941.8,{
  who:germanVolga,title:'На сборы',writes:['place','flags.*','roles','people.*','wealth','health'], sets:['exile'],
  text:'Указ о переселении немцев Поволжья читают со ступенек школы. Срока возвращения в нём нет. Список составлен по дворам. У подъехавшей подводы осталось совсем мало места.',
  choices:[
    {id:'family',text:'Ехать с домашними. Оставить всё, кроме чемодана',fx:S=>{earn(S,-1);setFlag(S,'together');deport(S);},
      result:S=>deportSupplies(S)+'Сошлись у одного вагона. Чемодан взяли на колени. До места добрались, когда по утрам уже замерзали лужи.'},
    {id:'goods',text:'Уступить место на подводе под муку и идти с домашними пешком',fx:S=>{deport(S);rest(S);setFlag(S,'flour');},
      result:S=>deportSupplies(S)+'В дороге варили затируху в жестянке. На новом месте назначили день явки в комендатуру. Возвращаться на Волгу запретили.'},
  ],
});
function deportSupplies(S) {
  return (packed(S,'papers')?'По справке из чемодана удалось получить расчёт. ':'')+
    (packed(S,'food')?'На первые дни хватило своих сухарей. ':'');
}
function deport(S) {
  relocate(S,'siberia.village');
  if(packed(S,'food'))rest(S);
  if(packed(S,'papers'))earn(S);
  setFlag(S,'exile');addRole(S,'volga.1941','deportee');
}

function hunted(S, p) {
  for (const person of localKin(S)) {
    if (!chance(stream(S, 'persecution', person.id), p)) continue;
    npcDie(S,person.id,'persecution');queueDeath(S,person);
  }
}
function persecution(p, outcome, rate) {
  return {p,good:{fx:S=>{hunted(S,rate);setFlag(S,'hidden');rest(S,-1);},text:outcome},
    bad:{fx:S=>die(S,'persecution','Имя осталось в списке погибших.'),text:'С этой даты в домашних бумагах нет больше ни одной записи.'}};
}
key('persecution.1941',1941.55,1942.8,{
  at:S=>poland(S)?(region(S)==='warsaw'?1942.56:1942.04):['kiev','poltava'].includes(region(S))?1941.76:1941.55,
  who:S=>occupied(S)&&jewish(S)&&(!poland(S)||S.t>=(region(S)==='warsaw'?1942.56:1942.04)),
  title:S=>poland(S)?'Депортации':'Списки',
  writes:['people.*','flags.*','health','alive','death'],
  text:S=>(poland(S)?(region(S)==='warsaw'?'Июль. Из Варшавского гетто начались массовые отправки в Треблинку.':'Из гетто в Лодзи увозят целые семьи. Обратно оттуда не пришло ни одной весточки.'):
    'Евреям приказали явиться на сбор. Забирают целыми семьями. Люди с окраины рассказывают о расстрелах.')+
    (has(S,'kitchen')?' Женщина, с которой вы делили суп, передала, что нашлось укрытие.':' Через знакомых передали, что вас готовы укрыть.')+' Дойдёт ли за вами человек, который обещал прийти, неизвестно.',
  choices:[
    {id:'trust',text:'Принять помощь, дожидаться связного',
      roll:persecution(S=>has(S,'kitchen')||has(S,'helped')?.48:.66,'Человек пришёл ночью. За дверью, которую он открыл, вам дали другое имя. Долгие месяцы приходилось говорить вполголоса.',.52)},
    {id:'together',text:'Держаться вместе с соседями, искать другое пристанище',
      roll:persecution(S=>has(S,'tracing')?.57:.72,'Из всей улицы откликнулись в одном доме. Вам оставили комнату без окон. На стене прежние жильцы отмечали дни.',.38)},
  ],
});

key('siege.1942',1942,1942.4,{
  where:['spb.city'],title:'Лёд',
  writes:['flags.*','health','people.*','place','alive','death','roles'],
  text:S=>'На кухне вмерзло в ведро полотенце. До булочной вы шли сорок минут, обратно — два часа. '+(packed(S,'food')?'От тех сухарей осталась горстка крошек в шве мешка. ':'')+
    'Объявили запись на выезд через Ладогу. Целые семьи вносят в один список. До сборного пункта нужно добраться пешком.',
  choices:[
    {id:'ice',text:'Собрать силы и ехать через озеро',roll:{p:S=>packed(S,'food')?.12:.23,
      good:{fx:S=>{setFlag(S,'fromTown',S.place);relocate(S,'siberia.village');
        for(const p of localKin(S))delete p.flags.away1941;
        setFlag(S,'evacuated');addRole(S,'siege.1942','ladoga');rest(S,-1);},
        text:'На другом берегу дали кружку горячего. Вы так долго держали её обеими руками, что пришлось налить ещё раз.'},
      bad:{fx:S=>die(S,'siege'),text:'До сборного пункта вы не дошли. В списке против фамилии стоит прочерк.'}}},
    {id:'city',text:'Отказаться от выезда и остаться в городе',roll:{p:S=>has(S,'sharedTable')||packed(S,'food')?.23:.39,
      good:{fx:S=>{setFlag(S,'blockade');rest(S,-1);},text:'Весной вы впервые услышали из окна трамвай. На подоконник влезли с ногами, чтобы увидеть его.'},
      bad:{fx:S=>die(S,'siege'),text:'Соседи запомнили день, когда у вашей двери осталась нетронутой вода.'}}},
  ],
});

// Separate dates keep the first deportations in Poland on the local calendar.
key('frontier.1942',1942.04,1942.56,{
  who:S=>has(S,'exile'),title:'Повестка из комендатуры',writes:['health','wealth','flags.*','roles'],
  text:S=>male(S)?'В комендатуре объявили трудовую мобилизацию. Из списка зачитали и вашу фамилию. На сборы до утра.':'В посёлке забрали мужчин в рабочие колонны. Теперь в комендатуре составляют новые списки. При распределении работ спрашивают, что вы умеете.',
  choices:[
    {id:'heavy',text:'Пойти в лесную бригаду',fx:S=>{rest(S,-1);earn(S);setFlag(S,'forest');addRole(S,'frontier.1942','labour');},
      result:'По вечерам засыпали за столом. Первый заработок ушёл на валенки.'},
    {id:'camp',text:'Проситься на кухню, к котлам',fx:S=>{setFlag(S,'cook');addRole(S,'frontier.1942','labour');},
      result:'Подъём ещё ночью. За дверью кухни выстраивалась очередь с жестяными мисками. К концу смены руки распухали от воды.'},
  ],
});

key('rear.1942',1942.56,1943,{
  who:S=>soviet(S)&&!has(S,'exile')&&!has(S,'blockade'),title:'Список у проходной',
  writes:['roles','health','wealth','flags.*','alive','death'],
  text:S=>(has(S,'evacuated')?'Ваш эшелон разгрузили давно. Станки уже работают, хотя у цеха пока нет крыши. ':'В очереди за хлебом передают из рук в руки листок. ')+
    'Нужны люди в госпиталь, в мастерскую и на перевозку раненых с фронта. '+(ready(S)?'Услышав про ваш опыт, старшая сестра сразу подвинула табурет.':'В первую смену обещают показать, что делать.'),
  choices:[
    {id:'shop',text:S=>packed(S,'tools')?'Открыть свой чемодан с инструментом':'Проситься в мастерскую',
      fx:S=>{setFlag(S,'rearWork');if(packed(S,'tools')||has(S,'workshop')||has(S,'storekeeper'))earn(S);else rest(S,-1);},
      result:S=>packed(S,'tools')?'К вашему чемодану выстроилась очередь. За починку сосед принёс полмешка картошки.':'Работали по две смены. Под верстаком сделали лежанку из стружки.'},
    {id:'ward',text:'Взять ночные дежурства в госпитале',fx:S=>{if(!ready(S))rest(S,-1);setFlag(S,'hospital');addRole(S,'rear.1942','medic');},
      result:S=>ready(S)?'Первое дежурство выдалось тихое. Под утро вам доверили целую палату.':'До рассвета вы носили воду. Отдыхать сели на ступеньку, там и уснули.'},
    {id:'front',text:'Подать заявление в санитарный поезд',roll:{p:S=>ready(S)?.09:.18,
      good:{fx:S=>{setFlag(S,'train');rest(S,-1);addRole(S,'rear.1942','train');},text:'За четыре рейса вы научились спать стоя. Вернулись с перевязанным плечом и пачкой писем, которые обещали отправить.'},
      bad:{fx:S=>die(S,'war'),text:'Поезд попал под бомбёжку. Из депо прислали ваши вещи.'}}},
    {id:'army',text:'Записаться добровольцем на фронт',when:S=>male(S)&&S.origin.ethnicity!=='german',
      roll:{p:S=>S.service.length?.24:.33,good:{fx:S=>{setFlag(S,'wounded');rest(S,-1);addRole(S,'rear.1942','frontVeteran');},text:'После ранения комиссовали. На станции вас обогнала колонна новобранцев. У многих ещё не ломался голос.'},
        bad:{fx:S=>die(S,'war'),text:'Последнее письмо пришло раньше извещения. В нём вы просили прислать носки.'}}},
  ],
});

key('shelter.1942',1942.56,1943,{
  who:S=>occupied(S)&&!jewish(S),title:'За перегородкой',writes:['flags.*','people.*','roles','alive','death'],
  text:S=>(has(S,'rescuer')||has(S,'pogromWitness')?'Стук в дверь. Так уже стучали в Фастове в девятнадцатом. ':'В дверь постучали, когда на улице уже никого не было. ')+
    'У порога стоит знакомая с рынка. Её разыскивают, как и всех евреев в округе. «Хотя бы до завтра». Утром сюда должен прийти хозяин дома.',
  choices:[
    {id:'open',text:'Впустить. Оставить у себя',roll:{p:.16,
      good:{fx:S=>{const p=addPerson(S,'friend','f',1900,{ethnicity:'jewish',stranger:true});p.attitude=2;p.flags.guest=true;setFlag(S,'sheltered');addRole(S,'shelter.1942','wartimeRescue');},
        text:S=>Object.values(S.people).find(p=>p.flags.guest).first+' осталась до утра. Потом ещё на одну ночь. На стол с тех пор ставили на одну тарелку меньше, чем нужно.'},
      bad:{fx:S=>die(S,'war'),text:'Пришли с обыском. Вас увезли вместе.'}}},
    {id:'bread',text:'Дать хлеба и закрыть дверь',fx:S=>setFlag(S,'shutDoor'),result:'За дверью долго стояли. Под утро вы нашли на лестнице узелок с детскими чулками.'},
  ],
});

key('volyn.1943',1943.54,1943.8,{
  where:['lutsk.village','lutsk.town'],who:S=>occupied(S)&&!jewish(S),title:'Из соседнего села',
  writes:['roles','flags.*','place','people.*','health','alive','death'],
  text:S=>'На Волыни отряды УПА нападают на польские сёла. На окраине уже стоят телеги беженцев. '+(S.origin.ethnicity==='polish'?'Вас зовут уходить вместе, пока дорога открыта.':'Соседи спрашивают, можно ли переночевать во дворе.')+
    (S.origin.ethnicity==='ukrainian'?' Из леса вернулся знакомый, зовёт с собой в УПА.':''),
  choices:[
    {id:'help',text:'Остаться с беженцами',fx:S=>{setFlag(S,'host');rest(S,-1);},result:'Телеги поставили в ряд. До утра искали по дворам потерявшихся детей.'},
    {id:'leave',text:S=>village(S)?'Уйти в Луцк с попутчиками':'Искать ночлег ближе к центру',roll:{p:.14,
      good:{fx:S=>{relocate(S,'lutsk.town');setFlag(S,'displaced');},text:'В переполненном дворе вам отвели место под навесом.'},
      bad:{fx:S=>die(S,'war'),text:'На дороге пропала вся группа. Родные не нашли даже следа.'}}},
    {id:'upa',text:'Уйти со знакомым в УПА',when:S=>S.origin.ethnicity==='ukrainian',
      fx:S=>{addRole(S,'volyn.1943','upa');setFlag(S,'underground');rest(S,-1);},
      result:'К осени вы вернулись с лихорадкой. Соседи видели, откуда вы пришли. Теперь при вас говорят вполголоса.'},
  ],
});

key('overseas.1942',1942.56,1943,{
  who:S=>S.abroad,title:'Далёкий адрес',writes:['flags.*','wealth','people.*'],
  text:'С войны письма идут месяцами. В столовой землячества выставили ящик для запросов о пропавших. Сверху уже не помещаются новые, и служащий разносит их по столам.',
  choices:[
    {id:'sort',text:'Взять на себя розыск земляков',fx:S=>setFlag(S,'tracing'),result:'Каждое воскресенье вы сверяли адреса. Иногда достаточно было узнать в чужой транскрипции знакомую улицу.'},
    {id:'aid',text:'Отдать недельный заработок на ночлег беженцам',fx:S=>{earn(S,-1);setFlag(S,'host');},result:'За стол в столовой сел незнакомый человек и назвал улицу, где вы выросли. Он помнил даже лавку на углу.'},
  ],
});

key('winter.1944',1944.073,1944.1,{
  title:S=>has(S,'hidden')?'За стеной':has(S,'blockade')?'Двадцать седьмое января':'Смена',
  writes:['health','wealth','flags.*','people.*'],
  text:S=>{
    if(has(S,'hidden'))return 'За стеной заселяют новую комнату. Слышно каждое слово, а ваш кашель ночью не унимается. К вам заглянули на минуту. «Есть ещё одно место. Там холодно. Решайте до вечера».';
    if(has(S,'blockade'))return 'В Ленинграде ждут салюта. Блокада снята. Окно заклеено бумажными полосками, через них плохо видно. Кто-то внизу зовёт выйти на улицу.';
    if(occupied(S))return (has(S,'sheltered')?'С тех пор как вы открыли ту дверь, перед сном вы прислушиваетесь к каждому шороху. ':'Отопления почти нет. ')+
      'У соседей кончилось топливо. Весь дом можно собрать в одной комнате, да хватит ли дров и там?';
    if(has(S,'exile'))return (has(S,'forest')?'Из леса опять вернулись затемно. ':'На кухне с утра намерзает лёд. ')+
      (has(S,'together')?'Люди из вашего вагона до сих пор держатся вместе. ':'')+'Из двух бараков один можно протопить за вечер. Для этого придётся потесниться.';
    return (has(S,'wounded')?'Рана опять открылась. ':has(S,'hospital')?'В госпитале не хватает простыней. ':has(S,'station')?'Со станции пришли просить помощи. ':'В коридоре теснятся люди с узлами. ')+
      'Только что привезли беженцев. До утра надо приготовить им ночлег. Для вас это будет вторая ночь без сна.';
  },
  choices:[
    {id:'share',text:S=>has(S,'hidden')?'Рискнуть переехать':has(S,'blockade')?'Выйти на набережную':occupied(S)||has(S,'exile')?'Согреться под одной крышей':'Остаться на ночь, помочь с устройством',
      fx:S=>{rest(S,-1); if(!has(S,'hidden'))setFlag(S,'sharedWinter');},
      result:S=>has(S,'hidden')?'На новом месте всю ночь сквозило из щели. Зато рядом не было никого.':
        has(S,'blockade')?'На набережной стояли плечом к плечу. После последнего залпа никто не расходился.':
        'Легли вповалку. К утру оттаяла нижняя половина окна.'},
    {id:'alone',text:S=>has(S,'hidden')?'Остаться в знакомом месте':has(S,'blockade')?'Снять полоски с окна':'Поберечь силы. Остаться у себя',
      fx:S=>rest(S),result:S=>has(S,'hidden')?'Соседям сказали, что болеет хозяйка. К утру кашель утих.':
        has(S,'blockade')?'Мокрая бумага не сходила. Салют смотрели сквозь узкую щель.':'Впервые за долгое время вы проспали до самого утра.'},
  ],
});
