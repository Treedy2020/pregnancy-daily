const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:4174/pregnancy-daily/';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Asia/Shanghai',acceptDownloads:true});
    const errors = [], report = [], pages = [];
    const click = (page, selector) => page.locator(selector).evaluate(node => node.click());
    const moving = (page, selector) => page.locator(selector).evaluate(node => node.getAnimations().length > 0);
    for (const beta of [false,true]) {
      const page = await context.newPage(); pages.push(page);
      let online = true;
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {if (online && message.type() === 'error') errors.push(message.text());});
      page.on('response', response => {if (online && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);});
      const url = base + (beta ? 'beta/' : '');
      assert.equal((await page.goto(url,{waitUntil:'networkidle'})).status(),200);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      const version = await page.evaluate(async () => (await fetch('./version.json', {cache:'no-store'})).json());
      assert.ok((await page.locator('script[type=module]').getAttribute('src')).endsWith(`?v=${version.build}`));
      assert.equal(await page.locator('.beta-badge').count(),beta ? 1 : 0);
      const currentLink = page.locator('.environment-links [aria-current=page]');
      assert.equal(await currentLink.innerText(),beta ? 'Beta' : '正式版');
      const otherLink = page.locator('.environment-links a:not([aria-current])');
      assert.equal(await otherLink.evaluate(node => node.href), beta ? base : base + 'beta/');

      await click(page,'#settings-toggle');
      assert.equal(await moving(page,'#settings-panel'),true);
      await click(page,'#settings-toggle');
      for (const [view, panel] of [['calendar','.side-column'],['plans','.next-section'],['records','.records-panel'],['today','.today-hero']]) {
        await click(page,`.mobile-nav [data-view=${view}]`);
        assert.equal(await moving(page,panel),true,view);
        assert.equal(await page.locator(`.mobile-nav [data-view=${view}]`).getAttribute('aria-pressed'),'true');
      }
      await page.evaluate(() => {
        for (let n = 0; n < 16; n++) document.querySelector(`.mobile-nav [data-view=${['today','calendar','plans','records'][n%4]}]`).click();
      });
      assert.equal(await page.locator('body').getAttribute('data-mobile-view'),'records');
      await click(page,'.mobile-nav [data-view=today]');
      const summary = page.locator('.meal-card > summary');
      await summary.focus(); await page.keyboard.press('Enter');
      assert.equal(await page.locator('.meal-card').getAttribute('open'),'');
      assert.equal(await moving(page,'.meal-content'),true);
      await page.locator('#meal-lunch').uncheck();
      await page.locator('#meal-period').selectOption('90');
      const download = page.waitForEvent('download'); await click(page,'#export-meals');
      assert.match((await download).suggestedFilename(),new RegExp(`90天${beta?'-Beta':''}\\.ics$`));
      // A close followed immediately by another click reverses without losing content.
      await page.evaluate(() => {const node = document.querySelector('.meal-summary');node.click();node.click();});
      await page.waitForTimeout(320);
      assert.equal(await page.locator('.meal-card').getAttribute('open'),'');
      await click(page,'.meal-summary');
      await page.waitForFunction(() => !document.querySelector('.meal-card').open);

      await click(page,'#insert-material');
      assert.equal(await page.locator('body').getAttribute('data-mobile-view'),'records');
      assert.equal(await page.locator('.add-material').getAttribute('open'),'');
      await page.locator('#material-type').fill('动效验证');
      await page.locator('#material-summary').fill('浏览器独立测试记录');
      await click(page,'#material-form button[type=submit]');
      await page.waitForFunction(() => document.querySelector('#material-status').textContent.includes('已保存'));
      assert.equal(await page.locator('#records-list .material-card').filter({hasText:'浏览器独立测试记录'}).count(),1);

      await click(page,'.mobile-nav [data-view=calendar]');
      await page.locator('#month-picker').fill('2027-01');
      await page.locator('#month-picker').dispatchEvent('change');
      await click(page,'[data-date="2027-01-25"]');
      assert.equal(await page.locator('#growth-visual').getAttribute('data-stage'),'middle');
      assert.equal(await page.locator('.growth-previous').count(),1);
      assert.equal(await page.locator('.growth-previous [id]').count(),0);
      assert.equal(await moving(page,'.growth-svg:not(.growth-previous)'),true);
      await page.waitForTimeout(360);
      assert.equal(await page.locator('.growth-previous').count(),0);
      await page.screenshot({path:`/tmp/pregnancy-motion-${beta?'beta':'prod'}.png`,fullPage:true});

      // Changing the system preference mid-animation cancels native and CSS motion.
      await click(page,'.mobile-nav [data-view=calendar]');
      await click(page,'[data-date="2027-01-26"]');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(() => document.documentElement.classList.contains('reduced-motion'));
      await page.waitForTimeout(40);
      assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length),0);
      assert.equal(await page.locator('.growth-previous').count(),0);
      for (const view of ['records','plans','calendar','today']) await click(page,`.mobile-nav [data-view=${view}]`);
      assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length),0);
      await page.reload({waitUntil:'networkidle'});
      assert.equal(await page.locator('html').getAttribute('class'),'reduced-motion');
      for (const width of [320,390,720,1280]) {
        await page.setViewportSize({width,height:844});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false,`${url} at ${width}`);
      }
      await page.setViewportSize({width:390,height:844});
      await page.emulateMedia({reducedMotion:'no-preference'});
      await click(page,'.mobile-nav [data-view=records]');
      assert.equal(await moving(page,'.records-panel'),true);
      report.push({url,pressAndNavigation:'passed',rapidSwitchAndReversal:'passed',keyboardDetails:'passed',materialSave:'passed',mealSettingsAndDownload:'passed',growthCrossfade:'passed',reducedMotion:'live cancellation, reload and restore passed',widths:[320,390,720,1280]});
      online = false;
    }
    await context.setOffline(true);
    for (const page of pages) {
      await page.reload({waitUntil:'networkidle'});
      await click(page,'.mobile-nav [data-view=records]');
      assert.equal(await moving(page,'.records-panel'),true);
      assert.equal(await page.locator('#records-list .material-card').filter({hasText:'浏览器独立测试记录'}).count(),1);
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({status:'passed',report,offline:'both motion modules and records available',errors},null,2));
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
