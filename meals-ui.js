import { MEALS, mealStorageKey, normalizeMealSettings, localDate, dueMeals, requestMealPermission, showMealNotification, makeMealCalendar } from './meals.js?v=20261128-prod4';

export function initMealReminders() {
  const environment = document.documentElement.dataset.environment;
  const key = mealStorageKey(environment);
  const $ = selector => document.querySelector(selector);
  let settings, busy = false;
  const read = () => {
    try { return normalizeMealSettings(JSON.parse(localStorage.getItem(key) || '{}')); }
    catch { return normalizeMealSettings(settings); }
  };
  settings = read();
  const save = () => {
    try { localStorage.setItem(key, JSON.stringify(settings)); return true; }
    catch { $('#meal-status').textContent = '当前无法保存饭点设置，关闭页面后可能丢失。系统日历文件仍可下载。'; return false; }
  };
  const render = () => {
    $('#meal-enabled').checked = settings.enabled;
    $('#meal-period').value = String(settings.days);
    for (const meal of MEALS) $(`#meal-${meal.id}`).checked = settings.meals[meal.id];
    $('#export-meals').disabled = !MEALS.some(meal => settings.meals[meal.id]);
    const permission = globalThis.Notification?.permission;
    $('#meal-permission').disabled = permission === 'granted';
    $('#meal-permission').textContent = permission === 'granted' ? '网页通知已授权' : '允许网页通知';
    $('#meal-permission-status').textContent = !globalThis.Notification
      ? '当前浏览器不支持网页通知。iPhone 可先添加到主屏幕；也可以直接使用系统日历提醒。'
      : permission === 'denied'
        ? '网页通知未获授权。可在系统设置中调整通知权限，或使用系统日历提醒。'
        : permission === 'granted'
          ? `通知已授权，网页提醒${settings.enabled ? '已开启' : '已关闭'}；仍需要应用打开并可运行。`
          : '尚未授权网页通知。在支持的 iPhone 上，请从主屏幕打开应用后点击授权。';
  };
  const askPermission = async () => {
    // Called directly from a user gesture, never from a timer or page load.
    const result = await requestMealPermission();
    render();
    $('#meal-status').textContent = result === 'unavailable' ? '当前无法申请通知权限，请从主屏幕打开，或添加到系统日历。' : '';
    await tick();
  };
  const tick = async () => {
    if (busy || document.visibilityState !== 'visible') return;
    busy = true;
    try {
      settings = read();
      if (globalThis.Notification?.permission !== 'granted') return;
      const now = new Date();
      for (const meal of dueMeals(now, settings)) {
        let registration;
        try { registration = await navigator.serviceWorker?.getRegistration(new URL('./', location.href).href); } catch { /* Constructor fallback. */ }
        const sent = await showMealNotification(meal, {registration, environment, focus:() => window.focus()});
        if (sent) { settings.sent[meal.id] = localDate(now); save(); }
        else $('#meal-status').textContent = '这次网页通知未能发出。想更稳定，请添加到系统日历。';
      }
    } finally { busy = false; }
  };
  $('#meal-enabled').addEventListener('change', async event => {
    settings.enabled = event.target.checked;
    save(); render();
    if (settings.enabled) await askPermission();
  });
  $('#meal-permission').addEventListener('click', askPermission);
  for (const meal of MEALS) $(`#meal-${meal.id}`).addEventListener('change', event => {
    settings.meals[meal.id] = event.target.checked; save(); render(); tick();
  });
  $('#meal-period').addEventListener('change', event => { settings.days = Number(event.target.value); save(); });
  $('#export-meals').addEventListener('click', () => {
    const contents = makeMealCalendar({...settings, environment});
    const url = URL.createObjectURL(new Blob([contents], {type:'text/calendar;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url; link.download = `饭点提醒-${settings.days}天${environment === 'beta' ? '-Beta' : ''}.ics`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('#meal-status').textContent = '已生成日历文件。请导入日历，并检查三餐事件的提醒是否开启。';
  });
  window.addEventListener('storage', event => { if (event.key === key || event.key === null) { settings = read(); render(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { render(); tick(); } });
  window.addEventListener('focus', () => { render(); tick(); });
  // Best effort while the page runs. No background scheduling or missed-meal catch-up.
  setInterval(tick, 15000);
  render(); tick();
}
