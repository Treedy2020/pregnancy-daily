import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MEALS, normalizeMealSettings, dueMeals, requestMealPermission, notificationPermissionState, notificationPermissionText, showTestNotification, showMealNotification, makeMealCalendar, mealStorageKey } from '../meals.js';

test('notification permission states provide understandable guidance', () => {
  for (const [state, text] of [['default','未询问'],['granted','已允许'],['denied','已拒绝'],['unsupported','当前环境不支持']]) {
    const api = state === 'unsupported' ? null : {permission:state, requestPermission() {}};
    assert.equal(notificationPermissionState(api),state);
    assert.ok(notificationPermissionText(state).includes(text));
  }
  assert.equal(notificationPermissionState({permission:'granted'}),'unsupported');
  assert.equal(notificationPermissionState({permission:'granted',requestPermission() {}},false),'unsupported');
  assert.match(notificationPermissionText('denied'),/系统设置/);
  assert.match(notificationPermissionText('unsupported'),/主屏幕.*系统日历/);
});

test('test notification prefers worker, uses its own tag and falls back safely', async () => {
  const calls = [];
  class API { static permission = 'granted'; constructor() {assert.fail('worker was available');} }
  for (const environment of ['production','beta']) {
    assert.equal(await showTestNotification({api:API,environment,registration:{active:{},showNotification:async (...args) => calls.push(args)}}),true);
  }
  assert.notEqual(calls[0][1].tag,calls[1][1].tag);
  assert.match(calls[1][0],/Beta/);
  assert.equal(calls[0][1].body,'孕期日历提醒测试：如果你看到这条，饭点提醒可以显示。');
  assert.doesNotMatch(JSON.stringify(calls),/\p{Extended_Pictographic}/u);
  let instance, focused = false, closed = false;
  class Desktop { static permission = 'granted'; constructor() {instance=this;} close() {closed=true;} }
  assert.equal(await showTestNotification({api:Desktop,registration:{active:{},showNotification:async () => {throw Error('worker failed');}},focus:() => {focused=true;}}),true);
  instance.onclick(); assert.equal(focused,true); assert.equal(closed,true);
  class Unavailable { static permission = 'granted'; constructor() {throw Error('iOS constructor unsupported');} }
  assert.equal(await showTestNotification({api:Unavailable}),false);
  assert.equal(await showTestNotification({api:null}),false);
  assert.equal(await showTestNotification({api:{permission:'denied'}}),false);
});

test('both meal settings expose a manual test and retain calendar alternative', async () => {
  for (const dir of ['', 'beta/']) {
    const html = await readFile(new URL(`../${dir}index.html`,import.meta.url),'utf8');
    assert.match(html,/id="test-notification"[^>]*type="button"[^>]*>发送测试通知/);
    assert.match(html,/id="meal-permission-status" role="status" aria-live="polite"/);
    assert.match(html,/id="export-meals"/);
    assert.match(html,/不能保证定时通知/);
  }
});

test('three local meal times, opt-in, disabled meals and per-day deduplication', () => {
  assert.deepEqual(MEALS.map(meal => meal.time), ['09:00', '12:00', '18:00']);
  const settings = normalizeMealSettings({enabled:true});
  for (const [hour,id] of [[9,'breakfast'],[12,'lunch'],[18,'dinner']]) {
    const now = new Date(2026,10,28,hour,0,45);
    assert.deepEqual(dueMeals(now, settings).map(meal => meal.id), [id]);
    assert.equal(dueMeals(new Date(2026,10,28,hour,1), settings).length, 0);
    settings.sent[id] = '2026-11-28';
    assert.equal(dueMeals(now, settings).length, 0);
    assert.equal(dueMeals(new Date(2026,10,29,hour), settings).length, 1);
    settings.meals[id] = false;
    assert.equal(dueMeals(new Date(2026,10,29,hour), settings).length, 0);
  }
  assert.equal(dueMeals(new Date(2026,10,28,9), normalizeMealSettings()).length, 0);
  assert.equal(normalizeMealSettings({enabled:'true',days:Infinity}).enabled, false);
  assert.equal(normalizeMealSettings({days:Infinity}).days, 180);
});

test('permission absent, denied, dismissed, granted and failed request are handled', async () => {
  assert.equal(await requestMealPermission(null), 'unsupported');
  for (const permission of ['denied','granted']) assert.equal(await requestMealPermission({permission,requestPermission:() => assert.fail('re-requested')}), permission);
  assert.equal(await requestMealPermission({permission:'default',requestPermission:async () => 'default'}), 'default');
  assert.equal(await requestMealPermission({permission:'default',requestPermission:async () => {throw Error();}}), 'unavailable');
});

test('worker notification preferred on iOS; denied / missing / throwing APIs fail gracefully', async () => {
  const meal = MEALS[0], sent = [];
  class API { static permission = 'granted'; constructor() { throw Error('iOS constructor unavailable'); } }
  const registration = {active:{},showNotification:async (...args) => sent.push(args)};
  assert.equal(await showMealNotification(meal,{api:API,registration,environment:'beta'}),true);
  assert.match(sent[0][0], /早餐.*Beta/);
  assert.match(sent[0][1].tag, /beta/);
  assert.equal(await showMealNotification(meal,{api:API}), false);
  assert.equal(await showMealNotification(meal,{api:null,registration}),false);
  assert.equal(await showMealNotification(meal,{api:{permission:'denied'},registration}),false);
  let focused = false, closed = false, instance;
  class Desktop { static permission = 'granted'; constructor() {instance=this;} close() {closed=true;} }
  assert.equal(await showMealNotification(meal,{api:Desktop,registration:{active:{},showNotification:async () => {throw Error();}},focus:() => {focused=true;}}),true);
  instance.onclick(); assert.equal(focused,true); assert.equal(closed,true);
});

test('ICS has floating local times from tomorrow, exact finite daily repeats and alarms', () => {
  const now = new Date(2026,11,31,23,30);
  for (const days of [90,180,280]) {
    const raw = makeMealCalendar({now,days});
    const ics = raw.replace(/\r\n /g,'');
    assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length,3);
    assert.equal((ics.match(new RegExp(`RRULE:FREQ=DAILY;COUNT=${days}`, 'g')) || []).length,3);
    for (const time of ['090000','120000','180000']) assert.ok(ics.includes(`DTSTART:20270101T${time}\r\n`));
    assert.doesNotMatch(ics,/DTSTART.*(?:TZID|Z\r\n)/);
    assert.equal((ics.match(/TRIGGER:PT0M/g) || []).length,3);
    assert.match(ics,/DTSTAMP:\d{8}T\d{6}Z/);
    assert.ok(raw.endsWith('END:VCALENDAR\r\n'));
    for (const line of raw.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
  }
  assert.throws(() => makeMealCalendar({days:0}),RangeError);
  const selected = makeMealCalendar({now,meals:{lunch:false,dinner:false}});
  assert.equal((selected.match(/BEGIN:VEVENT/g) || []).length,1);
  assert.doesNotMatch(selected,/午餐|晚餐/);
});

test('production and Beta keep separate setting keys, ICS UIDs and offline modules', async () => {
  assert.notEqual(mealStorageKey('production'),mealStorageKey('beta'));
  const now = new Date(2026,10,28,8);
  assert.match(makeMealCalendar({now}),/UID:prod-/);
  assert.match(makeMealCalendar({now,environment:'beta'}),/UID:beta-/);
  const root = new URL('../',import.meta.url);
  const read = file => readFile(new URL(file,root),'utf8');
  assert.equal(await read('meals.js'),await read('beta/meals.js'));
  for (const dir of ['', 'beta/']) {
    const worker = await read(`${dir}sw.js`);
    assert.match(worker,/\.\/meals\.js\?v=/);
    assert.match(worker,/\.\/meals-ui\.js\?v=/);
    assert.match(await read(`${dir}app.js`),/initMealReminders\(\)/);
  }
});
