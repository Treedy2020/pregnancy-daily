import { gestation } from './calendar.js?v=20261129-prod10';

// Illustrative phases, never measurements or evidence of a clinical outcome.
const phases = [
  {id:'before', from:-Infinity, title:'先照顾好自己', caption:'把期待，轻轻放在心里。', sketch:'轻轻期待', focus:'按自己的节奏，好好生活'},
  {id:'beginning', from:0, title:'小小的开始', caption:'一点点期待，陪你走过今天。', sketch:'小小开始', focus:'慢慢吃饭，给自己一点休息'},
  {id:'early', from:28, title:'悄悄长大的日子', caption:'不用着急，一天一天来。', sketch:'一点一点', focus:'照顾好自己，按医生建议随访'},
  {id:'middle', from:98, title:'一起慢慢长大', caption:'把平凡的今天，也轻轻收好。', sketch:'慢慢长大', focus:'规律吃饭，按医生安排产检'},
  {id:'late', from:196, title:'越来越近的相遇', caption:'放慢一点，让今天舒服一点。', sketch:'轻轻相伴', focus:'留意身体变化，按医生建议随访'},
  {id:'term', from:259, title:'温柔地等你', caption:'相遇有自己的时间，安全最重要。', sketch:'温柔等待', focus:'按产科安排随访，准备好待产用品'},
  {id:'due', from:280, title:'继续安心相伴', caption:'预产期是估算，继续按医生安排随访。', sketch:'继续陪伴', focus:'出生时间以实际为准，按医生安排随访'}
];

export function growthForDate(date, dueDate) {
  const { days } = gestation(date, dueDate);
  const phase = phases.findLast(item => days >= item.from);
  const progress = Math.max(0, Math.min(1, days / 280));
  const seed = days < 98;
  return {
    ...phase, days, seed,
    dayLabel: days < 0 ? '孕期开始前' : days >= 280 ? '预产期及之后' : `孕期第 ${days + 1} 天`,
    belly: Math.round(28 + progress * 44),
    center: Math.round(167 + progress * 28),
    ring: Math.round(21 + progress * 33),
    scale: Number((.42 + progress * .75).toFixed(3))
  };
}
