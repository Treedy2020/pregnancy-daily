const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.argv[2] || 'http://127.0.0.1:4174/pregnancy-daily/';
(async () => {
  const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined, headless:true, args:['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, timezoneId:'Asia/Shanghai', acceptDownloads:true });
    const errors = [];
    const pages = [];
    const report = [];
    for (const beta of [false, true]) {
      const page = await context.newPage(); pages.push(page);
      page.on('pageerror', error => errors.push(error.message));
      const url = base + (beta ? 'beta/' : '');
      const response = await page.goto(url, {waitUntil:'networkidle', timeout:30000});
      assert.equal(response.status(), 200);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      const expectedScope = new URL(url).href;
      const actual = await page.evaluate(async () => ({
        scope:(await navigator.serviceWorker.getRegistration(location.href)).scope,
        controller:navigator.serviceWorker.controller.scriptURL,
        caches:await caches.keys(),
        environment:document.documentElement.dataset.environment,
        overflow:document.documentElement.scrollWidth > document.documentElement.clientWidth,
        manifest:await (await fetch(document.querySelector('link[rel=manifest]').href)).json(),
        theme:document.querySelector('meta[name=theme-color]').content,
        statusBar:document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]').content,
        scheme:getComputedStyle(document.documentElement).colorScheme,
        backgrounds:[document.documentElement,document.body].map(node => getComputedStyle(node).backgroundColor),
        launchImages:document.querySelectorAll('link[rel=apple-touch-startup-image]').length
      }));
      assert.equal(actual.scope, expectedScope);
      assert.equal(actual.controller, expectedScope + 'sw.js');
      assert.equal(actual.environment, beta ? 'beta' : 'production');
      assert.equal(actual.overflow, false);
      assert.equal(actual.manifest.scope, new URL(url).pathname);
      assert.equal(actual.manifest.start_url, actual.manifest.scope);
      assert.equal(actual.manifest.id, actual.manifest.scope);
      assert.equal(actual.theme, '#fffaf3');
      assert.equal(actual.manifest.theme_color,actual.theme);
      assert.equal(actual.manifest.background_color,actual.theme);
      assert.equal(actual.statusBar,'default');
      assert.equal(actual.scheme,'light');
      assert.deepEqual(actual.backgrounds,['rgb(255, 250, 243)','rgb(255, 250, 243)']);
      assert.equal(actual.launchImages,22);
      assert.equal(/Beta/i.test(actual.manifest.name), beta);
      assert.equal(await page.locator('.beta-badge').count(), beta ? 1 : 0);
      if (!beta) {
        assert.doesNotMatch(await page.locator('.site-header').innerText(), /Beta/i);
        assert.doesNotMatch(await page.title(), /Beta/i);
      }
      const prefix = beta ? 'pregnancy-daily-beta-' : 'pregnancy-daily-prod-';
      assert.equal(actual.caches.filter(key => key.startsWith(prefix)).length, 1);
      const cachedPaths = await page.evaluate(async prefix => {
        const cache = await caches.open((await caches.keys()).find(key => key.startsWith(prefix)));
        return (await cache.keys()).map(request => new URL(request.url).pathname);
      }, prefix);
      for (const path of cachedPaths) {
        assert.ok(path.startsWith(actual.manifest.scope));
        if (!beta) assert.ok(!path.startsWith(actual.manifest.scope + 'beta/'));
      }
      // Important dates and all four mobile views remain usable.
      for (const view of ['calendar', 'plans', 'records', 'today']) {
        await page.locator(`.mobile-nav [data-view="${view}"]`).click();
        assert.equal(await page.locator('body').getAttribute('data-mobile-view'), view);
      }
      await page.locator('.mobile-nav [data-view="calendar"]').click();
      assert.equal(await page.locator('.wish-card').isVisible(),true);
      assert.match(await page.locator('#wish-priority').innerText(),/尽量足孕足月.*医生建议.*母婴安全/);
      assert.match(await page.locator('#wish-note').innerText(),/不为星座推迟或改变检查、治疗和分娩安排/);
      assert.match(await page.locator('#wish-range').innerText(),/2027 年 7 月 23 日–8 月 22 日/);
      await page.locator('#settings-toggle').click();
      await page.locator('#due-input').fill('2028-08-23');
      await page.locator('#due-form button[type=submit]').click();
      assert.match(await page.locator('#wish-range').innerText(),/2028 年/);
      assert.match(await page.locator('#wish-due-note').innerText(),/不在.*也没关系/);
      await page.locator('#settings-toggle').click();
      await page.locator('#reset-due').click();
      await page.locator('#settings-toggle').click();
      assert.match(await page.locator('#wish-due-note').innerText(),/只是估算.*不确定性/);
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await page.locator('.wish-lion .draw-line').evaluate(node => getComputedStyle(node).animationName),'none');
      assert.equal(await page.locator('.wish-lion .draw-line').evaluate(node => getComputedStyle(node).strokeDashoffset),'0px');
      await page.locator('#month-picker').fill('2026-11');
      await page.locator('#month-picker').dispatchEvent('change');
      assert.match(await page.locator('[data-date="2026-11-28"]').innerText(), /联系复查/);
      await page.locator('[data-date="2026-11-29"]').click();
      assert.match(await page.locator('#today-list').innerText(), /这一天没有重要节点/);
      await page.locator('.add-reminder summary').click();
      await page.locator('#custom-title').fill(beta ? 'Beta isolation test' : 'Production isolation test');
      await page.locator('#custom-form button[type=submit]').click();
      await page.locator('.mobile-nav [data-view="plans"]').click();
      const downloadPromise = page.waitForEvent('download');
      await page.locator('#export-calendar').click();
      const download = await downloadPromise;
      const ics = await fs.readFile(await download.path(), 'utf8');
      assert.doesNotMatch(ics,/狮子座|星座|小心愿/);
      assert.equal(/Beta/.test(download.suggestedFilename()), beta);
      assert.equal(/X-WR-CALNAME:孕期参考提醒 Beta/.test(ics), beta);
      await page.locator('.mobile-nav [data-view="today"]').click();
      await page.screenshot({path:`/tmp/pregnancy-isolation-${beta ? 'beta' : 'prod'}.png`,fullPage:true});
      if (!beta) {
        // First Beta asset request made by a prod-controlled document must bypass prod cache.
        await page.evaluate(async () => {
          const name = (await caches.keys()).find(key => key.startsWith('pregnancy-daily-prod-'));
          const cache = await caches.open(name);
          const target = new URL('beta/manifest.webmanifest', location.href).href;
          await cache.put(target, new Response('poisoned parent cache'));
          const manifest = await (await fetch(target)).json();
          if (!manifest.name.includes('Beta')) throw new Error('Parent intercepted Beta asset');
          await cache.delete(target);
        });
      }
      report.push({url, ...actual, cachedAssets:cachedPaths.length});
    }
    const storage = await pages[0].evaluate(() => ({prod:JSON.parse(localStorage.getItem('together-pregnancy-v1')),beta:JSON.parse(localStorage.getItem('together-pregnancy-beta-v1'))}));
    assert.equal(storage.prod.custom[0].title, 'Production isolation test');
    assert.equal(storage.beta.custom[0].title, 'Beta isolation test');
    await context.setOffline(true);
    for (let i=0; i<pages.length; i++) {
      await pages[i].reload({waitUntil:'networkidle'});
      assert.equal(await pages[i].locator('.beta-badge').count(), i);
      await pages[i].locator('.mobile-nav [data-view="calendar"]').click();
      assert.equal(await pages[i].locator('.wish-card').isVisible(),true);
      assert.match(await pages[i].locator('#wish-priority').innerText(),/足月优先/);
      await pages[i].locator('#month-picker').fill('2026-11');
      await pages[i].locator('#month-picker').dispatchEvent('change');
      await pages[i].locator('[data-date="2026-11-29"]').click();
      assert.match(await pages[i].locator('#today-list').innerText(), i ? /Beta isolation test/ : /Production isolation test/);
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({status:'passed',report,offline:'both passed',storage:'isolated',parentBetaBypass:'passed',consoleErrors:errors},null,2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
