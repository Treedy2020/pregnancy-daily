import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EXAM_RECORD, HCG_RECORDS, DEFAULT_RECORDS, normalizeRecords, migrateDefaultRecords } from '../records.js';

test('default examinations include only the three requested anonymous summaries', () => {
  const records = normalizeRecords(undefined);
  assert.equal(records.length, 3);
  assert.deepEqual(records.slice(0,2), HCG_RECORDS);
  assert.equal(records[0].date, '2026-11-17');
  assert.equal(records[0].time, '');
  assert.equal(records[0].type, '早期 HCG 检查记录');
  assert.equal(records[0].summary, 'HCG / 血清人绒毛膜促性腺激素：174.00 mIU/mL；报告标记：上升。');
  assert.equal(records[1].date, '2026-11-20');
  assert.equal(records[1].time, '17:08');
  assert.equal(records[1].type, '早期 HCG 复查记录');
  assert.equal(records[1].summary, 'β-HCG / 绒毛膜促性腺激素：944.00 mIU/mL；报告标记：上升。');
  assert.deepEqual(records[2], EXAM_RECORD);
  for (const record of records) {
    assert.equal(record.attachment, false);
    assert.deepEqual(Object.keys(record).sort(), ['id','date','time','type','summary','example','attachment'].sort());
    assert.doesNotMatch(JSON.stringify(record), /姓名|编号|就诊|门诊号|patient|https?:|\.jpg|\.private/i);
  }
  records[2].summary = 'edited';
  assert.notEqual(EXAM_RECORD.summary, 'edited');
});

test('upgrades add HCG once, preserve existing records and do not restore removed defaults', () => {
  const user = {...EXAM_RECORD, id:'local', example:false, summary:'我的摘要'};
  const first = migrateDefaultRecords([user], undefined);
  assert.deepEqual(first.records, [user,...HCG_RECORDS]);
  const afterRemoval = migrateDefaultRecords(first.records.filter(item => item.id !== HCG_RECORDS[0].id), first.seededRecordIds);
  assert.deepEqual(afterRemoval.records, [user,HCG_RECORDS[1]]);
  assert.deepEqual(migrateDefaultRecords([], afterRemoval.seededRecordIds).records, []);
  assert.equal(migrateDefaultRecords(DEFAULT_RECORDS, undefined).records.length, 3);
  assert.equal(migrateDefaultRecords(undefined).records.length, 3);
});

test('deleted examples stay deleted; persisted records reject invalid dates and omit unknown identity fields', () => {
  assert.deepEqual(normalizeRecords([]), []);
  const input = [{...EXAM_RECORD, date:'2026-02-30'}, {...EXAM_RECORD, time:'25:90', name:'not persisted', patientId:'not persisted', attachment:'yes'}];
  const result = normalizeRecords(input);
  assert.equal(result.length, 1);
  assert.equal(result[0].time, '');
  assert.equal(result[0].attachment, false);
  assert.equal('name' in result[0], false);
  assert.equal('patientId' in result[0], false);
});

test('both offline shells cache every versioned module; UI sources contain no emoji glyphs', async () => {
  for (const directory of ['', 'beta/']) {
    for (const file of ['index.html','styles.css','app.js','calendar.js','growth.js','records.js','care.js','wishes.js','meals.js','meals-ui.js','visuals.js','icons/app.svg']) {
      const source = await readFile(new URL(`../${directory}${file}`, import.meta.url), 'utf8');
      assert.doesNotMatch(source, /[\p{Extended_Pictographic}\uFE0F\u270E\u2713\u25CC\u25C7]/u, file);
      if (file === 'index.html' || file.endsWith('.js')) {
        const worker = await readFile(new URL(`../${directory}sw.js`, import.meta.url), 'utf8');
        for (const [, asset] of source.matchAll(/(?:from\s+|(?:src|href)=)['"]\.\/([^'"]+\?v=[^'"]+)['"]/g)) {
          assert.ok(worker.includes(`'./${asset}'`), `uncached ${directory}${asset}`);
        }
      }
    }
  }
});

test('both environments share anonymous records and care rules with local module versions', async () => {
  for (const file of ['records.js','care.js']) {
    const prod = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
    const beta = await readFile(new URL(`../beta/${file}`, import.meta.url), 'utf8');
    assert.equal(prod.replaceAll('20261129-prod10','20261129-beta10'), beta);
  }
});
