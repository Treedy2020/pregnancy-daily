// Export only tracked public application assets. Never publish .private or tests.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd:root, encoding:'utf8'}).trim();
const updatedAt = execFileSync('git', ['show', '-s', '--format=%cI', 'HEAD'], {cwd:root, encoding:'utf8'}).trim();
const output = path.join(root, '.site');
fs.rmSync(output, {recursive:true, force:true});
fs.mkdirSync(output, {recursive:true});
const files = execFileSync('git', ['ls-files', '-z'], {cwd:root, encoding:'utf8'}).split('\0').filter(Boolean);
for (const file of files) {
  if (!/^(?:beta\/)?(?:[^/]+\.(?:js|css|html|json|webmanifest)|icons\/.*\.(?:svg|png))$/.test(file) || file === 'package.json') continue;
  const destination = path.join(output, file);
  fs.mkdirSync(path.dirname(destination), {recursive:true});
  fs.copyFileSync(path.join(root, file), destination);
}
for (const directory of ['', 'beta/']) {
  const versionPath = path.join(output, directory, 'version.json');
  const version = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
  const previousBuild = version.build;
  version.build = `${previousBuild}-${commit.slice(0, 12)}`;
  version.commit = commit; version.updatedAt = updatedAt;
  for (const name of fs.readdirSync(path.join(output, directory))) {
    if (!/\.(?:js|css|html)$/.test(name)) continue;
    const file = path.join(output, directory, name);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll(previousBuild, version.build));
  }
  fs.writeFileSync(versionPath, JSON.stringify(version, null, 2) + '\n');
}
fs.writeFileSync(path.join(output, '.nojekyll'), '');
console.log(`Prepared Pages prod/Beta at ${commit}`);
