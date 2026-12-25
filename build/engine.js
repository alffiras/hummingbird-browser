'use strict';
/* Chooses the engine for the next build: node build/engine.js
   Takes the newest Electron, but moves to a new main version only when that has been out for three weeks. When there is
   something newer it installs it, raises the last number of our own version and prints "changed". */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { newer } = require('../src/main/version');

const DAY = 86400000, root = path.join(__dirname, '..'), npm = (...a) => execFileSync('npm', a, { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });

/** The version to use, from the dates each one came out. */
function choose(times, now) {
  const all = Object.keys(times).filter((v) => /^\d+\.\d+\.\d+$/.test(v)), major = (v) => +v.split('.')[0];
  const settled = all.filter((v) => { const first = times[`${major(v)}.0.0`]; return first && now - Date.parse(first) > 21 * DAY; });
  return settled.reduce((best, v) => (!best || newer(v, best) ? v : best), '');
}

async function main() {
  const r = await fetch('https://registry.npmjs.org/electron');
  if (!r.ok) throw new Error(`npm answered ${r.status}`);
  const want = choose((await r.json()).time, Date.now());
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8')), have = lock.packages['node_modules/electron'].version;
  if (!want || !newer(want, have)) return console.log('same');
  npm('install', '--save-dev', `electron@^${want}`);
  npm('version', ...(/-test\./.test(require('../package.json').version) ? ['prerelease'] : ['patch']), '--no-git-tag-version');
  console.log('changed');
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { choose };
