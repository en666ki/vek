// The interwar years. A paid job, a loan or a lie is only interesting if it
// changes a later scene. Keep these links in the state, not in the UI.
import { EV } from '../engine/events.js';
import { addPerson, die, exposure, fillAnketa, has, learns, lied, setFlag, TRUTH } from '../engine/state.js';
import { FIGURES } from '../data/world.js';
import { addRole, hasRole, literate, openService, powerHere, soviet, village } from './helpers.js';

export function key(id, from, to, def) {
  EV(id, { kind: 'key', when: { from, to }, ...def });
}
export function earn(S, n = 1) { S.wealth = Math.max(0, Math.min(4, S.wealth + n)); }
export function rest(S, n = 1) { S.health = Math.max(1, Math.min(5, S.health + n)); }
export function closest(S) {
  return Object.values(S.people).filter(p => p.alive && p.place === S.place &&
    ['spouse','child','sibling','friend'].includes(p.rel) && S.t - p.born >= 16)
    .sort((a,b) => b.attitude - a.attitude)[0];
}
const sister = S => Object.values(S.people).sort((a,b) => Number(!!b.flags.match)-Number(!!a.flags.match)).find(p => p.alive && p.rel === 'sibling' &&
  p.sex === 'f' && p.place === S.place && S.t - p.born >= 18);
const trade = S => S.skills.some(k => ['craft','master','factory','sewing','trade','accounts','music'].includes(k));

key('work.1923',1923,1923.9,{
  who:S=>!S.office,
  title: S => S.abroad ? 'Адрес на обороте' : 'Первый расчёт',
  reads:['skills','service','roles'], writes:['service','flags.*','wealth','health'],
  text:S => {
    if (has(S,'postOffice')) return 'Вместо старой почтовой конторы открывают отделение на другом конце города. До него пешком полтора часа. По соседству есть места в мастерской и в расчётной части.';
    if (openService(S) && has(S,'married') && Object.values(S.people).some(p=>p.rel==='spouse'&&p.alive&&p.place===S.place))
      return 'В полку объявили сокращение. Сегодня вы в последний раз собираете вещи в казарме. Наконец можно жить вдвоём. Хозяин комнаты просит за месяц вперёд, а у вас на руках только расчётные.';
    if (openService(S)) return 'В полку сокращение. Срок выходит, в канцелярии ждёт расчёт. На проходной механик спрашивает, умеете ли вы чинить швейные машины. Берёт к себе двоих.';
    if (S.abroad) return 'У дверей дешёвой столовой висит листок с адресами. Нужны рабочие в ночную смену. Под ним чужим карандашом дописано по-русски: «За углом берут в починку обувь и платья».';
    if (has(S,'seamstress') || S.skills.includes('sewing')) return 'Заказы на переделку старых пальто идут один за другим. На изнанке ещё проступает первоначальный цвет сукна. Можно браться за дело по своему счёту или искать постоянную смену.';
    if (has(S,'railway')) return 'У кассы депо пахнет мокрой шерстью и угольной пылью. За ночные смены платят вдвое. В ремонтной мастерской обещают меньше, зато дело верное.';
    if (village(S)) return 'Лопнула ось у телеги. Кузнец берёт за работу столько, сколько вы за неделю не заработаете. А у него за двором с утра уже три подводы. «Шёл бы кто в помощь», — ворчит он.';
    return 'За ночь на воротах появилось объявление. В артель берут ещё двоих, на разгрузку во дворе — всех подряд. За воротами снуют люди с узлами и фанерными чемоданами.';
  },
  choices:[
    { id:'shop', text:S => trade(S) ? 'Показать, что умеете. Взяться за свой заказ' : 'Пойти в мастерскую за малую плату, учиться',
      fx:S=>{ if(openService(S)) openService(S).to=S.t; setFlag(S,'workshop'); if(trade(S)) earn(S); },
      result:S=>trade(S) ? 'Руки вспомнили. К вечеру работу приняли, а наутро уже спрашивали вас по имени.' : 'Три месяца ушло на мелкие поручения. Потом вам дали ключ. К двери он подходит, если чуть приподнять её за ручку.' },
    { id:'shift', text:S=>village(S)?'Подрядиться на дальние перевозки':'Взять тяжёлую смену за живые деньги',
      fx:S=>{ if(openService(S)) openService(S).to=S.t; earn(S,2); rest(S,-1); setFlag(S,'hardWork'); },
      result:'За первый месяц рассчитались с долгами. С вечера ставите у постели кружку воды, чтобы ночью не вставать. Болят ноги.' },
    { id:'desk', text:'Устроиться вести расчётные книги', req:S=>literate(S)||'надо уметь читать',
      fx:S=>{ if(openService(S)) openService(S).to=S.t; setFlag(S,'booksJob'); },
      result:'На первой странице была клякса с пятак. Через год вам доверили и вторую книгу — ту, которую не показывают при проверках.' },
  ],
});

key('table.1926',1926.25,1927,{
  title:'Лишний прибор', reads:['people.*','roles'], writes:['people.*','flags.*','wealth'],
  text:S=>{
    const p=sister(S);
    if(p) return 'Сестра '+p.first+' пришла под вечер, с корзиной. '+(has(S,'defiedFather') && p.flags.match?`«Я помню, как ты за меня ${S.origin.sex==='m'?'заступился':'заступилась'}».`:'Поставила корзину на пол и долго развязывала узел на платке.')+' Предлагает вести хозяйство вместе. Расходов меньше. Только деньги придётся складывать в один кошелёк.';
    if(hasRole(S,'rescuer')) return 'За ужином заговорили о том, как в девятнадцатом вы открыли дверь на стук. Теперь за этой дверью снова стоят люди. Семья из двух человек, без работы. Просятся к вам на месяц.';
    return 'По соседству второй день не топят. Хозяйка просит разрешения ставить свой чугунок рядом с вашим. «Будем покупать в складчину. Мне и на одного теперь дорого». На столе у неё одни солонки.';
  },
  choices:[
    {id:'share',text:'Сесть за один стол и делить расходы',fx:S=>{
      const p=sister(S)||addPerson(S,'friend','f',1894,{stranger:true});
      p.attitude=2; p.flags.table=true; setFlag(S,'sharedTable'); earn(S,-1);
    },result:'В первую неделю пришлось платить за всех. Потом на вас свалилась работа, а дома к вечеру уже ждал горячий ужин.'},
    {id:'apart',text:'Оставить каждому своё, одолжить посуду',fx:S=>{earn(S);setFlag(S,'separatePurse');},
      result:'Чугунок вернули отмытым до блеска. К осени у вас скопились деньги на пару добротных ботинок.'},
  ],
});

key('address.1928',1928.5,1929,{
  who:S=>!S.office || !!S.office.until,
  title:'Строка для поручителя',reads:['people.*','skills','service'],writes:['people.*','flags.*','wealth','patrons'],
  text:S=> S.abroad ? 'В бюро найма не хватает одной подписи. Нужен кто-то, кто уже прочно стоит на ногах. Знакомый по дороге из России согласен, если вы в свою очередь поручитесь за его племянника.'
    : (has(S,'workshop')?'Ключ от мастерской теперь у вас. ':has(S,'booksJob')?'В расчётной книге появилась новая графа. ':'У дома второй день останавливается незнакомая подвода. ')+
      (soviet(S)?'Приезжий заведующий набирает людей. Обещает место получше. Условие одно — за тех, кого он с собой привезёт, отвечать придётся вместе.':'Хозяин предлагает войти в дело на паях. Если дело прогорит, по векселям отвечать обоим.'),
  choices:[
    { id:'accept',text:'Поручиться друг за друга',fx:S=>{
      const p=addPerson(S,'friend','m',1885,{stranger:true});
      p.flags.sponsor=true; p.attitude=2; setFlag(S,'backing'); earn(S);
      if(soviet(S)) S.patrons.push({person:p.id,figure:S.service.some(s=>s.army==='RKKA')?'tukhachevsky':S.place==='spb.city'?'kirov':'yagoda'});
    },result:S=>'Сделку скрепили рукопожатием. '+Object.values(S.people).find(p=>p.flags.sponsor).first+' оставил домашний адрес. За первой получкой вы пошли вместе.' },
    { id:'own',text:'Остаться на своём месте',fx:S=>setFlag(S,'independent'),
      result:'За новым местом выстроилась очередь. На старом теперь приходится работать за двоих. Зато под чужой фамилией вашей подписи нет.' },
  ],
});

key('land.1930',1930.17,1930.9,{
  who:S=>soviet(S)&&village(S)&&!S.party?.staff,title:'Последняя строчка',
  reads:['flags.*','origin'],writes:['flags.*','wealth','roles'],
  text:S=>(has(S,'otrub')?'Участок, за который дома так спорили в восьмом году, на новой карте не обведён. ':has(S,'kombed')?'За столом знакомые лица. В восемнадцатом вы вместе ходили по дворам. ':'До полуночи в школе горят три керосиновые лампы. ')+'На собрании записывают в колхоз. Во дворе мокнет сваленная в кучу сбруя. Последнюю строчку в списке оставили для вас.',
  choices:[
    {id:'join',text:'Записаться и отвести инвентарь на общий двор',fx:S=>{setFlag(S,'kolkhoz');addRole(S,'land.1930','collective');},
      result:'Вместо расписки дали огрызок карандаша. Пришлось самому отмечать, сколько дней отработано.'},
    {id:'out',text:'Не ставить подписи. Хозяйствовать отдельно',fx:S=>{earn(S,-1);setFlag(S,'independentFarm');},
      result:'Вашу строчку перечеркнули синим. Через неделю принесли новое задание по сдаче хлеба. Сосед прочёл и присвистнул.'},
    {id:'account',text:'Взяться за учёт трудодней',req:S=>literate(S)||'нужно вести ведомость',
      fx:S=>{setFlag(S,'kolkhoz');setFlag(S,'ledger');earn(S);},
      result:'Карандаш привязали бечёвкой к книге. Теперь к вам идут спорить за каждую пропущенную палочку.'},
  ],
});

key('rent.1930',1930.17,1930.9,{
  who:S=>(!soviet(S)||!village(S))&&!S.party?.staff&&!(S.office&&!S.office.until),title:S=>soviet(S)?'Норма':'До следующей пятницы',
  writes:['wealth','flags.*','health'],
  text:S=>soviet(S)?'На стене красным мелом написали новую норму. В конце смены мастер обходит ряды. Кто останется на вторую, того обещает включить в список на жильё.'
    :(S.abroad?'За комнату теперь требуют вперёд. ':powerHere(S)==='LV'?'Скупщик из Риги сбил цену почти вдвое. ':'Очередь за работой тянется до трамвайной остановки. ')+'Заказов всё меньше. Можно отдать свой угол постояльцу. Можно браться за любую работу, пока берут.',
  choices:[
    {id:'double',text:'Взять ещё работу, пока дают',fx:S=>{earn(S);rest(S,-1);setFlag(S,'hardWork');},
      result:'Деньги выдали в пятницу. На обратной дороге вы дважды садились отдохнуть.'},
    {id:'cut',text:S=>soviet(S)?'Поменяться сменами и оставить вечера себе':'Потесниться и разделить плату за жильё',
      fx:S=>{rest(S);setFlag(S,'quietEvenings');},
      result:S=>soviet(S)?'В новом списке вас нет. Вечером вы впервые за месяц застали дома светло.':'За перегородкой каждый вечер заводят один и тот же патефон. К концу месяца вы знаете пластинку наизусть.'},
  ],
});

key('reserve.1932',1932.67,1932.74,{
  title:'На чёрный день',writes:['flags.*','wealth','people.*'],
  text:S=>soviet(S)&&village(S)?
    (has(S,'hidGrain')?'Сосед помнит, как вы прятали хлеб в Гражданскую. ':'У ворот остановилась подвода. ')+(has(S,'ledger')?'По вашей ведомости людям причитается больше, чем осталось в амбаре. ':'Сдачу хлеба велят закончить досрочно. ')+'За печью остался узелок муки. Из соседнего дома пришли просить хоть горсть.'
    :'Между зимним пальто и подкладкой обнаружилась зашитая монета. Никто дома про неё не помнит. По соседству собирают на лекарства больной девочке. А на рынке пока ещё можно купить муки впрок.',
  choices:[
    {id:'keep',text:'Приберечь для своих',fx:S=>setFlag(S,'reserve'),
      result:S=>(soviet(S)&&village(S)?'Узелок оставили за печью. ':'На монету купили мешочек муки. ')+'Завернули в полотенце и убрали подальше.'},
    {id:'give',text:'Отнести соседям',fx:S=>{setFlag(S,'helped');const p=addPerson(S,'friend','f',1899,{stranger:true});p.attitude=2;p.flags.helped=true;},
      result:S=>'Дверь открыла девочка в чулках разного цвета. Соседка '+Object.values(S.people).find(p=>p.flags.helped).first+' догнала вас на лестнице и обняла без слов.'.replace('на лестнице',village(S)?'у ворот':'на лестнице')},
  ],
});

key('evenings.1935',1935.3,1936,{
  title:'Второй звонок',writes:['skills','edu','flags.*','health'],
  text:S=>(has(S,'circleHost')?'Ваш кружок переехал в клуб. По вечерам здесь остаются и после занятий. ':has(S,'quietEvenings')?'Вечера у вас теперь свободны. ':'После работы остаётся часа два. ')+(literate(S)?
    'В тесном зале за занавеской настраивают скрипку. Самодеятельному театру нужен человек на всё — подшить костюм, подсказать забытую реплику. В соседней комнате набирают на курсы первой помощи.':
    'Из-за двери слышно, как взрослые люди хором читают по слогам. Учительница выносит ещё одну скамейку. В соседней комнате разучивают, как перевязать руку.'),
  choices:[
    {id:'aid',text:'Записаться на курсы первой помощи',fx:S=>{if(!S.skills.includes('medicine')) S.skills.push('medicine');setFlag(S,'aidCourse');},
      result:'На заключительном занятии вас поставили дежурить у входа. Уходя, вы сунули в карман белую косынку. Теперь она всегда с вами.'},
    {id:'room',text:S=>literate(S)?'Остаться на репетиции':'Сесть за букварь',fx:S=>{
      if(!literate(S)){ S.edu=soviet(S)?'likbez':'primary'; setFlag(S,'adultReader'); }
      else setFlag(S,'theatre');
      rest(S);
    }, result:S=>has(S,'adultReader')?'Имя своё вы вывели сразу. С фамилией провозились весь вечер.':'На первой же репетиции вам доверили ключ. Теперь по четвергам за вами заходят всей труппой.'},
  ],
});

const patronLost = S => S.patrons.some(p=>{
  const figure = FIGURES[p.figure];
  return figure && (figure.fall ?? figure.death) <= S.t;
});
function caseRisk(S) {
  const concealed = lied(S,'socialOrigin') || lied(S,'whiteService');
  const witnesses = exposure(S,'falseOrigin') + exposure(S,'falseService');
  const past = has(S,'civilDeserter') || has(S,'switchedSides') || has(S,'insurgent') || has(S,'varta') || TRUTH.whiteService(S) || hasRole(S,'latStrelok') || S.record.length || has(S,'rising1921');
  const partner = has(S,'partner') && Object.values(S.people).some(p => p.alive && p.place===S.place && p.flags.partner);
  const review = has(S,'unresolved') ? .06 : has(S,'explained') ? -.025 : 0;
  return Math.max(.01, Math.min(.60, .025 + (past ? .10 : 0) + review - (partner ? .025 : 0) + (patronLost(S) ? .13 : 0)
    + (concealed ? .08 + Math.min(.18, witnesses * .04) : 0)));
}

key('file.1937',1937.94,1938.6,{
  who:soviet,title:'Сверка',reads:['anketa.*','people.*','service','patrons','roles','record'],
  writes:['wealth','flags.*','alive','death','record','roles','people.*'],
  text:S=>[
    hasRole(S,'latStrelok')?'Вызвали бывших латышских стрелков. Просят назвать, кто ещё помнит вас по полку.':TRUTH.whiteService(S)?'На столе лежит список бывших белых. Подчёркнута знакомая фамилия.':'В соседней комнате всю ночь стучит машинка. Утром велели явиться с документами.',
    S.office&&!S.office.until?'На этот раз в управление вызвали вас самих. Просят подтвердить чужие слова.':S.party?.staff?'Секретарь райкома уже дал свои показания. Теперь очередь за вами.':has(S,'cell')?'На столе лежат протоколы ваших собраний.':'',
    patronLost(S)?'Тех, кто давал вам рекомендацию, теперь вызывают поодиночке.':'',
    has(S,'explained')?'На самом верху ваше прошлогоднее объяснение.':S.anketa.lies.length?'Вынули старую анкету. С обложки осыпалась сухая крошка клея. Ваша подпись, а над ней — неправда.':S.anketa.filled?'Сверяют с анкетой двадцать четвёртого года.':'Вместо анкеты подшит восьмёркой сложенный листок.',
    '«Прочтите. За себя отвечаете? А за остальных?»',
  ].filter(Boolean).join(' '),
  choices:[
    {id:'correct',text:S=>S.anketa.lies.length?'Указать на расхождение':'Дать показания только о себе',
      roll:{p:caseRisk,good:{fx:S=>{earn(S,-1);setFlag(S,'questioned');},text:S=>S.party?.staff||(S.office&&!S.office.until)?'Держали до утра. На службу пустили только через неделю. Ваш стол сдвинули к двери.':'Держали до утра. На работу вернулись через неделю. На вашем месте уже сидел другой человек.'},
        bad:{fx:S=>die(S,'terror','Из приёмной вас увезли. Через много лет в деле нашли дату расстрела.'),text:'Секретарь забрал документы. В коридоре вам велели сесть лицом к стене.'}}},
    {id:'silent',text:'Не подписывать чужих слов',roll:{p:S=>Math.min(.8,caseRisk(S)+.045),
      good:{fx:S=>{setFlag(S,'refusedStatement');recordHearing(S);},text:'Лист выдернули. До рассвета вы просидели у окна, а потом услышали: «Идите. Пока». Домой шли пешком.'},
      bad:{fx:S=>die(S,'terror','В деле осталось три страницы и дата расстрела.'),text:'К утру к вашему делу прибавилась ещё одна папка.'}}},
    {id:'grave',grave:true,text:'Поставить подпись, с которой потом жить',
      when:S=>literate(S)&&(has(S,'sovService') || has(S,'ledger') || has(S,'backing'))&&!S.anketa.lies.length&&!TRUTH.whiteService(S)&&!hasRole(S,'latStrelok'),
      fx:S=>{const p=addPerson(S,'neighbor','m',1896,{stranger:true});p.attitude=-2;learns(S,p.id,'statement');addRole(S,'file.1937','grave');setFlag(S,'statement');},
      result:'Вашу подпись под чужими словами приняли без единого вопроса. В квартире напротив с той ночи не зажигали света.'},
  ],
});
function recordHearing(S) {
  S.record.push({ t:S.t, article:'допрос', term:0 });
  earn(S,-1);
}

key('border.1938',1938.25,1938.9,{
  who:S=>!soviet(S),title:'Обратный адрес',writes:['flags.*','wealth'],
  text:S=>(S.abroad?'В столовой землячества разбирают старую почту. ':has(S,'optant')?'С тех пор как вы вернулись по оптации, ваши бумаги лежат в одной папке. ':'Почтальон мнётся у дверей. ')+
    'Вернулось заказное письмо в Россию. На конверте синим карандашом: «Адресат выбыл». Внутри карточка с прежней улицей и пустым местом там, где когда-то был сад.',
  choices:[
    {id:'trace',text:'Заплатить за запрос через знакомых',fx:S=>{earn(S,-1);setFlag(S,'tracing');},result:'Через месяц прислали обрывок адреса. Город знакомый, а улица уже называется иначе.'},
    {id:'leave',text:'Положить конверт к старым бумагам',fx:S=>setFlag(S,'keptLetter'),result:'За зиму вы несколько раз вынимали конверт. В конце концов отогнули уголок и вложили туда ещё один снимок.'},
  ],
});

key('visitor.1925',1925.25,1926,{
  title:'Телеграмма',writes:['people.*','wealth','flags.*'],
  needs:[{as:'guest',rel:'friend',pick:(S,p)=>p.place===S.place &&
    p.knows.some(k=>['ww1','striker','rescued1919'].includes(k))}],
  text:(S,B)=>{
    const p=S.people[B.guest];
    const memory=p.knows.includes('ww1')?'В ту атаку вы вынесли его к перевязочному пункту.':
      p.knows.includes('striker')?'Это тот самый токарь, с которым вы стояли у ворот во время стачки.':
      'В девятнадцатом вы прятали эту семью в подполе.';
    return p.first+' просит о встрече. '+memory+' Теперь открывается маленькая мастерская. Для начала просят угол, где можно принимать заказы. Взамен предлагают своё поручительство.';
  },
  choices:[
    {id:'yes',text:'Отгородить место у себя',fx:(S,B)=>{const p=S.people[B.guest];p.attitude=2;p.flags.partner=true;setFlag(S,'partner');earn(S,-1);},
      result:'Дощатая перегородка делит комнату надвое. На двери появились две фамилии.'},
    {id:'no',text:'Отказать. Жильё дороже',fx:(S,B)=>{S.people[B.guest].attitude=0;earn(S);},
      result:'Угол сдали за деньги. От прежнего знакомого больше не было просьб.'},
  ],
});

key('paper.1936',1936.46,1937,{
  title:'Лишняя страница',who:S=>soviet(S)&&
    (has(S,'switchedSides')||has(S,'whiteSurrendered')||has(S,'stayedSoviet')||has(S,'deserter')||has(S,'hidOrigin')||has(S,'draftEvader')||has(S,'unrVeteran')),
  writes:['flags.*','wealth','people.*','anketa.*'],
  text:S=>(has(S,'hidOrigin')?'Вы снова видите собственную подпись под выдуманным происхождением. ':
    has(S,'stayedSoviet')?'Подшит листок о праве на выезд. Вы им так и не воспользовались. ':
    has(S,'switchedSides')?'В двух списках против вашей фамилии стоят названия разных армий. ':
    has(S,'deserter')||has(S,'draftEvader')?'Среди листов дореволюционного дела нашлось упоминание об уклонении от службы. ':
    'Из архива прислали старый список солдат. В нём и ваша фамилия. ')+
    'Секретарь говорит, что можно приложить объяснение. С завтрашнего дня дело уйдёт в район.',
  choices:[
    {id:'amend',text:'Дать объяснение сейчас',fx:S=>{
      if(lied(S,'socialOrigin'))fillAnketa(S,'socialOrigin');
      if(lied(S,'whiteService'))fillAnketa(S,'whiteService');
      setFlag(S,'explained');earn(S,-1);
    },result:'Записали с ваших слов. На следующий день велели сдать пропуск. До выяснения.'},
    {id:'wait',text:'Отложить разговор',fx:S=>setFlag(S,'unresolved'),result:'Секретарь дважды стукнул папкой о стол, выровнял листы и завязал тесёмку.'},
  ],
});

key('night.1923',1923.58,1924,{
  title:'После смены',reads:['edu','flags.*'],writes:['flags.*','wealth','edu','people.*'],
  text:S=>literate(S)?
    'У почтового окошка женщина разглаживает на колене лист. «Я вам скажу, а вы напишите. Только не меняйте моих слов». За ней уже ждёт ещё один человек. Вечером обещали заплатить за разгрузку муки. Успеть и туда и сюда не выйдет.':
    (soviet(S)?'В школе открыли пункт ликбеза. ':'Вечерами в школьном классе учат читать взрослых. ')+
      'Учительница раздаёт по карандашу на двоих. А у ворот уже ждут люди, с которыми вы договорились разгружать муку.',
  choices:[
    {id:'learn',text:'Сесть за парту. Начать со своей фамилии',when:S=>!literate(S),
      fx:S=>{S.edu=soviet(S)?'likbez':'primary';setFlag(S,'lateSchool');},
      result:'Сначала вы узнавали знакомые буквы в вывесках. К зиме сами прочли первую заметку в газете. По складам, дважды.'},
    {id:'write',text:'Остаться на почте. Записать слово в слово',when:literate,
      fx:S=>{const p=addPerson(S,'friend','f',1882,{stranger:true});p.flags.mail=true;p.attitude=2;setFlag(S,'scribe');},
      result:'«Дорогой мой, здравствуй. У нас всё как было». На этом она заплакала. К концу вечера вам принесли ещё стопку чистых конвертов.'},
    {id:'pay',text:'Пойти разгружать муку за плату',
      fx:S=>earn(S),result:'На рассвете бригадир отсчитал деньги в ладонь. Умылись у колонки. Даже ресницы были белые.'},
  ],
});

const helper=S=>Object.values(S.people).find(p=>p.flags.helped&&p.alive&&p.place===S.place);
key('shortage.1933',1933.17,1933.5,{
  title:'До весны',writes:['flags.*','health','wealth','people.*'],
  text:S=>(has(S,'reserve')?'Под полотенцем до сих пор лежит осенний запас. ':helper(S)?
    'Соседка '+helper(S).first+' помнит, как вы ей помогли. Сегодня она принесла свёрток. ': 'На полке осталась одна горсть крупы. ')+
    (has(S,'kolkhoz')?'За трудодни выдали куда меньше, чем обещали. ':has(S,'separatePurse')?'Ещё недавно хватало даже на новую обувь. ':'')+
    'В доме напротив предлагают взять работу за еду. Платят вечером, если хватит на всех.',
  choices:[
    {id:'open',text:'Достать припрятанное осенью',req:S=>has(S,'reserve')||'осеннего запаса нет',
      fx:S=>{setFlag(S,'reserve',false);rest(S);setFlag(S,'fed');},
      result:'Сварили густую похлёбку. Ночью вы впервые за месяц не просыпались от голода. Полотенце выстирали.'},
    {id:'accept',text:'Принять помощь соседки',when:S=>!!helper(S),
      fx:S=>{helper(S).attitude=2;rest(S);setFlag(S,'fed');},
      result:'В свёртке оказалось немного муки и две картофелины. «Долг отдать пришла», — сказала соседка у двери.'},
    {id:'work',text:'Отработать день за ужин',fx:S=>{rest(S,-1);setFlag(S,'fed');},
      result:'Работали до темноты. Вам досталась полная миска. До дома дошли с трудом.'},
    {id:'trade',text:'Обойти знакомых, выменять немного крупы',fx:S=>{earn(S,-1);setFlag(S,'barter');},
      result:'За узелок с одеждой дали стакан пшена. Половину оставили на завтра.'},
  ],
});
