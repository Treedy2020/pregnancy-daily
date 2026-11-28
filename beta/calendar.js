export const DEFAULT_DUE = '2027-07-26';
export const EXAM_DATE = '2026-11-28';
export const PRENATAL_DISCLAIMER = '仅供参考，具体以产科医生/医院安排为准。';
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
  const visit = (id, week, title, fields) => ({
    id, title, tag:'产检参考', icon:'report', isPrenatal:true,
    start:at(week * 7), end:at(week * 7 + 6),
    windowLabel:`参考：孕 ${week} 周`, ...fields
  });
  const basic = '基础项目（血压、体重、宫底高度、腹围、胎心率）';
  const movement = '可向产科了解每天数胎动的方法；胎动明显减少或规律改变时及时联系产科。';
  return [
    { id:'early-review', title:'联系产科，安排早孕复查', tag:'优先处理', icon:'spark', important:true, start:EXAM_DATE, end:'2026-12-12', alertDate:'2026-12-05', description:'11 月 28 日超声见孕囊和卵黄囊，未见明显胚芽。请尽快联系产科确定复查时间；经阴道超声通常至少间隔 7 天，可与医生讨论 12 月 5 日至 12 日复查。一次未见胚芽不能单独判断妊娠结局。', windowLabel:'尽快联系医生；复查时间以医生安排为准' },
    { id:'booking', title:'咨询建档及首次产检', tag:'产检准备', icon:'report', start:at(42), end:at(90), description:'联系拟分娩医院了解建档及首次产检流程，带上这次超声报告。记得询问肌瘤及卵巢囊性包块是否需要额外随访。', windowLabel:'参考：孕 6 周至 12 周 + 6 天' },
    visit('early-checkup', 5, '第 1 次 · 早孕验血与超声', {end:at(56), windowLabel:'参考：孕 5–8 周', markerLabel:'早孕产检', description:'早孕验血、B超 / 阴超。', purpose:'确认怀孕、妊娠位置和胚胎数量，评估并排除宫外孕。', fasting:'通常不需空腹，验血项目以医院要求为准。', notes:'腹部B超可能需要憋尿；阴超通常不需憋尿，请提前确认检查方式。'}),
    visit('first-scan', 12, '第 2 次 · 12 周建档与 NT', {summary:'建档与 NT 参考节点，可提前挂号并准备资料。', start:at(77), end:at(97), alertDate:at(84), windowLabel:'参考：12 周产检；NT 窗口孕 11–13 周 + 6 天', description:'建档、血压、身高体重、高危因素评估、血常规、肝肾功能、尿常规、地贫、心电图、NT 等。', purpose:'了解常见疾病与妊娠风险；NT 观察胎儿颈后透明层厚度，评估染色体异常风险，筛查不能代替诊断。', fasting:'部分抽血项目可能需要空腹，请向医院确认。', notes:'项目较多，可提前挂号；建档带好既往B超报告、夫妻双方身份证等医院要求的资料。'}),
    visit('screening', 16, '第 3 次 · 唐筛与四维预约', {start:at(105), end:at(146), alertDate:at(112), windowLabel:'参考：16 周；唐筛窗口孕 15–20 周 + 6 天', description:'唐氏综合征筛查（唐筛），咨询并预约四维 / 结构超声。', purpose:'筛查染色体异常风险；唐筛、无创 DNA 或其他方案结合既往检查与医生建议选择。', fasting:'部分项目可能需要空腹，以医院告知为准。', notes:'若医院要求空腹，可询问前晚 22:00 后至抽血前的禁食安排；饮水要求需另行确认，不自行长时间禁水。可预约较早时段。'}),
    visit('anatomy', 20, '第 4 次 · 四维 / 大排畸', {end:at(168), windowLabel:'参考：孕 20–24 周', description:'四维彩超 / 中孕期结构超声（大排畸）。', purpose:'观察胎儿肢体及主要脏器发育，筛查结构异常；超声不能排除所有异常。', fasting:'通常不需空腹，合并其他项目时先向医院确认。', notes:'可按医院建议在检查前半小时适量走动、放松心情。是否进食或少量巧克力促进胎动需结合血糖和医生意见，无需特意吃甜食。'}),
    visit('glucose', 24, '第 5 次 · 糖耐量筛查', {end:at(196), windowLabel:'参考：24 周节点；常见安排在孕 24–28 周', description:'糖耐量筛查（OGTT / 糖筛），与唐氏筛查不同。', purpose:'评估妊娠期糖尿病风险，以便医生管理血糖，降低巨大儿、早产等相关风险。', fasting:'糖耐检查通常需要空腹，具体时长、饮水与用药按医院要求确认。', notes:'可提前预约。询问前晚 22:00 后禁食、次日上午 3 次抽血的具体流程；不要自行长时间禁水，抽血间隔能否饮水、走动或进食以医院要求为准。'}),
    visit('visit-28', 28, '第 6 次 · 超声 / 小排畸', {end:at(224), windowLabel:'参考：孕 28–32 周', description:'B超检查 / 小排畸。', purpose:'观察较晚出现的发育异常、胎位、胎盘成熟度和羊水情况。', fasting:'通常不需空腹，具体按检查项目确认。', notes:'检查前半小时可按身体情况和医院建议适量走动，便于超声观察。'}),
    visit('visit-30', 30, '第 7 次 · 浮肿与基础检查', {markerLabel:'30周产检', description:`浮肿检查、${basic}。`, purpose:'了解孕妈和胎儿状态，评估异常并安排随访。', fasting:'通常不需空腹，合并抽血项目时先确认。', notes:movement}),
    visit('visit-32', 32, '第 8 次 · 胎心监测与基础检查', {description:`胎心监测、${basic}。`, purpose:'了解胎儿状态，评估是否需要进一步检查。', fasting:'通常不需空腹，具体按医院安排。', notes:`${movement} 胎监前是否适量走动让宝宝活动，按自身情况和医院建议决定；开始胎监的孕周可能因人而异。`}),
    visit('visit-34', 34, '第 9 次 · 胎儿体重评估', {markerLabel:'34周产检', description:`评估胎儿体重、胎心监测、${basic}。`, purpose:'评估胎儿生长发育情况。', fasting:'通常不需空腹，具体按医院安排。', notes:'胎位或估计体重需要进一步关注时，按医生建议调整饮食或随访，不自行限食或过量进补。'}),
    { id:'birth-prep', title:'准备分娩及入院用品', tag:'待产准备', icon:'spark', start:at(245), end:at(258), description:'整理证件、产检资料和待产用品，确认医院联系方式、交通路线与陪同安排；具体分娩计划与产科医生沟通。', windowLabel:'参考：孕 35 周至 36 周 + 6 天' },
    visit('visit-36', 36, '第 10 次 · 胎位与胎心监测', {description:`胎位检查、胎心监测、${basic}。`, purpose:'评估胎位和分娩相关风险，讨论后续安排。', fasting:'通常不需空腹，具体按医院安排。', notes:'最后几周胎位仍可能变化，是否需要处理由产科评估，不自行尝试矫正。'}),
    visit('visit-37', 37, '第 11 次 · 分娩条件评估', {markerLabel:'37周产检', description:`B超、胎心监测、${basic}；必要时骨盆评估 / 内诊。`, purpose:'结合胎位、胎儿大小等评估分娩条件，内诊不是每个人都必须做。', fasting:'通常不需空腹，具体按医院安排。', notes:'内诊可能有不适或疼痛，可提前了解必要性、过程并表达感受；是否进行以医生评估为准。'}),
    ...[38,39,40,41].map(week => visit(`visit-weekly-${week}`, week, `${week} 周 · 每周产检参考`, {markerLabel:`${week}周产检`, description:`胎位检查、胎心监测、${basic}。`, purpose:'持续了解母婴状态，等待生产并评估后续分娩安排。', fasting:'通常不需空腹，具体按医院安排。', notes:'37 周后按医嘱每周随访；这里只列至 41 周的有限参考节点，不代表可以等待到该日期。到达或超过预产期应由产科决定检查频率及分娩安排；疑似破水、明显出血、规律宫缩或胎动减少时及时联系产科。'})),
    { id:'due', title:dueDate === DEFAULT_DUE ? '暂估预产期' : '预产期', tag:'预产期', icon:'spark', important:true, start:dueDate, end:dueDate, description:'预产期是估算日期，并不代表宝宝一定在今天出生。请按产科安排持续随访，并留意医生告知的入院信号。', windowLabel:'具体安排以产科医生意见为准' }
  ];
}

export function milestoneDetails(item) {
  return item.isPrenatal ? `${item.description}\n检查目的：${item.purpose}\n空腹参考：${item.fasting}\n参考注意事项：${item.notes}\n${PRENATAL_DISCLAIMER}` : item.description;
}

export function activeMilestones(date, milestones) {
  return milestones.filter(item => item.start <= date && date <= item.end);
}

// Show concrete reference dates rather than repeating a multi-week window in every cell.
const markerLabels = {
  'early-review': { start:'联系复查', alert:'复查参考', end:'复查参考末' },
  booking: { start:'咨询建档' },
  'first-scan': { start:'NT窗口', alert:'12周产检', end:'NT窗口末' },
  screening: { start:'唐筛窗口', alert:'16周产检', end:'产筛窗口末' },
  anatomy: { start:'结构超声', end:'超声窗口末' },
  glucose: { start:'糖耐筛查' },
  'visit-28': { start:'小排畸窗口', end:'小排畸窗口末' },
  'visit-32': { start:'32周产检' },
  'birth-prep': { start:'待产准备' },
  'visit-36': { start:'36周产检' },
  due: { start:'预产期' }
};

export function calendarMarkers(date, milestones) {
  const markers = [];
  for (const item of milestones) {
    const labels = markerLabels[item.id] || (item.markerLabel ? {start:item.markerLabel} : null);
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
    const description = escapeIcs(`${milestoneDetails(event)}\n参考窗口：${formatWindow(event.start, event.end)}。日历中的 09:00 是提醒时间，不代表门诊预约；请以医生和医院安排为准。`);
    lines.push('BEGIN:VEVENT',`UID:${event.id}-${day}@pregnancy-daily`,`DTSTAMP:${timestamp}`,`DTSTART;TZID=Asia/Shanghai:${day}T090000`,`DTEND;TZID=Asia/Shanghai:${day}T091500`,`SUMMARY:${summary}`,`DESCRIPTION:${description}`,'TRANSP:TRANSPARENT','BEGIN:VALARM','TRIGGER:-PT0M','ACTION:DISPLAY',`DESCRIPTION:${summary}`,'END:VALARM','END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
