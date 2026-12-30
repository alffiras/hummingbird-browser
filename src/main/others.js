'use strict';
/* The other browsers on this PC: where they keep bookmarks and history, and how to read them. Nothing of theirs is ever changed.
   Their databases are read from a copy, which works while that browser is open and is thrown away straight after. */
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { isWeb, hostOf, siteName, tidy } = require('./address');
const unread = require('./unread');

/* name, where its profiles are, its program, and whether it is built on Firefox; the others are built on Chromium. Browsers that are
   not here are found through Windows' own list of browsers and by the way one of these two keeps its things */
const BROWSERS = [
  ['Chrome', 'local', 'Google/Chrome/User Data', 'Google/Chrome/Application/chrome.exe'],
  ['Edge', 'local', 'Microsoft/Edge/User Data', 'Microsoft/Edge/Application/msedge.exe'],
  ['Brave', 'local', 'BraveSoftware/Brave-Browser/User Data', 'BraveSoftware/Brave-Browser/Application/brave.exe'],
  ['Firefox', 'roaming', 'Mozilla/Firefox', 'Mozilla Firefox/firefox.exe', true],
  ['Opera', 'roaming', 'Opera Software/Opera Stable', 'Programs/Opera/opera.exe'],
  ['Opera GX', 'roaming', 'Opera Software/Opera GX Stable', 'Programs/Opera GX/opera.exe'],
  ['Opera Air', 'roaming', 'Opera Software/Opera Air Stable', 'Programs/Opera Air/opera.exe'],
  ['Vivaldi', 'local', 'Vivaldi/User Data', 'Vivaldi/Application/vivaldi.exe'],
  ['Comet', 'local', 'Perplexity/Comet/User Data', 'Perplexity/Comet/Application/comet.exe'],
  ['Zen', 'roaming', 'zen', 'Zen Browser/zen.exe', true],
  ['LibreWolf', 'roaming', 'librewolf', 'LibreWolf/librewolf.exe', true],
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

/** Every browser profile that holds something, the one used last first, but one of each browser before the second of any. Browsers
    with nothing to bring come last, and `none` says why: 'empty', or 'shut' when only that browser can read what it keeps. */
async function find(pc) {
  const at = folders(pc);
  if (!at) return [];
  const { listed, apps, roots } = await registered(at, pc), stores = await list(path.join(at.local, 'Packages')), found = [], seen = new Set();
  const add = async (name, exe, mine, none, root) => {
    const fresh = mine.filter((p) => !seen.has(p.at.toLowerCase()) && seen.add(p.at.toLowerCase())), more = { name, ...(exe ? { exe, logo: await logoOf(exe) } : root ? await storeLogo(root) : { exe: '', logo: '' }) };
    for (const p of fresh) found.push({ ...more, ...p, who: fresh.length > 1 ? p.who : '' });
    if (!mine.length && none) found.push({ ...more, none, used: 0, who: '' });
  };
  for (const [name, where, data, exe, fox] of BROWSERS) {
    const dirs = [path.join(at[where], data)], store = name === 'Firefox' && stores.filter((p) => p.startsWith('Mozilla.Firefox_'));
    for (const p of store || []) dirs.push(path.join(at.local, 'Packages', p, 'LocalCache/Roaming', data));
    const file = at.programs.map((root) => path.join(root, exe)).find((f) => fs.existsSync(f)) || listed.find((x) => nameOf(x.exe) === name)?.exe;
    await add(name, file, (await Promise.all(dirs.map(fox ? foxes : chromes))).flat(), (file || store?.length) && 'empty', roots.get(store?.[0]));
  }
  for (const { name, exe } of listed) {
    if (nameOf(exe)) continue;
    const dir = await homeOf(at, name, exe);
    await add(name, exe, dir ? await (dir.fox ? foxes : chromes)(dir.at) : [], dir ? 'empty' : 'shut');
  }
  for (const p of stores) {
    if (p.startsWith('TheBrowserCompany.Arc_')) await add('Arc', '', await arcs(path.join(at.local, 'Packages', p, 'LocalCache/Local/Arc')), 'empty', roots.get(p));
    else if (p.startsWith('DuckDuckGo.DesktopBrowser_')) await add('DuckDuckGo', '', [], 'shut', roots.get(p));
    else if (apps.has(p) && !/^(Microsoft|Mozilla)\./.test(p)) { // any other browser from the Microsoft Store
      const cache = path.join(at.local, 'Packages', p, 'LocalCache'), homes = await homesIn(path.join(cache, 'Local'), path.join(cache, 'Roaming'), true);
      if (!homes.length) await add(short(p.split('_')[0].split('.').pop()), '', [], 'shut', roots.get(p));
      for (const h of homes) await add(short(h.name), '', await (h.fox ? foxes : chromes)(h.at), 'empty', roots.get(p));
    }
  }
  for (const h of await homesIn(at.local, at.roaming)) await add(short(h.name), h.fox ? '' : await besideOf(at, h.at), await (h.fox ? foxes : chromes)(h.at)); // those Windows was never told about
  found.sort((a, b) => b.used - a.used);
  const first = new Set(), turn = (o) => (o.none ? 2 : first.has(o.name) ? 1 : (first.add(o.name), 0));
  return found.map((o) => [turn(o), o]).sort((a, b) => a[0] - b[0]).map(([, o]) => o);
}

const short = (name) => name.replace(/^(Google|Microsoft|Mozilla|The) (?=.)/, '').replace(/ ?-?(Desktop|Web)?-?Browser$/i, '').slice(0, 24) || name.slice(0, 24);

/** The browsers that told Windows they are one: `listed` are programs, `apps` the packages from the
    Microsoft Store that open web links, and `roots` says where every such package is installed. */
async function registered(at, pc) {
  const ask = (...args) => new Promise((done) => { execFile('reg.exe', ['query', ...args], { windowsHide: true, encoding: 'latin1', timeout: 6000, maxBuffer: 8e6 }, (_, text) => done(text || '')); });
  const store = 'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\Repository\\Packages';
  const text = pc ? await fs.promises.readFile(path.join(pc, 'registry.txt'), 'utf8').catch(() => '') : (await Promise.all([...['HKCU', 'HKLM'].map((h) => ask(`${h}\\Software\\Clients\\StartMenuInternet`, '/s')), ...['https', 'PackageRootFolder'].map((v) => ask(store, '/s', '/v', v))])).join('\n'), out = new Map(), apps = new Set(), roots = new Map(), names = {};
  const here = (p) => (pc ? path.join(pc, p.replace(/^C:/i, '').replaceAll('\\', '/')) : p.replace(/^.*?\\AppData\\Local(?=\\)/i, () => at.local)); // a user name in other letters arrives broken
  let key = '', app = '';
  for (const line of text.split(/\r?\n/)) {
    if (/^HK/.test(line)) { key = line.split(/\\StartMenuInternet\\/i)[1] || ''; app = line.match(/\\Repository\\Packages\\([^\\]+)/i)?.[1] || ''; continue; }
    if (app) { // name, version, processor, part and maker; a package can have parts, such as one for a language
      const x = app.split('_'), id = `${x[0]}_${x.at(-1)}`, root = line.match(/^\s+PackageRootFolder\s+REG_\w+\s+(.+)$/i)?.[1].trim();
      if (/^\s+https\s/i.test(line)) apps.add(id);
      if (root && (!x.at(-2) || !roots.has(id))) roots.set(id, here(root));
      continue;
    }
    const value = key && line.match(/^\s+\(.+?\)\s+REG_(?:EXPAND_)?SZ\s+(.+)$/)?.[1].trim(); // the unnamed value; its label is in the language of Windows
    if (!value) continue;
    const [id, ...rest] = key.split('\\');
    if (!rest.length) names[id] = value;
    if (rest.join('\\').toLowerCase() !== 'shell\\open\\command') continue;
    let exe = (value.match(/^"([^"]+)"/)?.[1] || value.match(/^.+?\.exe/i)?.[0] || '').replace(/%([^%]+)%/g, (all, k) => process.env[k] || all);
    exe = here(exe);
    if (/iexplore\.exe$|hummingbird/i.test(exe) || exe === process.execPath || !fs.existsSync(exe) || out.has(exe.toLowerCase())) continue;
    const name = short(names[id] || id.replace(/[.-][0-9A-Z]{12,}$/, ''));
    out.set(exe.toLowerCase(), { name, exe });
  }
  return { listed: [...out.values()], apps, roots };
}

/** Where a browser that is not in the table keeps its profiles, going by where its program is. */
async function homeOf(at, name, exe) {
  const parts = path.dirname(exe).split(/[\\/]/), is = (...p) => fs.existsSync(path.join(...p));
  if (/^application$/i.test(parts.at(-1))) for (const n of [2, 1]) { const dir = path.join(at.local, ...parts.slice(-1 - n, -1), 'User Data'); if (is(dir, 'Local State')) return { at: dir }; }
  for (const d of [name, path.basename(exe, '.exe'), parts.at(-1)]) if (is(at.roaming, d, 'profiles.ini')) return { at: path.join(at.roaming, d), fox: true };
  return null;
}

/** Every folder up to two deep that looks like the home of a browser. Many programs are built on Chromium inside, but only browsers keep
    bookmarks. `sure` when this is known to be a browser: then its history is enough, some keep their bookmarks elsewhere. */
async function homesIn(local, roaming, sure) {
  const out = [], look = async (root, deep, test) => { await Promise.all((await list(root)).map(async (d) => { if (/^(Packages|Temp|Microsoft|Thunderbird|Betterbird)$/i.test(d)) return; const dir = path.join(root, d); if (!await test(dir, d) && deep) await look(dir, deep - 1, test); })); };
  await Promise.all([
    look(local, 1, async (dir, name) => {
      const at = path.join(dir, 'User Data'), known = (await json(path.join(at, 'Local State')))?.profile?.info_cache;
      if (known === undefined && !fs.existsSync(path.join(at, 'Default'))) return false;
      if (['Default', ...Object.keys(known || {})].some((d) => (sure ? ['History', ...MARKS] : MARKS).some((f) => fs.existsSync(path.join(at, d, f))))) out.push({ name, at });
      return true;
    }),
    look(roaming, 1, async (dir, name) => { if (!fs.existsSync(path.join(dir, 'profiles.ini'))) return false; out.push({ name, at: dir, fox: true }); return true; }),
  ]);
  return out;
}

/** Arc keeps what stays in its sidebar in a file of its own, for all profiles together. */
async function arcs(dir) {
  const sidebar = path.join(dir, 'StorableSidebar.json'), used = await age(sidebar), out = (await chromes(path.join(dir, 'User Data'))).sort((a, b) => b.used - a.used);
  if (used && !out.length) out.push({ kind: 'chrome', at: path.join(dir, 'User Data/Default'), used, who: '' });
  if (used) out[0].sidebar = sidebar;
  return out;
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

/** The large logo Windows shows for a program on the Start menu. */
async function logoOf(exe) {
  const dir = path.dirname(exe), sheet = (await list(dir)).find((f) => f.toLowerCase() === `${path.basename(exe).slice(0, -4).toLowerCase()}.visualelementsmanifest.xml`);
  const logo = sheet && (await fs.promises.readFile(path.join(dir, sheet), 'utf8').catch(() => '')).match(/Square150x150Logo\s*=\s*["']([^"']+)/)?.[1];
  return logo ? path.join(dir, ...logo.split(/[\\/]/)) : '';
}

/** The program of a browser that is only known by its profiles: one built on Chromium has the same folders in both places. */
async function besideOf(at, home) {
  const own = path.relative(at.local, path.dirname(home)), last = path.basename(own).toLowerCase().replace(/\W/g, '');
  for (const root of [at.local, ...at.programs]) {
    const dir = path.join(root, own, 'Application'), files = await list(dir), exes = files.filter((f) => /\.exe$/i.test(f) && !/proxy|update|setup|install|crash|helper|service|elevat/i.test(f));
    const exe = exes.find((f) => files.some((x) => x.toLowerCase() === `${f.slice(0, -4).toLowerCase()}.visualelementsmanifest.xml`)) || exes.find((f) => last.includes(f.slice(0, -4).toLowerCase())) || exes[0];
    if (exe) return path.join(dir, exe);
  }
  return '';
}

/** The logo and the program of an app from the Microsoft Store. It has each logo in many sizes; the best is large and without a plate behind it. */
async function storeLogo(root) {
  const text = await fs.promises.readFile(path.join(root, 'AppxManifest.xml'), 'utf8').catch(() => ''), look = text.match(/<(?:\w+:)?VisualElements\b[^>]*>/)?.[0] || '', local = (p) => path.join(root, ...p.split(/[\\/]/));
  const exe = text.match(/<Application\b[^>]*\bExecutable\s*=\s*["']([^"']+)/)?.[1], best = { worth: 0, file: '' };
  for (const [size, name] of [[44, look.match(/Square44x44Logo\s*=\s*["']([^"']+)/)?.[1]], [150, look.match(/Square150x150Logo\s*=\s*["']([^"']+)/)?.[1]], [50, text.match(/<Logo>([^<]+)/)?.[1].trim()]]) {
    if (!name) continue;
    const file = local(name), dir = path.dirname(file), { name: stem, ext } = path.parse(file), start = `${stem}.`.toLowerCase();
    let files = (await list(dir)).filter((f) => f.toLowerCase().startsWith(start) && f.toLowerCase().endsWith(ext.toLowerCase()));
    if (!files.length) files = ['.targetsize-256_altform-unplated', '.targetsize-48_altform-unplated', '.scale-400', '.scale-200', '.scale-100', ''].map((q) => stem + q + ext).filter((f) => fs.existsSync(path.join(dir, f))); // the folder may not let itself be listed
    for (const f of files) {
      const q = f.slice(stem.length).toLowerCase(), px = +q.match(/targetsize-(\d+)/)?.[1] || size * (+q.match(/scale-(\d+)/)?.[1] || 100) / 100;
      if (/contrast-(black|white|high)|lightunplated/.test(q)) continue;
      const worth = Math.min(px, 256) * (size === 150 ? 0.5 : 1) + (q.includes('unplated') && px >= 44 ? 300 : 0); // on the large tile there is much air around it
      if (worth > best.worth) Object.assign(best, { worth, file: path.join(dir, f) });
    }
  }
  return { exe: exe ? local(exe) : '', logo: best.file };
}

/* ---------- bookmarks ---------- */
const link = (url, name) => ({ url, name: unread.old(String(name || ''), url) });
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

/** Arc's spaces, each with what is pinned in it. With only one space its folders count instead. Its row of favourites is in no folder. */
async function arcMarks(file) {
  const box = (await json(file))?.sidebar?.containers?.find((c) => Array.isArray(c?.spaces) && Array.isArray(c.items));
  if (!box) return [];
  const items = new Map(box.items.filter((x) => x?.id).map((x) => [x.id, x])), after = (l, is) => (l || []).flatMap((x, i) => (is(x) && typeof l[i + 1] === 'string' ? [l[i + 1]] : []));
  const tree = (id, deep = 0) => (deep > 40 ? [] : (items.get(id)?.childrenIds || []).flatMap((c) => {
    const x = items.get(c), tab = x?.data?.tab;
    return tab ? [link(String(tab.savedURL || ''), x.title || tab.savedTitle)] : x ? [{ name: String(x.title || ''), kids: tree(c, deep + 1) }] : [];
  }));
  const spaces = box.spaces.filter((x) => x?.id).map((x, i) => ({ name: String(x.title || `Space ${i + 1}`), kids: after(x.newContainerIDs || x.containerIDs, (k) => k === 'pinned' || !!k?.pinned).flatMap((id) => tree(id)) }));
  return [...(box.topAppsContainerIDs || []).filter((x) => typeof x === 'string').flatMap((id) => tree(id)), ...(spaces.length === 1 ? spaces[0].kids : spaces)];
}

function foxMarks(db) {
  const rows = db.prepare('SELECT b.id, b.type, b.parent, b.title, b.guid, p.url FROM moz_bookmarks b LEFT JOIN moz_places p ON p.id = b.fk ORDER BY b.position').all(), under = new Map();
  for (const r of rows) if (under.has(r.parent)) under.get(r.parent).push(r); else under.set(r.parent, [r]);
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
const pages = (rows) => rows.filter((x) => isWeb(x.url) && x.url.length < 2000).map((x) => ({ url: x.url, title: unread.old(String(x.title || ''), x.url).slice(0, 200), n: x.n, t: Math.min(x.t, Date.now()) }));

/** What one profile holds. `held` says its history could not be read, usually because that browser is saving right now. */
async function read({ kind, at, sidebar }, room) {
  await fs.promises.mkdir(room, { recursive: true });
  if (kind === 'firefox') {
    try { return await twice(() => open(path.join(at, 'places.sqlite'), room, (db) => ({ ...sorted(foxMarks(db)), past: pages(foxPast(db)), held: false }))); } catch { return { loose: [], folders: [], past: [], held: true }; }
  }
  const marks = sorted([...await chromeMarks(at), ...(sidebar ? await arcMarks(sidebar) : [])]), file = path.join(at, 'History');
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

/** The browser of the table a program is, by the name and the folder of its file. */
function nameOf(exe) {
  const p = exe.toLowerCase().replaceAll('\\', '/'), opera = p.match(/\/opera( gx| air| \w+)?[^/]*\/(?:.*\/)?(?:opera|launcher)\.exe$/);
  if (opera) return { '': 'Opera', ' gx': 'Opera GX', ' air': 'Opera Air' }[opera[1] || ''] || (/ (x64|browser|stable)/.test(opera[1]) ? 'Opera' : '');
  if (/\/tor browser\//.test(p)) return '';
  return BROWSERS.find(([, , , file, fox]) => p.endsWith(`/${(fox ? path.basename(file) : file).toLowerCase()}`))?.[0] || ''; // those built on Firefox can be installed anywhere
}

module.exports = { find, read, faces, nameOf };
