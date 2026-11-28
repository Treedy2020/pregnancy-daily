const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:4174/pregnancy-daily/';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
  try {
    const context = await browser.newContext({colorScheme:'dark',reducedMotion:'reduce',serviceWorkers:'block'});
    const report = [];
    for (const beta of [false,true]) {
      const page = await context.newPage();
      const url = base + (beta ? 'beta/' : '');
      // The first frame must have a paper background before external CSS or JS arrives.
      await page.route('**/styles.css*',route => route.abort());
      await page.route('**/app.js*',route => route.abort());
      await page.goto(url,{waitUntil:'networkidle'});
      assert.deepEqual(await page.evaluate(() => [document.documentElement,document.body].map(n => getComputedStyle(n).backgroundColor)),['rgb(255, 250, 243)','rgb(255, 250, 243)']);
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme),'light');
      const images = await page.evaluate(async () => {
        const links = [...document.querySelectorAll('link[rel=apple-touch-startup-image]')];
        const icon = document.querySelector('link[rel=apple-touch-icon]');
        return Promise.all([...links,icon].map(async link => {
          const image = new Image(); image.src=link.href; await image.decode();
          const canvas=document.createElement('canvas'); canvas.width=image.naturalWidth; canvas.height=image.naturalHeight;
          const ctx=canvas.getContext('2d'); ctx.drawImage(image,0,0);
          const pixel=(x,y) => Array.from(ctx.getImageData(x,y,1,1).data);
          return {path:new URL(image.src).pathname, corners:[pixel(0,0),pixel(canvas.width-1,canvas.height-1)]};
        }));
      });
      for (const image of images) assert.deepEqual(image.corners,[[255,250,243,255],[255,250,243,255]],image.path);
      await page.unrouteAll();
      await page.reload({waitUntil:'networkidle'});
      for (const width of [320,360,720,1280]) {
        await page.setViewportSize({width,height:900});
        if (width <= 720) await page.locator('.mobile-nav [data-view=calendar]').click();
        assert.equal(await page.locator('.wish-card').isVisible(),true);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false,`${url} at ${width}`);
        assert.equal(await page.locator('.wish-lion .draw-line').evaluate(n => getComputedStyle(n).animationName),'none');
        if (width === 360) await page.screenshot({path:`/tmp/pregnancy-wish-calendar-${beta?'beta':'prod'}.png`,fullPage:true});
      }
      report.push({url,warmOpaqueImages:images.length,firstFrame:'warm with CSS/JS blocked',darkPreference:'light',widths:[320,360,720,1280]});
      await page.close();
    }
    console.log(JSON.stringify({status:'passed',report},null,2));
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
