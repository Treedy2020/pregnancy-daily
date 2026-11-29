import { initUpdates } from './updates.js?v=20261129-beta10';
import { DEFAULT_DUE, parseDate, todayInShanghai, gestation, formatDate, formatWindow, buildMilestones, activeMilestones, milestoneDetails, calendarMarkers, upcomingMarkers, makeCalendar } from './calendar.js?v=20261129-beta10';

import { inkIcon } from './visuals.js?v=20261129-beta10';
import { migrateDefaultRecords, attachmentStore } from './records.js?v=20261129-beta10';
import { careForDate, CARE_NOTE, CARE_ALERT } from './care.js?v=20261129-beta10';

import { initMealReminders } from './meals-ui.js?v=20261129-beta10';

import { leoWish, WISH_PRIORITY, WISH_NOTE } from './wishes.js?v=20261129-beta10';

import { growthForDate } from './growth.js?v=20261129-beta10';

import { initMotion, paperIn, expandDetails, feedback, captureGrowth, revealGrowth } from './motion.js?v=20261129-beta10';

initMotion();

const $ = selector => document.querySelector(selector);
const storageKey = document.documentElement.dataset.environment === 'beta' ? 'together-pregnancy-beta-v1' : 'together-pregnancy-v1';
const minMonth = '2026-01';
const maxMonth = '2099-12';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { saved = {}; }
const savedDue = typeof saved.dueDate === 'string' && parseDate(saved.dueDate) && saved.dueDate >= '2026-11-28' && saved.dueDate <= '2099-12-31' ? saved.dueDate : DEFAULT_DUE;
const custom = Array.isArray(saved.custom) ? saved.custom.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.description === 'string' && parseDate(item.start) && item.start === item.end) : [];
const migrated = migrateDefaultRecords(saved.records, saved.seededRecordIds);
const state = { ...migrated, selected: todayInShanghai(), viewMonth: todayInShanghai().slice(0, 7), dueDate: savedDue, done: saved.done && typeof saved.done === 'object' ? saved.done : {}, custom, planPage:0 };

const allMilestones = () => [...buildMilestones(state.dueDate), ...state.custom];

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify({ dueDate: state.dueDate, done: state.done, custom: state.custom, records: state.records, seededRecordIds:state.seededRecordIds })); $('#storage-error').hidden = true; return true; }
  catch { $('#storage-error').hidden = false; return false; }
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
  paperIn($('#today-list'));
  paperIn($('.calendar-day.is-selected .calendar-number'));
  if (scroll && matchMedia('(max-width: 720px)').matches) setMobileView('today');
  else if (scroll) $('#day-heading').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

function setMobileView(view) {
  const previous = document.body.dataset.mobileView;
  document.body.dataset.mobileView = view;
  document.querySelectorAll('.mobile-nav [data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  renderDay(allMilestones());
  window.scrollTo({ top:0, behavior:'auto' });
  if (previous !== view) {
    const panel = document.querySelector({today:'.today-hero', calendar:'.side-column', plans:'.next-section', records:'.records-panel'}[view]);
    paperIn(panel, ['today','calendar','plans','records'].indexOf(view) > ['today','calendar','plans','records'].indexOf(previous) ? 1 : -1);
  }
}

let growthKey = '';
function renderHero() {
  const nextKey = `${state.selected}/${state.dueDate}`;
  const previousGrowth = growthKey && growthKey !== nextKey ? captureGrowth() : null;
  growthKey = nextKey;
  const g = gestation(state.selected, state.dueDate);
  let week;
  if (g.days < 0) week = '孕期开始前';
  else week = `${g.weeks} 周 + ${g.remainder} 天`;
  const growth = growthForDate(state.selected, state.dueDate);
  const isToday = state.selected === todayInShanghai();
  $('#hero-date').textContent = `${isToday ? '今天' : '这一天'} · ${formatDate(state.selected)}`;
  $('#hero-title').textContent = isToday ? '今天，慢慢长大。' : '每一天，都轻轻期待。';
  $('#growth-day').textContent = growth.dayLabel;
  $('#growth-visual').dataset.stage = growth.id;
  $('#growth-title').textContent = growth.title;
  $('#growth-caption').textContent = growth.caption;
  $('#growth-sketch-note').textContent = growth.sketch;
  $('#growth-svg-title').textContent = `${growth.title} · ${week}`;
  $('#growth-svg-desc').textContent = `${growth.caption} 温柔的腹部轮廓与抽象成长圈层，仅作孕期陪伴插画，不表示实际发育或出生状态。`;
  const belly = `M151 49c-14 18-16 37-13 56 c${growth.belly} 0 ${growth.belly + 15} 20 ${growth.belly + 15} 45 0 26-26 45-${growth.belly + 14} 47l-7 20`;
  $('#growth-belly-fill').setAttribute('d', `${belly}h-37l8-27c-17-27-19-67-4-106l16-35Z`);
  $('#growth-belly').setAttribute('d', `${belly}M115 49l-16 35c-15 39-13 79 4 106l-8 27`);
  $('#growth-ring').setAttribute('rx', String(growth.ring));
  $('#growth-ring').setAttribute('ry', String(growth.ring * .92));
  $('#growth-ring').setAttribute('cx', String(growth.center));
  $('#growth-seed').toggleAttribute('hidden', !growth.seed);
  $('#growth-seed').setAttribute('transform', `translate(${growth.center - 171} 0)`);
  $('#growth-baby').toggleAttribute('hidden', growth.seed);
  $('#growth-baby-position').setAttribute('transform', `translate(${growth.center} 151) scale(${growth.scale}) translate(-169 -160)`);
  revealGrowth(previousGrowth);
  const markers = calendarMarkers(state.selected, allMilestones());
  const attention = markers.find(marker => !state.done[marker.id]);
  const next = upcomingMarkers(state.selected, allMilestones()).find(marker => !state.done[marker.id]);
  $('#today-focus').textContent = attention ? allMilestones().find(item => item.id === attention.id).title : markers.length ? '提醒已完成，给自己一点休息' : growth.focus;
  $('#today-focus-link').textContent = attention ? '看提醒' : next ? '看计划' : '记一笔';
  $('#today-focus-link').dataset.view = attention ? 'reminders' : next ? 'plans' : 'records';
  $('#hero-week').textContent = week;
  $('#hero-due').textContent = formatDate(state.dueDate, true);
  $('#hero-countdown').textContent = g.untilDue > 0 ? `距预产期 ${g.untilDue} 天` : g.untilDue === 0 ? '今天是预产期' : `已过预产期 ${-g.untilDue} 天`;
  $('#hero-week-caption').textContent = state.dueDate === DEFAULT_DUE ? '以暂估预产期计算' : '以已保存的预产期计算';
  $('#due-label').textContent = state.dueDate === DEFAULT_DUE ? '暂估预产期' : '已设置预产期';
  $('#progress-fill').style.width = `${Math.max(0, Math.min(100, g.days / 280 * 100))}%`;
  $('#progress-fill').parentElement.setAttribute('aria-label', `参考孕期进度 ${Math.round(Math.max(0, Math.min(100, g.days / 280 * 100)))}%`);
}

$('#today-focus-link').addEventListener('click', event => {
  event.preventDefault();
  const view = event.currentTarget.dataset.view;
  if (view !== 'reminders' && matchMedia('(max-width: 720px)').matches) setMobileView(view);
  const target = view === 'plans' ? $('.next-section') : view === 'records' ? $('#records-heading') : $('#day-heading');
  target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'});
  target.setAttribute('tabindex', '-1'); target.focus({preventScroll:true});
});

function renderWish() {
  const wish = leoWish(state.dueDate);
  $('#wish-priority').textContent = WISH_PRIORITY;
  $('#wish-note').textContent = WISH_NOTE;
  $('#wish-range').textContent = wish.range;
  $('#wish-due-note').textContent = wish.note;
}

function reminderCard(item, marker) {
  const card = el('article', `reminder-card${item.important ? ' important' : ''}`);
  const icon = el('span', 'reminder-icon'); icon.append(inkIcon(item.icon)); icon.setAttribute('aria-hidden', 'true'); card.append(icon);
  const body = el('div', 'reminder-body');
  const meta = el('div', 'reminder-meta');
  const tag = marker.kind === 'end' ? '参考窗口末日' : marker.kind === 'reference' ? (item.isPrenatal ? '产检参考日' : '复查参考日') : item.tag;
  meta.append(el('span', 'tag', tag));
  body.append(meta, el('h3', '', item.title));
  const description = milestoneDetails(item);
  const firstSentence = item.summary || item.description.match(/^.*?[。！？]/u)?.[0] || item.description;
  if (item.isPrenatal || (!item.isCustom && firstSentence.length < item.description.length)) {
    const brief = item.id === 'early-review' ? '未见明显胚芽不能单独判断结局。请联系产科，商量 12 月 5 日至 12 日复查。' : firstSentence;
    const details = el('details', item.isPrenatal ? 'prenatal-details' : 'reminder-details');
    details.append(el('summary', '', item.isPrenatal ? '检查目的、空腹与参考注意事项' : '查看完整说明'), el('p', '', description));
    if (item.isPrenatal) body.append(el('p', 'prenatal-brief', brief), details);
    else body.append(el('p', 'reminder-brief', brief), el('p', 'reminder-full', description), details);
  } else body.append(el('p', '', description));
  const foot = el('div', 'reminder-footer');
  foot.append(el('span', '', item.windowLabel));
  const done = Boolean(state.done[item.id]);
  const button = el('button', `done-button${done ? ' is-done' : ''}`, done ? '已完成' : '标记已完成');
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

  const windowItems = activeMilestones(state.selected, milestones).filter(item => item.isPrenatal && !markers.some(marker => marker.id === item.id));
  if (windowItems.length) {
    const windows = el('details', 'prenatal-window');
    windows.append(el('summary', '', `窗口内产检参考 · ${windowItems.length} 项（查看）`));
    for (const item of windowItems) windows.append(reminderCard(item, {kind:'window'}));
    list.append(windows);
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
    const arrow = el('span', 'upcoming-go'); arrow.append(inkIcon('right')); arrow.setAttribute('aria-hidden', 'true');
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
    if (state.records.some(record => record.date === date)) markers.push({kind:'material', label:'重要素材'});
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
  renderHero(); renderWish(); renderDay(milestones); renderCalendar(milestones); renderMaterials(); renderCare();
  $('#due-input').value = state.dueDate;
}

function renderCare() {
  const stage = careForDate(state.selected, state.dueDate);
  const panel = $('#stage-care');
  const details = $('#stage-care-details');
  panel.hidden = !stage;
  $('#view-stage-care').hidden = !stage;
  if (!stage) { details.open = false; panel.dataset.stage = ''; return; }
  if (panel.dataset.stage !== stage.id) details.open = false;
  panel.dataset.stage = stage.id;
  $('#care-title').textContent = stage.title;
  $('#care-range').textContent = `${formatWindow(stage.start, stage.end)} · ${stage.weeks}`;
  $('#care-selected').textContent = `所选日期：${formatDate(state.selected, true)}。日期范围会随预产期调整。`;
  $('#care-topics').replaceChildren(...stage.topics.map(topic => {
    const item = el('article', 'care-topic');
    const heading = el('h4'); heading.append(inkIcon('heart'), document.createTextNode(topic.title));
    item.append(heading, el('p', '', topic.advice)); return item;
  }));
  $('#care-note').textContent = CARE_NOTE;
  $('#care-alert').textContent = CARE_ALERT;
}

$('#view-stage-care').addEventListener('click', () => {
  setMobileView('calendar');
  expandDetails($('#stage-care-details'));
  $('#stage-care').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'});
  $('#stage-care-details summary').focus({preventScroll:true});
});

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
  const button = event.target.closest('[data-done-id]'); if (!button) return; state.done[button.dataset.doneId] = !state.done[button.dataset.doneId]; persist(); render(); feedback(document.querySelector(`[data-done-id="${button.dataset.doneId}"]`)); paperIn($('.today-focus'));
});
$('#upcoming-list').addEventListener('click', event => { const button = event.target.closest('[data-goto]'); if (button) setDate(button.dataset.goto, true); });
$('#plans-prev').addEventListener('click', () => { state.planPage--; renderDay(allMilestones()); paperIn($('#upcoming-list'), -1); });
$('#plans-next').addEventListener('click', () => { state.planPage++; renderDay(allMilestones()); paperIn($('#upcoming-list')); });
$('#back-today').addEventListener('click', () => setDate(todayInShanghai()));
$('#prev-month').addEventListener('click', () => { state.viewMonth = shiftMonth(state.viewMonth, -1); renderCalendar(allMilestones()); paperIn($('#calendar-grid')); });
$('#next-month').addEventListener('click', () => { state.viewMonth = shiftMonth(state.viewMonth, 1); renderCalendar(allMilestones()); paperIn($('#calendar-grid')); });
$('#month-picker').addEventListener('change', event => { const month = event.target.value; if (/^\d{4}-\d{2}$/.test(month) && month >= minMonth && month <= maxMonth) { state.viewMonth = month; renderCalendar(allMilestones()); paperIn($('#calendar-grid')); } });
$('#settings-toggle').addEventListener('click', event => { const panel = $('#settings-panel'); panel.hidden = !panel.hidden; event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) { paperIn(panel); $('#due-input').focus(); } });
$('#due-form').addEventListener('submit', event => { event.preventDefault(); const dueDate = $('#due-input').value; if (!parseDate(dueDate)) return; const previous = state.dueDate; state.dueDate = dueDate; if (!persist()) { state.dueDate = previous; return; } render(); $('#due-form').dispatchEvent(new Event('pregnancy:form-saved')); $('#settings-panel').hidden = true; $('#settings-toggle').setAttribute('aria-expanded', 'false'); $('#settings-toggle').focus(); });
$('#reset-due').addEventListener('click', () => { const previous = state.dueDate; state.dueDate = DEFAULT_DUE; if (!persist()) { state.dueDate = previous; return; } render(); $('#due-form').dispatchEvent(new Event('pregnancy:form-saved')); });
$('#custom-form').addEventListener('submit', event => {
  event.preventDefault();
  const title = $('#custom-title').value.trim();
  if (!title) return;
  const description = $('#custom-note').value.trim() || '自行添加的提醒。';
  const id = `custom-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  state.custom.push({ id, title, description, start:state.selected, end:state.selected, isCustom:true, tag:'我的提醒', icon:'edit', windowLabel:'保存在当前浏览器' });
  if (!persist()) { state.custom = state.custom.filter(item => item.id !== id); return; } event.currentTarget.reset(); $('.add-reminder').open = false; render(); paperIn($('#today-list'));
});
$('#export-calendar').addEventListener('click', () => { const remaining = allMilestones().filter(item => !state.done[item.id]); const contents = makeCalendar(remaining).replace('X-WR-CALNAME:孕期参考提醒', 'X-WR-CALNAME:孕期参考提醒 Beta'); const blob = new Blob([contents], { type:'text/calendar;charset=utf-8' }); const url = URL.createObjectURL(blob); const link = el('a'); link.href = url; link.download = '孕期参考提醒-Beta.ics'; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); });

const attachments = attachmentStore(document.documentElement.dataset.environment);
let attachmentURLs = [];
let materialRevision = 0;

function materialCard(record) {
  const card = el('article', 'material-card'); card.dataset.recordId = record.id;
  const header = el('div', 'material-card-header');
  header.append(inkIcon('report'), el('h4', '', record.type), el('span', 'material-source', record.example ? '摘要示例' : '本机记录'));
  const date = el('time', 'material-date', `${formatDate(record.date, true)}${record.time ? ` · ${record.time}` : ''}`);
  date.dateTime = record.date + (record.time ? `T${record.time}` : '');
  card.append(header, date, el('p', 'material-summary', record.summary), el('p', 'material-neutral', '报告摘要，仅供记录；按医生建议复查/咨询。'));
  if (record.attachment) {
    const details = el('details', 'material-attachment');
    details.append(el('summary', '', '查看本机图片附件（可能含个人信息）'));
    const content = el('div'); details.append(content);
    const revision = materialRevision;
    let loaded = false;
    details.addEventListener('toggle', async () => {
      if (!details.open || loaded) return;
      loaded = true;
      try {
        const blob = await attachments.get(record.id);
        if (revision !== materialRevision || !details.isConnected) return;
        if (!blob) { content.textContent = '本机图片已不可用，摘要仍保留。'; return; }
        const url = URL.createObjectURL(blob); attachmentURLs.push(url);
        const image = el('img'); image.src = url; image.alt = '用户主动展开的本机检查图片'; content.append(image);
      } catch { content.textContent = '暂时无法读取本机图片，摘要仍保留。'; loaded = false; }
    });
    card.append(details);
  }
  const del = el('button', 'delete-button', record.example ? '移除这条示例' : '删除本机记录');
  del.type = 'button'; del.dataset.deleteRecord = record.id; del.setAttribute('aria-label', `删除 ${record.date} ${record.type}记录`); card.append(del);
  return card;
}

function renderMaterials() {
  materialRevision++;
  attachmentURLs.forEach(url => URL.revokeObjectURL(url)); attachmentURLs = [];
  const selected = state.records.filter(record => record.date === state.selected);
  $('#material-heading').textContent = state.selected === todayInShanghai() ? '今日重要素材' : '这一天的重要素材';
  $('#insert-material').textContent = state.selected === todayInShanghai() ? '插入今日素材' : '插入当天素材';
  $('#day-material-list').replaceChildren(...selected.map(materialCard));
  if (!selected.length) $('#day-material-list').append(el('p', 'material-empty', '这一天还没有素材。可以在“记录”中插入检查摘要或图片附件。'));
  const records = [...state.records].sort((a,b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  $('#records-list').replaceChildren(...records.map(materialCard));
  $('#exam-timeline-label').textContent = `查看检查与素材时间线 · ${records.length} 条`;
  $('#exam-timeline-list').replaceChildren(...records.map(record => {
    const row = el('button', 'timeline-entry'); row.type = 'button'; row.dataset.goto = record.date;
    row.append(el('span', 'material-date', `${formatDate(record.date, true)}${record.time ? ` · ${record.time}` : ''}`), el('strong', '', record.type), el('span', 'timeline-summary', record.summary));
    row.setAttribute('aria-label', `查看 ${record.date} ${record.type}详情`); return row;
  }));
  if (!records.length) $('#exam-timeline-list').append(el('p', 'material-empty', '还没有检查或素材记录。'));
  if (!records.length) $('#records-list').append(el('p', 'material-empty', '还没有本机素材，写下一个想留住的片刻吧。'));
  if (!$('#material-date').value) $('#material-date').value = state.selected;
}

$('#exam-timeline-list').addEventListener('click', event => { const button = event.target.closest('[data-goto]'); if (button) setDate(button.dataset.goto, true); });

$('#insert-material').addEventListener('click', () => {
  $('#material-date').value = state.selected;
  expandDetails($('.add-material'));
  if (matchMedia('(max-width: 720px)').matches) setMobileView('records');
  else $('#records-heading').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'});
  $('#material-summary').focus({preventScroll:true});
});

$('#material-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = $('#material-status');
  const date = $('#material-date').value;
  const type = $('#material-type').value.trim();
  const summary = $('#material-summary').value.trim();
  const file = $('#material-file').files[0];
  if (!parseDate(date) || !type || !summary) return;
  if (file && (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)) {
    status.textContent = '请选择 8 MB 以内的 JPG、PNG 或 WebP 图片，或移除附件后保存摘要。'; return;
  }
  const button = form.querySelector('button[type=submit]'); button.disabled = true;
  const record = {id:`material-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`, date, time:$('#material-time').value, type, summary, attachment:Boolean(file)};
  try {
    if (file) {
      // Validate decoding before storing; the selected filename is never persisted or shown.
      const bitmap = await createImageBitmap(file); bitmap.close();
      await attachments.put(record.id, file.slice(0, file.size, file.type));
    }
    state.records.push(record);
    if (!persist()) {
      state.records = state.records.filter(item => item.id !== record.id);
      if (file) await attachments.delete(record.id).catch(() => {});
      throw new Error('save failed');
    }
    form.reset(); $('#material-date').value = date; form.dispatchEvent(new Event('pregnancy:form-saved'));
    setDate(date); paperIn($('#records-list')); status.textContent = '已保存到本机。摘要与图片不会上传。';
  } catch { status.textContent = '未能保存，请检查本机存储或图片格式；也可以移除附件后保存摘要。'; }
  finally { button.disabled = false; }
});

for (const list of [$('#day-material-list'), $('#records-list')]) list.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete-record]'); if (!button) return;
  const id = button.dataset.deleteRecord;
  const previous = state.records;
  const record = previous.find(item => item.id === id);
  state.records = previous.filter(item => item.id !== id);
  if (!persist()) { state.records = previous; return; }
  render();
  if (record?.attachment) await attachments.delete(id).catch(() => { $('#material-status').textContent = '摘要已删除；本机附件清理失败，请稍后重试或清理站点数据。'; });
});

render();
persist();
initMealReminders();

window.addEventListener('load', () => initUpdates());
