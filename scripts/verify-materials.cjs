const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const base = process.argv[2] || 'http://127.0.0.1:4174/pregnancy-daily/';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined, headless:true, args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844}, timezoneId:'Asia/Shanghai', acceptDownloads:true});
    const errors = [], mutations = [], pages = [], ids = [];
    // Simulate upgrading existing users without replacing their due date, reminders or completion flags.
    await context.addInitScript(() => {
      for (const key of ['together-pregnancy-v1','together-pregnancy-beta-v1']) if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({dueDate:'2027-07-27', done:{booking:true}, custom:[{id:'legacy',title:'既有提醒',description:'保留记录',start:'2026-11-29',end:'2026-11-29',isCustom:true,icon:'✎',tag:'我的提醒',windowLabel:'本机'}]}));
    });
    const image = await fs.readFile(path.join(__dirname, '../icons/icon-192.png'));
    for (const beta of [false,true]) {
      const page = await context.newPage(); pages.push(page);
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => { if (request.method() !== 'GET') mutations.push(request.url()); });
      await page.goto(base + (beta ? 'beta/' : ''), {waitUntil:'networkidle'});
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await page.locator('.mobile-nav [data-view=calendar]').click();
      await page.locator('#month-picker').fill('2026-11'); await page.locator('#month-picker').dispatchEvent('change');
      assert.match(await page.locator('[data-date="2026-11-28"]').innerText(), /重要素材/);
      await page.locator('[data-date="2026-11-28"]').click();
      assert.match(await page.locator('#day-material-list').innerText(), /14:11[\s\S]*早孕40天[\s\S]*O-RADS 1类/);
      assert.equal(await page.locator('#day-material-list img').count(), 0);
      await page.locator('#insert-material').click();
      assert.equal(await page.locator('#material-date').inputValue(), '2026-11-28');
      assert.match(await page.locator('#records-list').innerText(), /按医生建议复查\/咨询/);
      await page.locator('#material-date').fill('2026-11-28');
      await page.locator('#material-time').fill('15:20');
      await page.locator('#material-type').fill(beta ? 'Beta 本机素材' : '正式本机素材');
      const summary = beta ? 'Beta 私人摘要' : '正式私人摘要 <img src=x onerror=alert(1)>';
      await page.locator('#material-summary').fill(summary);
      const submit = page.locator('#material-form button[type=submit]');
      for (const file of [
        {name:'bad.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')},
        {name:'large.png',mimeType:'image/png',buffer:Buffer.alloc(8*1024*1024+1)},
        {name:'corrupt.png',mimeType:'image/png',buffer:Buffer.from('invalid image')}
      ]) {
        await page.locator('#material-file').setInputFiles(file); await submit.click();
        await page.waitForFunction(() => !document.querySelector('#material-form button').disabled);
        assert.equal(await page.locator('#records-list .material-card').count(), 3);
        assert.match(await page.locator('#material-status').innerText(), /请选择|未能保存/);
      }
      await page.locator('#material-file').setInputFiles({name:'private-patient-name.png',mimeType:'image/png',buffer:image});
      await page.evaluate(() => { window.originalSetItem = Storage.prototype.setItem; Storage.prototype.setItem = function() {throw new DOMException('quota','QuotaExceededError');}; });
      await submit.click(); await page.waitForFunction(() => !document.querySelector('#material-form button').disabled);
      assert.match(await page.locator('#material-status').innerText(), /未能保存/);
      await page.evaluate(() => {Storage.prototype.setItem = window.originalSetItem;});
      await submit.click();
      await page.waitForFunction(() => document.querySelector('#material-status').textContent.includes('已保存'));
      const id = await page.locator('#records-list .material-card').first().getAttribute('data-record-id'); ids.push(id);
      assert.equal(await page.locator('#records-list img').count(), 0);
      assert.doesNotMatch(await page.locator('body').innerText(), /private-patient-name/);
      await page.locator('.mobile-nav [data-view=today]').click();
      // The Today tab intentionally selects the real current date. Re-select
      // the saved material date rather than assuming the test runs on Nov 28.
      await page.locator('.mobile-nav [data-view=calendar]').click();
      await page.locator('#month-picker').fill('2026-11');
      await page.locator('#month-picker').dispatchEvent('change');
      await page.locator('[data-date="2026-11-28"]').click();
      const dayCard = page.locator(`#day-material-list [data-record-id="${id}"]`);
      assert.equal(await dayCard.locator('.material-summary').innerText(), summary);
      assert.equal(await dayCard.locator('img').count(), 0);
      await dayCard.locator('.material-attachment summary').click();
      await dayCard.locator('img').waitFor();
      assert.equal(await dayCard.locator('img').evaluate(img => img.complete && img.naturalWidth === 192), true);
      await page.locator('.mobile-nav [data-view=plans]').click();
      const downloadPromise = page.waitForEvent('download'); await page.locator('#export-calendar').click();
      const ics = await fs.readFile(await (await downloadPromise).path(), 'utf8');
      assert.doesNotMatch(ics, /私人摘要|本机素材/);
      await page.locator('.mobile-nav [data-view=today]').click();
      await page.emulateMedia({reducedMotion:'reduce'});
      const animated = await page.locator('.material-doodle *, .doodle-sprout, .day-heart').evaluateAll(nodes => nodes.filter(node => getComputedStyle(node).animationName !== 'none').length);
      assert.equal(animated, 0);
      assert.equal(await page.locator('.draw-line').first().evaluate(node => getComputedStyle(node).strokeDashoffset), '0px');
      for (const width of [320,360,720,1280]) {
        await page.setViewportSize({width,height:844});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
      await page.screenshot({path:`/tmp/pregnancy-materials-${beta ? 'beta' : 'prod'}-desktop.png`,fullPage:true});
      await page.setViewportSize({width:390,height:844});
      await page.screenshot({path:`/tmp/pregnancy-materials-${beta ? 'beta' : 'prod'}-mobile.png`,fullPage:true});
    }
    const storage = await pages[0].evaluate(() => [JSON.parse(localStorage.getItem('together-pregnancy-v1')),JSON.parse(localStorage.getItem('together-pregnancy-beta-v1'))]);
    for (let i=0;i<2;i++) {
      assert.equal(storage[i].dueDate,'2027-07-27'); assert.equal(storage[i].done.booking,true); assert.equal(storage[i].custom[0].title,'既有提醒');
      assert.equal(storage[i].records.length,4); assert.equal(storage[i].records[3].id,ids[i]);
      const stored = await pages[i].evaluate(async ({id,other,beta}) => {
        const {attachmentStore} = await import(document.querySelector('script[type=module]').src.replace(/app\.js/, 'records.js'));
        const store = attachmentStore(beta ? 'beta' : 'production');
        return {size:(await store.get(id)).size,other:await store.get(other)};
      }, {id:ids[i],other:ids[1-i],beta:Boolean(i)});
      assert.equal(stored.size,image.length); assert.equal(stored.other,undefined);
    }
    await context.setOffline(true);
    for (let i=0;i<2;i++) {
      const page = pages[i]; await page.reload({waitUntil:'networkidle'});
      await page.locator('.mobile-nav [data-view=records]').click();
      const card = page.locator(`#records-list [data-record-id="${ids[i]}"]`);
      assert.equal(await card.locator('img').count(),0);
      await card.locator('.material-attachment summary').click(); await card.locator('img').waitFor();
      await card.locator('[data-delete-record]').click();
      await page.waitForFunction(id => !document.querySelector(`[data-record-id="${id}"]`),ids[i]);
      for (const id of ['exam-20261128-1411','exam-20261117-hcg','exam-20261120-hcg']) await page.locator(`#records-list [data-delete-record="${id}"]`).click();
      await page.reload({waitUntil:'networkidle'});
      assert.equal(await page.locator('#records-list .material-card').count(),0);
      const removed = await page.evaluate(async ({id,beta}) => {
        const {attachmentStore} = await import(document.querySelector('script[type=module]').src.replace(/app\.js/, 'records.js'));
        return await attachmentStore(beta ? 'beta' : 'production').get(id);
      },{id:ids[i],beta:Boolean(i)});
      assert.equal(removed,undefined);
    }
    assert.deepEqual(errors,[]); assert.deepEqual(mutations,[]);
    console.log(JSON.stringify({status:'passed',base,legacyData:'preserved',summary:'today / records / calendar details',attachments:'local, collapsed, isolated, offline, deleted',validation:'type / size / corrupt image / quota rollback',privacy:'no upload, filename hidden, text escaped, excluded from ICS',reducedMotion:'static ink',widths:[320,360,720,1280],errors},null,2));
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exit(1);});
