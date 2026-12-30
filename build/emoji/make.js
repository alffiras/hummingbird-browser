'use strict';
/* Makes src/main/emoji.txt: every emoji Windows 10 and 11 can draw, with the words it is found by in English and Arabic.
   node build/emoji/make.js <folder with node_modules of cldr-annotations-full and emojibase-data>
   The words are from Unicode's CLDR (Unicode License v3) and emojibase (MIT). */
const fs = require('fs'), path = require('path');
const from = path.join(process.argv[2], 'node_modules'), get = (f) => JSON.parse(fs.readFileSync(path.join(from, f), 'utf8'));
const all = get('emojibase-data/en/data.json'), say = (l) => get(`cldr-annotations-full/annotations/${l}/annotations.json`).annotations.annotations, en = say('en'), ar = say('ar');
const bare = (e) => e.replace(/\ufe0f/g, '');
const GROUPS = [3, 4, 5, 6, 7, 0, 8, 1]; // animals, food, places, things to do, things, faces, signs, people
const rows = [];
for (const g of GROUPS) for (const x of all.filter((o) => o.group === g).sort((a, b) => a.order - b.order)) {
  if (x.version > 12.1 || x.type !== 1 && !x.emoji.includes('\ufe0f')) continue; // newer ones are an empty box on an older Windows
  if (g === 1 && (x.subgroup > 30 && !/[\u{1f3c0}-\u{1f3cc}\u{1f9d7}-\u{1f9d8}]/u.test(x.emoji))) { if (/\u200d/.test(x.emoji)) continue; } else if (/\u200d/.test(x.emoji) && g === 1) continue;
  const e = en[bare(x.emoji)] || en[x.emoji] || {}, a = ar[bare(x.emoji)] || ar[x.emoji] || {}, name = (e.tts?.[0] || x.label).toLowerCase();
  const words = [...new Set([...(e.default || []), ...(x.tags || [])].map((w) => w.toLowerCase()))].filter((w) => w !== name), arabic = [...new Set([...(a.tts || []), ...(a.default || [])])];
  rows.push([x.emoji, name, words.join(','), arabic.join(',')].join('|'));
}
fs.writeFileSync(path.join(__dirname, '../../src/main/emoji.txt'), rows.join('\n'));
console.log(rows.length, 'emojis');
