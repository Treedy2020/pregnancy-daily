const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname, '..');

// Local fixture serves an actual previous release, then publishes the new one.
// Live mode validates deployed metadata, scope/cache isolation and update UI.
(async () => {
  let server;
  const released = new Set();
  let base = process.argv[2];
  if (!base) {
    server = http.createServer(async (request, response) => {
      try {
        const url = new URL(request.url,'http://localhost');
        const relative = decodeURIComponent(url.pathname).replace(/^\/pregnancy-daily\//,'') || 'index.html';
        const file = relative.endsWith('/') ? relative + 'index.html' : relative;
        const target = path.resolve(root,file);
        if (!target.startsWith(root + '/')) throw new Error('outside scope');
        let body = await fs.readFile(target);
        const environment = file.startsWith('beta/') ? 'beta' : 'production';
        const metadata = JSON.parse(await fs.readFile(path.join(root,environment === 'beta' ? 'beta/version.json' : 'version.json'),'utf8'));
        if (!released.has(environment) && /\.(js|html|css|json)$/.test(file)) body = Buffer.from(body.toString().replaceAll(metadata.build,metadata.build + '-previous'));
        const extension = path.extname(file);
        response.writeHead(200,{'Content-Type':({'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'})[extension] || 'application/octet-stream','Cache-Control':'no-store'});
        response.end(body);
      } catch { response.writeHead(404); response.end('Not found'); }
    });
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    base = `http://127.0.0.1:${server.address().port}/pregnancy-daily/`;
  }
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [], report = [], pages = [];
    for (const beta of [false,true]) {
      const environment = beta ? 'beta' : 'production';
      const page = await context.newPage(); pages.push(page);
      page.on('pageerror',error => errors.push(error.message));
      const url = base + (beta ? 'beta/' : '');
      assert.equal((await page.goto(url,{waitUntil:'networkidle'})).status(),200);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      const deployed = await page.evaluate(async () => (await fetch('./version.json',{cache:'no-store'})).json());
      assert.equal(deployed.environment,environment);
      assert.match(deployed.commit,/^[a-f0-9]{40}$/);
      assert.ok(await page.locator('#app-version').innerText().then(text => text.includes(deployed.build)));
      assert.match(await page.locator('.update-help').textContent(),/iOS PWA 可能延迟后台更新.*不能保证后台静默即时更新/s);
      assert.match(await page.locator('.update-help').textContent(),/不要清理站点数据/);
      assert.equal(/Beta/.test(await page.locator('.update-panel').innerText()),beta);
      await page.locator('#check-update').click();
      await page.waitForFunction(() => document.querySelector('#update-status').textContent.includes('最新版本'));
      assert.equal(await page.locator('#update-banner').isVisible(),false);
      if (server) {
        // Preserve a real saved due date, meal preferences, private record and image.
        await page.locator('#settings-toggle').click();
        await page.locator('#due-input').fill('2027-08-01');
        await page.locator('#due-form button[type=submit]').click();
        await page.locator('.meal-card > summary').click();
        await page.locator('#meal-period').selectOption('90');
        await page.locator('.mobile-nav [data-view=records]').click();
        await page.locator('.add-material summary').click();
        await page.locator('#material-summary').fill('升级前的本机记录');
        await page.locator('#material-file').setInputFiles(path.join(root,'icons/icon-192.png'));
        await page.locator('#material-form button[type=submit]').click();
        await page.waitForFunction(() => document.querySelector('#material-status').textContent.includes('已保存'));
        const id = await page.locator('#records-list .material-card').first().getAttribute('data-record-id');
        const attachment = () => page.evaluate(async ({environment,id}) => {
          const version = await (await fetch('./version.json',{cache:'no-store'})).json();
          const {attachmentStore} = await import(`./records.js?v=${version.build}`);
          const blob = await attachmentStore(environment).get(id);
          return [...new Uint8Array(await blob.arrayBuffer())];
        },{environment,id});
        const originalAttachment = await attachment();
        await page.locator('#material-summary').fill('正在填写，升级不能丢失');
        released.add(environment);
        // Automatic foreground/online discovery, with no click on "检查更新".
        await page.evaluate(() => window.dispatchEvent(new Event('online')));
        await page.waitForFunction(() => !document.querySelector('#update-banner').hidden);
        await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration(location.href)).waiting);
        let navigations = 0;
        page.on('framenavigated',frame => {if (frame === page.mainFrame()) navigations++;});
        await page.locator('#apply-update').click();
        assert.match(await page.locator('#update-status').innerText(),/先保存/);
        assert.equal(await page.locator('#material-summary').inputValue(),'正在填写，升级不能丢失');
        assert.equal(navigations,0);
        // A failed save still protects the draft.
        await page.evaluate(() => {window.savedSetItem=Storage.prototype.setItem;Storage.prototype.setItem=() => {throw new Error('full');};});
        await page.locator('#material-form button[type=submit]').click();
        await page.waitForFunction(() => document.querySelector('#material-status').textContent.includes('未能保存'));
        await page.locator('#apply-update').click(); assert.equal(navigations,0);
        await page.evaluate(() => {Storage.prototype.setItem=window.savedSetItem;});
        await page.locator('#material-form button[type=submit]').click();
        await page.waitForFunction(() => document.querySelector('#material-status').textContent.includes('已保存'));
        const sibling = await context.newPage();
        sibling.on('pageerror', error => errors.push(error.message));
        await sibling.goto(url, {waitUntil:'networkidle'});
        await sibling.locator('.mobile-nav [data-view=records]').click();
        await sibling.locator('.add-material > summary').click();
        await sibling.locator('#material-summary').fill('另一个窗口的未保存内容');
        let siblingNavigations = 0;
        sibling.on('framenavigated', frame => { if (frame === sibling.mainFrame()) siblingNavigations++; });
        const originalStorage = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
        const otherPrefix = beta ? 'prod' : 'beta';
        await page.evaluate(async otherPrefix => {
          await caches.open('unrelated-update-test');
          await caches.open(`pregnancy-daily-${otherPrefix}-preserve-test`);
        },otherPrefix);
        await Promise.all([page.waitForNavigation({waitUntil:'networkidle'}),page.locator('#apply-update').click()]);
        assert.equal(navigations,1);
        assert.equal(siblingNavigations,0);
        assert.equal(await sibling.locator('#material-summary').inputValue(),'另一个窗口的未保存内容');
        assert.equal(await sibling.locator('#update-banner').isVisible(),true);
        await sibling.close();
        assert.ok((await page.locator('#app-version').innerText()).includes(deployed.build.replace('-previous','')));
        assert.deepEqual(await page.evaluate(() => Object.fromEntries(Object.entries(localStorage))),originalStorage);
        assert.deepEqual(await attachment(),originalAttachment);
        const cachesNow = await page.evaluate(() => caches.keys());
        assert.ok(cachesNow.includes('unrelated-update-test'));
        assert.ok(cachesNow.includes(`pregnancy-daily-${otherPrefix}-preserve-test`));
        assert.ok(!cachesNow.some(key => key.startsWith(`pregnancy-daily-${beta?'beta':'prod'}-`) && key.endsWith('-previous')));
        assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration(location.href)).waiting),false);
        await page.locator('#check-update').click();
        await page.waitForFunction(() => document.querySelector('#update-status').textContent.includes('最新版本'));
        await context.setOffline(true);
        await page.reload({waitUntil:'networkidle'});
        assert.deepEqual(await page.evaluate(() => Object.fromEntries(Object.entries(localStorage))),originalStorage);
        await page.locator('.mobile-nav [data-view=records]').click();
        assert.match(await page.locator('#records-list').innerText(),/升级前的本机记录/);
        await page.locator('#check-update').click();
        await page.waitForFunction(() => document.querySelector('#update-status').textContent.includes('联网后再试'));
        await context.setOffline(false);
      }
      const current = await page.evaluate(async () => {
        const version = await (await fetch('./version.json',{cache:'no-store'})).json();
        const registration = await navigator.serviceWorker.getRegistration(location.href);
        return {version,scope:registration.scope,controller:navigator.serviceWorker.controller.scriptURL,caches:await caches.keys()};
      });
      assert.equal(current.scope,url);
      assert.equal(current.controller,url+'sw.js');
      assert.ok(current.caches.includes(`pregnancy-daily-${beta?'beta':'prod'}-${current.version.build}`));
      report.push({url,...current});
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({status:'passed',mode:server?'real two-release upgrade':'live deployment',draftProtection:server?'passed':'unit/local covered',localStorageAndAttachments:server?'byte-for-byte preserved':'local upgrade covered',report},null,2));
  } finally { await browser.close(); if (server) await new Promise(resolve => server.close(resolve)); }
})().catch(error => {console.error(error);process.exit(1);});
