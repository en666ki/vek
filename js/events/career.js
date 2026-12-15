// Two independent tracks. A party card is not a job, and an office is not an army.
import { addPerson, has, setFlag, TRUTH } from '../engine/state.js';
import { addRole, literate, openService, soviet, village } from './helpers.js';
import { key, earn, rest } from './adult.js';

const capital = S => ['spb.city','moscow.city'].includes(S.place);
const local = S => soviet(S) && !openService(S) && !S.abroad;
const clear = S => !TRUTH.whiteService(S) && !S.record.length &&
  !has(S,'civilDeserter') && !has(S,'insurgent') && !has(S,'switchedSides');
const supporter = S => {
  const p = S.people[S.party?.sponsor];
  return p?.alive && p.place === S.place ? p : null;
};
function appoint(S,agency,ev) {
  if (!S.office || S.office.until) {
    const previous=S.office;
    S.office={since:S.t, place:S.place, stages:[]};
    if(previous) S.office.previous=previous;
  }
  S.office.stages.push({agency,t:S.t});
  if (S.party) S.party.staff=false;
  setFlag(S,'sovService');
  addRole(S,ev,agency);
}
function release(S,reason) {
  if(S.office && !S.office.until) {
    S.office.until=S.t;
    S.office.reason=reason;
  }
}
const employed = S => !!S.office && !S.office.until;

key('office.1921',1921.75,1922.08,{
  who:S=>local(S)&&capital(S)&&literate(S)&&clear(S),
  title:'На место переписчика',
  writes:['people.*','roles','flags.*','office'],
  text:S=>(has(S,'sovService')?'В учреждении вспомнили, что у вас разборчивый почерк. ':
    S.service.some(x=>x.army==='RKKA')?'Вместе с расчётной книжкой вам дали записку от бывшего комиссара. ':
    'Знакомая машинистка принесла клочок бумаги с адресом. ')+
    'В губернской ЧК нужен человек в общую канцелярию. За дверью приёмной с утра стоят люди с узелками. У одного на бумажке только фамилия и число. «Передачу примут?» — спрашивает он уже у вас.',
  choices:[
    {id:'enter',text:'Подать бумаги в ЧК. Сесть за книгу входящих',
      fx:S=>{
        appoint(S,'cheka','office.1921');
        const p=addPerson(S,'friend','f',1894,{stranger:true});
        S.office.colleague=p.id;
      },
      result:S=>S.people[S.office.colleague].first+' придвинула вам чернильницу. «Первую строчку я, вторую вы». К обеду вы расписались в получении двадцати трёх прошений. Человек с узелком так и остался у двери.'},
    {id:'decline',text:'Вернуть записку. Устроиться на почту',
      fx:S=>setFlag(S,'postOffice'),
      result:'Вместо входящих вам доверили мешок недоставленных писем. Первую неделю вы ходили по старым номерам домов. К субботе в мешке осталось всего четыре конверта.'},
  ],
});

key('office.1923',1923.91,1924,{
  who:employed,title:'Переплёт',
  writes:['office','roles','flags.*'],
  text:S=>{
    const p=S.people[S.office.colleague];
    return 'После упразднения ЧК ваш стол отошёл к ГПУ. Теперь из Москвы пришло новое название — ОГПУ. С обложки книги сняли старую наклейку. Под ней осталась ещё одна. '+
      (p?.alive&&p.place===S.place?p.first+' кладёт перед вами два бланка. ':'В отделе кадров предлагают выбор. ')+
      'Можно остаться в штате или перейти в городскую контору.';
  },
  choices:[
    {id:'keep',text:'Остаться на службе в ОГПУ',fx:S=>appoint(S,'ogpu','office.1923'),
      result:'В новом списке напротив вашей фамилии уже стоит номер стола. За ночь переплётчик успел заменить обложку. Внутри всё та же книга.'},
    {id:'resign',text:'Сдать удостоверение. Перейти в городскую контору',
      fx:S=>{release(S,'transfer');setFlag(S,'booksJob');},
      result:'Пропуск разрезали при вас. В понедельник вы уже сводили счета за водопровод. В трудовом списке прежнее место службы осталось.'},
  ],
});

key('party.1925',1925.1,1925.95,{
  who:S=>local(S)&&!S.party&&!has(S,'oddJobs'),
  title:'После собрания',
  writes:['party','people.*','flags.*'],
  text:S=>(employed(S)?'Ведомственная ячейка собралась после работы. ':village(S)?
    'В доме, где собирается сельская ячейка РКП(б), погасили одну из двух ламп. ':
    'В помещении ячейки РКП(б) уже складывают стулья. ')+
    'Секретарь задержал вас у двери. «Если надумаете вступать, я за вас поручусь. Остальные рекомендации соберём». Сначала предстоит побыть кандидатом. По средам придётся ходить на занятия и брать поручения.'+
    (TRUTH.whiteService(S)?' В анкете снова спросят, где вы служили в Гражданскую.':''),
  choices:[
    {id:'apply',text:S=>literate(S)?'Подать заявление в кандидаты':'Попросить записать заявление с ваших слов',
      fx:S=>{
        const p=addPerson(S,'friend','m',1887,{stranger:true});
        p.flags.partySponsor=true;
        const held=(S.record.length||TRUTH.whiteService(S))&&!S.anketa.lies.length;
        S.party={status:held?'deferred':'candidate',since:S.t,sponsor:p.id,staff:false};
      },
      result:S=>S.party.status==='deferred'?'Секретарь вернул заявление. Из уезда запросили ещё одну справку о вашей службе. До её получения вопрос сняли с повестки.':
        S.people[S.party.sponsor].first+' дождался вас в коридоре. «Утвердили». На кандидатской карточке чернила ещё мажутся. Первое поручение — обойти дома и собрать желающих учиться по вечерам.'},
    {id:'pass',text:'Отказаться от рекомендации. Оставить вечера свободными',fx:S=>setFlag(S,'nonParty'),
      result:'Секретарь убрал листок в карман. В среду, когда остальные задержались, вам впервые за неделю удалось прийти домой засветло.'},
  ],
});

key('party.1927',1927.15,1928,{
  who:S=>local(S)&&S.party?.status==='candidate',title:'С правом голоса',
  writes:['party','roles','people.*','edu'],
  text:S=>(supporter(S)?supporter(S).first+' помнит, как вы впервые обходили дома, собирая людей на занятия. Теперь он читает вашу характеристику вслух. ':
    'За характеристикой пришлось идти в соседнюю ячейку. Оттуда прислали выписку с перечнем ваших поручений. ')+
    'Пока вы ходили на занятия, партия сменила название. На столе лежит заявление о приёме в члены ВКП(б). Секретарь спрашивает, ставить ли его на голосование.',
  choices:[
    {id:'join',text:'Просить о приёме в партию',
      fx:S=>{S.party.status='member';S.party.admitted=S.t;if(supporter(S))supporter(S).flags.presented=true;addRole(S,'party.1927','partyMember');},
      result:'Попросили выйти в коридор. Вы успели прочертить подошвой целый квадрат по щели между досками. Потом позвали обратно. Через неделю из района пришло утверждение, а за ним и партийный билет.'},
    {id:'withdraw',text:'Снять заявление и вернуть кандидатскую карточку',
      fx:S=>{S.party.status='withdrawn';if(supporter(S))supporter(S).attitude=-1;},
      result:'В протокол вписали две строки. В следующий раз собрание началось без вас. Кружок вечерних занятий по-прежнему собирался по средам.'},
  ],
});

key('party.1929',1929.15,1929.9,{
  who:S=>local(S)&&S.party?.status==='member'&&!employed(S),
  title:'Освобождённая работа',writes:['party','wealth','roles','flags.*'],
  text:S=>(supporter(S)?supporter(S).first+' принёс из района бумагу, сложенную вчетверо. ':'На собрании прочли письмо из района. ')+
    'В райкоме нужна помощь с учётом. Если согласитесь, за вами закрепят стол и жалованье. С прежней работы придётся уйти. По субботам здесь принимают жалобы, иногда до темноты.',
  choices:[
    {id:'staff',text:'Перейти на оплачиваемую работу в райком',req:S=>literate(S)||'нужно самостоятельно вести переписку',
      fx:S=>{S.party.staff=true;S.party.posted=S.t;earn(S);addRole(S,'party.1929','partyStaff');},
      result:'Ключ от комнаты выдали под расписку. Во дворе, несмотря на ранний час, уже стояла очередь. Первый посетитель просил прочесть ему ответ на собственную жалобу.'},
    {id:'local',text:'Остаться на прежнем месте и вести собрания ячейки',fx:S=>setFlag(S,'cell'),
      result:'По вечерам вы теперь сидите по другую сторону стола. В первый же вечер два человека заговорили разом. К концу собрания голос у вас сел.'},
    {id:'circle',text:'Взять на себя вечерний кружок',fx:S=>setFlag(S,'circleHost'),
      result:'Ключи от комнаты дали на один вечер в неделю. К первому занятию пришли двое. К третьему уже не хватало скамеек.'},
  ],
});

key('office.1934',1934.56,1935,{
  who:S=>local(S)&&(employed(S)||(capital(S)&&S.party?.staff&&clear(S)&&!S.anketa.lies.length)),
  title:'Новое удостоверение',writes:['office','party','roles','flags.*'],
  text:S=>employed(S)?'В июле ОГПУ вошло в состав НКВД СССР. По отделам передают новый штатный список. Из трёх столов в вашей комнате оставляют два. Можно подать рапорт о переводе в управление или уйти по сокращению.':
    'Из управления НКВД прислали в райком запрос. Им нужен человек, который привык к переписке и может вести приём. Внизу карандашом выведена ваша фамилия. Секретарь оставил место для ответа.',
  choices:[
    {id:'transfer',text:'Перейти на службу в управление НКВД',fx:S=>appoint(S,'nkvd','office.1934'),
      result:'Новое удостоверение в жёсткой обложке не входит в старый карман. Теперь вы отвечаете за письма граждан. На одном конверте синим карандашом написано «В третий раз».'},
    {id:'leave',text:S=>employed(S)?'Уйти по сокращению в гражданскую контору':'Отказаться и остаться в райкоме',
      fx:S=>{if(employed(S)){release(S,'cuts');setFlag(S,'booksJob');}},
      result:S=>S.party?.staff?'На запрос ушёл ответ, что заменить вас пока некем. С утра снова приём, и снова в коридоре не хватает стульев.':
        'Дела вы передали по описи. В новой конторе коллеги удивляются, почему вы по привычке нумеруете каждую страницу.'},
  ],
});

key('desk.1938',1938.6,1939,{
  who:S=>local(S)&&(employed(S)||S.party?.staff),title:'Стол у окна',
  writes:['party','office','flags.*','health','wealth'],
  text:S=>(has(S,'statement')?'У вас спрашивают, кто составлял прошлогоднюю бумагу. Из трёх подписей разбирают одну вашу. ':
    has(S,'refusedStatement')?'В характеристике осталась приписка о вашем отказе дать показания. ':'Отдел опять сокращают. ')+
    'На этот раз в списке на увольнение есть и ваша фамилия. Прежнее место придётся сдать. Бухгалтеру на складе нужен помощник, в больнице ищут человека в регистратуру.',
  choices:[
    {id:'store',text:'Принять дела на складе',fx:S=>{release(S,'dismissed');if(S.party)S.party.staff=false;setFlag(S,'storekeeper');earn(S);},
      result:'При сдаче стола нашлась пачка конвертов без ответа. На новом месте приходится взвешивать мешки и принимать накладные. Первую зарплату отдали за старый долг.'},
    {id:'clinic',text:'Пойти в больничную регистратуру',fx:S=>{release(S,'dismissed');if(S.party)S.party.staff=false;setFlag(S,'clinic');rest(S,-1);},
      result:'На приёме вы снова спрашиваете фамилию и год рождения. Теперь за вашей спиной на каждую букву заведён отдельный ящик.'},
  ],
});

key('reception.1930',1930.17,1930.9,{
  who:S=>employed(S)||S.party?.staff,title:'Приёмные часы',
  writes:['people.*','flags.*','health','wealth'],
  text:S=>(S.party?.staff?'На приёме в райкоме':'За перегородкой в приёмной ОГПУ')+
    ' женщина третий час сидит на подоконнике. У неё из дома увели последнюю лошадь. За справкой о том, что лошадь её собственная, посылают в тот же сельсовет, откуда пришли за лошадью. За дверью уже шуршит уборщица.',
  choices:[
    {id:'hear',text:'Задержаться, записать жалобу и дать расписку',
      fx:S=>{const p=addPerson(S,'friend','f',1892,{stranger:true});p.flags.petition=true;setFlag(S,'receipt',p.id);rest(S,-1);},
      result:S=>S.people[S.flags.receipt].first+' просит ещё раз прочесть ей бумагу. К тому времени, как вы закончите, в коридоре погаснет свет.'},
    {id:'close',text:'Закрыть окошко и отослать её за справкой',
      fx:S=>{setFlag(S,'turnedAway');rest(S);},
      result:'Через стекло видно, как она расправляет на колене старую бумагу и прячет её в платок. Наутро на подоконнике осталось тёмное пятно от мокрой шали.'},
  ],
});
