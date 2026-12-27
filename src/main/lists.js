'use strict';
/* Turns EasyList and EasyPrivacy, the lists most blockers share, into one file that opens quickly.
   Runs in a process of its own that ends with it, as it takes 130 MB for a moment, and from build/lists.js. */
const fs = require('fs');
const { FiltersEngine } = require('@ghostery/adblocker');

function make(texts, to) {
  for (const t of texts) if (!/^\[Adblock/.test(t) || t.length < 500000) throw new Error('That is not a whole list');
  const engine = FiltersEngine.parse(texts.join('\n'), { enableCompression: false, loadExtendedSelectors: false });
  fs.writeFileSync(`${to}.tmp`, engine.serialize());
  fs.renameSync(`${to}.tmp`, to);
}

if (process.parentPort) { const [to, ...from] = process.argv.slice(2); make(from.map((f) => fs.readFileSync(f, 'utf8')), to); process.exit(0); }
module.exports = { make };
