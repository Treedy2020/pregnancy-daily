export const DEFAULT_DUE = '2027-07-26';
export const EXAM_DATE = '2026-11-28';
const DAY = 86_400_000;

export function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

export function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(value, days) {
  const date = parseDate(value);
  if (!date || !Number.isInteger(days)) throw new Error('Invalid date or day offset');
  return isoDate(new Date(date.getTime() + days * DAY));
}

export function daysBetween(from, to) {
  const a = parseDate(from);
  const b = parseDate(to);
  if (!a || !b) throw new Error('Invalid date');
  return Math.round((b.getTime() - a.getTime()) / DAY);
}

export function todayInShanghai(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = type => parts.find(part => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function gestation(date, dueDate = DEFAULT_DUE) {
  const days = 280 + daysBetween(dueDate, date);
  return { days, weeks: Math.floor(days / 7), remainder: ((days % 7) + 7) % 7, untilDue: daysBetween(date, dueDate) };
}

export function formatDate(date, includeYear = false) {
  const d = parseDate(date);
  if (!d) return '';
  return `${includeYear ? `${d.getUTCFullYear()} 年 ` : ''}${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`;
}

export function formatWindow(start, end) {
  if (start === end) return formatDate(start, true);
  const a = parseDate(start), b = parseDate(end);
  return `${formatDate(start, true)} – ${formatDate(end, a.getUTCFullYear() !== b.getUTCFullYear())}`;
}

export function buildMilestones(dueDate = DEFAULT_DUE) {
  if (!parseDate(dueDate)) throw new Error('Invalid due date');
  const start = addDays(dueDate, -280);
  const at = n => addDays(start, n);
  return [
    { id:'early-review', title:'联系产科，安排早孕复查', tag:'优先处理', icon:'spark', important:true, start:EXAM_DATE, end:'2026-12-12', alertDate:'2026-12-05', description:'11 月 28 日超声见孕囊和卵黄囊，未见明显胚芽。请尽快联系产科确定复查时间；经阴道超声通常至少间隔 7 天，可与医生讨论 12 月 5 日至 12 日复查。一次未见胚芽不能单独判断妊娠结局。', windowLabel:'尽快联系医生；复查时间以医生安排为准' },
    { id:'booking', title:'咨询建档及首次产检', tag:'产检准备', icon:'report', start:at(42), end:at(90), description:'联系拟分娩医院了解建档及首次产检流程，带上这次超声报告。记得询问肌瘤及卵巢囊性包块是否需要额外随访。', windowLabel:'参考：孕 6 周至 12 周 + 6 天' },
    { id:'first-scan', title:'预约早孕超声筛查（含 NT）', tag:'产前筛查', icon:'scan', start:at(77), end:at(97), description:'孕 11 周至 13 周 + 6 天可进行早孕超声筛查；请提前向医院确认 NT、早孕筛查预约及具体要求。', windowLabel:'参考：孕 11 周至 13 周 + 6 天' },
    { id:'screening', title:'与医生确认产前筛查方案', tag:'产前筛查', icon:'report', start:at(105), end:at(146), description:'中孕期血清学筛查适宜孕 15 周至 20 周 + 6 天。是否选择血清学筛查、无创 DNA 或其他检查，请结合既往筛查和医生建议决定。', windowLabel:'参考：孕 15 周至 20 周 + 6 天' },
    { id:'anatomy', title:'预约中孕期结构超声筛查', tag:'重要检查', icon:'scan', start:at(140), end:at(174), description:'国家卫健委建议在孕 20 周至 24 周 + 6 天接受中孕期超声筛查。医院预约可能较紧张，可提前询问。', windowLabel:'参考：孕 20 周至 24 周 + 6 天' },
    { id:'glucose', title:'咨询妊娠期糖尿病筛查', tag:'重要检查', icon:'report', start:at(168), end:at(196), description:'通常在孕 24 至 28 周进行 75 克口服葡萄糖耐量试验（OGTT）；是否需要空腹以及具体时间请按医院要求准备。', windowLabel:'参考：孕 24 周至 28 周' },
    { id:'visit-28', title:'孕晚期复诊与随访计划', tag:'规律产检', icon:'heart', start:at(196), end:at(223), description:'按产科预约复诊，与医生确认接下来的检查频率、胎动观察方法，以及肌瘤和卵巢包块是否需要复查。', windowLabel:'参考：孕 28 周至 31 周 + 6 天' },
    { id:'visit-32', title:'继续按预约产检', tag:'规律产检', icon:'heart', start:at(224), end:at(251), description:'根据医生安排继续产检，确认胎儿生长情况与后续就诊计划。已经感觉到胎动后，如胎动明显减少或规律改变，应立即联系产科。', windowLabel:'参考：孕 32 周至 35 周 + 6 天' },
    { id:'birth-prep', title:'准备分娩及入院用品', tag:'待产准备', icon:'spark', start:at(245), end:at(258), description:'整理证件、产检资料和待产用品，确认医院联系方式、交通路线与陪同安排；具体分娩计划与产科医生沟通。', windowLabel:'参考：孕 35 周至 36 周 + 6 天' },
    { id:'visit-36', title:'确认临近分娩的复诊安排', tag:'规律产检', icon:'heart', start:at(252), end:at(279), description:'根据产科预约继续随访，确认何时返院。出现疑似破水、明显出血、规律宫缩或胎动减少时，请及时联系产科。', windowLabel:'参考：孕 36 周至 39 周 + 6 天' },
    { id:'due', title:dueDate === DEFAULT_DUE ? '暂估预产期' : '预产期', tag:'预产期', icon:'spark', important:true, start:dueDate, end:dueDate, description:'预产期是估算日期，并不代表宝宝一定在今天出生。请按产科安排持续随访，并留意医生告知的入院信号。', windowLabel:'具体安排以产科医生意见为准' }
  ];
}

export function activeMilestones(date, milestones) {
  return milestones.filter(item => item.start <= date && date <= item.end);
}

// Show concrete reference dates rather than repeating a multi-week window in every cell.
const markerLabels = {
  'early-review': { start:'联系复查', alert:'复查参考', end:'复查参考末' },
  booking: { start:'咨询建档' },
  'first-scan': { start:'NT窗口', end:'NT窗口末' },
  screening: { start:'产筛咨询', end:'产筛窗口末' },
  anatomy: { start:'结构超声', end:'超声窗口末' },
  glucose: { start:'糖耐筛查', end:'糖耐窗口末' },
  'visit-28': { start:'孕晚期产检' },
  'visit-32': { start:'预约产检' },
  'birth-prep': { start:'待产准备' },
  'visit-36': { start:'临产复诊' },
  due: { start:'预产期' }
};

export function calendarMarkers(date, milestones) {
  const markers = [];
  for (const item of milestones) {
    const labels = markerLabels[item.id];
    const mark = (label, kind) => markers.push({ id:item.id, date, label, title:item.title, kind });
    if (item.isCustom && item.start === date) mark(item.title, 'custom');
    else if (labels) {
      if (item.start === date && labels.start) mark(labels.start, 'start');
      if (item.alertDate === date && item.alertDate !== item.start && labels.alert) mark(labels.alert, 'reference');
      if (item.end === date && item.end !== item.start && labels.end) mark(labels.end, 'end');
    }
  }
  return markers.sort((a, b) => Number(b.kind === 'custom') - Number(a.kind === 'custom'));
}

export function upcomingMarkers(date, milestones) {
  const dates = new Set();
  for (const item of milestones) {
    for (const candidate of [item.start, item.alertDate, item.end]) if (candidate && candidate > date) dates.add(candidate);
  }
  return [...dates].sort().flatMap(day => calendarMarkers(day, milestones));
}

function escapeIcs(value) {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

// RFC 5545 folds at 75 octets; do not split Chinese UTF-8 characters.
function foldIcsLine(line) {
  const encoder = new TextEncoder();
  const chunks = [];
  let current = '';
  let length = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (length + size > 75) { chunks.push(current); current = ' '; length = 1; }
    current += char; length += size;
  }
  chunks.push(current);
  return chunks.join('\r\n');
}

export function makeCalendar(milestones, now = new Date()) {
  const timestamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Together//Pregnancy Daily//ZH-CN','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:孕期参考提醒','BEGIN:VTIMEZONE','TZID:Asia/Shanghai','BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:+0800','TZOFFSETTO:+0800','TZNAME:CST','END:STANDARD','END:VTIMEZONE'];
  for (const event of milestones) {
    const day = (event.alertDate || event.start).replace(/-/g, '');
    const summary = escapeIcs(`参考提醒：${event.title}`);
    const description = escapeIcs(`${event.description}\n参考窗口：${formatWindow(event.start, event.end)}。日历中的 09:00 是提醒时间，不代表门诊预约；请以医生和医院安排为准。`);
    lines.push('BEGIN:VEVENT',`UID:${event.id}-${day}@pregnancy-daily`,`DTSTAMP:${timestamp}`,`DTSTART;TZID=Asia/Shanghai:${day}T090000`,`DTEND;TZID=Asia/Shanghai:${day}T091500`,`SUMMARY:${summary}`,`DESCRIPTION:${description}`,'TRANSP:TRANSPARENT','BEGIN:VALARM','TRIGGER:-PT0M','ACTION:DISPLAY',`DESCRIPTION:${summary}`,'END:VALARM','END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
