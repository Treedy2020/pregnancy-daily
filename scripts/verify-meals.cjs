const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.argv[2] || 'http://127.0.0.1:4174/pregnancy-daily/';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai',acceptDownloads:true});
    const pages = [], errors = [];
    for (const beta of [false,true]) {
      const page = await context.newPage(); pages.push(page);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + (beta ? 'beta/' : ''),{waitUntil:'networkidle'});
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      assert.equal(await page.locator('.meal-card').getAttribute('open'), null);
      await page.locator('.meal-summary').click();
      assert.equal(await page.locator('#meal-enabled').isChecked(),false);
      assert.equal(await page.getByRole('button',{name:'发送测试通知',exact:true}).isVisible(),true);
      assert.match(await page.locator('.meal-times').innerText(),/09:00[\s\S]*12:00[\s\S]*18:00/);
      assert.match(await page.locator('.meal-limit').innerText(),/不能保证定时通知/);
      const downloadPromise = page.waitForEvent('download');
      await page.locator('#export-meals').click();
      const download = await downloadPromise;
      assert.equal(/Beta/.test(download.suggestedFilename()),beta);
      const ics = (await fs.readFile(await download.path(),'utf8')).replace(/\r\n /g,'');
      assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length,3);
      assert.equal((ics.match(/RRULE:FREQ=DAILY;COUNT=180/g) || []).length,3);
      assert.match(ics,new RegExp(`UID:${beta ? 'beta' : 'prod'}-`));
      // Remove API: browsers that lack notifications must still support ICS.
      await page.evaluate(() => Object.defineProperty(window,'Notification',{value:undefined,configurable:true}));
      await page.locator('#meal-enabled').check();
      assert.match(await page.locator('#meal-permission-status').innerText(),/不支持网页通知/);
      await page.locator('#test-notification').click();
      assert.match(await page.locator('#meal-status').innerText(),/当前环境不支持.*主屏幕.*系统日历/);
      assert.equal(await page.locator('#test-notification').isEnabled(),true);
      await page.locator('#meal-lunch').uncheck();
      await page.locator('#meal-period').selectOption('90');
      for (const width of [320,360,720,1280]) {
        await page.setViewportSize({width,height:844});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
      }
      await page.setViewportSize({width:390,height:844});
      await page.screenshot({path:`/tmp/pregnancy-meals-${beta ? 'beta' : 'prod'}.png`,fullPage:true});
    }
    // Different persisted preferences do not modify existing medical records.
    await pages[0].locator('#meal-dinner').uncheck();
    await context.setOffline(true);
    for (let i=0;i<2;i++) {
      await pages[i].reload({waitUntil:'networkidle'});
      await pages[i].locator('.meal-summary').click();
      assert.equal(await pages[i].locator('#meal-enabled').isChecked(),true);
      assert.equal(await pages[i].locator('#meal-lunch').isChecked(),false);
      assert.equal(await pages[i].locator('#meal-dinner').isChecked(),Boolean(i));
      assert.equal(await pages[i].locator('#meal-period').inputValue(),'90');
      const downloadPromise = pages[i].waitForEvent('download');
      await pages[i].locator('#export-meals').click();
      const ics = await fs.readFile(await (await downloadPromise).path(),'utf8');
      assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length,i ? 2 : 1);
      assert.match(ics,/COUNT=90/);
      await pages[i].locator('.mobile-nav [data-view=records]').click();
      assert.equal(await pages[i].locator('#records-list .material-card').count(),3);
    }
    await context.setOffline(false);
    // Real DOM + registrations, mocked OS delivery: cover user gestures and all outcomes.
    for (const beta of [false,true]) {
      const manual = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
      await manual.addInitScript(() => {
        window.testCalls = []; window.permissionRequests = 0;
        window.testOutcome = 'granted'; window.workerFails = false; window.constructorFails = false;
        Object.defineProperty(window,'Notification',{configurable:true,value:class {
          static permission = 'default';
          static async requestPermission() {
            window.permissionRequests++;
            window.requestWasGesture = navigator.userActivation.isActive;
            if (window.testOutcome === 'error') throw Error('request unavailable');
            this.permission = window.testOutcome; return this.permission;
          }
          constructor(title,options) {
            if (window.constructorFails) throw Error('constructor unavailable');
            window.testCalls.push({route:'constructor',title,options});
          }
        }});
        ServiceWorkerRegistration.prototype.showNotification = async function(title,options) {
          if (window.workerFails) throw Error('worker unavailable');
          window.testCalls.push({route:'worker',scope:this.scope,title,options});
        };
      });
      const testPage = await manual.newPage();
      testPage.on('pageerror',error => errors.push(error.message));
      const url = base + (beta ? 'beta/' : '');
      await testPage.goto(url,{waitUntil:'networkidle'});
      await testPage.evaluate(() => navigator.serviceWorker.ready);
      await testPage.locator('.meal-summary').click();
      assert.match(await testPage.locator('#meal-permission-status').innerText(),/未询问/);
      const before = await testPage.evaluate(() => JSON.stringify(localStorage));
      const send = async () => {
        await testPage.locator('#test-notification').click();
        await testPage.waitForFunction(() => !document.querySelector('#test-notification').disabled);
        assert.equal(await testPage.locator('#test-notification').innerText(),'发送测试通知');
      };
      await send();
      assert.match(await testPage.locator('#meal-permission-status').innerText(),/已允许/);
      assert.match(await testPage.locator('#meal-status').innerText(),/已提交测试通知.*不代表关闭应用/);
      const delivered = await testPage.evaluate(() => ({calls:testCalls,requests:permissionRequests,gesture:requestWasGesture}));
      assert.equal(delivered.requests,1); assert.equal(delivered.gesture,true);
      assert.equal(delivered.calls.length,1); assert.equal(delivered.calls[0].route,'worker');
      assert.equal(delivered.calls[0].scope,new URL(url).href);
      assert.equal(delivered.calls[0].options.body,'孕期日历提醒测试：如果你看到这条，饭点提醒可以显示。');
      assert.match(delivered.calls[0].options.tag,new RegExp(`${beta ? 'beta' : 'prod'}-meals-v1-test`));
      await send(); assert.equal(await testPage.evaluate(() => permissionRequests),1);
      assert.equal(await testPage.evaluate(() => testCalls.length),2);
      assert.equal(await testPage.locator('#meal-enabled').isChecked(),false);
      assert.equal(await testPage.evaluate(() => JSON.stringify(localStorage)),before);
      assert.equal(await testPage.locator('#test-notification').evaluate(node => getComputedStyle(node).transitionDuration),'0s');
      await testPage.evaluate(() => {workerFails=true;}); await send();
      assert.equal(await testPage.evaluate(() => testCalls.at(-1).route),'constructor');
      await testPage.evaluate(() => {constructorFails=true;}); await send();
      assert.match(await testPage.locator('#meal-status').innerText(),/权限已允许.*未能发出.*主屏幕.*系统通知设置.*系统日历/);
      await testPage.evaluate(() => {Notification.permission='denied';}); await send();
      assert.match(await testPage.locator('#meal-permission-status').innerText(),/已拒绝/);
      assert.match(await testPage.locator('#meal-status').innerText(),/系统设置/);
      assert.equal(await testPage.evaluate(() => permissionRequests),1);
      await testPage.evaluate(() => {Notification.permission='default';testOutcome='default';}); await send();
      assert.match(await testPage.locator('#meal-status').innerText(),/没有允许通知.*再次点击/);
      await testPage.evaluate(() => {testOutcome='error';}); await send();
      assert.match(await testPage.locator('#meal-status').innerText(),/无法申请.*主屏幕/);
      if (beta) {
        await testPage.evaluate(() => {
          Notification.permission='granted'; constructorFails=false;
          // A parent registration must never deliver a Beta test notification.
          navigator.serviceWorker.getRegistration = async () => ({
            scope:new URL('../',location.href).href,active:{},
            showNotification:async () => {testCalls.push({route:'wrong-environment'});}
          });
        });
        await send();
        assert.equal(await testPage.evaluate(() => testCalls.at(-1).route),'constructor');
        assert.equal(await testPage.evaluate(() => testCalls.some(call => call.route === 'wrong-environment')),false);
      }
      await testPage.evaluate(() => Object.defineProperty(window,'Notification',{configurable:true,value:undefined})); await send();
      assert.match(await testPage.locator('#meal-permission-status').innerText(),/当前环境不支持/);
      const downloadPromise = testPage.waitForEvent('download');
      await testPage.locator('#export-meals').click();
      const ics = await fs.readFile(await (await downloadPromise).path(),'utf8');
      assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length,3);
      assert.equal((ics.match(/TRIGGER:PT0M/g) || []).length,3);
      assert.match(ics,/COUNT=180/);
      await manual.close();
    }
    // Clock + notification mock checks actual timer behavior without real OS notifications.
    const timed = await browser.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Shanghai'});
    await timed.addInitScript(() => {
      window.mealNotifications = [];
      Object.defineProperty(window,'Notification',{configurable:true,value:class {
        static permission = 'granted';
        static requestPermission = async () => 'granted';
        constructor(title,options) {window.mealNotifications.push({title,options});}
      }});
      Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{register:async () => {},getRegistration:async () => undefined}});
    });
    const page = await timed.newPage();
    await page.clock.install({time:new Date('2026-11-28T08:59:50+08:00')});
    await page.goto(base,{waitUntil:'networkidle'});
    await page.locator('.meal-summary').click();
    await page.locator('#meal-enabled').check();
    await page.clock.fastForward(20000);
    assert.equal(await page.evaluate(() => mealNotifications.length),1);
    assert.match(await page.evaluate(() => mealNotifications[0].title),/早餐/);
    await page.clock.fastForward(15000);
    assert.equal(await page.evaluate(() => mealNotifications.length),1);
    for (const [hour,label] of [[12,'午餐'],[18,'晚餐']]) {
      await page.clock.setSystemTime(new Date(`2026-11-28T${hour}:00:00+08:00`));
      await page.clock.fastForward(15000);
      assert.match(await page.evaluate(() => mealNotifications.at(-1).title),new RegExp(label));
    }
    assert.equal(await page.evaluate(() => mealNotifications.length),3);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({status:'passed',base,meals:['09:00','12:00','18:00'],notification:'manual button, permission states, gesture, worker, constructor fallback, failure guidance, reduced motion; foreground timer / deduplication',calendar:'finite recurrence, alarms, unsupported fallback, selected meals, offline download',isolation:'settings and records preserved',widths:[320,360,720,1280],errors},null,2));
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exit(1);});
