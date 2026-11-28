const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:4174/pregnancy-daily/';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined, headless:true, args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844}, timezoneId:'Asia/Shanghai'});
    const errors = [], privateRequests = [], pages = [];
    const select = async (page,date) => {
      await page.locator('.mobile-nav [data-view=calendar]').click();
      await page.locator('#month-picker').fill(date.slice(0,7));
      await page.locator('#month-picker').dispatchEvent('change');
      await page.locator(`[data-date="${date}"]`).click();
    };
    for (const beta of [false,true]) {
      const page = await context.newPage(); pages.push(page);
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => {if (/\.private|hcg-202611\d+\.jpg/.test(request.url())) privateRequests.push(request.url());});
      await page.goto(base + (beta ? 'beta/' : ''), {waitUntil:'networkidle'});
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      assert.equal(await page.locator('.exam-timeline').evaluate(node => node.open), false);
      await page.locator('#exam-timeline-label').click();
      const timeline = await page.locator('#exam-timeline-list').innerText();
      assert.match(timeline, /944\.00 mIU\/mL/); assert.match(timeline, /174\.00 mIU\/mL/); assert.match(timeline, /早孕40天/);
      assert.equal(await page.locator('#exam-timeline-list .timeline-entry').count(), 3);
      await page.locator('#exam-timeline-list [data-goto="2026-11-17"]').click();
      assert.match(await page.locator('#day-material-list').innerText(), /174\.00 mIU\/mL/);
      for (const [date,id,pattern] of [
        ['2026-11-17','exam-20261117-hcg',/174\.00 mIU\/mL/],
        ['2026-11-20','exam-20261120-hcg',/17:08[\s\S]*944\.00 mIU\/mL/],
        ['2026-11-28','exam-20261128-1411',/14:11[\s\S]*早孕40天/]
      ]) {
        await select(page,date);
        const card = page.locator(`#day-material-list [data-record-id="${id}"]`);
        assert.match(await card.innerText(), pattern);
        assert.equal(await card.locator('img,.material-attachment').count(), 0);
      }
      await page.locator('#view-stage-care').click();
      assert.equal(await page.locator('#stage-care').isVisible(), true);
      assert.match(await page.locator('#care-range').innerText(), /2026 年 10 月 19 日.*2027 年 1 月 24 日/);
      assert.equal(await page.locator('.care-topic').count(), 6);
      assert.match(await page.locator('#care-topics').innerText(), /乳房胀痛[\s\S]*牙痛[\s\S]*恶心[\s\S]*疲劳[\s\S]*牵拉[\s\S]*情绪/);
      assert.match(await page.locator('#care-alert').innerText(), /腹痛.*出血.*发热.*就医/);
      for (const width of [320,360,720,1280]) {
        await page.setViewportSize({width,height:844});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
      await page.setViewportSize({width:390,height:844});
      await page.screenshot({path:`/tmp/pregnancy-care-${beta ? 'beta' : 'prod'}.png`,fullPage:true});
      for (const [date,stage] of [['2027-01-24','early'],['2027-01-25','middle'],['2027-05-02','middle'],['2027-05-03','late']]) {
        await select(page,date);
        await page.locator('.mobile-nav [data-view=calendar]').click();
        assert.equal(await page.locator('#stage-care').getAttribute('data-stage'), stage);
        if (await page.locator('#stage-care-details').evaluate(node => node.open)) await page.locator('#stage-care-details summary').click();
        await page.waitForFunction(() => !document.querySelector('#stage-care-details').open);
        assert.equal(await page.locator('#stage-care-details').evaluate(node => node.open), false);
        await page.locator('#stage-care-details summary').click();
        assert.equal(await page.locator('#care-topics').isVisible(), true);
      }
      for (const date of ['2026-10-18','2027-07-26']) {
        await select(page,date);
        assert.equal(await page.locator('#view-stage-care').isVisible(), false);
        await page.locator('.mobile-nav [data-view=calendar]').click();
        assert.equal(await page.locator('#stage-care').isVisible(), false);
      }
      await page.locator('.mobile-nav [data-view=records]').click();
      assert.equal(await page.locator('#records-list .material-card').count(), 3);
      assert.doesNotMatch(await page.locator('#records-list').innerText(), /姓名|编号|门诊号|https?:|\.jpg/);
    }
    // Removing a newly seeded HCG in production must not remove or restore Beta's record.
    await pages[0].locator('#records-list [data-delete-record="exam-20261117-hcg"]').click();
    await context.setOffline(true);
    for (let i=0;i<2;i++) {
      await pages[i].reload({waitUntil:'networkidle'});
      await pages[i].locator('.mobile-nav [data-view=records]').click();
      assert.equal(await pages[i].locator('#records-list .material-card').count(), i ? 3 : 2);
      await select(pages[i],'2026-11-20');
      assert.match(await pages[i].locator('#day-material-list').innerText(), /944\.00/);
      await pages[i].locator('#view-stage-care').click();
      assert.equal(await pages[i].locator('#care-topics').isVisible(), true);
    }
    await context.setOffline(false);
    // Upgrade from the previous release where the ultrasound was already deleted.
    const legacy = await browser.newContext({viewport:{width:390,height:844}});
    await legacy.addInitScript(() => {
      for (const key of ['together-pregnancy-v1','together-pregnancy-beta-v1']) if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({dueDate:'2027-07-27',done:{booking:true},custom:[],records:[{id:'local-old',date:'2026-11-17',time:'',type:'保留素材',summary:'已有摘要',attachment:false}]}));
    });
    for (const beta of [false,true]) {
      const page = await legacy.newPage();
      await page.goto(base + (beta ? 'beta/' : ''), {waitUntil:'networkidle'});
      await page.locator('.mobile-nav [data-view=records]').click();
      assert.equal(await page.locator('#records-list .material-card').count(), 3);
      assert.equal(await page.locator('[data-record-id="exam-20261128-1411"]').count(), 0);
      assert.match(await page.locator('#records-list').innerText(), /已有摘要/);
      await page.locator('#records-list [data-delete-record="exam-20261120-hcg"]').click();
      await page.reload({waitUntil:'networkidle'});
      const data = await page.evaluate(beta => JSON.parse(localStorage.getItem(beta ? 'together-pregnancy-beta-v1' : 'together-pregnancy-v1')), beta);
      assert.equal(data.records.length, 2); assert.equal(data.dueDate,'2027-07-27'); assert.equal(data.done.booking,true);
    }
    assert.deepEqual(errors, []); assert.deepEqual(privateRequests, []);
    console.log(JSON.stringify({status:'passed',base,hcg:'today / records / date details / timeline',care:'six topics, inclusive stages, collapsed ranges, offline, responsive',migration:'old records and removals preserved',isolation:'production HCG deletion leaves Beta unchanged',privateImageRequests:privateRequests,errors},null,2));
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exit(1);});
