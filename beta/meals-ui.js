import { MEALS, mealStorageKey, normalizeMealSettings, localDate, dueMeals, requestMealPermission, notificationPermissionState, notificationPermissionText, showMealNotification, showTestNotification, makeMealCalendar } from './meals.js?v=20261129-beta10';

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
    const permission = notificationPermissionState();
    $('#meal-permission').disabled = permission === 'granted';
    $('#meal-permission').textContent = permission === 'granted' ? '网页通知已授权' : '允许网页通知';
    $('#meal-permission-status').textContent = notificationPermissionText(permission);
  };
  const ownRegistration = async () => {
    try {
      const scope = new URL('./', location.href).href;
      const registration = await navigator.serviceWorker?.getRegistration(scope);
      // A first Beta visit may still be under the parent worker's scope.
      return registration?.scope === scope ? registration : undefined;
    } catch { return undefined; }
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
        const registration = await ownRegistration();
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
  $('#test-notification').addEventListener('click', async event => {
    const button = event.currentTarget;
    if (button.disabled) return;
    button.disabled = true; button.textContent = '正在发送…'; button.setAttribute('aria-busy', 'true');
    $('#meal-status').textContent = '正在确认通知权限并发送测试…';
    try {
      // Request before any registration lookup to preserve the user gesture on iOS.
      const result = notificationPermissionState() === 'unsupported' ? 'unsupported' : await requestMealPermission();
      render();
      if (result !== 'granted') {
        $('#meal-status').textContent = result === 'default'
          ? '这次没有允许通知。可以再次点击测试并选择允许，或使用系统日历提醒。'
          : result === 'unavailable'
            ? '无法申请通知权限。iPhone 请通过 Safari 添加到主屏幕后打开再试；检查系统通知设置，或使用系统日历提醒。'
            : notificationPermissionText(result);
        return;
      }
      const sent = await showTestNotification({registration:await ownRegistration(), environment, focus:() => window.focus()});
      $('#meal-status').textContent = sent
        ? '已提交测试通知，请查看通知横幅或通知中心。如果没有显示，请检查系统通知、专注模式和浏览器设置。测试成功也不代表关闭应用后能每天定时提醒，建议使用系统日历。'
        : '权限已允许，但当前环境未能发出通知。iPhone 请升级至 iOS 16.4 或以上，通过 Safari 添加到主屏幕后打开再试；也请检查系统通知设置。当前浏览器可能不支持通知显示，可使用系统日历提醒。';
    } catch {
      $('#meal-status').textContent = '这次测试未能完成。请检查浏览器和系统通知设置，重新打开应用再试；也可以使用系统日历提醒。';
    } finally {
      button.disabled = false; button.textContent = '发送测试通知'; button.removeAttribute('aria-busy');
    }
  });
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
