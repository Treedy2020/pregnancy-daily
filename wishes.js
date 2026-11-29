import { parseDate } from './calendar.js?v=20261129-prod10';

// A conventional zodiac date range for a personal wish, never a delivery target.
export function leoWish(dueDate) {
  if (!parseDate(dueDate)) return null;
  const year = dueDate.slice(0, 4);
  const start = `${year}-07-23`;
  const end = `${year}-08-22`;
  const within = dueDate >= start && dueDate <= end;
  return {
    start, end, within,
    range: `${year} 年 7 月 23 日–8 月 22 日 · 常见星座日期，仅作心愿参考`,
    note: within
      ? '当前预产期在常见狮子座日期内，但预产期只是估算，出生日期仍有不确定性。'
      : '当前预产期不在常见狮子座日期内，也没关系，每一天到来的你都值得期待。'
  };
}

export const WISH_PRIORITY = '足月优先：希望健康、尽量足孕足月，按医生建议随访，以母婴安全为准。';
export const WISH_NOTE = '如果自然进入狮子座区间，当然开心；星座只是小心愿，不为星座推迟或改变检查、治疗和分娩安排。';
