const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:4174/pregnancy-daily/';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai'});
    const errors = [], report = [], pages = [];
    const select = async (page,date) => {
      await page.locator('.mobile-nav [data-view=calendar]').click();
      await page.locator('#month-picker').fill(date.slice(0,7));
      await page.locator('#month-picker').dispatchEvent('change');
      await page.locator(`[data-date="${date}"]`).click();
    };
    for (const beta of [false,true]) {
      const page = await context.newPage(); pages.push(page);
      page.on('pageerror',error => errors.push(error.message));
      const url = base + (beta ? 'beta/' : '');
      await page.goto(url,{waitUntil:'networkidle'});
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      assert.match(await page.locator('#hero-date').innerText(),/^今天/);
      assert.equal(await page.locator('#growth-visual').isVisible(),true);
      assert.equal(await page.locator('.beta-badge').count(),beta ? 1 : 0);
      assert.equal(await page.locator('.meal-card').getAttribute('open'),null);
      const heroText = await page.locator('.today-hero').innerText();
      assert.ok(heroText.length < 240,`compact home: ${heroText.length} characters`);
      assert.doesNotMatch(heroText,/早孕 40 天.*暂估|把重要的事记下来|O-RADS|HCG/);
      assert.equal(await page.locator('.growth-breathe').evaluate(n => getComputedStyle(n).animationName),'growth-breathe');
      const phases = [];
      for (const [date,stage] of [['2026-10-18','before'],['2026-10-19','beginning'],['2026-11-16','early'],['2027-01-25','middle'],['2027-05-03','late'],['2027-07-05','term'],['2027-07-26','due'],['2027-08-02','due']]) {
        await select(page,date);
        assert.equal(await page.locator('#growth-visual').getAttribute('data-stage'),stage,date);
        const seed = ['before','beginning','early'].includes(stage);
        assert.equal(await page.locator('#growth-seed').isVisible(),seed,date);
        assert.equal(await page.locator('#growth-baby').isVisible(),!seed,date);
        phases.push({date,stage,path:await page.locator('#growth-belly').getAttribute('d'),caption:await page.locator('#growth-caption').innerText()});
      }
      assert.equal(new Set(phases.map(p => p.path)).size,6); // Due and overdue art intentionally stops growing.
      await select(page,'2026-11-28');
      assert.match(await page.locator('#today-focus').innerText(),/联系产科/);
      await page.locator('#today-list [data-done-id=early-review]').click();
      assert.match(await page.locator('#today-focus').innerText(),/提醒已完成/);
      await page.locator('#today-list [data-done-id=early-review]').click();
      await page.locator('#settings-toggle').click();
      await page.locator('#due-input').fill('2027-08-23');
      await page.locator('#due-form button[type=submit]').click();
      assert.equal(await page.locator('#growth-visual').getAttribute('data-stage'),'beginning');
      await page.locator('#settings-toggle').click();
      await page.locator('#reset-due').click();
      await page.locator('#settings-toggle').click();
      assert.equal(await page.locator('#growth-visual').getAttribute('data-stage'),'early');
      await page.locator('.mobile-nav [data-view=today]').click();
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(() => [...document.querySelectorAll('.growth-svg *')].every(node => getComputedStyle(node).animationName === 'none'));
      assert.equal(await page.locator('.growth-svg *').evaluateAll(nodes => nodes.filter(n => getComputedStyle(n).animationName !== 'none').length),0);
      assert.equal(await page.locator('.growth-draw').first().evaluate(n => getComputedStyle(n).strokeDashoffset),'0px');
      for (const width of [320,360,390,720,1280]) {
        await page.setViewportSize({width,height:width === 320 ? 568 : 844});
        assert.equal(await page.locator('#growth-visual').isVisible(),true);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false,`${url} at ${width}`);
        if (width <= 390) {
          const focus = await page.locator('.today-focus').boundingBox();
          assert.ok(focus.y + focus.height < (width === 320 ? 568 : 844),`attention appears in first screen at ${width}`);
        }
        if (width === 390 || width === 1280) await page.screenshot({path:`/tmp/pregnancy-home-${beta?'beta':'prod'}-${width}.png`,fullPage:true});
      }
      await page.setViewportSize({width:390,height:844});
      await page.reload({waitUntil:'networkidle'});
      assert.equal(await page.locator('.growth-breathe').evaluate(n => getComputedStyle(n).animationName),'none');
      for (const view of ['calendar','plans','records','today']) {
        await page.locator(`.mobile-nav [data-view=${view}]`).click();
        assert.equal(await page.locator('body').getAttribute('data-mobile-view'),view);
      }
      report.push({url,heroCharacters:heroText.length,phases:phases.map(({date,stage}) => ({date,stage})),widths:[320,360,390,720,1280],reducedMotion:'static on change and reload'});
    }
    await context.setOffline(true);
    for (const page of pages) {
      await page.reload({waitUntil:'networkidle'});
      assert.equal(await page.locator('#growth-visual').isVisible(),true);
      await select(page,'2027-01-25');
      assert.equal(await page.locator('#growth-visual').getAttribute('data-stage'),'middle');
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({status:'passed',report,offline:'both growth modules work',errors},null,2));
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
