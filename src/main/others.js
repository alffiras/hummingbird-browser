'use strict';
/* The other browsers on this PC: where they keep bookmarks and history, and how to read them. Nothing of theirs is ever changed.
   Their databases are read from a copy, which works while that browser is open and is thrown away straight after. */
const fs = require('fs');
const path = require('path');
const { isWeb, hostOf, siteName, tidy } = require('./address');

/* name, where its profiles are, its program; all but Firefox are built on Chromium and keep things the same way */
const BROWSERS = [
  ['Chrome', 'local', 'Google/Chrome/User Data', 'Google/Chrome/Application/chrome.exe'],
  ['Edge', 'local', 'Microsoft/Edge/User Data', 'Microsoft/Edge/Application/msedge.exe'],
  ['Brave', 'local', 'BraveSoftware/Brave-Browser/User Data', 'BraveSoftware/Brave-Browser/Application/brave.exe'],
  ['Firefox', 'roaming', 'Mozilla/Firefox', 'Mozilla Firefox/firefox.exe'],
  ['Opera', 'roaming', 'Opera Software/Opera Stable', 'Programs/Opera/opera.exe'],
  ['Opera GX', 'roaming', 'Opera Software/Opera GX Stable', 'Programs/Opera GX/opera.exe'],
  ['Vivaldi', 'local', 'Vivaldi/User Data', 'Vivaldi/Application/vivaldi.exe'],
];
const MARKS = ['Bookmarks', 'AccountBookmarks']; // Chrome keeps those of a signed-in account in a file of their own
const MOST = 4000; // pages of history worth looking at; the best ones come first

/** The folders Windows gives apps, or a made-up PC for the tests. */
function folders(pc) {
  if (pc) return { local: path.join(pc, 'local'), roaming: path.join(pc, 'roaming'), programs: [path.join(pc, 'programs'), path.join(pc, 'local')] };
  if (process.platform !== 'win32') return null;
  const { LOCALAPPDATA: local, APPDATA: roaming, ProgramFiles, 'ProgramFiles(x86)': old } = process.env;
  return local && roaming ? { local, roaming, programs: [ProgramFiles, old, local].filter(Boolean) } : null;
}

const json = async (file) => { try { return JSON.parse(await fs.promises.readFile(file, 'utf8')); } catch { return null; } };
const age = async (...files) => Math.max(0, ...(await Promise.all(files.map((f) => fs.promises.stat(f).then((s) => s.mtimeMs, () => 0)))));
const list = async (dir) => { try { return await fs.promises.readdir(dir); } catch { return []; } };

/** Every browser profile that holds something, the one used last first. */
async function find(pc) {
  const at = folders(pc);
  if (!at) return [];
  const found = [];
  for (const [name, where, data, exe] of BROWSERS) {
    let dirs = [path.join(at[where], data)];
    if (name === 'Firefox') for (const p of await list(path.join(at.local, 'Packages'))) if (p.startsWith('Mozilla.Firefox_')) dirs.push(path.join(at.local, 'Packages', p, 'LocalCache/Roaming', data)); // from the Microsoft Store
    const mine = [];
    for (const dir of dirs) mine.push(...await (name === 'Firefox' ? foxes : chromes)(dir));
    if (!mine.length) continue;
    const logo = await program(at.programs, exe);
    for (const p of mine) found.push({ name, ...logo, ...p, who: mine.length > 1 ? p.who : '' });
  }
  return found.sort((a, b) => b.used - a.used);
}

async function chromes(dir) {
  const known = (await json(path.join(dir, 'Local State')))?.profile?.info_cache || {}, out = [];
  for (const d of new Set(['Default', ...Object.keys(known), '.'])) { // Opera long kept its only profile right in the folder
    if (path.basename(d) !== d || /^(System|Guest) Profile$/.test(d)) continue;
    const at = path.join(dir, d), used = await age(...['History', ...MARKS].map((f) => path.join(at, f)));
    if (used) out.push({ kind: 'chrome', at, used, who: String(known[d]?.name || d).slice(0, 40) });
  }
  return out;
}

async function foxes(dir) {
  const ini = await fs.promises.readFile(path.join(dir, 'profiles.ini'), 'utf8').catch(() => ''), out = [], names = new Map();
  for (const part of ini.split(/^\[/m)) {
    const get = (k) => part.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1].trim();
    if (get('Path')) names.set(path.resolve(dir, get('Path')), get('Name'));
  }
  for (const d of await list(path.join(dir, 'Profiles'))) if (!names.has(path.join(dir, 'Profiles', d))) names.set(path.join(dir, 'Profiles', d), d.replace(/^\w{8}\./, ''));
  for (const [at, who] of names) {
    const used = await age(path.join(at, 'places.sqlite'), path.join(at, 'places.sqlite-wal'));
    if (used) out.push({ kind: 'firefox', at, used, who: String(who || 'Firefox').slice(0, 40) });
  }
  return out;
}

/** Its program, and the large logo Windows shows for it on the Start menu. */
async function program(roots, exe) {
  for (const root of roots) {
    const file = path.join(root, exe), dir = path.dirname(file);
    if (!fs.existsSync(file)) continue;
    const sheet = (await list(dir)).find((f) => f.toLowerCase() === `${path.basename(exe, '.exe')}.visualelementsmanifest.xml`);
    const logo = sheet && (await fs.promises.readFile(path.join(dir, sheet), 'utf8').catch(() => '')).match(/Square150x150Logo\s*=\s*["']([^"']+)/)?.[1];
    return { exe: file, logo: logo ? path.join(dir, ...logo.split(/[\\/]/)) : '' };
  }
  return {};
}

/* ---------- bookmarks ---------- */
const link = (url, name) => ({ url, name: String(name || '') });
const chromeTree = (n) => (n?.children || []).map((c) => (c.type === 'url' ? link(c.url, c.name) : { name: String(c.name || ''), kids: chromeTree(c) }));

async function chromeMarks(at) {
  const kids = [];
  for (const f of MARKS) {
    const r = (await json(path.join(at, f)))?.roots;
    if (!r) continue;
    const { trash, ...own } = r.custom_root || {}; // Opera's own places
    for (const root of [r.bookmark_bar, r.other, r.synced, ...Object.values(own)]) kids.push(...chromeTree(root));
  }
  return kids;
}

function foxMarks(db) {
  const rows = db.prepare('SELECT b.id, b.type, b.parent, b.title, b.guid, p.url FROM moz_bookmarks b LEFT JOIN moz_places p ON p.id = b.fk ORDER BY b.position').all(), under = new Map();
  for (const r of rows) under.set(r.parent, [...(under.get(r.parent) || []), r]);
  const own = (x) => /^https?:\/\/(www|support)\.mozilla\.org\//.test(x.url); // the links Firefox puts there itself
  const tree = (id, deep = 0) => (deep > 40 ? [] : (under.get(id) || []).flatMap((r) => (r.type === 1 ? [link(r.url, r.title)] : r.type === 2 ? [{ name: String(r.title || ''), kids: tree(r.id, deep + 1) }] : [])));
  return ['toolbar_____', 'menu________', 'unfiled_____', 'mobile______'].flatMap((g) => tree(rows.find((r) => r.guid === g)?.id))
    .filter((x) => (x.kids ? x.name !== 'Mozilla Firefox' || !x.kids.every(own) : !own(x)));
}

const WRAP = /^(imported\b.*|bookmarks?( bar| menu| toolbar)?|favou?rites( bar)?|(other|mobile) (bookmarks|favou?rites))$/i; // folders browsers make when they import from each other

/** The folders someone made, each with every link in it and below it, and the links that are in no folder. */
function sorted(kids) {
  const loose = [], out = new Map(), all = (l) => l.flatMap((x) => (x.kids ? all(x.kids) : [x]));
  const add = (l) => { for (const x of l) if (!x.kids) loose.push(x); else if (WRAP.test(x.name.trim())) add(x.kids); else { const k = x.name.trim().toLowerCase(); out.set(k, { name: x.name.trim(), links: [...(out.get(k)?.links || []), ...all(x.kids)] }); } };
  add(kids);
  const clean = (l) => { const seen = new Set(); return l.filter((x) => isWeb(x.url) && x.url.length < 4000 && !seen.has(tidy(x.url)) && seen.add(tidy(x.url))).map((x) => ({ url: x.url, name: x.name.replace(/\s+/g, ' ').trim().slice(0, 40) || siteName(x.url) })); };
  return { loose: clean(loose), folders: [...out.values()].map((f) => ({ name: f.name, links: clean(f.links) })).filter((f) => f.links.length) };
}

/* ---------- databases ---------- */
/** Opens a copy of a database in `room`, hands it to `f`, and removes the copy. */
async function open(file, room, f) {
  const { DatabaseSync } = require('node:sqlite'); // only loaded when someone moves in
  const dir = await fs.promises.mkdtemp(path.join(room, 'copy-')), to = path.join(dir, 'db');
  try {
    for (const end of ['', '-wal', '-journal']) await fs.promises.copyFile(file + end, to + end).catch((e) => { if (!end || e.code !== 'ENOENT') throw e; }); // the newest pages may still be in the file beside it
    const db = new DatabaseSync(to);
    try { return f(db); } finally { db.close(); }
  } finally { await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
/** Once more after a moment: a copy made in the middle of a save can be broken. */
const twice = (f) => f().catch(() => new Promise((r) => setTimeout(r, 400)).then(f));

/* visited often, typed by hand, or lately: the same things search looks at */
const best = (n, typed, t) => `ORDER BY min(${n}, 20) + min(${typed}, 5) * 3 + max(0, 10 - (? - ${t}) / 864e5) DESC LIMIT ${MOST}`;
const T = 'last_visit_time / 1000 - 11644473600000'; // Chromium counts from 1601
const chromePast = (db) => db.prepare(`SELECT url, title, visit_count AS n, ${T} AS t FROM urls WHERE hidden = 0 AND visit_count > 0 AND url LIKE 'http%' ${best('visit_count', 'typed_count', `(${T})`)}`).all(Date.now());
const foxPast = (db) => db.prepare(`SELECT url, title, visit_count AS n, last_visit_date / 1000 AS t FROM moz_places WHERE hidden = 0 AND visit_count > 0 AND last_visit_date > 0 AND url LIKE 'http%' ${best('visit_count', 'typed', 'last_visit_date / 1000')}`).all(Date.now());
const pages = (rows) => rows.filter((x) => isWeb(x.url) && x.url.length < 2000).map((x) => ({ url: x.url, title: String(x.title || '').slice(0, 200), n: x.n, t: Math.min(x.t, Date.now()) }));

/** What one profile holds. `held` says its history could not be read, usually because that browser is saving right now. */
async function read({ kind, at }, room) {
  await fs.promises.mkdir(room, { recursive: true });
  if (kind === 'firefox') {
    try { return await twice(() => open(path.join(at, 'places.sqlite'), room, (db) => ({ ...sorted(foxMarks(db)), past: pages(foxPast(db)), held: false }))); } catch { return { loose: [], folders: [], past: [], held: true }; }
  }
  const marks = sorted(await chromeMarks(at)), file = path.join(at, 'History');
  if (!fs.existsSync(file)) return { ...marks, past: [], held: false };
  try { return { ...marks, past: pages(await twice(() => open(file, room, chromePast))), held: false }; } catch { return { ...marks, past: [], held: true }; }
}

/** The pictures it kept for these sites, as a map from host to {data, size}. The largest one it has of each. */
async function faces({ kind, at }, urls, room) {
  const want = new Map(urls.map((u) => [hostOf(u), u])), out = new Map(), file = path.join(at, kind === 'firefox' ? 'favicons.sqlite' : 'Favicons');
  if (!want.size || !fs.existsSync(file)) return out;
  await fs.promises.mkdir(room, { recursive: true });
  const keep = (host, r) => { if (r?.data?.length && r.data.length < 300000) out.set(host, { data: Buffer.from(r.data), size: Math.min(r.size || 16, 512) }); };
  await twice(() => open(file, room, (db) => {
    if (kind === 'firefox') {
      const of = new Map();
      for (const p of db.prepare('SELECT id, page_url AS url FROM moz_pages_w_icons').iterate()) { const h = hostOf(p.url); if (want.has(h) && (!of.has(h) || p.url === want.get(h))) of.set(h, p.id); }
      const one = db.prepare('SELECT i.data, i.width AS size FROM moz_icons_to_pages m JOIN moz_icons i ON i.id = m.icon_id WHERE m.page_id = ? ORDER BY i.width DESC LIMIT 1');
      for (const [h, id] of of) keep(h, one.get(id));
      return;
    }
    const of = (test) => db.prepare(`SELECT b.image_data AS data, b.width AS size FROM icon_mapping m JOIN favicon_bitmaps b ON b.icon_id = m.icon_id WHERE ${test} ORDER BY b.width DESC LIMIT 1`);
    const page = of('m.page_url = ?'), site = of('m.page_url >= ? AND m.page_url < ?');
    for (const [h, url] of want) { const { origin } = new URL(url); keep(h, page.get(url) || site.get(`${origin}/`, `${origin}0`)); } // "0" comes right after "/"
  })).catch(() => {});
  return out;
}

/** The browser a program is, by the name and the folder of its file. */
function nameOf(exe) {
  const p = exe.toLowerCase().replaceAll('\\', '/');
  if (/\/opera( gx)?[^/]*\/(.*\/)?(opera|launcher)\.exe$/.test(p)) return /\/opera gx/.test(p) ? 'Opera GX' : 'Opera';
  return BROWSERS.find(([, , , file]) => p.endsWith(`/${file.toLowerCase()}`))?.[0] || '';
}

module.exports = { find, read, faces, nameOf };
