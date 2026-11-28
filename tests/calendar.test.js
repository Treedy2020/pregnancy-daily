import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DUE, parseDate, addDays, daysBetween, todayInShanghai, gestation, buildMilestones, activeMilestones, dailyCare, makeCalendar } from '../calendar.js';

test('the examination day is 5+5 and the estimated due date is 40+0', () => {
  assert.deepEqual(gestation('2026-11-28'), { days:40, weeks:5, remainder:5, untilDue:240 });
  assert.deepEqual(gestation(DEFAULT_DUE), { days:280, weeks:40, remainder:0, untilDue:0 });
  assert.equal(addDays(DEFAULT_DUE, -280), '2026-10-19');
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(parseDate('2027-02-29'), null);
});

test('today is evaluated in Shanghai time even if the device is elsewhere', () => {
  assert.equal(todayInShanghai(new Date('2026-11-27T16:00:00Z')), '2026-11-28');
  assert.equal(todayInShanghai(new Date('2026-11-27T15:59:59Z')), '2026-11-27');
});

test('recommended screening windows use the specified inclusive gestational days', () => {
  const list = buildMilestones();
  const byId = Object.fromEntries(list.map(item => [item.id, item]));
  assert.deepEqual([byId['early-review'].start, byId['early-review'].alertDate, byId['early-review'].end], ['2026-11-28', '2026-12-05', '2026-12-12']);
  assert.deepEqual([byId['first-scan'].start, byId['first-scan'].end], ['2027-01-04', '2027-01-24']);
  assert.deepEqual([byId.screening.start, byId.screening.end], ['2027-02-01', '2027-03-14']);
  assert.deepEqual([byId.anatomy.start, byId.anatomy.end], ['2027-03-08', '2027-04-11']);
  assert.deepEqual([byId.glucose.start, byId.glucose.end], ['2027-04-05', '2027-05-03']);
  assert.ok(activeMilestones('2027-01-24', list).some(item => item.id === 'first-scan'));
  assert.ok(!activeMilestones('2027-01-25', list).some(item => item.id === 'first-scan'));
});

test('updating the due date moves week-based windows, not the actual examination follow-up', () => {
  const oldList = Object.fromEntries(buildMilestones().map(item => [item.id, item]));
  const newList = Object.fromEntries(buildMilestones('2027-08-02').map(item => [item.id, item]));
  assert.equal(newList['first-scan'].start, addDays(oldList['first-scan'].start, 7));
  assert.equal(newList.glucose.end, addDays(oldList.glucose.end, 7));
  assert.equal(newList['early-review'].start, oldList['early-review'].start);
  assert.equal(newList['early-review'].end, oldList['early-review'].end);
  assert.equal(newList.due.start, '2027-08-02');
});

test('daily care does not instruct people to stop follow-up at the due date', () => {
  assert.match(dailyCare('2026-11-28'), /叶酸/);
  assert.match(dailyCare('2027-07-27'), /持续随访/);
  assert.equal(dailyCare('2026-10-18'), null);
});

test('calendar export has timezone, useful alerts, escaped text and valid UTF-8 line folding', () => {
  const list = buildMilestones();
  list.push({ id:'custom-test', title:'复诊，带报告;确认', description:'第一行\n第二行', start:'2027-02-01', end:'2027-02-01' });
  const ics = makeCalendar(list, new Date('2026-11-28T00:00:00Z'));
  assert.match(ics, /DTSTAMP:20261128T000000Z/);
  assert.match(ics, /DTSTART;TZID=Asia\/Shanghai:20261205T090000/);
  assert.match(ics, /TRIGGER:-PT0M/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, list.length);
  const unfolded = ics.replace(/\r\n /g, '');
  assert.match(unfolded, /复诊\\，带报告\\;确认|复诊，带报告\\;确认/);
  assert.match(unfolded, /第一行\\n第二行/);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, `${Buffer.byteLength(line)}-byte line`);
});
