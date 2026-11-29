const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const output = path.join(root,'.site');
const commit = execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
for (const [dir,environment,prefix] of [['','production','prod'],['beta/','beta','beta']]) {
  const read = file => fs.readFileSync(path.join(output,dir,file),'utf8');
  const version = JSON.parse(read('version.json'));
  assert.equal(version.commit,commit);
  assert.equal(version.environment,environment);
  assert.ok(version.build.includes(`-${prefix}`));
  assert.ok(version.build.endsWith(`-${commit.slice(0,12)}`));
  assert.ok(Number.isFinite(Date.parse(version.updatedAt)));
  const worker = read('sw.js');
  assert.ok(worker.includes(`const CACHE_NAME = \`\${CACHE_PREFIX}${version.build}\``));
  assert.ok(read('updates.js').includes(`CURRENT_BUILD = '${version.build}'`));
  assert.ok(read('index.html').includes(`app.js?v=${version.build}`));
  for (const name of fs.readdirSync(path.join(output,dir)).filter(name => name.endsWith('.js'))) {
    for (const match of read(name).matchAll(/(?:from|src=)[^\n]*?\.\/[^'"\s]+\?v=([^'"\s]+)/g)) assert.equal(match[1],version.build);
  }
  for (const match of worker.matchAll(/'\.\/([^']+)'/g)) {
    if (!match[1] || match[1].includes('?') || match[1].includes('://')) continue;
    // SW references include its notification target and shell assets only.
    assert.ok(fs.existsSync(path.join(output,dir,match[1])),`${dir}${match[1]} missing`);
  }
}
for (const privatePath of ['.private','.git','tests','scripts','README.md','package.json']) assert.equal(fs.existsSync(path.join(output,privatePath)),false);
console.log(JSON.stringify({status:'passed',commit,metadata:'actual commit, timestamp, environment',versions:'HTML / modules / worker synchronized',privateAssets:'excluded'}));
