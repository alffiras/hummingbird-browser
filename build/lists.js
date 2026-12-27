'use strict';
/* Fetches today's lists of trackers and of links that go through one, so a new version starts with fresh ones: node build/lists.js */
const fs = require('fs');
const path = require('path');
const { make } = require('../src/main/lists');
const FROM = 'https://raw.githubusercontent.com/easylist/easylist/gh-pages/';

/** GitHub sometimes has no answer for a moment. */
async function get(url, again = 4) {
  const r = await fetch(url).catch((e) => ({ status: e.message }));
  if (r.ok) return r;
  if (!again) throw new Error(`${url}: ${r.status}`);
  await new Promise((done) => setTimeout(done, 8000));
  return get(url, again - 1);
}

(async () => {
  const texts = await Promise.all(['easylist.txt', 'easyprivacy.txt'].map(async (n) => (await get(FROM + n)).text()));
  fs.mkdirSync(path.join(__dirname, '../src/lists'), { recursive: true });
  make(texts, path.join(__dirname, '../src/lists/block.bin'));
  const r = await get('https://raw.githubusercontent.com/brave/adblock-lists/master/brave-lists/debounce.json');
  const detours = (await r.json()).filter((x) => !/dev-pages/.test(x.include[0]));
  if (detours.length < 20) throw new Error('That is not a whole list');
  fs.writeFileSync(path.join(__dirname, '../src/lists/detours.json'), JSON.stringify(detours));
  console.log('src/lists is new');
})();
