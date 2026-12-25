'use strict';
/* Turns EasyList and EasyPrivacy, the lists most blockers share, into one file that opens quickly.
   Runs as a worker inside the browser, so nothing waits for it, and from build/lists.js. */
const fs = require('fs');
const { parentPort, workerData } = require('worker_threads');
const { FiltersEngine } = require('@ghostery/adblocker');

function make(texts, to) {
  for (const t of texts) if (!/^\[Adblock/.test(t) || t.length < 500000) throw new Error('That is not a whole list');
  const engine = FiltersEngine.parse(texts.join('\n'), { enableCompression: false, loadExtendedSelectors: false });
  fs.writeFileSync(`${to}.tmp`, engine.serialize());
  fs.renameSync(`${to}.tmp`, to);
}

if (parentPort && workerData?.to) { make(workerData.texts, workerData.to); parentPort.postMessage('done'); }
module.exports = { make };
