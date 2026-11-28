import { DEFAULT_DUE, parseDate, todayInShanghai, gestation, formatDate, buildMilestones, calendarMarkers, upcomingMarkers, makeCalendar } from './calendar.js?v=20261128-beta1';

const $ = selector => document.querySelector(selector);
const storageKey = document.documentElement.dataset.environment === 'beta' ? 'together-pregnancy-beta-v1' : 'together-pregnancy-v1';
const minMonth = '2026-01';
const maxMonth = '2099-12';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { saved = {}; }
const savedDue = typeof saved.dueDate === 'string' && parseDate(saved.dueDate) && saved.dueDate >= '2026-11-28' && saved.dueDate <= '2099-12-31' ? saved.dueDate : DEFAULT_DUE;
const custom = Array.isArray(saved.custom) ? saved.custom.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.description === 'string' && parseDate(item.start) && item.start === item.end) : [];
const state = { selected: todayInShanghai(), viewMonth: todayInShanghai().slice(0, 7), dueDate: savedDue, done: saved.done && typeof saved.done === 'object' ? saved.done : {}, custom, planPage:0 };

const allMilestones = () => [...buildMilestones(state.dueDate), ...state.custom];

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify({ dueDate: state.dueDate, done: state.done, custom: state.custom })); $('#storage-error').hidden = true; }
  catch { $('#storage-error').hidden = false; }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setDate(date, scroll = false) {
  if (!parseDate(date)) return;
  state.selected = date;
  state.viewMonth = date.slice(0, 7);
  render();
  if (scroll && matchMedia('(max-width: 720px)').matches) setMobileView('today');
  else if (scroll) $('#day-heading').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

function setMobileView(view) {
  document.body.dataset.mobileView = view;
  document.querySelectorAll('.mobile-nav [data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  renderDay(allMilestones());
  window.scrollTo({ top:0, behavior:'auto' });
}

function renderHero() {
  const g = gestation(state.selected, state.dueDate);
  let week;
  if (g.days < 0) week = '孕期开始前';
  else week = `${g.weeks} 周 + ${g.remainder} 天`;
  $('#hero-week').textContent = week;
  $('#hero-due').textContent = formatDate(state.dueDate, true);
  $('#hero-countdown').textContent = g.untilDue > 0 ? `距预产期 ${g.untilDue} 天` : g.untilDue === 0 ? '今天是预产期' : `已过预产期 ${-g.untilDue} 天`;
  $('#hero-week-caption').textContent = state.dueDate === DEFAULT_DUE ? '以暂估预产期计算' : '以已保存的预产期计算';
  $('#due-label').textContent = state.dueDate === DEFAULT_DUE ? '暂估预产期' : '已设置预产期';
  $('#progress-fill').style.width = `${Math.max(0, Math.min(100, g.days / 280 * 100))}%`;
  $('#progress-fill').parentElement.setAttribute('aria-label', `参考孕期进度 ${Math.round(Math.max(0, Math.min(100, g.days / 280 * 100)))}%`);
}

function reminderCard(item, marker) {
  const card = el('article', `reminder-card${item.important ? ' important' : ''}`);
  const icon = el('span', 'reminder-icon', item.icon); icon.setAttribute('aria-hidden', 'true'); card.append(icon);
  const body = el('div', 'reminder-body');
  const meta = el('div', 'reminder-meta');
  const tag = marker.kind === 'end' ? '参考窗口末日' : marker.kind === 'reference' ? '复查参考日' : item.tag;
  meta.append(el('span', 'tag', tag));
  body.append(meta, el('h3', '', item.title));
  const firstSentence = item.description.match(/^.*?[。！？]/u)?.[0] || item.description;
  if (!item.isCustom && firstSentence.length < item.description.length) {
    const brief = item.id === 'early-review' ? '未见明显胚芽不能单独判断结局。请联系产科，商量 12 月 5 日至 12 日复查。' : firstSentence;
    const details = el('details', 'reminder-details'); details.append(el('summary', '', '查看完整说明'), el('p', '', item.description));
    body.append(el('p', 'reminder-brief', brief), el('p', 'reminder-full', item.description), details);
  } else body.append(el('p', '', item.description));
  const foot = el('div', 'reminder-footer');
  foot.append(el('span', '', item.windowLabel));
  const done = Boolean(state.done[item.id]);
  const button = el('button', `done-button${done ? ' is-done' : ''}`, done ? '✓ 已完成' : '标记已完成');
  button.type = 'button'; button.dataset.doneId = item.id; button.setAttribute('aria-pressed', String(done)); button.setAttribute('aria-label', `${done ? '取消完成' : '标记已完成'}：${item.title}`);
  const actions = el('div', 'reminder-actions');
  if (item.isCustom) { const del = el('button', 'delete-button', '删除'); del.type = 'button'; del.dataset.deleteId = item.id; del.setAttribute('aria-label', `删除提醒：${item.title}`); actions.append(del); }
  actions.append(button); foot.append(actions); body.append(foot); card.append(body); return card;
}

function renderDay(milestones) {
  const today = todayInShanghai();
  const isToday = state.selected === today;
  const day = parseDate(state.selected);
  const weekday = ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'][day.getUTCDay()];
  $('#day-heading').textContent = isToday ? '今天的重要提醒' : '这一天的重要提醒';
  $('#day-subtitle').textContent = `${formatDate(state.selected, true)} · ${weekday}${isToday ? ' · 今天' : ''}`;
  $('#back-today').hidden = isToday;
  const list = $('#today-list'); list.replaceChildren();
  const markers = calendarMarkers(state.selected, milestones);
  for (const marker of markers) {
    const item = milestones.find(candidate => candidate.id === marker.id);
    if (item) list.append(reminderCard(item, marker));
  }
  if (!markers.length) {
    const empty = el('div', 'empty-card');
    const g = gestation(state.selected, state.dueDate);
    if (g.days < 0) { empty.append(el('strong', '', '这一天还在孕期开始之前'), el('span', '', '可以在日历中选择其他日期，查看对应提醒。')); }
    else if (g.days > 280) { empty.append(el('strong', '', '已过预产期'), el('span', '', '预产期只是估算日期，请按照医生安排继续随访。')); }
    else { empty.append(el('strong', '', '这一天没有重要节点'), el('span', '', '重要的检查节点会显示在日历和计划中，具体复诊以医生安排为准。')); }
    list.append(empty);
  }

  const upcoming = $('#upcoming-list'); upcoming.replaceChildren();
  const showFullPlan = matchMedia('(max-width: 720px)').matches && document.body.dataset.mobileView === 'plans';
  const allFuture = upcomingMarkers(showFullPlan ? todayInShanghai() : state.selected, milestones).filter(marker => !state.done[marker.id]);
  const pageSize = 4;
  const pages = Math.max(1, Math.ceil(allFuture.length / pageSize));
  state.planPage = Math.max(0, Math.min(state.planPage, pages - 1));
  $('#plans-pagination').hidden = !showFullPlan || pages <= 1;
  $('#plans-page').textContent = `第 ${state.planPage + 1} / ${pages} 页 · ${allFuture.length} 个节点`;
  $('#plans-prev').disabled = state.planPage === 0;
  $('#plans-next').disabled = state.planPage >= pages - 1;
  const future = showFullPlan ? allFuture.slice(state.planPage * pageSize, (state.planPage + 1) * pageSize) : allFuture.slice(0, 3);
  if (!future.length) { upcoming.append(el('div', 'empty-card', '暂时没有更多预设提醒，具体复诊时间请以医生安排为准。')); return; }
  for (const marker of future) {
    const item = milestones.find(candidate => candidate.id === marker.id);
    const row = el('button', 'upcoming-item');
    const d = parseDate(marker.date);
    const tile = el('div', 'date-tile'); tile.append(el('span', '', `${d.getUTCMonth() + 1}月`), el('strong', '', String(d.getUTCDate())));
    const heading = marker.kind === 'reference' || marker.kind === 'end' ? `${marker.label} · ${item.title}` : item.title;
    const copy = el('div', 'upcoming-copy'); copy.append(el('strong', '', heading), el('span', '', item.windowLabel));
    const arrow = el('span', 'upcoming-go', '›'); arrow.setAttribute('aria-hidden', 'true');
    row.type = 'button'; row.dataset.goto = marker.date; row.setAttribute('aria-label', `查看 ${formatDate(marker.date, true)}：${heading}`);
    row.append(tile, copy, arrow); upcoming.append(row);
  }
}

function shiftMonth(month, delta) {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

function renderCalendar(milestones) {
  const [year, month] = state.viewMonth.split('-').map(Number);
  $('#month-title').textContent = `${year} 年 ${month} 月`;
  $('#month-picker').value = state.viewMonth;
  $('#prev-month').disabled = state.viewMonth <= minMonth;
  $('#next-month').disabled = state.viewMonth >= maxMonth;
  const grid = $('#calendar-grid'); grid.replaceChildren();
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let i = 0; i < offset; i++) { const blank = el('span', 'calendar-cell'); blank.setAttribute('aria-hidden', 'true'); grid.append(blank); }
  const today = todayInShanghai();
  for (let day = 1; day <= days; day++) {
    const date = `${state.viewMonth}-${String(day).padStart(2, '0')}`;
    const markers = calendarMarkers(date, milestones);
    const cell = el('div', 'calendar-cell');
    const button = el('button', `calendar-day${date === today ? ' is-today' : ''}${date === state.selected ? ' is-selected' : ''}`);
    button.append(el('span', 'calendar-number', String(day)));
    if (markers.length) {
      const labels = el('span', 'calendar-markers');
      for (const marker of markers.slice(0, 2)) labels.append(el('span', `calendar-marker marker-${marker.kind}`, marker.label));
      if (markers.length > 2) labels.append(el('span', 'calendar-more', `+${markers.length - 2}`));
      button.append(labels);
    }
    button.type = 'button'; button.dataset.date = date;
    button.setAttribute('aria-label', `${formatDate(date, true)}${date === today ? '，今天' : ''}${markers.length ? `，${markers.map(marker => marker.label).join('、')}` : ''}`);
    if (date === state.selected) button.setAttribute('aria-pressed', 'true');
    cell.append(button); grid.append(cell);
  }
}

function render() {
  const milestones = allMilestones();
  renderHero(); renderDay(milestones); renderCalendar(milestones);
  $('#due-input').value = state.dueDate;
}

$('#calendar-grid').addEventListener('click', event => { const button = event.target.closest('[data-date]'); if (button) setDate(button.dataset.date, true); });
$('.mobile-nav').addEventListener('click', event => {
  const button = event.target.closest('[data-view]');
  if (!button) return;
  if (button.dataset.view === 'today') setDate(todayInShanghai());
  setMobileView(button.dataset.view);
});
$('#today-list').addEventListener('click', event => {
  const del = event.target.closest('[data-delete-id]');
  if (del) { state.custom = state.custom.filter(item => item.id !== del.dataset.deleteId); delete state.done[del.dataset.deleteId]; persist(); render(); return; }
  const button = event.target.closest('[data-done-id]'); if (!button) return; state.done[button.dataset.doneId] = !state.done[button.dataset.doneId]; persist(); render();
});
$('#upcoming-list').addEventListener('click', event => { const button = event.target.closest('[data-goto]'); if (button) setDate(button.dataset.goto, true); });
$('#plans-prev').addEventListener('click', () => { state.planPage--; renderDay(allMilestones()); });
$('#plans-next').addEventListener('click', () => { state.planPage++; renderDay(allMilestones()); });
$('#back-today').addEventListener('click', () => setDate(todayInShanghai()));
$('#prev-month').addEventListener('click', () => { state.viewMonth = shiftMonth(state.viewMonth, -1); renderCalendar(allMilestones()); });
$('#next-month').addEventListener('click', () => { state.viewMonth = shiftMonth(state.viewMonth, 1); renderCalendar(allMilestones()); });
$('#month-picker').addEventListener('change', event => { const month = event.target.value; if (/^\d{4}-\d{2}$/.test(month) && month >= minMonth && month <= maxMonth) { state.viewMonth = month; renderCalendar(allMilestones()); } });
$('#settings-toggle').addEventListener('click', event => { const panel = $('#settings-panel'); panel.hidden = !panel.hidden; event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) $('#due-input').focus(); });
$('#due-form').addEventListener('submit', event => { event.preventDefault(); const dueDate = $('#due-input').value; if (!parseDate(dueDate)) return; state.dueDate = dueDate; persist(); render(); $('#settings-panel').hidden = true; $('#settings-toggle').setAttribute('aria-expanded', 'false'); $('#settings-toggle').focus(); });
$('#reset-due').addEventListener('click', () => { state.dueDate = DEFAULT_DUE; persist(); render(); });
$('#custom-form').addEventListener('submit', event => {
  event.preventDefault();
  const title = $('#custom-title').value.trim();
  if (!title) return;
  const description = $('#custom-note').value.trim() || '自行添加的提醒。';
  const id = `custom-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  state.custom.push({ id, title, description, start:state.selected, end:state.selected, isCustom:true, tag:'我的提醒', icon:'✎', windowLabel:'保存在当前浏览器' });
  persist(); event.currentTarget.reset(); $('.add-reminder').open = false; render();
});
$('#export-calendar').addEventListener('click', () => { const remaining = allMilestones().filter(item => !state.done[item.id]); const contents = makeCalendar(remaining).replace('X-WR-CALNAME:孕期参考提醒', 'X-WR-CALNAME:孕期参考提醒 Beta'); const blob = new Blob([contents], { type:'text/calendar;charset=utf-8' }); const url = URL.createObjectURL(blob); const link = el('a'); link.href = url; link.download = '孕期参考提醒-Beta.ics'; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); });

render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope:'./', updateViaCache:'none' }).catch(() => {
      // The online calendar remains usable if offline support cannot be registered.
    });
  });
}
