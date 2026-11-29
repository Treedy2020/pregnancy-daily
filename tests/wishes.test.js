import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { leoWish, WISH_PRIORITY, WISH_NOTE } from '../wishes.js';
import { buildMilestones, makeCalendar, DEFAULT_DUE } from '../calendar.js';

test('wish follows due year and conventional inclusive dates, without predicting birth', () => {
  for (const year of ['2027','2028','2099']) {
    for (const [day,within] of [['07-22',false],['07-23',true],['08-22',true],['08-23',false]]) {
      const wish = leoWish(`${year}-${day}`);
      assert.equal(wish.within,within);
      assert.equal(wish.start,`${year}-07-23`);
      assert.equal(wish.end,`${year}-08-22`);
      assert.match(wish.note,within ? /只是估算.*不确定性/ : /也没关系/);
    }
  }
  for (const invalid of ['2027-02-29','2027-13-01','invalid']) assert.equal(leoWish(invalid),null);
  assert.match(WISH_PRIORITY,/希望健康.*尽量.*医生建议.*母婴安全/);
  assert.match(WISH_NOTE,/自然进入.*只是小心愿.*不为星座推迟或改变检查、治疗和分娩安排/);
  assert.doesNotMatch(makeCalendar(buildMilestones(DEFAULT_DUE)),/狮子座|星座|小心愿/);
});

test('prod and beta share wish logic and preserve cautious fallback text without emoji', async () => {
  assert.equal((await readFile(new URL('../wishes.js',import.meta.url),'utf8')).replaceAll('20261129-prod10','20261129-beta10'),await readFile(new URL('../beta/wishes.js',import.meta.url),'utf8'));
  for (const dir of ['','beta/']) {
    const html = await readFile(new URL(`../${dir}index.html`,import.meta.url),'utf8');
    assert.match(html,/class="hero-wish".*狮子座宝宝小心愿 · 足月优先/);
    assert.match(html,/id="wish-title">狮子座宝宝小心愿/);
    assert.ok(html.includes(WISH_PRIORITY));
    assert.ok(html.includes(WISH_NOTE));
    assert.doesNotMatch(html,/\p{Extended_Pictographic}/u);
    assert.doesNotMatch(html,/保证足月|保证健康|一定是狮子座|确保足月/);
  }
});
