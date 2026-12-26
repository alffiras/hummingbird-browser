// A made-up Windows PC with other browsers on it, for the tests of moving in. Nothing in it is anyone's.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { DatabaseSync } = require('node:sqlite');
const HOUR = 36e5, chromeTime = (ms) => BigInt(Math.round(ms) + 11644473600000) * 1000n;
/** A square picture in one colour. */
function png([r, g, b], n = 32) {
  const crc = (d) => { let c = ~0; for (const v of d) { c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const part = (t, d) => { const x = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(x.length + 8); o.writeUInt32BE(d.length); x.copy(o, 4); o.writeUInt32BE(crc(x), x.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(n); head.writeUInt32BE(n, 4); head.set([8, 2], 8);
  const row = Buffer.concat([Buffer.from([0]), ...Array(n).fill(Buffer.from([r, g, b]))]);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), part('IDAT', zlib.deflateSync(Buffer.concat(Array(n).fill(row)))), part('IEND', Buffer.alloc(0))]);
}
const put = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); };
const node = (x) => (x[1] instanceof Array ? { type: 'folder', name: x[0], children: x[1].map(node) } : { type: 'url', name: x[0], url: x[1] });
const marks = ({ bar = [], other = [] }) => JSON.stringify({ roots: { bookmark_bar: node(['Bookmarks bar', bar]), other: node(['Other bookmarks', other]), synced: node(['Mobile bookmarks', []]) } });
const color = (s) => [...s].reduce((a, c) => [(a[1] + c.charCodeAt(0) * 7) % 220, (a[2] + 31) % 200, (a[0] * 3 + 17) % 230], [40, 90, 160]);

/** visits: [url, title, times, hours ago] */
function chrome(dir, { bar, other, account, visits = [], icons = [] }) {
  if (bar || other) put(path.join(dir, 'Bookmarks'), marks({ bar, other }));
  if (account) put(path.join(dir, 'AccountBookmarks'), marks(account));
  fs.mkdirSync(dir, { recursive: true });
  const h = new DatabaseSync(path.join(dir, 'History')); h.exec('CREATE TABLE urls(id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER, typed_count INTEGER, last_visit_time INTEGER, hidden INTEGER DEFAULT 0)');
  const add = h.prepare('INSERT INTO urls(url,title,visit_count,typed_count,last_visit_time,hidden) VALUES(?,?,?,?,?,?)'); h.exec('BEGIN'); for (const [u, t, n, ago, hidden = 0] of visits) add.run(u, t, n, 0, chromeTime(Date.now() - ago * HOUR), hidden); h.exec('COMMIT'); h.close();
  const f = new DatabaseSync(path.join(dir, 'Favicons')); f.exec('CREATE TABLE icon_mapping(id INTEGER PRIMARY KEY, page_url TEXT, icon_id INTEGER); CREATE TABLE favicon_bitmaps(id INTEGER PRIMARY KEY, icon_id INTEGER, image_data BLOB, width INTEGER); CREATE INDEX a ON icon_mapping(page_url)');
  icons.forEach((u, i) => { f.prepare('INSERT INTO icon_mapping(page_url,icon_id) VALUES(?,?)').run(u, i); for (const w of [16, 32]) f.prepare('INSERT INTO favicon_bitmaps(icon_id,image_data,width) VALUES(?,?,?)').run(i, png(color(u), w), w); }); f.close();
}

function firefox(dir, { bar = [], visits = [], icons = [] }) {
  put(path.join(dir, 'profiles.ini'), '[Install4F96]\nDefault=Profiles/ab12cd34.default-release\n\n[Profile0]\nName=default-release\nIsRelative=1\nPath=Profiles/ab12cd34.default-release\n');
  const at = path.join(dir, 'Profiles/ab12cd34.default-release'); fs.mkdirSync(at, { recursive: true });
  const d = new DatabaseSync(path.join(at, 'places.sqlite')); d.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; CREATE TABLE moz_places(id INTEGER PRIMARY KEY, url TEXT, title TEXT, visit_count INTEGER DEFAULT 0, hidden INTEGER DEFAULT 0, typed INTEGER DEFAULT 0, last_visit_date INTEGER); CREATE TABLE moz_bookmarks(id INTEGER PRIMARY KEY, type INTEGER, fk INTEGER, parent INTEGER, position INTEGER, title TEXT, guid TEXT)');
  const place = (u, t, n = 0, ago) => Number(d.prepare('INSERT INTO moz_places(url,title,visit_count,last_visit_date) VALUES(?,?,?,?)').run(u, t, n, n ? BigInt(Math.round(Date.now() - ago * HOUR)) * 1000n : null).lastInsertRowid);
  const mark = (type, fk, parent, i, t, guid = '') => Number(d.prepare('INSERT INTO moz_bookmarks(type,fk,parent,position,title,guid) VALUES(?,?,?,?,?,?)').run(type, fk, parent, i, t, guid).lastInsertRowid);
  for (const v of visits) place(...v);
  const root = mark(2, null, 0, 0, '', 'root________'), grow = (l, p) => l.forEach(([name, x], i) => { if (x instanceof Array) grow(x, mark(2, null, p, i, name)); else mark(1, place(x, name), p, i, name); });
  grow([['Mozilla Firefox', [['Get Help', 'https://support.mozilla.org/products/firefox']]]], mark(2, null, root, 0, 'menu', 'menu________'));
  grow(bar, mark(2, null, root, 1, 'toolbar', 'toolbar_____'));
  const f = new DatabaseSync(path.join(at, 'favicons.sqlite')); f.exec('CREATE TABLE moz_icons(id INTEGER PRIMARY KEY, icon_url TEXT, width INTEGER, data BLOB); CREATE TABLE moz_pages_w_icons(id INTEGER PRIMARY KEY, page_url TEXT); CREATE TABLE moz_icons_to_pages(page_id INTEGER, icon_id INTEGER)');
  icons.forEach((u, i) => { f.prepare('INSERT INTO moz_icons VALUES(?,?,?,?)').run(i, `${u}i.png`, 32, png(color(u))); f.prepare('INSERT INTO moz_pages_w_icons VALUES(?,?)').run(i, u); f.prepare('INSERT INTO moz_icons_to_pages VALUES(?,?)').run(i, i); }); f.close();
  return d; // still open, as when Firefox is running: what was saved last is only in the file beside it
}
module.exports = { chrome, firefox, png, put };
