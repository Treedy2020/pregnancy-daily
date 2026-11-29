import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');

test('warm iOS launch configuration matches page and manifest in both environments', async () => {
  for (const dir of ['', 'beta/']) {
    const manifest = JSON.parse(await read(`${dir}manifest.webmanifest`));
    assert.equal(manifest.theme_color, '#fffaf3');
    assert.equal(manifest.background_color, manifest.theme_color);
    const html = await read(`${dir}index.html`);
    assert.match(html, /name="theme-color" content="#fffaf3"/);
    assert.match(html, /name="color-scheme" content="light"/);
    assert.match(html, /name="apple-mobile-web-app-status-bar-style" content="default"/);
    assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
    assert.match(html, /viewport-fit=cover/);
    assert.match(html, /<style>html\{color-scheme:light;background:#fffaf3\}body\{[^}]*background:#fffaf3/);
    const links = [...html.matchAll(/rel="apple-touch-startup-image" href="\.\/(icons\/launch\/(\d+)x(\d+)\.png)" media="([^"]+)"/g)];
    assert.equal(links.length, 22);
    for (const [,file,w,h,media] of links) {
      const png = await readFile(new URL(`${dir}${file}`,root));
      assert.equal(png.readUInt32BE(16),Number(w));
      assert.equal(png.readUInt32BE(20),Number(h));
      const [,dw,dh,scale,orientation] = media.match(/device-width: (\d+)px.*device-height: (\d+)px.*pixel-ratio: (\d+).*orientation: (\w+)/);
      assert.equal(Number(w),Number(orientation === 'portrait' ? dw : dh)*Number(scale));
      assert.equal(Number(h),Number(orientation === 'portrait' ? dh : dw)*Number(scale));
      assert.ok((await read(`${dir}sw.js`)).includes(`'./${file}'`));
    }
  }
});

async function worker(environment) {
  const beta = environment === 'beta';
  const scope = `https://treedy2020.github.io/pregnancy-daily/${beta ? 'beta/' : ''}`;
  const handlers = {};
  const deleted = [];
  const opened = [];
  const focused = [];
  const clients = [];
  const keys = ['pregnancy-daily-prod-old', 'pregnancy-daily-beta-old', 'unrelated-cache'];
  vm.runInNewContext(await read(`${beta ? 'beta/' : ''}sw.js`), {
    URL, Response, fetch: async () => new Response('online'),
    self: { registration: { scope }, addEventListener: (type, fn) => { handlers[type] = fn; }, clients: { claim: async () => {}, matchAll:async () => clients, openWindow:async url => opened.push(url) } },
    caches: { keys: async () => keys, delete: async key => { deleted.push(key); }, open: async () => ({ match: async () => undefined }) }
  });
  return { handlers, deleted, scope, opened, focused, clients };
}

test('notification clicks focus or open only the worker environment', async () => {
  for (const environment of ['prod','beta']) {
    const {handlers,scope,opened,focused,clients} = await worker(environment);
    let completion, closed = 0;
    const click = () => handlers.notificationclick({notification:{close:() => closed++,data:{url:'https://other.example/'}},waitUntil:promise => {completion=promise;}});
    clients.push({url:environment === 'prod' ? `${scope}beta/` : scope.replace('beta/',''),focus:async () => assert.fail('focused other environment')});
    click(); await completion; assert.deepEqual(opened,[scope]);
    clients.push({url:`${scope}?view=today`,focus:async () => focused.push(scope)});
    click(); await completion; assert.deepEqual(focused,[scope]); assert.equal(closed,2);
  }
});

test('both manifests resolve to their own installation and icon paths', async () => {
  for (const beta of [false, true]) {
    const directory = beta ? 'beta/' : '';
    const scope = `/pregnancy-daily/${directory}`;
    const manifest = JSON.parse(await read(`${directory}manifest.webmanifest`));
    for (const property of ['id', 'scope', 'start_url']) assert.equal(manifest[property], scope);
    assert.equal(/beta/i.test(manifest.name), beta);
    assert.equal(/beta/i.test(manifest.short_name), beta);
    const html = await read(`${directory}index.html`);
    assert.match(html, new RegExp(`data-environment="${beta ? 'beta' : 'production'}"`));
    assert.equal(/class="beta-badge"/.test(html), beta);
    assert.equal(/<title>[^<]*Beta/.test(html), beta);
    assert.equal(/name="apple-mobile-web-app-title" content="[^"]*Beta/.test(html), beta);
    assert.match(html, /href="\.\/manifest.webmanifest"/);
    assert.match(await read(`${directory}updates.js`), /register\('\.\/sw.js', \{ scope:'\.\/'/);
    for (const icon of manifest.icons) {
      const resolved = new URL(icon.src, `https://treedy2020.github.io${scope}manifest.webmanifest`);
      assert.ok(resolved.pathname.startsWith(`${scope}icons/`));
      const png = await readFile(new URL(`${directory}${icon.src}`, root));
      assert.equal(png.subarray(1, 4).toString(), 'PNG');
      const [width, height] = icon.sizes.split('x').map(Number);
      assert.equal(png.readUInt32BE(16), width);
      assert.equal(png.readUInt32BE(20), height);
    }
    assert.equal(/BETA/.test(await read(`${directory}icons/app.svg`)), beta);
  }
});

test('worker activation deletes only obsolete caches from its own environment', async () => {
  for (const environment of ['prod', 'beta']) {
    const { handlers, deleted } = await worker(environment);
    let completion;
    handlers.activate({ waitUntil: promise => { completion = promise; } });
    await completion;
    assert.deepEqual(deleted, [`pregnancy-daily-${environment}-old`]);
  }
});

test('workers ignore the other environment even before Beta controls its first page', async () => {
  for (const environment of ['prod', 'beta']) {
    const { handlers, scope } = await worker(environment);
    const own = new URL('app.js', scope).href;
    const ignored = environment === 'prod'
      ? ['https://treedy2020.github.io/pregnancy-daily/beta', 'https://treedy2020.github.io/pregnancy-daily/beta/', 'https://treedy2020.github.io/pregnancy-daily/beta/app.js?v=test']
      : ['https://treedy2020.github.io/pregnancy-daily/', 'https://treedy2020.github.io/pregnancy-daily/app.js'];
    for (const url of [...ignored, 'https://other.example/app.js', 'https://treedy2020.github.io/another-app/']) {
      handlers.fetch({ request: { url, method: 'GET' }, respondWith: () => assert.fail(`intercepted ${url}`) });
    }
    handlers.fetch({ request: { url: own, method: 'POST' }, respondWith: () => assert.fail('intercepted POST') });
    let response;
    handlers.fetch({ request: { url: own, method: 'GET' }, respondWith: promise => { response = promise; } });
    assert.equal(await (await response).text(), 'online');
  }
});

test('Beta retains the production calendar rules unchanged', async () => {
  assert.equal(await read('calendar.js'), await read('beta/calendar.js'));
});
