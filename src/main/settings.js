'use strict';
/* What the settings change. The window itself is drawn by the bar (src/ui/settings); everything here is checked before it is kept. */
const fs = require('fs');
const path = require('path');
const { app, dialog, globalShortcut, nativeImage, nativeTheme, session } = require('electron');
const { isWeb, hostOf, tidy } = require('./address');
const { WORDS, word, words } = require('./words');
const { USUAL, keyFor, takenBy } = require('./keys');
const { isDark, sunset } = require('./sun');
const { offer, isMain } = require('./standard');
const { said } = require('./version');
const { Weight } = require('./weight');
const { parts } = require('./parts');

const DAY = 864e5;
const TINTS = ['red', 'blue', 'mint', 'honey', 'lavender', 'pink'];
const one = (...all) => (v) => (all.includes(v) ? v : undefined);
const num = (a, z) => (v) => (Number.isFinite(v) ? Math.max(a, Math.min(z, Math.round(v))) : undefined);
/* each setting: what it is until it is changed, and what it may be */
const PREFS = {
  tint: ['red', one(...TINTS)], size: [60, num(44, 84)], rest: ['stay', one('stay', 'circle')], nightBy: ['me', one('me', 'sun', 'win')],
  engine: ['google', one('google', 'duck', 'brave')], hints: [true, one(true, false)], words: [WORDS, words],
  history: [-1, one(0, 7, 90, -1)], nap: [5, one(2, 5, 15, 0)], low: [20, one(20, 60, 300, 0)], auto: [true, one(true, false)], folder: ['', (v) => (typeof v === 'string' && (!v || path.isAbsolute(v)) ? v : undefined)], byroom: [false, one(true, false)], ask: [false, one(true, false)],
  keys: [{}, (v) => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k, c]) => Object.hasOwn(USUAL, k) && typeof c === 'string' && c.length < 40)) : undefined)], text: [100, num(80, 150)],
};
const START = Object.fromEntries(Object.entries(PREFS).map(([k, [v]]) => [k, structuredClone(v)]));
const CAN = { both: 'camera and microphone', camera: 'camera', microphone: 'microphone', geolocation: 'place', notifications: 'messages', 'clipboard-read': 'clipboard', midi: 'MIDI', 'open': 'apps' };

class Settings {
  constructor(B, { over, tools, tray, picture, update, suggest, icons, shield, search }) {
    Object.assign(this, { B, over, tools, tray, picture, update, suggest, icons, shield, search });
    this.weight = new Weight();
    B.S.since ||= Date.now();
    B.past.off = () => B.S.history === 0;
    B.S.low ??= B.S.nap ? 20 : 0; // who said that pages never sleep meant this too, before it could be chosen by itself
    B.S.auto ??= !!(B.S.nap && B.S.low); // and doesn't want the browser to decide it either
    this.trim();
    this.dress();
    /* Until 1.11 search had one shortcut inside the browser and the bar another for every app. Now it is one, for both, and
       everyone starts with the usual keys: the first tests had given search the keys that once called the bar. What somebody had
       put on the keys of search or a clip gets its usual ones back. */
    if (B.S.oneSeek !== 2) { const { call, seek, ...rest } = B.S.keys; B.S.keys = Object.fromEntries(Object.entries(rest).filter(([n, c]) => c !== USUAL.seek && (n === 'clip' || c !== USUAL.clip))); B.S.oneSeek = 2; }
    this.dial(keyFor('seek', B.S.keys));
    if (B.S.nightBy === 'win') { // Windows may have changed while the browser was closed; without a change the last choice by hand stays
      nativeTheme.themeSource = 'system';
      const dark = nativeTheme.shouldUseDarkColors;
      if (dark !== B.S.nightWas) { B.S.nightWas = dark; tools.night(dark, 'system'); } else if (dark !== B.S.night) nativeTheme.themeSource = B.S.night ? 'dark' : 'light';
    }
    nativeTheme.on('updated', () => this.windows());
    this.night();
    setInterval(() => { this.night(); this.held(); }, 30000);
    setInterval(() => this.trim(), DAY / 4);
  }

  /** What the window shows that the bar does not already know. */
  async about() {
    const { S } = this.B, set = sunset();
    return { version: said(app.getVersion()), stopped: S.stopped || 0, since: new Date(S.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), allowed: this.allowed(), folderName: path.basename(this.B.folder()) || this.B.folder(), folders: this.folders(), held: this.held(), main: await isMain(), login: app.getLoginItemSettings().openAtLogin, sunset: set && new Date(set).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }), kept: this.B.past.list.length, ready: this.update.ready?.name || '', at: this.update.busy ? this.update.at : null };
  }

  /** Changes one setting. Resolves to an empty text, or to why it could not be done. */
  async set(key, value) {
    const { S } = this.B;
    if (key === 'login') { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!value }); return this.B.changed() || ''; }
    if (!Object.hasOwn(PREFS, key)) return 'There is no such setting';
    const v = PREFS[key][1](value);
    if (v === undefined || v === null) return 'That does not fit here';
    if (key === 'keys' && keyFor('seek', v) !== keyFor('seek', S.keys) && !this.dial(keyFor('seek', v))) { this.dial(keyFor('seek', S.keys)); return 'Another app already uses these keys'; }
    S[key] = v;
    if (key === 'nap' || key === 'low') S.auto = false; // chosen in search, where Auto may still be on
    if (key === 'tint') this.dress();
    if (key === 'engine') this.suggest.kept.clear();
    if (key === 'nightBy') { S.nightWas = undefined; if (v !== 'win') nativeTheme.themeSource = S.night ? 'dark' : 'light'; this.night(); this.windows(true); }
    if (key === 'text') this.B.rezoom();
    this.B.changed();
    return '';
  }

  addWord(w, site) {
    const x = word(w, site), { S } = this.B;
    if (!x || (S.words.length > 11 && !S.words.some((o) => o.w === x.w))) return false;
    S.words = [...S.words.filter((o) => o.w !== x.w), x];
    this.B.changed();
    return true;
  }

  /** The chosen colour is also on the icon near the clock and on the page window in the taskbar. */
  dress() {
    const { tint } = this.B.S, img = nativeImage.createFromPath(path.join(__dirname, `../ui/birds/${tint}.png`));
    this.B.face = tint === 'red' ? null : img;
    if (tint !== 'red' || this.dressed) { this.tray.setImage(tint === 'red' ? this.picture : img.resize({ width: 32, height: 32, quality: 'best' })); for (const W of this.B.windows.values()) W.win?.setIcon(tint === 'red' ? this.picture : img); }
    this.dressed = true;
  }

  /** The shortcut for search, which works while any app is in front. */
  dial(chord) {
    if (this.dialled) globalShortcut.unregister(this.dialled);
    this.dialled = '';
    if (!chord) return true;
    const keys = chord.split(' ').map((k) => ({ Backquote: '`', Plus: 'Plus', Minus: '-' }[k] || k)).join('+');
    /* One that was on its way when the bar took the keys counts when it is a second press. A held key comes again after 250 ms at the soonest. */
    try { if (globalShortcut.register(keys, () => { const t = Date.now(), soon = t - this.rang < 200; this.rang = t; if (!this.lent || soon) this.search(); })) { this.dialled = keys; return true; } } catch {}
    return false;
  }

  /** While search is open the bar has the keyboard and hears these keys itself, also how long they are held. */
  lend(on) { if (on === !!this.lent) return; this.lent = on; this.dial(on ? '' : keyFor('seek', this.B.S.keys)); }

  /** The keys for search that another app holds, or an empty text. Each time it is asked it tries to get them again. */
  held() { const chord = keyFor('seek', this.B.S.keys); return !chord || this.dialled || this.lent || this.dial(chord) ? '' : chord; }

  /* ---------- night mode by itself. Switching it by hand holds until the next sunrise, sunset or change in Windows. ---------- */
  night() {
    const { S } = this.B;
    if (S.nightBy !== 'sun') return;
    const dark = isDark();
    if (dark === S.nightWas) return;
    S.nightWas = dark;
    if (S.night !== dark) this.tools.night(dark); else this.B.save();
  }

  windows(now) {
    const { S } = this.B;
    if (S.nightBy !== 'win' || this.asking || (!now && Date.now() - this.tools.nightAt < 1000)) return;
    this.asking = true;
    if (nativeTheme.themeSource !== 'system') nativeTheme.themeSource = 'system';
    const dark = S.nightWas = nativeTheme.shouldUseDarkColors;
    if (now || dark !== S.night) this.tools.night(dark, 'system');
    this.asking = false;
  }

  /* ---------- what is remembered ---------- */
  /** Pages older than the person wants to keep. It runs when the settings close, so trying a choice costs nothing. */
  trim() {
    const { S } = this.B, { history: days } = S, from = Date.now() - days * DAY;
    this.B.downs.trim();
    if (days < 0) return;
    for (const r of S.rooms) if (r.closed.some((c) => (c.t || 0) <= from)) { r.closed = r.closed.filter((c) => (c.t || 0) > from); this.B.changed(); }
    this.lose((x) => !days || x.t < from, !days);
  }

  /** `all` when no page is to be remembered: then the pictures of sites that never were in the list go too. */
  lose(gone, all) {
    const { S, past } = this.B, out = past.drop(gone);
    if (!out.length && !all) return 0;
    const used = new Set([...past.list, ...S.pins, ...this.B.inFolders(), ...S.rooms.flatMap((r) => [...r.sites, ...r.pages]), ...S.words].map((x) => hostOf(x.url)));
    for (const h of all ? Object.keys(S.hosts) : new Set(out.map((x) => hostOf(x.url)))) if (!used.has(h)) delete S.hosts[h]; // a site's picture would tell it was visited
    this.icons.tidy();
    this.suggest.kept.clear();
    this.B.changed();
    return out.length;
  }

  /** The last hour, today, or everything. Sign-ins stay. */
  async forget(what) {
    const { S } = this.B, from = what === 'hour' ? Date.now() - 3600000 : what === 'day' ? new Date().setHours(0, 0, 0, 0) : what === 'all' ? 0 : NaN;
    if (Number.isNaN(from)) return 0;
    for (const r of S.rooms) r.closed = r.closed.filter((c) => (c.t || 0) < from);
    this.B.downs.forget(from);
    const n = this.lose((x) => x.t >= from, !from);
    if (!from) await Promise.all([session.defaultSession.clearCache(), session.defaultSession.clearHostResolverCache()]).catch(() => {});
    this.B.changed();
    return n;
  }

  /** What each site was allowed or refused, and where trackers are let through. */
  allowed() {
    const { S } = this.B, sites = new Map(), at = (h) => sites.get(h) || sites.set(h, { site: h, can: [], not: [] }).get(h);
    for (const [k, yes] of Object.entries(S.allowed)) { const [origin, want] = k.split(' '); if (want === 'both' && yes) continue; /* then each of the two is there as well */ at(hostOf(origin))[yes ? 'can' : 'not'].push(CAN[want] || want); }
    for (const site of Object.keys(S.trusted || {})) at(site).can.push('trackers');
    return [...sites.values()].map((x) => ({ site: x.site, can: [...new Set(x.can)].join(', '), not: [...new Set(x.not)].join(', ') })).filter((x) => x.can || x.not);
  }

  unallow(site) {
    const { S } = this.B;
    for (const k of Object.keys(S.allowed)) if (hostOf(k.split(' ')[0]) === site) delete S.allowed[k];
    if (S.trusted) delete S.trusted[site];
    this.B.save();
    return this.allowed();
  }

  /* ---------- memory ---------- */
  /** MB for each open page, for the graphics and for the browser itself. A process that several pages share is split between
      them. `lines` has one entry for each line in Windows' Task Manager, with the figure that stands there. While Windows is still counting, `total` and the pages that are not counted yet are null. */
  memory() {
    const { B } = this, all = app.getAppMetrics(), exact = this.weight.read(), owners = new Map(), mine = new Map();
    const size = new Map(all.map(({ pid, memory: m }) => [pid, exact === null ? Math.min(m.workingSetSize, m.privateBytes || Infinity) / 1024 : exact?.get(pid) ?? null]));
    for (const [id, r] of B.live) {
      if (r.wc.isDestroyed()) continue;
      const pids = new Set([r.wc, ...[...r.own].filter((w) => !w.isDestroyed()).map((w) => w.webContents)].flatMap((wc) => [wc.getOSProcessId(), ...wc.mainFrame.framesInSubtree.map((f) => f.osProcessId)]).filter((p) => size.has(p)));
      mine.set(id, pids);
      for (const p of pids) owners.set(p, (owners.get(p) || 0) + 1);
    }
    const sum = (pids) => pids.reduce((a, p) => a + (size.get(p) || 0), 0), total = Math.round(sum([...size.keys()]));
    const mb = (id) => { const l = [...(mine.get(id) || [])]; return l.some((p) => size.get(p) !== null) ? Math.round(l.reduce((a, p) => a + (size.get(p) || 0) / owners.get(p), 0)) : B.live.has(id) ? null : 0; };
    const pages = B.S.rooms.flatMap((r) => [...r.pages, ...B.S.phones.filter((p) => B.phones.roomOf(p) === r)].map((p) => ({ id: p.id, url: p.url, title: p.title, icon: p.icon, room: r.name, mb: mb(p.id), nap: !B.live.has(p.id), keep: B.naps.keeps(p), shown: B.onScreen(p.id) })));
    const used = Math.min(total, pages.reduce((a, p) => a + p.mb, 0)), graphics = Math.min(total - used, Math.round(sum(all.filter((x) => x.type === 'GPU').map((x) => x.pid))));
    return { total: exact === undefined ? null : total, parts: [used, graphics, total - used - graphics], pages, lines: this.lines(all, size) };
  }

  lines(all, size) {
    const { B } = this, gone = (w) => !w || w.isDestroyed();
    const pages = [...B.live].flatMap(([id, r]) => [r.wc, ...[...r.own].filter((w) => !gone(w)).map((w) => w.webContents)].filter((wc) => !gone(wc)).map((wc) => [id, wc]));
    const own = [this.over, ...[...B.windows.values()].map((W) => W.win)].filter((w) => !gone(w)).map((w) => w.webContents);
    const workers = [this.over.webContents.session, session.fromPartition('private')].flatMap((s) => Object.values(s.serviceWorkers.getAllRunning()).map((w) => w.scriptUrl));
    const list = parts(all, pages, own, workers).map(({ pid, ...l }) => ({ ...l, id: pid, mb: size.get(pid) === null ? null : Math.round(size.get(pid) * 10) / 10 }));
    return this.weight.child ? [...list, { id: 0, kind: 'counter', pages: [], host: '', mb: null }] : list; // it stands in the Task Manager too while it counts
  }

  /** Puts a page to sleep, or wakes it. Resolves to an empty text, or to why it stays awake. */
  async nap(id) {
    const { B } = this, p = B.find(id)?.p;
    if (!p) return '';
    if (B.live.has(id) && B.naps.keeps(p)) return 'You chose that, hold it to change it';
    if (!B.live.has(id)) { B.wake(p, { behind: true }).view.setBounds({ x: 0, y: 0, width: 1200, height: 800 }); B.changed(); return ''; }
    return (await B.naps.sleep(id, true)) ? '' : B.naps.why || 'It is busy right now';
  }

  keepAwake(id) {
    const { B } = this, at = B.find(id);
    if (!at) return;
    const on = !B.naps.keeps(at.p), host = hostOf(at.p.url);
    if (at.r.secret) at.p.keep = on; else if (on) B.S.awake[host] = true; else delete B.S.awake[host];
    if (on && !B.live.has(id)) this.nap(id);
    B.changed();
  }

  /** One of the system's own windows for files. Only one at a time, or a double click would open two. */
  async choose(kind, options) {
    if (this.choosing) return { canceled: true };
    this.choosing = true;
    try { return await dialog[kind](this.over, options); } finally { this.choosing = false; }
  }

  /* ---------- downloads ---------- */
  async pickFolder() {
    const { canceled, filePaths: [to] = [] } = await this.choose('showOpenDialog', { title: 'Where downloads go', defaultPath: this.B.folder(), properties: ['openDirectory', 'createDirectory'] });
    if (canceled || !to) return '';
    await this.set('folder', to === app.getPath('downloads') ? '' : to);
    return path.basename(to) || to;
  }

  /** Where each room's downloads go, for the settings. */
  folders() { const { B } = this; return B.S.rooms.map((r) => { const to = B.folder(); return { id: r.id, name: path.basename(r.folder || to) || r.folder || to, full: r.folder || to, own: !!r.folder }; }); }

  /** The person picks a folder for one room, or with `back` takes it back to the one of all rooms. */
  async roomFolder(id, back) {
    const { B } = this, r = B.S.rooms.find((x) => x.id === id);
    if (!r) return this.folders();
    let to = '';
    if (!back) {
      const at = B.folderFor(r), { canceled, filePaths: [one] = [] } = await this.choose('showOpenDialog', { title: `Where downloads from ${r.name} go`, defaultPath: fs.existsSync(at) ? at : B.folder(), properties: ['openDirectory', 'createDirectory'] });
      if (canceled || !one) return this.folders();
      to = one;
    }
    if (to && to !== B.folder()) r.folder = to; else delete r.folder;
    B.changed();
    return this.folders();
  }

  /* ---------- a setup to take to another PC ---------- */
  setup() {
    const { S } = this.B, site = ({ url, name, icon, phone }) => ({ url, name, ...(phone && { phone: true }), ...(S.icons[icon] && { icon: { ...this.B.icons.whole(icon), f: undefined } }) });
    return { hummingbird: 1, pins: S.pins.map(site), tools: S.tools, rooms: S.rooms.filter((r) => !r.secret).map(({ name, icon, color, clear, glass, sites }) => ({ name, icon, color, clear, glass, sites: sites.map(site) })), folders: S.folders.filter((f) => f.sites.length).map((f) => ({ name: f.name, c: f.c, e: f.e, in: S.rooms.find((r) => r.id === f.in)?.name || '', ...(f.pin !== undefined && { pin: true }), sites: f.sites.map(site) })), zoom: S.zoom, settings: Object.fromEntries(Object.keys(PREFS).filter((k) => k !== 'folder').map((k) => [k, S[k]])) };
  }

  async save() {
    const { canceled, filePath } = await this.choose('showSaveDialog', { title: 'Save your setup', defaultPath: path.join(app.getPath('documents'), 'Hummingbird setup.json'), filters: [{ name: 'Hummingbird setup', extensions: ['json'] }] });
    if (canceled || !filePath) return '';
    try { fs.writeFileSync(filePath, JSON.stringify(this.setup(), null, 1)); return 'Saved'; } catch { return 'It could not be saved there'; }
  }

  async bring() {
    const { canceled, filePaths: [from] = [] } = await this.choose('showOpenDialog', { title: 'Bring in a setup', properties: ['openFile'], filters: [{ name: 'Hummingbird setup', extensions: ['json'] }] });
    if (canceled || !from) return '';
    try { return (await this.take(JSON.parse(fs.readFileSync(from, 'utf8')))) ? 'Brought in' : 'That is not a Hummingbird setup'; } catch { return 'That is not a Hummingbird setup'; }
  }

  /** Adds what the file has and this PC has not. Nothing here is taken away. */
  async take(file) {
    if (file?.hummingbird !== 1) return false;
    const { B } = this, { S } = B, list = (v) => (Array.isArray(v) ? v : []), bring = (where, l) => {
      for (const x of list(l).slice(0, 200)) {
        if (!isWeb(x?.url) || B.list(where).some((o) => tidy(o.url) === tidy(x.url))) continue;
        const host = hostOf(x.url), i = x.icon, key = `in-${host}`.slice(0, 80);
        if (!S.hosts[host] && /^data:image\/png;base64,[\w+/=]+$/.test(i?.png) && i.png.length < 60000 && /^#[\da-f]{6}$/.test(i.tint) && ['solid', 'clear', 'light'].includes(i.kind)) B.setIcon(host, key, { png: i.png, tint: i.tint, kind: i.kind, ...(i.v === 2 && i.px > 0 && { px: +i.px, v: 2 }) });
        B.keep(where, { url: x.url, name: x.name, phone: x.phone === true });
      }
    };
    bring('pins', file.pins);
    for (const o of list(file.rooms).slice(0, 40)) {
      if (!o || typeof o.name !== 'string' || !o.name.trim()) continue;
      const r = S.rooms.find((x) => !x.secret && x.name.toLowerCase() === o.name.trim().toLowerCase()) || B.addRoom(o);
      bring(r.id, o.sites);
    }
    for (const o of list(file.folders).slice(0, 100)) { // the notes and files in a folder are not in the setup
      if (!o || typeof o.name !== 'string' || !o.name.trim() || !list(o.sites).length) continue;
      const id = S.folders.find((f) => f.name.toLowerCase() === o.name.trim().toLowerCase())?.id || await this.folders_.make({ name: o.name, c: o.c, e: o.e, in: o.in === 'pins' ? 'pins' : S.rooms.find((r) => !r.secret && r.name === o.in)?.id });
      if (id && o.pin === true && S.folders.find((f) => f.id === id).pin === undefined) B.place(id, 'pins');
      if (id) bring(id, o.sites);
    }
    if (Array.isArray(file.tools)) S.tools = [...new Set([...S.tools, ...file.tools.filter((t) => /^[a-z]{1,12}$/.test(t))])].slice(0, 12);
    for (const [h, z] of Object.entries(file.zoom || {})) if (Number.isFinite(z) && z >= 0.5 && z <= 3) S.zoom[h] ??= z;
    const theirs = words(file.settings?.words) || [], all = [...S.words.map((o) => theirs.find((x) => x.w === o.w) || o), ...theirs.filter((x) => !S.words.some((o) => o.w === x.w))].slice(0, 12); // short words from here stay as well
    for (const [k, v] of Object.entries(file.settings || {})) if (k !== 'folder' && k !== 'history' && Object.hasOwn(PREFS, k)) await this.set(k, k === 'words' ? all : v); // a shorter history would delete pages here
    B.changed();
    return true;
  }

  /** Everything the settings window may ask for. */
  get does() {
    return {
      held: () => this.held(), folders: () => this.folders(), roomFolder: (id, back) => this.roomFolder(String(id), !!back),
      about: () => { this.B.naps.desk = true; return this.about(); }, pref: (k, v) => this.set(k, v), addWord: (w, s) => this.addWord(w, s), forget: (w) => this.forget(w), unallow: (s) => this.unallow(String(s)), memory: () => this.memory(), napPage: (id) => this.nap(id), keepAwake: (id) => this.keepAwake(id),
      pickFolder: () => this.pickFolder(), saveSetup: () => this.save(), bringSetup: () => this.bring(), checkNew: async () => { const said = await this.update.look(); return this.update.ready ? 'ready' : said; }, makeMain: () => offer().catch(() => false), isMain,
      settled: () => { this.trim(); this.B.naps.clear(); },
    };
  }
}

module.exports = { Settings, START, keyFor, takenBy };
