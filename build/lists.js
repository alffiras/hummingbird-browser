'use strict';
/* Fetches today's lists, so a new version starts with fresh ones: node build/lists.js */
const fs = require('fs');
const path = require('path');
const { make } = require('../src/main/lists');
const FROM = 'https://raw.githubusercontent.com/easylist/easylist/gh-pages/';

(async () => {
  const texts = await Promise.all(['easylist.txt', 'easyprivacy.txt'].map(async (n) => { const r = await fetch(FROM + n); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.text(); }));
  fs.mkdirSync(path.join(__dirname, '../src/lists'), { recursive: true });
  make(texts, path.join(__dirname, '../src/lists/block.bin'));
  console.log('src/lists/block.bin is new');
})();
