// Export our existing SVG artwork; no generated artwork or app runtime dependency.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const devices = [[320,568,2],[375,667,2],[414,736,3],[375,812,3],[390,844,3],[393,852,3],[402,874,3],[414,896,2],[428,926,3],[430,932,3],[440,956,3]];
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox']});
  try {
    for (const beta of [false,true]) {
      const dir = path.join(root, beta ? 'beta' : '');
      const svg = await fs.readFile(path.join(dir, 'icons/app.svg'), 'utf8');
      const page = await browser.newPage();
      for (const [name,size] of [['icon-192',192],['icon-512',512],['icon-maskable-512',512],['apple-touch-icon',180]]) {
        await page.setViewportSize({width:size,height:size});
        await page.setContent(`<style>html,body{margin:0;background:#fffaf3}svg{width:100vw;height:100vh;display:block}</style>${svg}`);
        await page.screenshot({path:path.join(dir,`icons/${name}.png`)});
      }
      await fs.mkdir(path.join(dir,'icons/launch'), {recursive:true});
      const links = [];
      const resources = [];
      for (const [width,height,scale] of devices) {
        for (const landscape of [false,true]) {
          const w = (landscape ? height : width) * scale;
          const h = (landscape ? width : height) * scale;
          const name = `${w}x${h}.png`;
          await page.setViewportSize({width:w,height:h});
          await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;background:#fffaf3}body{display:grid;place-items:center}svg{width:${112*scale}px;height:${112*scale}px}</style>${svg}`);
          await page.screenshot({path:path.join(dir,`icons/launch/${name}`)});
          links.push(`    <link rel="apple-touch-startup-image" href="./icons/launch/${name}" media="screen and (device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: ${landscape ? 'landscape' : 'portrait'})">`);
          resources.push(`  './icons/launch/${name}'`);
        }
      }
      let html = await fs.readFile(path.join(dir,'index.html'),'utf8');
      html = html.replace(/^    <link rel="apple-touch-startup-image".*\n/gm,'');
      html = html.replace('    <style>',`${links.join('\n')}\n    <style>`);
      await fs.writeFile(path.join(dir,'index.html'),html);
      let sw = await fs.readFile(path.join(dir,'sw.js'),'utf8');
      sw = sw.replace(/^  '\.\/icons\/launch\/.*\n/gm,'');
      sw = sw.replace("  './icons/app.svg',", `${resources.join(',\n')},\n  './icons/app.svg',`);
      await fs.writeFile(path.join(dir,'sw.js'),sw);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
