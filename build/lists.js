'use strict';
/* Fetches today's lists of trackers and of links that go through one, so a new version starts with fresh ones: node build/lists.js */
const fs = require('fs');
const path = require('path');
const { make } = require('../src/main/lists');
const FROM = 'https://raw.githubusercontent.com/easylist/easylist/gh-pages/';

(async () => {
  const texts = await Promise.all(['easylist.txt', 'easyprivacy.txt'].map(async (n) => { const r = await fetch(FROM + n); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.text(); }));
  fs.mkdirSync(path.join(__dirname, '../src/lists'), { recursive: true });
  make(texts, path.join(__dirname, '../src/lists/block.bin'));
  const r = await fetch('https://raw.githubusercontent.com/brave/adblock-lists/master/brave-lists/debounce.json');
  if (!r.ok) throw new Error(`detours: ${r.status}`);
  const detours = (await r.json()).filter((x) => !/dev-pages/.test(x.include[0]));
  if (detours.length < 20) throw new Error('That is not a whole list');
  fs.writeFileSync(path.join(__dirname, '../src/lists/detours.json'), JSON.stringify(detours));
  console.log('src/lists is new');
})();
