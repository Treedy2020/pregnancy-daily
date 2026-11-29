import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { growthForDate } from '../growth.js';
import { addDays, DEFAULT_DUE } from '../calendar.js';
const start = addDays(DEFAULT_DUE, -280);
const at = day => growthForDate(addDays(start, day), DEFAULT_DUE);

test('growth has day one, inclusive phase boundaries and a cautious due-date state', () => {
  for (const [day,id] of [[-1,'before'],[0,'beginning'],[27,'beginning'],[28,'early'],[97,'early'],[98,'middle'],[195,'middle'],[196,'late'],[258,'late'],[259,'term'],[279,'term'],[280,'due'],[310,'due']]) {
    assert.equal(at(day).id,id,`gestational day ${day}`);
  }
  assert.equal(at(0).dayLabel,'孕期第 1 天');
  assert.equal(at(39).dayLabel,'孕期第 40 天');
  assert.equal(at(97).seed,true);
  assert.equal(at(98).seed,false);
  assert.match(at(280).caption,/估算.*医生安排/);
  assert.doesNotMatch(at(310).title + at(310).caption,/已经出生|保证健康|保证足月/);
});

test('drawn belly and growth ring vary by date and due-date settings; overdue art stays bounded', () => {
  assert.ok(at(0).belly < at(40).belly);
  assert.ok(at(98).ring < at(196).ring);
  assert.ok(at(196).scale < at(259).scale);
  assert.equal(at(280).scale,at(310).scale);
  const moved = growthForDate(addDays(start,98),addDays(DEFAULT_DUE,1));
  assert.equal(moved.id,'early');
  assert.equal(moved.days,97);
});

test('both homes provide the dynamic illustration and cache local growth dependencies', async () => {
  for (const [dir,env] of [['','prod'],['beta/','beta']]) {
    const read = name => readFile(new URL(`../${dir}${name}`,import.meta.url),'utf8');
    const html = await read('index.html');
    assert.match(html,/id="hero-title">今天/);
    assert.match(html,/id="growth-visual"/);
    assert.match(html,/id="today-focus"/);
    assert.ok(html.indexOf('id="today-list"') < html.indexOf('class="day-materials"'));
    assert.match(html,/<details class="meal-card"/);
    assert.doesNotMatch(html,/把重要的事记下来，一起安心地期待/);
    assert.match(await read('sw.js'),new RegExp(`growth.js\\?v=20261129-${env}10`));
    assert.match(await read('growth.js'),new RegExp(`calendar.js\\?v=20261129-${env}10`));
  }
  const prod = await readFile(new URL('../growth.js',import.meta.url),'utf8');
  const beta = await readFile(new URL('../beta/growth.js',import.meta.url),'utf8');
  assert.equal(prod.replaceAll('20261129-prod10','20261129-beta10'),beta);
});
