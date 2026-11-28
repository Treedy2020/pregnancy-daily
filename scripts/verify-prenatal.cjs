const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.argv[2] || 'http://127.0.0.1:4174/pregnancy-daily/';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,args:['--no-sandbox']});
  const report = [];
  try {
    for (const beta of [false,true]) {
      const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Asia/Shanghai',acceptDownloads:true});
      const page = await context.newPage();
      const errors = [], requests = [];
      page.on('pageerror',error => errors.push(error.message));
      page.on('console',message => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('request',request => requests.push(request.url()));
      const url = base + (beta ? 'beta/' : '');
      assert.equal((await page.goto(url,{waitUntil:'networkidle'})).status(),200);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await page.emulateMedia({reducedMotion:'reduce'});
      const select = async date => {
        await page.locator('.mobile-nav [data-view="calendar"]').evaluate(node => node.click());
        await page.locator('#month-picker').fill(date.slice(0,7));
        await page.locator('#month-picker').dispatchEvent('change');
        await page.locator(`[data-date="${date}"]`).click();
      };
      const nodes = [['2026-11-23','early-checkup'],['2027-01-11','first-scan'],['2027-02-08','screening'],['2027-03-08','anatomy'],['2027-04-05','glucose'],['2027-05-03','visit-28'],['2027-05-17','visit-30'],['2027-05-31','visit-32'],['2027-06-14','visit-34'],['2027-06-28','visit-36'],['2027-07-05','visit-37'],['2027-07-12','visit-weekly-38'],['2027-07-19','visit-weekly-39'],['2027-07-26','visit-weekly-40'],['2027-08-02','visit-weekly-41']];
      for (const [date,id] of nodes) {
        await select(date);
        const card = page.locator('.reminder-card').filter({has:page.locator(`[data-done-id="${id}"]`)});
        assert.equal(await card.count(),1);
        await card.locator('.prenatal-details summary').click();
        assert.match(await card.innerText(),/检查目的：.*\n空腹参考：/);
        assert.match(await card.innerText(),/参考注意事项：/);
        assert.match(await card.innerText(),/仅供参考，具体以产科医生\/医院安排为准。/);
      }
      await select('2027-03-10');
      assert.match(await page.locator('#today-list').innerText(),/这一天没有重要节点/);
      assert.doesNotMatch(await page.locator('[data-date="2027-03-10"]').innerText(),/大排畸|结构超声/);
      await page.locator('.prenatal-window>summary').click();
      assert.match(await page.locator('.prenatal-window').innerText(),/四维.*大排畸/);
      // Today uses the same selected date and gives the checkup a short focus line.
      await page.clock.install({time:new Date('2027-04-05T02:00:00Z')});
      await select('2027-04-05');
      await page.locator('.mobile-nav [data-view="today"]').click();
      assert.match(await page.locator('#today-focus').innerText(),/四维|糖耐/);
      await page.clock.setFixedTime(new Date('2026-11-28T02:00:00Z'));
      await page.locator('.mobile-nav [data-view="plans"]').click();
      let planText = '';
      do {
        planText += await page.locator('#upcoming-list').innerText();
        if (await page.locator('#plans-next').isDisabled()) break;
        await page.locator('#plans-next').click();
      } while (true);
      for (const text of ['12 周建档','唐筛','大排畸','糖耐','小排畸','分娩条件','每周产检']) assert.ok(planText.includes(text),text);
      const downloadPromise = page.waitForEvent('download');
      await page.locator('#export-calendar').click();
      const download = await downloadPromise;
      const ics = (await fs.readFile(await download.path(),'utf8')).replace(/\r\n /g,'');
      assert.match(ics,/12 周建档.*NT/);
      assert.match(ics,/糖耐量筛查/);
      assert.match(ics,/空腹参考：.*\n|空腹参考：/);
      assert.match(ics,/仅供参考，具体以产科医生\/医院安排为准。/);
      assert.doesNotMatch(ics,/ATTACH|\.jpg|\.private|user-materials|fba22bd/);
      assert.equal(download.suggestedFilename().includes('Beta'),beta);
      for (const width of [320,390,720,1280]) {
        await page.setViewportSize({width,height:844});
        await select('2027-07-05');
        await page.locator('.prenatal-details summary').click();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
      }
      await context.setOffline(true);
      await page.reload({waitUntil:'networkidle'});
      await select('2027-03-10');
      await page.locator('.prenatal-window>summary').click();
      assert.match(await page.locator('.prenatal-window').innerText(),/大排畸/);
      assert.ok(requests.every(url => !/\.private|prenatal-checkup-schedule|user-materials/.test(url)));
      assert.deepEqual(errors,[]);
      report.push({url,nodes:nodes.length,plans:'passed',ics:'passed',windowDetails:'passed',offline:'passed',widths:[320,390,720,1280],errors});
      await context.close();
    }
    console.log(JSON.stringify({status:'passed',report},null,2));
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exit(1);});
