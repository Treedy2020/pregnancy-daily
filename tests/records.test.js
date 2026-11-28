import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EXAM_RECORD, normalizeRecords } from '../records.js';

test('old saved settings gain only the requested anonymous examination summary', () => {
  const records = normalizeRecords(undefined);
  assert.equal(records.length, 1);
  assert.equal(records[0].date, '2026-11-28');
  assert.equal(records[0].time, '14:11');
  assert.equal(records[0].type, '超声检查');
  assert.equal(records[0].summary, '早孕40天；子宫浆膜下肌瘤；左卵巢内单房囊性包块（O-RADS 2类）；右侧卵巢未见明显异常（O-RADS 1类）。');
  assert.equal(records[0].attachment, false);
  records[0].summary = 'edited';
  assert.notEqual(EXAM_RECORD.summary, 'edited');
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
    for (const file of ['index.html','styles.css','app.js','calendar.js','records.js','visuals.js','icons/app.svg']) {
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
