import test from 'node:test';
import assert from 'node:assert/strict';
import { careForDate, CARE_NOTE, CARE_ALERT } from '../care.js';
import { addDays, DEFAULT_DUE, buildMilestones, calendarMarkers, makeCalendar } from '../calendar.js';

test('care is available throughout inclusive stage ranges and follows the saved due date', () => {
  const at = days => addDays(DEFAULT_DUE, days - 280);
  for (const [days,id] of [[0,'early'],[40,'early'],[97,'early'],[98,'middle'],[195,'middle'],[196,'late'],[279,'late']]) {
    const stage = careForDate(at(days));
    assert.equal(stage.id, id);
    assert.ok(stage.start <= at(days) && at(days) <= stage.end);
  }
  assert.equal(careForDate('2026-11-28').start, '2026-10-19');
  assert.equal(careForDate('2026-11-28').end, '2027-01-24');
  const moved = careForDate('2026-11-28', '2027-07-27');
  assert.equal(moved.start, '2026-10-20');
  assert.equal(moved.end, '2027-01-25');
  for (const date of [at(-1),at(280),'invalid','2026-02-30']) assert.equal(careForDate(date), null);
  assert.equal(careForDate(at(40), 'invalid'), null);
});

test('early care covers six requested topics, medication consultation and warning signs without HCG interpretation', () => {
  const stage = careForDate('2026-11-17');
  assert.deepEqual(stage.topics.map(item => item.title), ['乳房胀痛','牙痛 / 口腔不适','恶心','疲劳','腹部轻微牵拉感','情绪 / 睡眠']);
  assert.match(stage.topics[1].advice, /牙医和产科.*用药与治疗/);
  assert.match(CARE_ALERT, /腹痛.*出血.*发热.*就医/);
  assert.match(CARE_NOTE, /不构成诊断/);
  assert.doesNotMatch(JSON.stringify(stage), /HCG|翻倍|正常妊娠|确诊/);
  assert.equal(calendarMarkers('2026-11-17', buildMilestones()).length, 0);
  assert.doesNotMatch(makeCalendar(buildMilestones()), /乳房胀痛|牙痛|调养/);
  stage.topics[0].advice = 'changed';
  assert.notEqual(careForDate('2026-11-17').topics[0].advice, 'changed');
});
