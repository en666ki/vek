import { controlAt, PLACES } from './world.js';

// Use the address on the decision, before any move caused by the choice.
// Older saves can have entries without an address.
export const POSTERS = [
  {
    id:'technical', title:'Техника в период реконструкции решает всё',
    file:'technical-study-1931.jpg', size:[732,1100],
    alt:'Рабочий разбирает чертёж у доски. Рядом изображён заводской цех.',
    text:'Юрий Пименов, 1931 год. На одной половине листа машина уже в цеху, на другой её ещё чертят мелом.',
    link:'https://www.posterplakat.com/the-collection/posters/in-the-period-of-reconstruction-technology-is-the-answer-to-ev-pp-333',
    from:1931,
    matches:x=>x.ev==='rent.1930' && PLACES[x.place] && controlAt(PLACES[x.place].region,x.t)==='USSR',
  },
  {
    id:'clothing', title:'Тёплые вещи для Красной Армии',
    file:'winter-clothing-1941.jpg', size:[1920,2842],
    alt:'Лыжник в полушубке. Под рисунком перечислены вещи для сбора.',
    text:'Николай Денисов и Нина Ватолина, 1941 год. Под лыжами мелким шрифтом набрано, что принимают. Среди прочего — шерсть, бельё, рукавицы.',
    link:'https://www.prlib.ru/item/330211',
    from:1941.78,
    matches:x=>x.ev==='invasion.1941' && x.place==='moscow.city',
  },
  {
    id:'parcel', title:'Посылка из Нижнего Тагила',
    file:'tagil-parcel-1942.jpg', size:[764,1024],
    alt:'Люди поднимают посылку. На ящике от руки выведено «Полевая почта».',
    text:'Олег Бернгард, 1941–1942 годы. Вместо имени получателя на ящике написано «Героическим бойцам нашей Родины». Внизу приписано, от кого посылка.',
    link:'https://museum-nt.ru/content/science/publications/detail.php?ELEMENT_ID=6731',
    from:1942,
    matches:x=>x.ev==='rear.1942' && x.place==='siberia.village' && x.chosen==='shop',
  },
  {
    id:'dnieper', title:'Пьём воду родного Днепра',
    file:'dnieper-1943.jpg', size:[784,1200],
    alt:'Солдат пьёт воду из каски. Вдали видна переправа.',
    text:'Виктор Иванов, 1943 год. Под локтем солдата, у самого края рисунка, к переправе тянется колонна.',
    link:'https://omsklib.ru/Vyistavki/gd33gnjus8/gd39vcn4fp',
    from:1943+11/12,
    matches:x=>(x.ev==='invasion.1941' && x.chosen==='stay' && ['kiev.shtetl','poltava.village'].includes(x.place)) ||
      (x.ev==='rear.1942' && ['army','front'].includes(x.chosen)),
  },
];

export function postersFor(S) {
  return POSTERS.filter(p=>S.t>=p.from && S.trail.some(x=>x.t<=S.t && p.matches(x)));
}
