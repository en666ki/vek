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
    const p=await browser.newPage({viewport:{width,height:800}});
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
    await p.click('[data-c=zemstvo]');
    await p.click('#pause');
    const before=await p.innerText('#clock');
    await p.click('#speed');
    assert.equal(before,await p.innerText('#clock'));
    await p.click('#skip');
    const scene=await p.innerText('#scene');
    await p.reload();
    await p.click('#go');
    await p.click('#back');
    await p.click('#cont');
    assert.equal(scene,await p.innerText('#scene'));
    await p.click('#journal');
    assert.match(await p.innerText('dialog'),/земскую/);
    await p.click('#close');
    async function finish(){
      for(let i=0;i<100;i++){
        if(await p.isVisible('#again'))break;
        if(await p.isVisible('#skip'))await p.locator('#skip').evaluate(b=>b.click());
        if(await p.isVisible('#again'))break;
        await fits();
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
    const old=await p.locator('.taken').first().innerText();
    await p.locator('[data-alt]').first().click();
    await finish();
    assert.notEqual(await p.locator('.taken').first().innerText(),old);
    assert.ok(await p.locator('[data-path]').count()>0);
    await p.click('#keep');
    const archived=await p.locator('.taken').first().innerText();
    await p.reload();
    assert.equal(await p.locator('[data-book]').count(),1);
    await p.locator('[data-book]').first().click();
    assert.equal(await p.locator('.taken').first().innerText(),archived);
    assert.equal(await p.locator('#save-life').count(),0);
    await p.click('#expand');
    await fits();
    const last=p.locator('[data-alt]').last();
    await last.click();
    await p.locator('#save-life,#skip,#scene .choices').first().waitFor();
    assert.equal(await p.locator('#replay-error:not(:empty)').count(),0);
    await p.close();
    console.log('Passed browser, archive and replay at '+width+'px');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
