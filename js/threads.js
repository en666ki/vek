// Link only observed decisions. Never predict an outcome by playing a hidden
// branch, and never query an NPC's death or any unrevealed personal data.
const skills = {
  visits:['war.1914/nurse','civil.women/nurse','pl.1920/nurse','rear.1942/ward','rear.1942/front'],
  school:['youth.path/teachers','party.1929/circle','evenings.1935/room'],
  requests:['office.1921/enter','work.1923/desk','party.1929/staff','land.1930/account','office.1934/transfer'],
  platform:['rear.1942/army'],
  stage:['evenings.1935/room'],
  bench:['youth.path/craft','youth.path/sewing','work.1923/shop','rear.1942/shop'],
};

// A slash restricts an event to a particular choice. Failed rolls cannot
// establish a skill. All returned indices refer to this exact prefix.
export function threads(S) {
  const rows=[];
  const event=id=>S.trail.findIndex(x=>x.ev===id);
  const picked=(id,option)=>S.trail[event(id)]?.chosen===option;
  const chain=(label,...stops)=>{
    const indices=stops.map(x=>typeof x==='string'?event(x):x).filter(i=>Number.isInteger(i)&&i>=0);
    indices.sort((a,b)=>a-b);
    if(indices.length>=2)rows.push({label,indices});
  };
  const study=S.flags.lesson;
  if(study && picked('apprentice.1952',study.kind)) {
    const source=S.trail.findIndex(x=>!x.roll?.bad && skills[study.kind]?.includes(x.ev+'/'+x.chosen));
    const camera=picked('parcel.1963','both')||picked('parcel.1963','reconcile');
    chain('По четвергам',source,'apprentice.1952',study.side && 'keys.1959',
      camera && 'parcel.1963',camera && 'museum.1976');
  }
  chain('Письмо с фронта','front.letter','letter.1925');
  chain('Латышские стрелки','strelki.1918','strelki.july');
  chain('Партийная ячейка','party.1925','party.1927','party.1929');
  if (picked('office.1921','enter')) {
    const kept=picked('office.1923','keep');
    chain('Служба в управлении','office.1921','office.1923',kept && 'office.1934');
  }
  if(picked('party.1929','staff'))chain('Направление из райкома','party.1929','office.1934');
  if(!S.flags.exile&&!S.roles.some(r=>r.role==='grave'))
    chain('Просьба о лошади','reception.1930','record.1956');
  if(picked('shortage.1933','open')||picked('shortage.1933','accept'))
    chain('Запас на зиму','reserve.1932','shortage.1933');
  if(picked('invasion.1941','send'))chain('Два обратных адреса','invasion.1941','reunion.1945');
  if(picked('search.1947','photo')) {
    const slot=S.trail.findIndex(x=>x.ev.startsWith('bag.') && x.chosen==='photos');
    chain('Снимок в чемодане',slot,'search.1947');
  }
  if(S.flags.returned)chain('Возвращение домой','home.1945','roof.1949');
  if(picked('care.1980','sky'))chain('Подзорная труба','sky.1961','care.1980',picked('copy.1984','listen') && 'copy.1984');
  chain('Записанный голос','tape.1968','copy.1984');
  return rows.sort((a,b)=>b.indices.length-a.indices.length || b.indices.at(-1)-a.indices.at(-1));
}
