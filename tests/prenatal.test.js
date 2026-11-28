import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { buildMilestones, addDays, DEFAULT_DUE, activeMilestones, calendarMarkers, upcomingMarkers, milestoneDetails, makeCalendar, PRENATAL_DISCLAIMER } from '../calendar.js';
import { buildMilestones as betaMilestones } from '../beta/calendar.js';

const at = week => addDays(DEFAULT_DUE, -280 + week * 7);
const list = buildMilestones();
const byId = Object.fromEntries(list.map(item => [item.id,item]));

test('both calendars cover all checkups and keep established IDs and due-date adjustments', () => {
  assert.deepEqual(betaMilestones(),list);
  const weeks = {'early-checkup':5,'first-scan':12,screening:16,anatomy:20,glucose:24,'visit-28':28,'visit-30':30,'visit-32':32,'visit-34':34,'visit-36':36,'visit-37':37};
  const shifted = Object.fromEntries(buildMilestones(addDays(DEFAULT_DUE,7)).map(item => [item.id,item]));
  for (const [id,week] of Object.entries(weeks)) {
    assert.equal(byId[id].alertDate || byId[id].start,at(week));
    assert.equal(shifted[id].start,addDays(byId[id].start,7));
    assert.equal(shifted[id].end,addDays(byId[id].end,7));
    assert.ok(calendarMarkers(at(week),list).some(item => item.id === id));
  }
  for (const week of [38,39,40,41]) {
    assert.ok(calendarMarkers(at(week),list).some(item => item.id === `visit-weekly-${week}`));
    assert.ok(upcomingMarkers(at(37),list).some(item => item.id === `visit-weekly-${week}`));
  }
  assert.ok(!list.some(item => item.id === 'visit-weekly-42'));
  assert.equal(shifted['early-review'].start,byId['early-review'].start);
});

test('ranges remain available on ordinary days without repeated calendar alerts', () => {
  for (const [id,start,end] of [['screening',15,20],['anatomy',20,24],['visit-28',28,32]]) {
    assert.equal(byId[id].start,at(start));
    assert.ok(activeMilestones(at(end),list).some(item => item.id === id));
    const ordinary = addDays(at(start),2);
    assert.ok(activeMilestones(ordinary,list).some(item => item.id === id));
    assert.ok(!calendarMarkers(ordinary,list).some(item => item.id === id));
    assert.ok(!activeMilestones(addDays(byId[id].end,1),list).some(item => item.id === id));
  }
  assert.equal(byId.screening.end,addDays(at(20),6));
  assert.equal(byId.anatomy.end,at(24));
  assert.equal(byId['visit-28'].end,at(32));
  assert.equal(byId.glucose.start,at(24));
  assert.equal(byId.glucose.end,at(28));
});

test('preparation, purposes and caution accompany every checkup without absolute fasting rules', () => {
  for (const item of list.filter(item => item.isPrenatal)) {
    assert.ok(item.purpose && item.fasting && item.notes);
    assert.ok(milestoneDetails(item).includes(PRENATAL_DISCLAIMER));
    assert.match(item.fasting,/通常|可能/);
    assert.match(item.fasting,/确认|医院/);
    assert.doesNotMatch(milestoneDetails(item),/必须憋尿|必须禁水|必须空腹/);
  }
  assert.match(byId['early-checkup'].notes,/憋尿.*阴超通常不需憋尿/);
  assert.match(byId['first-scan'].notes,/B超报告.*夫妻双方身份证/);
  for (const id of ['screening','glucose']) assert.match(byId[id].notes,/22:00.*饮水|22:00.*禁水/);
  assert.match(byId.glucose.description,/糖耐.*OGTT.*与唐氏筛查不同/);
  assert.match(byId.glucose.notes,/3 次抽血.*不要自行长时间禁水/);
  assert.match(byId.anatomy.notes,/巧克力.*血糖.*医生/);
  assert.match(byId['visit-37'].notes,/内诊.*不适或疼痛.*医生评估/);
});

test('ICS exports a single reference event per checkup with preparation and no photo or identity data', async () => {
  const prenatal = list.filter(item => item.isPrenatal);
  const ics = makeCalendar(prenatal).replace(/\r\n /g,'');
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length,prenatal.length);
  for (const item of prenatal) {
    assert.ok(ics.includes(`SUMMARY:参考提醒：${item.title}`));
    assert.ok(ics.includes(item.fasting));
  }
  assert.equal((ics.match(/仅供参考，具体以产科医生\/医院安排为准。/g) || []).length,prenatal.length);
  assert.match(ics,/DTSTART;TZID=Asia\/Shanghai:20270111T090000/);
  assert.match(ics,/DTSTART;TZID=Asia\/Shanghai:20270208T090000/);
  assert.doesNotMatch(ics,/ATTACH|\.jpg|\.private|user-materials|fba22bd|174\.00|944\.00|O-RADS|姓名|就诊号|门诊号/);
  for (const dir of ['', 'beta/']) {
    for (const file of ['calendar.js','app.js','index.html','sw.js']) {
      const source = await readFile(new URL(`../${dir}${file}`,import.meta.url),'utf8');
      assert.doesNotMatch(source,/prenatal-checkup-schedule\.jpg|fba22bd|user-materials|\.private\//);
    }
  }
  const tracked = execFileSync('git',['ls-files'],{cwd:new URL('../',import.meta.url),encoding:'utf8'});
  assert.doesNotMatch(tracked,/\.private\/|prenatal-checkup-schedule\.jpg/);
});
