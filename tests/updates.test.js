import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { CURRENT_BUILD, ENVIRONMENT, isNewVersion, protectDrafts } from '../updates.js';
import * as beta from '../beta/updates.js';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('metadata, HTML, module imports and worker caches agree and separate environments', async () => {
  for (const [dir, environment, prefix, module] of [['', ENVIRONMENT, 'prod', {CURRENT_BUILD}], ['beta/', 'beta', 'beta', beta]]) {
    const version = JSON.parse(await read(`${dir}version.json`));
    assert.deepEqual(Object.keys(version).sort(), ['build','commit','environment','updatedAt','version']);
    assert.equal(version.environment, environment);
    assert.equal(version.build, module.CURRENT_BUILD);
    assert.match(version.version, /^\d+\.\d+\.\d+$/);
    assert.match(version.commit, /^[a-f0-9]{40}$/);
    assert.ok(Number.isFinite(Date.parse(version.updatedAt)));
    const worker = await read(`${dir}sw.js`);
    assert.ok(worker.includes(`const CACHE_PREFIX = 'pregnancy-daily-${prefix}-'`));
    assert.ok(worker.includes(`const CACHE_NAME = \`\${CACHE_PREFIX}${version.build}\``));
    assert.ok(worker.includes(`'./updates.js?v=${version.build}'`));
    const html = await read(`${dir}index.html`);
    for (const id of ['check-update','update-banner','apply-update','update-status']) assert.ok(html.includes(`id="${id}"`));
    assert.match(html, /本机记录会保留/);
    assert.match(html, /iOS PWA 可能延迟后台更新，不能保证后台静默即时更新/);
    assert.match(html, /请不要清理站点数据/);
    assert.equal(/Beta 有新版本啦/.test(html), environment === 'beta');
    for (const file of ['app.js','records.js','care.js','growth.js','wishes.js','meals-ui.js']) {
      for (const match of (await read(`${dir}${file}`)).matchAll(/from '\.\/[^']+\?v=([^']+)'/g)) assert.equal(match[1],version.build);
    }
  }
  assert.equal(isNewVersion({environment:ENVIRONMENT,build:CURRENT_BUILD}),false);
  assert.equal(isNewVersion({environment:'beta',build:'new'}),false);
  assert.equal(isNewVersion({environment:ENVIRONMENT,build:'new'}),true);
  assert.equal(beta.isNewVersion({environment:'production',build:'new'}),false);
  assert.equal(beta.isNewVersion({environment:'beta',build:'new'}),true);
});

test('draft protection survives failed or asynchronous saves and releases after successful save/reset', async () => {
  const listeners = {};
  const input = {type:'text',value:'initial'};
  let busy = false;
  const form = {
    querySelectorAll: () => [input], querySelector: () => busy,
    addEventListener: (name, callback) => {listeners[name] = callback;}
  };
  const dirty = protectDrafts({querySelectorAll: () => [form]});
  // Programmatic calendar changes are not a typed draft.
  input.value = 'calendar date'; assert.equal(dirty(),false);
  input.value = 'unsaved'; listeners.input(); assert.equal(dirty(),true);
  assert.equal(dirty(),true); // failed save emits no saved event
  listeners['pregnancy:form-saved'](); assert.equal(dirty(),false);
  busy = true; assert.equal(dirty(),true); busy = false;
  input.value = 'second draft'; listeners.change(); assert.equal(dirty(),true);
  listeners.reset(); input.value = 'initial';
  await new Promise(resolve => setTimeout(resolve,5)); assert.equal(dirty(),false);
});

async function worker(dir) {
  const handlers = {}, deleted = [], cached = [];
  let skips = 0, claims = 0, online = true;
  const scope = `https://example.com/pregnancy-daily/${dir}`;
  const requests = [];
  const cache = {addAll:async paths => cached.push(...paths), match:async () => new Response('offline HTML'), put:async () => {}};
  const storageTrap = new Proxy({}, {get:() => assert.fail('Local data touched during update')});
  const context = {
    URL, Response, localStorage:storageTrap, indexedDB:storageTrap,
    fetch:async (request, options) => {requests.push({url:request.url,options}); if (!online) throw new Error('offline'); return new Response('fresh network');},
    self:{registration:{scope},addEventListener:(name,fn) => {handlers[name]=fn;},skipWaiting:async () => {skips++;},clients:{claim:async () => {claims++;}}},
    caches:{open:async () => cache,keys:async () => ['pregnancy-daily-prod-old','pregnancy-daily-beta-old','unrelated'],delete:async key => {deleted.push(key);}}
  };
  vm.runInNewContext(await read(`${dir}sw.js`),context);
  const dispatch = async (name, extra = {}) => {
    let result; handlers[name]({...extra,waitUntil:p => {result=p;},respondWith:p => {result=p;}}); return await result;
  };
  return {dispatch,deleted,cached,requests,scope,offline:() => {online=false;},skips:() => skips,claims:() => claims};
}

test('install waits for consent, SKIP_WAITING activates and claims without touching local data or the other cache', async () => {
  for (const dir of ['', 'beta/']) {
    const w = await worker(dir);
    await w.dispatch('install'); assert.equal(w.skips(),0);
    assert.ok(!w.cached.includes('./version.json'));
    await w.dispatch('message',{data:{type:'unrelated'}}); assert.equal(w.skips(),0);
    await w.dispatch('message',{data:{type:'SKIP_WAITING'}}); assert.equal(w.skips(),1);
    let metadata;
    await w.dispatch('message',{data:{type:'GET_VERSION'},ports:[{postMessage:data => {metadata=data;}}]});
    assert.equal(metadata.environment,dir ? 'beta' : 'production');
    await w.dispatch('activate'); assert.equal(w.claims(),1);
    assert.deepEqual(w.deleted,[`pregnancy-daily-${dir ? 'beta' : 'prod'}-old`]);
  }
});

test('version bypasses all caches; HTML/navigation use fresh network and only fall back offline', async () => {
  for (const dir of ['', 'beta/']) {
    const w = await worker(dir);
    for (const [path,mode] of [['version.json','cors'],['index.html','cors'],['','navigate']]) {
      const response = await w.dispatch('fetch',{request:{url:new URL(path,w.scope).href,method:'GET',mode}});
      assert.equal(await response.text(),'fresh network');
      assert.equal(w.requests.at(-1).options.cache,'no-store');
    }
    w.offline();
    const response = await w.dispatch('fetch',{request:{url:w.scope,method:'GET',mode:'navigate'}});
    assert.equal(await response.text(),'offline HTML');
    await assert.rejects(w.dispatch('fetch',{request:{url:new URL('version.json',w.scope).href,method:'GET',mode:'cors'}}),/offline/);
  }
});
