import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('both PWAs include the same interruptible motion and reduced-motion fallback offline', async () => {
  assert.equal(await read('motion.js'), await read('beta/motion.js'));
  const interactionStyles = css => css.slice(css.indexOf('/* Shared paper / ink'));
  assert.equal(interactionStyles(await read('styles.css')), interactionStyles(await read('beta/styles.css')));
  for (const [dir, environment] of [['', 'prod'], ['beta/', 'beta']]) {
    const html = await read(`${dir}index.html`);
    const app = await read(`${dir}app.js`);
    const css = await read(`${dir}styles.css`);
    const motion = await read(`${dir}motion.js`);
    assert.match(app, /initMotion\(\)/);
    assert.match(app, /captureGrowth\(\)/);
    assert.match(app, /revealGrowth\(previousGrowth\)/);
    assert.match(await read(`${dir}sw.js`), new RegExp(`motion.js\\?v=20261129-${environment}10`));
    assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
    assert.match(css, /\.reduced-motion[^}]*animation:none!important/);
    assert.match(motion, /preference.addEventListener\('change', sync\)/);
    assert.match(motion, /animation.cancel\(\)/);
    assert.doesNotMatch(motion, /requestAnimationFrame|getBoundingClientRect|offsetHeight|setInterval/);
    assert.doesNotMatch(motion + html, /\p{Extended_Pictographic}/u);
    for (const view of ['today', 'calendar', 'plans', 'records']) {
      assert.match(html, new RegExp(`data-view="${view}"`));
    }
    for (const id of ['settings-toggle', 'calendar-grid', 'insert-material', 'material-form', 'meal-enabled', 'meal-period', 'export-meals']) {
      assert.match(html, new RegExp(`id="${id}"`));
    }
    assert.match(html, /class="environment-links" aria-label="版本入口"/);
    assert.match(css, /@keyframes interaction-ink/);
    assert.match(css, /\.mobile-nav button::after/);
    assert.match(css, /\.calendar-number::before/);
  }
});
