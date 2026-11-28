export const MEALS = [
  { id:'breakfast', label:'早餐', time:'09:00' },
  { id:'lunch', label:'午餐', time:'12:00' },
  { id:'dinner', label:'晚餐', time:'18:00' }
];
export const PERIODS = [90, 180, 280];
export const mealStorageKey = environment => `pregnancy-daily-${environment === 'beta' ? 'beta' : 'prod'}-meals-v1`;
export function normalizeMealSettings(value) {
  return {
    enabled:value?.enabled === true,
    days:PERIODS.includes(value?.days) ? value.days : 180,
    meals:Object.fromEntries(MEALS.map(meal => [meal.id, value?.meals?.[meal.id] !== false])),
    sent:Object.fromEntries(MEALS.map(meal => [meal.id, typeof value?.sent?.[meal.id] === 'string' ? value.sent[meal.id] : '']))
  };
}
const pad = value => String(value).padStart(2, '0');
export const localDate = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export function dueMeals(date, settings) {
  if (!settings.enabled) return [];
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return MEALS.filter(meal => settings.meals[meal.id] && meal.time === time && settings.sent[meal.id] !== localDate(date));
}
export async function requestMealPermission(api = globalThis.Notification) {
  if (!api || typeof api.requestPermission !== 'function') return 'unsupported';
  if (api.permission === 'granted' || api.permission === 'denied') return api.permission;
  try { return await api.requestPermission(); } catch { return 'unavailable'; }
}
export function notificationPermissionState(api = globalThis.Notification, secure = globalThis.isSecureContext !== false) {
  if (!secure || !api || typeof api.requestPermission !== 'function') return 'unsupported';
  return ['granted', 'denied'].includes(api.permission) ? api.permission : 'default';
}
export function notificationPermissionText(state) {
  return {
    default:'通知权限：未询问。点击“发送测试通知”可申请权限并测试显示。',
    granted:'通知权限：已允许。可以发送测试通知；网页饭点提醒仍需要应用打开并可运行。',
    denied:'通知权限：已拒绝。请在浏览器站点设置或系统设置中打开通知，再返回测试；也可以使用系统日历提醒。',
    unsupported:'通知权限：当前环境不支持网页通知。请使用支持通知的浏览器和 HTTPS；iPhone 请升级至 iOS 16.4 或以上，通过 Safari 添加到主屏幕后，从主屏幕打开再测试。也可以使用系统日历提醒。'
  }[state];
}
async function deliverNotification(title, options, { api = globalThis.Notification, registration, focus = () => {} } = {}) {
  if (!api || api.permission !== 'granted') return false;
  // iOS generally requires the service worker route; the constructor may throw.
  if (registration?.active && typeof registration.showNotification === 'function') {
    try { await registration.showNotification(title, options); return true; } catch { /* Try the desktop API below. */ }
  }
  try { const notification = new api(title, options); notification.onclick = () => { focus(); notification.close(); }; return true; }
  catch { return false; }
}
export function showTestNotification({ environment, ...delivery } = {}) {
  return deliverNotification(`孕期日历提醒测试${environment === 'beta' ? ' · Beta' : ''}`, {
    body:'孕期日历提醒测试：如果你看到这条，饭点提醒可以显示。',
    tag:`${mealStorageKey(environment)}-test`,
    data:{ test:true }
  }, delivery);
}
export async function showMealNotification(meal, { api = globalThis.Notification, registration, environment, focus = () => {} } = {}) {
  if (!api || api.permission !== 'granted') return false;
  const options = {
    body:`到了${meal.time}，记得慢慢吃饭，好好照顾自己。`,
    tag:`${mealStorageKey(environment)}-${meal.id}`,
    data:{ meal:meal.id }
  };
  const title = `${meal.label}时间到了${environment === 'beta' ? ' · Beta' : ''}`;
  return deliverNotification(title, options, {api, registration, focus});
}

// RFC 5545 folding counts UTF-8 octets, including the continuation space.
function fold(line) {
  const encoder = new TextEncoder();
  let result = '', current = '', length = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (length + size > 75) { result += `${current}\r\n`; current = ' '; length = 1; }
    current += char; length += size;
  }
  return result + current;
}
export function makeMealCalendar({ now = new Date(), days = 180, meals, environment = 'production' } = {}) {
  if (!PERIODS.includes(days)) throw new RangeError('请选择 90、180 或 280 天');
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const date = localDate(tomorrow).replaceAll('-', '');
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const beta = environment === 'beta';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pregnancy Daily//Meal Reminders//ZH', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:饭点提醒${beta ? ' Beta' : ''}`];
  for (const meal of MEALS.filter(item => meals?.[item.id] !== false)) {
    const time = meal.time.replace(':', '');
    // Floating local time follows the calendar's local timezone, including DST.
    lines.push('BEGIN:VEVENT', `UID:${beta ? 'beta' : 'prod'}-${date}-${days}-${meal.id}@pregnancy-daily`, `DTSTAMP:${stamp}`,
      `DTSTART:${date}T${time}00`, `DTEND:${date}T${time}00`, `RRULE:FREQ=DAILY;COUNT=${days}`,
      `SUMMARY:${meal.label} · 记得吃饭${beta ? ' · Beta' : ''}`, 'DESCRIPTION:慢慢吃饭，好好照顾自己。时间按系统日历的当地时间。',
      'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${meal.label}时间到了，记得吃饭。`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
