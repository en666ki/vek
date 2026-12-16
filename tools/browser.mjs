// Run against a local static server with a developer-installed Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium }=createRequire(import.meta.url)('playwright-core');
const url=process.argv[2]||'http://127.0.0.1:8932/';
assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
const browser=await chromium.launch();
const errors=[];
try {
  for(const width of [375,1280]){
    const p=await browser.newPage({viewport:{width,height:800},hasTouch:width===375});
    p.setDefaultTimeout(4000);
    p.on('pageerror',err=>errors.push(err.message));
    p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text());});
    await p.addInitScript(()=>{Math.random=()=>15/2**31;});
    await p.goto(url);
    const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width);
    await p.click('.pick summary');
    await p.selectOption('#f-place','ryazan.village');
    await p.selectOption('#f-sex','m');
    await fits();
    await p.click('#go');
    await p.click('#start');
    const school=p.locator('#scene [data-art="ryazan-1906"]');
    const untouched=await p.evaluate(()=>localStorage.getItem('vek.save.v2'));
    if(width===375)await school.tap();else await school.press('Enter');
    await p.locator('.viewer img').evaluate(img=>img.decode());
    assert.equal(await p.locator('.viewer img').evaluate(img=>img.naturalWidth),1536);
    await fits();
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>localStorage.getItem('vek.save.v2')),untouched);
    const relative=p.locator('.pn-people [data-person]').first();
    await relative.hover();
    assert.match(await p.innerText('.bio'),/отец/);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.bio').count(),0);
    await relative.focus();
    await relative.press('Enter');
    assert.ok(await p.isVisible('.bio'));
    await p.keyboard.press('Escape');
    if(width===375)await relative.tap();else await relative.click();
    assert.match(await p.innerText('.bio'),/Год рождения/);
    await p.keyboard.press('Escape');
    await p.click('[data-c=zemstvo]');
    await p.click('#pause');
    const before=await p.innerText('#clock');
    await p.click('#speed');
    assert.equal(before,await p.innerText('#clock'));
    await p.click('#skip');
    const scene=await p.innerText('#scene');
    const bookmark=await p.evaluate(()=>localStorage.getItem('vek.save.v2'));
    assert.equal(JSON.parse(bookmark).v,2);
    await p.goto(url+'?start=1&place=spb.city&sex=f');
    assert.match(await p.innerText('.intro'),/Василиса/);
    const original=await p.innerText('.intro h1');
    await p.click('#new-rules');
    assert.equal(await p.innerText('.intro h1'),original);
    assert.equal(await p.locator('#new-rules').count(),0);
    await fits();
    assert.equal(await p.evaluate(()=>localStorage.getItem('vek.save.v2')),bookmark);
    await p.reload();
    await p.click('#go');
    await p.click('#back');
    await p.click('#cont');
    assert.equal(scene,await p.innerText('#scene'));
    await p.click('#journal');
    assert.match(await p.innerText('dialog'),/земскую/);
    await p.locator('dialog .result [data-art="ryazan-1906"]').click();
    await p.click('.viewer button');
    assert.ok(await p.isVisible('#app dialog[open]'));
    await p.click('#close');
    let retained=false;
    const viewed=new Set();
    async function finish(){
      for(let i=0;i<100;i++){
        if(await p.isVisible('#again'))break;
        if(await p.isVisible('#skip'))await p.locator('#skip').evaluate(b=>b.click());
        if(await p.isVisible('#again'))break;
        await fits();
        for(const [id,pixels] of [['school',1200],['station',908],['parcel',764]]){
          const box=p.locator('#things [data-photo='+id+']');
          if(!viewed.has(id) && await box.count()){
            await box.locator('summary').click();
            await p.waitForFunction(([selector,w])=>document.querySelector(selector)?.naturalWidth===w,
              ['#things [data-photo='+id+'] img',pixels]);
            await fits();
            await box.locator('summary').click();
            viewed.add(id);
          }
        }
        const seen=await p.evaluate(()=>{
          const s=JSON.parse(localStorage.getItem('vek.save.v2'));
          const entries=s.journal.filter(x=>Math.floor(x.t)===Math.floor(s.t));
          const text=document.querySelector('#feed').textContent;
          return {present:entries.every(x=>text.includes(x.text)),earlier:entries.some(x=>x.t<=(s.trail.at(-1)?.t||0))};
        });
        assert.ok(seen.present,'the visible year lost at least one note');
        retained ||= seen.earlier;
        assert.ok(await p.locator('.choices .index').evaluateAll(labels =>
          labels.every(el => el.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)) + 1)));
        await p.locator('[data-c]:enabled').first().evaluate(b=>b.click());
      }
      assert.match(await p.innerText('#save-life'),/Хотите ли сохранить прожитую жизнь/);
      assert.equal(await p.evaluate(()=>localStorage.getItem('vek.save.v2')),null);
      await fits();
    }
    await finish();
    assert.equal(await p.innerText('.epilogue .chosen'), await p.locator('.taken').last().innerText());
    await p.click('#decline');
    assert.equal(await p.locator('#save-life button').count(),0);
    if(await p.isVisible('#later')){
      await p.click('#later');
      await p.waitForFunction(()=>document.querySelector('.graph').scrollLeft>0);
      await p.click('#earlier');
      await p.waitForFunction(()=>document.querySelector('.graph').scrollLeft===0);
    }
    await p.locator('[data-jump="0"]').first().click();
    assert.ok(await p.isVisible('#node-0.current .branch'));
    await fits();
    assert.equal(await p.evaluate(()=>localStorage.getItem('vek.archive.1')),null);
    assert.equal(await p.locator('[data-compare]').count(),0);
    const old=await p.locator('.taken').first().innerText();
    await p.locator('[data-alt]').first().click();
    await finish();
    assert.notEqual(await p.locator('.taken').first().innerText(),old);
    assert.ok(await p.locator('[data-path]').count()>0);
    await p.locator('.compare-entry button').click();
    const modal=p.locator('dialog.parallel');
    assert.ok(await modal.isVisible());
    assert.equal(await modal.locator('section .path-cell h3').last().innerText(),old);
    assert.equal(await modal.locator('section .path-cell h3').first().innerText(),await p.locator('.taken').first().innerText());
    assert.ok(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await p.keyboard.press('Escape');
    await modal.waitFor({state:'detached'});
    await p.locator('.explored [data-compare]').first().click();
    await modal.locator('.parallel-controls button').click();
    assert.ok(await p.isVisible('#node-0.current details[open]'));
    assert.equal(await p.evaluate(()=>localStorage.getItem('vek.archive.1')),null);
    assert.ok(await p.isVisible('#keep'));
    const link=await p.locator('#from-birth').getAttribute('href');
    assert.ok(link.includes('start=15') && link.includes('rng=2') && !link.includes('trail'));
    await p.click('#keep');
    const archived=await p.locator('.taken').first().innerText();
    await p.goto(new URL(link,url).href);
    assert.match(await p.innerText('.intro'),/Фёдор/);
    assert.equal(await p.locator('#new-rules').count(),0);
    assert.ok(!new URL(p.url()).searchParams.has('rng'));
    await p.reload();
    assert.ok(viewed.has('school') && viewed.has('station') && viewed.has('parcel'),'historical inserts missing');
    assert.ok(retained,'did not exercise repeat decisions within one year');
    assert.equal(await p.locator('[data-book]').count(),1);
    await p.locator('[data-book]').first().click();
    assert.equal(await p.locator('.taken').first().innerText(),archived);
    await p.click('#journal');
    // Both the earlier decision and its later outcome must survive a move,
    // a save and a reload. Opening an illustration must keep the diary open.
    for(const id of ['rollcall-1914','surety-1928']){
      const plate=p.locator('dialog .result [data-art="'+id+'"]').first();
      if(width===375)await plate.tap();else await plate.press('Enter');
      const img=p.locator('.viewer figure[data-art="'+id+'"] img');
      await img.evaluate(el=>el.decode());
      assert.deepEqual(await img.evaluate(el=>[el.naturalWidth,el.naturalHeight]),[1536,1024]);
      await fits();
      await p.keyboard.press('Escape');
      assert.ok(await p.isVisible('#app dialog[open]'));
    }
    const sheet=p.locator('dialog [data-photo=parcel]');
    await sheet.locator('summary').click();
    assert.match(await sheet.innerText(),/Олег Бернгард/);
    assert.notEqual(await sheet.locator('img').evaluate(img=>getComputedStyle(img).filter),'none');
    assert.equal(await sheet.locator('figure > a').getAttribute('href'),'assets/posters/tagil-parcel-1942.jpg');
    await p.click('#close');
    assert.equal(await p.locator('#save-life').count(),0);
    assert.equal(await p.locator('[data-compare]').count(),0);
    await p.click('#expand');
    await fits();
    const last=p.locator('[data-alt]').last();
    await last.click();
    await p.locator('#save-life,#skip,#scene .choices').first().waitFor();
    assert.equal(await p.locator('#replay-error:not(:empty)').count(),0);
    await p.close();
    console.log('Passed browser, archive and replay at '+width+'px');
  }
  // A real version 2 branch. The bookmark holds the incident month across
  // a reload and the comparison shows a different result of the same fever.
  {
    const p=await browser.newPage({viewport:{width:375,height:815}});
    p.on('pageerror',err=>errors.push(err.message));
    p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text());});
    p.setDefaultTimeout(5000);
    await p.goto(url+'?start=243&place=spb.city&sex=f&rng=2');
    assert.match(await p.innerText('.intro'),/Евдокия/);
    await p.click('#start');
    for(let i=0;i<4;i++) {
      await p.locator('[data-c]:enabled').first().evaluate(b=>b.click());
      await p.click('#skip');
    }
    const incident=()=>p.evaluate(()=>JSON.parse(localStorage['vek.save.v2']).scene.incident);
    const month=await incident();
    assert.ok(Number.isInteger(month));
    await p.reload();
    await p.click('#cont');
    assert.equal(await incident(),month);
    await p.click('[data-c=home]');
    assert.match(await p.innerText('.epilogue'),/1912/);
    await p.click('#decline');
    await p.locator('[data-i="4"][data-alt=doctor]').evaluate(b=>b.click());
    for(let i=0;i<80;i++) {
      if(await p.isVisible('#skip'))await p.locator('#skip').evaluate(b=>b.click());
      if(await p.isVisible('#again'))break;
      await p.locator('[data-c]:enabled').first().evaluate(b=>b.click());
    }
    assert.match(await p.innerText('.epilogue'),/1968/);
    await p.locator('.compare-entry button').click();
    const comparison=await p.innerText('dialog.parallel');
    for(const text of ['Горячка','1912','1968','доктора','травами'])assert.ok(comparison.includes(text),text);
    await p.close();
    console.log('Verified the two outcomes of Evdokia’s fever from the same bookmark');
  }
  for(const [query,role] of [['1&place=spb.city&sex=f','НКВД'],['15&place=ryazan.village&sex=m','райкоме']]){
    const p=await browser.newPage();
    p.on('pageerror',err=>errors.push(err.message));
    p.setDefaultTimeout(5000);
    await p.goto(url+'?start='+query);
    await p.click('#start');
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('vek.save.v2')).v),1);
    await p.reload();
    await p.click('#cont');
    for(let n=0;n<100;n++){
      if(await p.isVisible('#skip'))await p.locator('#skip').evaluate(b=>b.click());
      if(await p.isVisible('#again'))break;
      await p.locator('[data-c]:enabled').first().evaluate(b=>b.click());
    }
    assert.ok((await p.locator('.tree').innerText()).includes(role),'missing '+role);
    console.log('Verified starting link and role '+role);
    await p.close();
  }
  for(const seed of [6,2]){
    const p=await browser.newPage({viewport:{width:375,height:815},hasTouch:true});
    p.setDefaultTimeout(5000);
    p.on('pageerror',err=>errors.push(err.message));
    p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text());});
    await p.goto(url+'?start='+seed+'&place=spb.city&sex=f');
    await p.click('#start');
    const visited=new Set();
    let snapshot;
    for(let n=0;n<100;n++){
      if(await p.isVisible('#skip'))await p.locator('#skip').evaluate(b=>b.click());
      if(await p.isVisible('#again'))break;
      const life=await p.evaluate(()=>JSON.parse(localStorage['vek.save.v2']));
      const ev=life.scene.ev;
      visited.add(ev);
      const opts=p.locator('[data-c]:enabled');
      if(ev==='keys.1959' && seed===6) {
        const name=p.locator('#scene [data-person]').first();
        assert.equal(await name.innerText(),'Мария Лапина');
        await name.tap();
        assert.match(await p.innerText('.bio'),/Ваша ученица/);
        await p.keyboard.press('Escape');
        await p.click('[data-c=free]');
        continue;
      }
      if(ev==='parcel.1963' && seed===6)assert.equal(await opts.first().getAttribute('data-c'),'reconcile');
      if(ev==='copy.1984' && seed===2){
        snapshot=life;
        assert.equal(await opts.last().getAttribute('data-c'),'listen');
      }
      await (seed===6?opts.first():opts.last()).evaluate(b=>b.click());
    }
    assert.ok(visited.has(seed===2?'copy.1984':'museum.1976'));
    const row=p.locator('.threads details').filter({hasText:seed===6?'По четвергам':'Подзорная труба'});
    if(!await row.evaluate(el=>el.open))await row.locator('summary').click();
    assert.ok(await row.locator('button').count()>=3);
    const last=row.locator('button').last();
    const jump=await last.getAttribute('data-jump');
    await last.tap();
    assert.ok(await p.isVisible('#node-'+jump+'.current details[open]'));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(snapshot){
      // A test-only copy of the exact 1984 bookmark. The neighbour has moved.
      snapshot.people[snapshot.flags.keyHolder].place='moscow.city';
      await p.evaluate(s=>localStorage.setItem('vek.save.v2',JSON.stringify(s)),snapshot);
      await p.reload();
      await p.click('#cont');
      assert.equal(await p.locator('[data-c=listen]').count(),0);
      assert.doesNotMatch(await p.locator('#scene').innerText(),/отпер своим ключом/);
    }
    console.log('Verified '+(seed===6?'namesakes and reconciliation':'the telescope and an absent key holder'));
    await p.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
