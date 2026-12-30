'use strict';
/* A page in its phone version, in a small window on top of everything. The site fills the whole phone. While the pointer is on it, a line stands
   above it, by which it is moved, and its buttons beside it, on a small piece of glass (the pill). Pushed against a side of the screen the phone
   hides there, and a small tab that stays at that side brings it back. */
const path = require('path');
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const { getDomain } = require('tldts-experimental');
const { hostOf, tidy } = require('./address');
const { ownAgent } = require('./agent');

const BAND = 14, TOP = 26, HOLD = 8; // the shadow around the phone, more of it above for the line, and how much of it can be pulled to resize
const LEAST = { width: 300, height: 380 }, USUAL = { width: 390, height: 780 }, MOST = 620;
const PILL = { width: 44, height: 132 }, TAB = { width: 30, height: 72 }, EDGE = 12; // the glass itself, that of the tab at the side, and the room for a shadow
const GAP = 10; // between the phone and its pill
const BAR = 84; // room left for the bar, the first time a phone opens
const STAY = 350; // ms the pill waits after the pointer has left, so that nobody has to hurry over to it
const HIDE = 0.25; // with this much of it pushed over the side of the screen, the phone hides there

/* Sites that turn a phone away and send it to their app. They come as on a computer, made small enough to fit. */
const APPS = /^(web\.whatsapp\.com|(www\.)?messenger\.com)$/;

let names = null;
/** What a phone says of itself: Chrome on Android, with the number of the engine it runs on, which is what the page does run on. */
function phoneName() {
  if (names) return names;
  const v = process.versions.chrome.split('.')[0], brands = [{ brand: 'Chromium', version: v }, { brand: 'Not_A Brand', version: '99' }];
  return names = {
    userAgent: `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Mobile Safari/537.36`, platform: 'Linux armv81',
    userAgentMetadata: { brands, fullVersionList: brands.map((b) => ({ ...b, version: `${b.version}.0.0.0` })), platform: 'Android', platformVersion: '10.0.0', architecture: '', model: 'K', mobile: true },
  };
}
const asPhone = (url) => !ownAgent(url) && !APPS.test(hostOf(url) || '');
const inside = (c, b, by = 0) => c.x >= b.x - by && c.x < b.x + b.width + by && c.y >= b.y - by && c.y < b.y + b.height + by;
const meet = (a, b, by = 0) => a.x < b.x + b.width + by && b.x < a.x + a.width + by && a.y < b.y + b.height + by && b.y < a.y + a.height + by;
const fit = (v, from, to) => Math.round(Math.max(from, Math.min(v, Math.max(from, to))));
/** The window of a phone at `b`, and the line above it with room to hit it. */
const around = (b) => ({ x: b.x - BAND, y: b.y - TOP, width: b.width + 2 * BAND, height: b.height + TOP + BAND });
const lineOf = (b) => { const width = Math.max(90, Math.min(170, Math.round(b.width * 0.36))); return { x: Math.round(b.x + (b.width - width) / 2), y: b.y - TOP, width, height: TOP }; };
const nameOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };
const grown = (b, by) => ({ x: b.x - by, y: b.y - by, width: b.width + 2 * by, height: b.height + 2 * by });

/** A small see-through window without a frame that lies over everything. */
function pane(file, b, more = {}) {
  const win = new BrowserWindow({
    ...b, show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false, thickFrame: false, alwaysOnTop: true, title: 'Hummingbird Browser', ...more,
    webPreferences: { preload: path.join(__dirname, '../preload/phone.js'), sandbox: true, contextIsolation: true, spellcheck: false },
  }), wc = win.webContents;
  win.setMenu(null);
  win.setAlwaysOnTop(true, 'screen-saver'); // as the bar: the lower places are behind the taskbar
  if (process.platform === 'win32') win.setOpacity(1); // keeps one kind of window, or it blinks as the pointer comes and goes
  win.loadFile(path.join(__dirname, '../phone', file)).catch(() => {});
  wc.on('dom-ready', () => win.setBackgroundColor('#00000000')); // it shares the bar's process, and loses it otherwise
  wc.on('will-navigate', (e) => e.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('render-process-gone', () => setTimeout(() => { if (!win.isDestroyed() && wc.isCrashed()) wc.reload(); }, 300));
  return win;
}

/** One phone. To the rest of the browser it is the window its page is in, with what they ask of one (see window.js). */
class Phone {
  constructor(all, p, box) {
    Object.assign(this, { all, B: all.B, p, id: p.id, box, full: null, hidden: false, t: Date.now(), shown: [p.id], through: null });
    const win = this.win = pane('phone.html', around(box));
    win.webContents.on('did-finish-load', () => { this.told = ''; this.paint(); });
    win.on('focus', () => { this.t = Date.now(); this.B.emit('window-focus'); this.focusPage(); });
    win.on('closed', () => { this.gone = true; }); // the browser quits: nothing may ask this window for anything any more
    /* as with every window: when all of them are closed at once, that is quitting, and the page is kept */
    win.on('close', (e) => { if (this.gone || this.B.quitting) return; e.preventDefault(); setTimeout(() => { if (!this.B.quitting) this.B.close(this.id); }, 150); });
  }

  get run() { return this.B.live.get(this.id); }
  get visible() { return !this.gone && !this.hidden && this.win.isVisible(); }
  get view() { return { panes: this.shown, focus: 0 }; }
  named() {}
  look() {}

  rects() { const [width, height] = this.win.getContentSize(), n = this.full ? 0 : BAND, m = this.full ? 0 : TOP; return [{ id: this.id, x: n, y: m, width: width - 2 * n, height: height - m - n }]; }

  /** Puts the phone, without its shadow, at `box`. */
  put(box) { this.box = box; if (this.gone) return; if (!this.full) this.win.setBounds(around(box)); this.layout(); }

  layout() {
    const { run } = this;
    if (this.gone || !run) return;
    const [{ id, ...r }] = this.rects(), { contentView: v } = this.win, bad = !!run.err;
    if (!v.children.includes(run.view)) v.addChildView(run.view);
    run.view.setBounds(r);
    run.view.setBorderRadius(this.full ? 0 : Math.min(30, r.width / 8));
    run.sized(r.width);
    if (run.view.getVisible() === bad) run.view.setVisible(!bad); // its message shows instead
    this.paint();
  }

  /** The film in it takes the whole screen, or gives it back. */
  stretch() {
    if (this.gone) return;
    this.win.setBounds(this.full ? screen.getDisplayMatching(this.box).bounds : around(this.box));
    this.all.tick();
  }

  reveal() {
    const { win } = this, wc = this.run?.wc;
    this.hidden = false; this.t = Date.now();
    this.layout();
    win.show(); win.focus(); this.focusPage();
    if (wc && !wc.isDestroyed()) wc.setBackgroundThrottling(true);
    this.B.emit('window-focus'); // the bar stays in front
  }

  /** Out of sight, while its page goes on as if it were seen: many sites stop their sound on a phone that is put away. */
  tuck() { this.run?.wc.setBackgroundThrottling(false); this.hidden = true; this.win.hide(); }

  focusPage() { const wc = this.run?.wc; if (this.visible && wc && !wc.isDestroyed() && !this.run.err && !wc.isFocused()) wc.focus(); }

  paint() {
    if (this.gone || this.win.webContents.isDestroyed()) return;
    const { run, all } = this, s = { night: this.B.S.night, full: !!this.full, err: run?.err || null, load: !!run?.loading, on: all.on === this || all.grab?.f === this, line: lineOf(this.box).width, round: Math.min(30, this.box.width / 8) }, k = JSON.stringify(s);
    if (k !== this.told) { this.told = k; this.win.webContents.send('paint', s); }
    this.all.paint();
  }

  /** The window lets the pointer through where only its shadow is. */
  let(on) { if (on === this.through) return; this.through = on; this.win.setIgnoreMouseEvents(on); }

  drop() {
    this.gone = true;
    const { win } = this, view = this.run?.view;
    if (win.isDestroyed()) return;
    if (view && win.contentView.children.includes(view)) win.contentView.removeChildView(view);
    win.destroy();
  }
}

class Phones {
  constructor(B) {
    this.B = B;
    this.all = new Map(); // page id -> Phone
    this.tabs = new Map(); // page id -> the window of its tab at the side, while it is hidden at the side
    this.pill = null; this.on = null; // the pill's window, and the phone it stands beside now
    this.near = 0; // when the pointer was last on that phone or its pill
    this.grab = null; // what the pointer holds: { what, id, c, box, heard, seen }
    this.bar = null; // where the bar is on the screen
    this.told = '';
    ipcMain.on('phone', (e, what, more) => this.hear(e.sender, what, more));
    B.on('changed', () => this.settle());
  }

  get list() { return this.B.S.phones; }
  get(id) { return this.all.get(id); }
  /** The phone whose page `id` of the engine is. */
  of(wcId) { for (const f of this.all.values()) if (f.run?.wc.id === wcId) return f; return null; }

  /* ---------- a page becomes a phone, and a page again ---------- */
  /** Page `id` leaves the strip and opens as a phone, at the same address, with its film where it was. */
  async take(id) {
    const { B } = this, at = B.find(id);
    if (!at || at.p.phone) return at && B.show(id);
    const rest = await B.naps.like(id), { r, p } = at;
    if (B.find(id)?.p !== p || p.phone) return; // closed meanwhile
    const { w } = p, k = B.pagesIn(r, w).indexOf(p), seen = B.viewOf(r, w).panes.includes(id);
    r.pages.splice(r.pages.indexOf(p), 1);
    B.after(r, w, B.leave(r, id, w, k, p.by), seen);
    B.end(id);
    this.start({ url: p.url, title: p.title, icon: p.icon, ...(p.mute && { mute: true }), ...(p.from && { from: p.from }), before: p.trail }, r, rest);
  }

  /** A saved site opens as a phone, or the phone it has open already comes. */
  site(url) {
    const r = this.B.room(), key = tidy(url), has = this.list.find((p) => p.room === r.id && (p.from === key || tidy(p.url) === key));
    if (has) return this.B.show(has.id);
    this.start({ url, title: '', icon: this.B.S.hosts[hostOf(url)] || '', from: key }, r);
  }

  start(about, r, rest) {
    const { B } = this, p = { t: Date.now(), ...about, id: B.S.next++, phone: true, room: r.id, home: about.home || nameOf(about.url), ...(r.secret && { secret: true }) };
    this.list.push(p);
    if (rest) B.naps.kept.set(p.id, { origin: rest.origin, store: rest.store, video: rest.video, url: rest.url, thumb: '', scroll: 0, fresh: true });
    const f = new Phone(this, p, this.place());
    this.all.set(p.id, f);
    B.wake(p);
    f.reveal();
    this.timer ||= setInterval(() => this.tick(), 30);
    B.changed();
    return p;
  }

  /** The phone is a page of its room again. */
  async back(id) {
    const { B } = this, f = this.get(id);
    if (!f) return;
    const rest = await B.naps.like(id), { p } = f;
    if (this.get(id) !== f) return;
    const r = this.roomOf(p), url = whole(p), old = p.before?.entries || [], past = old.slice(0, (p.before?.index ?? -1) + 1).filter((x, i, l) => i < l.length - 1 || x.url !== url);
    this.remove(f);
    const q = B.add(url, r, { title: p.title, icon: p.icon, ...(p.mute && { mute: true }), ...(p.from && { from: p.from }), trail: { index: past.length, entries: [...past, { url, title: p.title }] } });
    B.naps.kept.set(q.id, { origin: rest?.origin, store: rest?.store, video: rest?.video, url, thumb: '', scroll: 0, fresh: true, anew: true });
    if (r === B.room() || !B.room().secret) return B.show(q.id);
    if (!r.panes.length) B.arrange(r, q.id);
    B.changed(); B.emit('say', `Waiting in ${r.name}`); // going there would empty the private room
  }

  roomOf(p) { const { rooms } = this.B.S; return rooms.find((r) => r.id === p.room) || (this.B.room().secret ? rooms.find((r) => !r.secret) : this.B.room()); }

  /** Where a page opens that phone `p` asks for: among those on screen, but never one of an ordinary room in the private one. */
  roomFor(p) { const r = this.B.room(); return p.secret || r.secret ? this.roomOf(p) : r; }

  remove(f) {
    this.list.splice(this.list.indexOf(f.p), 1);
    if (this.grab?.id === f.id) this.grab = null;
    if (this.on === f) this.away();
    this.untab(f.id);
    this.all.delete(f.id);
    f.drop();
    this.B.end(f.id);
    if (!this.all.size) { clearInterval(this.timer); this.timer = null; this.pill?.destroy(); this.pill = null; } // nothing of it stays in memory
  }

  close(id) {
    const f = this.get(id), r = f && this.roomOf(f.p);
    if (!f) return;
    if (!!r.secret === !!f.p.secret) r.closed = [...r.closed, { url: whole(f.p), title: f.p.title, t: Date.now() }].slice(-15);
    this.remove(f);
    this.B.changed();
  }

  /** Closes all of them, or only those of the private room, and hands them back. */
  clear(secret) { const l = [...this.all.values()].filter((f) => !secret || f.p.secret); for (const f of l) this.remove(f); return l.map(({ p, box }) => ({ p, box })); }
  again({ p, box }) { const r = this.B.S.rooms.find((x) => x.id === p.room), { id, room, home, ...about } = p; if (r && (!r.secret || r === this.B.room())) this.get(this.start({ ...about, home }, r).id).put(box); }

  show(id) { const f = this.get(id); if (!f) return; if (f.hidden) this.untuck(f); else f.reveal(); }

  /* ---------- what the site is told ---------- */
  /** Before anything is loaded in it. The engine is asked through its tools for developers, as only there a page can have a name of its own in
      every request and script. A site's background worker is passed by: it would answer with what it keeps for a computer. */
  dress(run) {
    const { wc } = run, bug = wc.debugger, sessions = run.sessions = new Set();
    let now = null;
    const name = (session) => bug.sendCommand('Emulation.setUserAgentOverride', now ? phoneName() : { userAgent: app.userAgentFallback }, session).catch(() => {});
    const auto = (session) => bug.sendCommand('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: 'iframe' }] }, session).catch(() => {});
    const turn = (url) => { const is = asPhone(url); if (is === now || !/^https?:/.test(url)) return; now = is; for (const s of [undefined, ...sessions]) name(s); };
    try { bug.attach(); } catch { return; }
    bug.on('message', (e, what, d) => {
      if (what === 'Target.attachedToTarget') { sessions.add(d.sessionId); name(d.sessionId); auto(d.sessionId); }
      if (what === 'Target.detachedFromTarget') sessions.delete(d.sessionId);
    });
    bug.sendCommand('Network.enable', { maxTotalBufferSize: 0, maxResourceBufferSize: 0 }).catch(() => {});
    bug.sendCommand('Network.setBypassServiceWorker', { bypass: true }).catch(() => {});
    auto();
    turn(run.start);
    for (const e of ['did-start-navigation', 'did-redirect-navigation']) wc.on(e, (d) => { if (d.isMainFrame && !d.isSameDocument) turn(d.url); });
  }

  /** The same for every request, also of the frames in it. */
  headers(d, h) {
    const f = d.webContentsId && this.all.size && this.of(d.webContentsId);
    if (!f || !asPhone(d.resourceType === 'mainFrame' ? d.url : f.run.wc.getURL()) || !asPhone(d.url)) return;
    const { userAgent, userAgentMetadata: { brands } } = phoneName(), hints = { 'sec-ch-ua': brands.map((b) => `"${b.brand}";v="${b.version}"`).join(', '), 'sec-ch-ua-mobile': '?1', 'sec-ch-ua-platform': '"Android"' };
    for (const k of Object.keys(h)) if (Object.hasOwn(hints, k.toLowerCase())) { h[k] = hints[k.toLowerCase()]; delete hints[k.toLowerCase()]; }
    h['User-Agent'] = userAgent;
    if (/Frame$/.test(d.resourceType) && /^(https:|http:\/\/([^/]+\.)?localhost[:/])/.test(d.url)) Object.assign(h, hints); // the engine leaves them out there, and a phone's browser doesn't
  }

  /** A shortcut pressed in a phone is for that phone. True when nobody else should hear of it. */
  key(id, act) {
    const { B } = this, run = B.live.get(id);
    const does = { close: () => B.close(id), reload: () => B.reload(false, id), 'reload-hard': () => B.reload(true, id), back: () => B.history(-1, id), forward: () => B.history(1, id), bigger: () => B.emit('zoom', id, 0.1), smaller: () => B.emit('zoom', id, -0.1), normal: () => B.emit('zoom', id, 0), print: () => run?.wc.print({}, () => {}), full() {}, find() {} };
    if (!Object.hasOwn(does, act)) return false;
    setImmediate(does[act]);
    return true;
  }

  /* ---------- where it stands ---------- */
  place() {
    const { B } = this, { S } = B, W = B.window, seen = W.visible && W.win.getBounds(), old = S.phoneAt;
    const d = seen ? screen.getDisplayMatching(seen) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), a = (old ? screen.getDisplayMatching(old) : d).workArea;
    const width = Math.min(old?.width || USUAL.width, a.width - 40), height = Math.min(old?.height || USUAL.height, a.height - 40);
    const side = (e) => (S.dock.e === e && B.display().id === d.id ? BAR : 24), box = old ? { x: old.x, y: old.y, width, height } : seen
      ? { x: Math.min(seen.x + seen.width - width - 24, a.x + a.width - width - side('right')), y: Math.min(seen.y + seen.height - height - 24, a.y + a.height - height - side('bottom')), width, height }
      : { x: a.x + a.width - width - side('right'), y: a.y + a.height - height - side('bottom'), width, height };
    for (let i = 0; i < 6 && [...this.all.values()].some((f) => !f.hidden && Math.abs(f.box.x - box.x) < 60 && Math.abs(f.box.y - box.y) < 60); i++) box.x = box.x - width - 70 > a.x ? box.x - width - 70 : box.x + 36, box.y += box.x - width - 70 > a.x ? 0 : 36;
    return this.keep(box, a);
  }

  /** `b`, wholly inside `a`, with its line. */
  keep(b, a = screen.getDisplayMatching(b).workArea) {
    const width = Math.min(b.width, a.width), height = Math.min(b.height, a.height - TOP);
    return { x: fit(b.x, a.x, a.x + a.width - width), y: fit(b.y, a.y + TOP, a.y + a.height - height), width, height };
  }

  /** The screens changed. */
  refit() { for (const f of this.all.values()) { f.put(this.keep(f.box)); f.stretch(); } this.line(); }
  lift() { for (const f of [...this.all.values()].sort((a, b) => a.t - b.t)) if (f.visible) f.win.setAlwaysOnTop(true, 'screen-saver'); for (const w of [...this.tabs.values(), this.pill]) if (w?.isVisible()) w.setAlwaysOnTop(true, 'screen-saver'); }

  /** The bar says where it is. */
  barAt(b) { this.bar = b; this.line(); }

  /** Which side of the screen `box` is pushed against, with the pointer at `c`. A side with another screen behind it is none. */
  sideOf(box, c) {
    const d = screen.getDisplayNearestPoint(c), a = d.workArea, free = (x) => { const e = screen.getDisplayNearestPoint({ x, y: c.y }); return e.id === d.id || !inside({ x, y: c.y }, e.bounds); };
    if ((box.x + box.width > a.x + a.width + box.width * HIDE || c.x >= a.x + a.width - 4) && free(d.bounds.x + d.bounds.width + 40)) return 'right';
    if ((box.x < a.x - box.width * HIDE || c.x <= a.x + 4) && free(d.bounds.x - 40)) return 'left';
    return '';
  }

  /* ---------- the pointer ---------- */
  tick() {
    if (!this.all.size || this.B.quitting) return;
    const c = screen.getCursorScreenPoint(), now = Date.now();
    if (this.grab) return this.pull(c, now);
    let hot = null;
    for (const f of [...this.all.values()].sort((a, b) => b.t - a.t)) {
      if (!f.visible) continue;
      const on = !!f.full || inside(c, f.box, HOLD) || inside(c, lineOf(f.box), 4);
      f.let(!on);
      if (on && !hot && !f.full) hot = f;
    }
    const was = this.on;
    if (was && (was.gone || !was.visible || was.full)) this.away();
    else if (was && hot !== was && this.reach(c, was)) hot = was; // on its way to the pill, or there
    if (hot) { this.near = now; if (this.on !== hot || !this.shows) this.beside(hot); } else if (this.on && now - this.near > STAY) this.away();
  }

  /** The pill, and the way there from the phone. */
  reach(c, f) {
    const b = this.at;
    if (!b) return false;
    const x = Math.min(b.x, f.box.x + (b.x > f.box.x ? f.box.width : 0)), right = Math.max(b.x + b.width, b.x > f.box.x ? 0 : f.box.x);
    return inside(c, { x, y: b.y, width: right - x, height: b.height }, 14);
  }

  /** Where the pill of a phone at `box` is: on the left, or on the right where there is no room or the bar is in the way. */
  spot(box) {
    const a = screen.getDisplayMatching(box).workArea, y = fit(box.y + 8, a.y + 4, a.y + a.height - PILL.height - 4), at = (x) => ({ x: Math.round(x), y, ...PILL });
    const l = at(box.x - GAP - PILL.width), r = at(box.x + box.width + GAP), good = (b) => b.x >= a.x && b.x + b.width <= a.x + a.width && !(this.bar && meet(b, this.bar, 4));
    return good(l) ? l : good(r) ? r : l.x >= a.x ? l : r.x + r.width <= a.x + a.width ? r : at(box.x + 8);
  }

  beside(f) {
    const was = this.on;
    this.on = f;
    if (was !== f) { was?.paint(); f.paint(); }
    if (!this.pill) { this.pill = pane('knob.html', { x: 0, y: 0, width: PILL.width + 2 * EDGE, height: PILL.height + 2 * EDGE }, { focusable: false, type: 'toolbar' }); const { pill } = this; pill.on('closed', () => { if (this.pill === pill) this.pill = null; }); pill.webContents.on('did-finish-load', () => { this.told = ''; this.paint(); }); }
    clearTimeout(this.going);
    this.move(f.box);
    this.shows = true; this.told = '';
    this.paint();
    if (!this.pill.isVisible()) this.pill.showInactive();
    this.B.emit('window-focus');
  }
  move(box) { this.at = this.spot(box); this.pill?.setBounds(grown(this.at, EDGE)); }

  away() {
    const was = this.on;
    this.on = null; this.shows = false; this.at = null;
    if (was && !was.gone) was.paint();
    if (!this.pill) return;
    this.pill.webContents.send('paint', { off: true });
    clearTimeout(this.going);
    this.going = setTimeout(() => { if (!this.shows) this.pill?.hide(); }, 160); // it fades first
  }

  paint() {
    const { on: f, pill } = this;
    if (!f || !pill || pill.webContents.isDestroyed()) return;
    const h = f.run && !f.run.wc.isDestroyed() && f.run.wc.navigationHistory, s = { pill: true, back: !!h && h.canGoBack() }, k = JSON.stringify(s);
    if (k === this.told) return;
    this.told = k; pill.webContents.send('paint', s);
  }

  /** What the phones, the pill and the tabs at the side say. */
  hear(wc, what, more) {
    const f = [...this.all.values()].find((x) => !x.gone && x.win.webContents === wc), id = [...this.tabs].find(([, w]) => w.webContents === wc)?.[0], own = this.pill?.webContents === wc && this.on;
    if (!f && !id && !own) return;
    if (what === 'held') { if (this.grab) this.grab.heard = Date.now(); return; }
    if (what === 'drop') return this.letGo();
    if (f && what === 'retry') return f.run?.go(f.p.url);
    if (f && what === 'move') return this.seize('move', f);
    if (f && what === 'size' && /^[ns]?[ew]?$/.test(more) && more) return this.seize('size', f, more);
    if (own && what === 'close') return this.B.close(own.id);
    if (own && what === 'page') return this.back(own.id);
    if (own && what === 'back') return this.B.history(-1, own.id);
    if (id && what === 'open') return this.show(id);
  }

  seize(what, f, dir) {
    const c = screen.getCursorScreenPoint(), now = Date.now();
    if (this.grab) this.letGo();
    f.t = now;
    this.grab = { what, dir, id: f.id, f, c, box: f.box, last: c, heard: now };
    if (what === 'move') this.away(); // its buttons come back where it is let go
    f.paint();
    clearInterval(this.fast); this.fast = setInterval(() => (this.grab ? this.tick() : clearInterval(this.fast)), 8);
  }

  pull(c, now) {
    const g = this.grab, { f, box } = g, dx = c.x - g.c.x, dy = c.y - g.c.y;
    if (c.x === g.last.x && c.y === g.last.y) return;
    if (now - g.heard > 700) return this.letGo(); // the button may be let go where nobody hears of it: the window that is held no longer has the pointer
    g.last = c; g.moved = true;
    const a = screen.getDisplayNearestPoint(c).workArea;
    if (g.what === 'size') {
      const most = { width: Math.min(MOST, a.width), height: a.height - TOP }, west = g.dir.includes('w'), north = g.dir.includes('n');
      const width = /[ew]/.test(g.dir) ? fit(box.width + (west ? -dx : dx), LEAST.width, most.width) : box.width, height = /[ns]/.test(g.dir) ? fit(box.height + (north ? -dy : dy), LEAST.height, most.height) : box.height;
      f.put({ x: west ? box.x + box.width - width : box.x, y: north ? box.y + box.height - height : box.y, width, height });
      if (this.on === f) this.move(f.box);
      return;
    }
    f.put({ ...box, x: box.x + dx, y: fit(box.y + dy, a.y + TOP, a.y + a.height - 80) });
    const side = this.sideOf(f.box, c);
    if (side !== g.side) { g.side = side; f.win.setOpacity(side ? 0.6 : 1); } // so it will hide when it is let go
  }

  letGo() {
    const g = this.grab;
    if (!g) return;
    const { f } = g, c = screen.getCursorScreenPoint();
    this.pull(c, g.heard); // the last step
    this.grab = null; clearInterval(this.fast);
    if (f.gone) return;
    if (g.side) { f.win.setOpacity(1); return this.tuck(f, g.side, c, g.box); }
    f.paint();
    if (g.moved) f.put(this.keep(f.box, screen.getDisplayNearestPoint(c).workArea));
    this.near = Date.now();
    if (this.on === f) this.move(f.box);
    this.B.S.phoneAt = f.box; this.B.save();
    this.B.emit('window-focus');
  }
  /* ---------- hidden at the side ---------- */
  tuck(f, side, c, box) {
    this.away();
    f.tuck();
    f.box = box; f.win.setBounds(around(box)); // it comes back where it was
    f.p.tuck = { side, y: c.y, d: screen.getDisplayNearestPoint(c).id };
    const tab = pane('knob.html', { x: 0, y: 0, width: TAB.width + EDGE, height: TAB.height + 2 * EDGE }, { focusable: false, type: 'toolbar' });
    this.tabs.set(f.id, tab);
    tab.on('closed', () => { if (this.tabs.get(f.id) === tab) this.tabs.delete(f.id); });
    tab.webContents.on('did-finish-load', () => { tab.ready = true; tab.told = ''; if (!f.gone) this.face(f, tab); });
    this.line();
    this.B.changed();
  }

  untuck(f, box = f.box) { delete f.p.tuck; this.untab(f.id); f.box = this.keep(box); f.win.setBounds(around(f.box)); f.reveal(); this.line(); this.B.changed(); }
  untab(id) { const t = this.tabs.get(id); this.tabs.delete(id); t?.destroy(); }

  /** Puts every tab at its side, as near as can be to where the phone was let go, and never under the bar or over another tab. */
  line() {
    const taken = this.bar ? [this.bar] : [], film = this.filmed();
    for (const [id, tab] of this.tabs) {
      const { side, y, d } = this.get(id).p.tuck, a = (screen.getAllDisplays().find((x) => x.id === d) || screen.getDisplayMatching(this.get(id).box)).workArea, at = (top) => ({ x: side === 'left' ? a.x : a.x + a.width - TAB.width, y: fit(top, a.y + 4, a.y + a.height - TAB.height - 4), ...TAB });
      const mid = y - TAB.height / 2, ways = [mid, ...taken.flatMap((b) => [b.y - TAB.height - 10, b.y + b.height + 10])].map(at).sort((p, q) => Math.abs(p.y - mid) - Math.abs(q.y - mid)), b = ways.find((p) => !taken.some((t) => meet(p, t, 6))) || ways[0];
      taken.push(b);
      tab.setBounds({ x: side === 'left' ? b.x : b.x - EDGE, y: b.y - EDGE, width: TAB.width + EDGE, height: TAB.height + 2 * EDGE });
      this.face(this.get(id), tab);
      if (film) tab.hide(); else if (!tab.isVisible()) { tab.showInactive(); this.B.emit('window-focus'); }
    }
  }
  /** A film has the whole screen to itself. */
  filmed() { return [...this.B.windows.values()].some((W) => W.visible && W.full) || [...this.all.values()].some((f) => f.full); }

  face(f, tab) {
    const { p } = f, s = { tab: p.tuck?.side, name: p.title || hostOf(p.url) }, k = JSON.stringify(s);
    if (tab.webContents.isDestroyed() || !tab.ready) return;
    if (tab.told !== k) { tab.told = k; tab.webContents.send('paint', s); }
  }

  settle() { if (!this.all.size) return; const film = this.filmed(); if (film !== this.film) { this.film = film; this.line(); } for (const [id, tab] of this.tabs) this.face(this.get(id), tab); for (const f of this.all.values()) f.paint(); }
}

/** The usual address of what phone `p` shows: many sites have another one for phones, such as m.site.com or en.m.site.org. */
function whole(p) {
  const MOB = /(^|\.)(m|mobile|touch)\./, h = nameOf(p.url), u = MOB.test(h) && !MOB.test(p.home) && getDomain(h) === getDomain(p.home) && new URL(p.url), bare = h.replace(MOB, '$1');
  if (!u) return p.url;
  u.hostname = p.home === `www.${bare}` ? p.home : bare;
  return u.href;
}

/** After a start the phones of the last time are pages in their rooms: it always opens as just the bar. */
function settleDown(S) {
  for (const p of Array.isArray(S.phones) ? S.phones : []) {
    const r = S.rooms.find((x) => x.id === p?.room && !x.secret) || S.rooms.find((x) => !x.secret);
    if (r && p?.url) r.pages.push({ id: p.id, url: whole(p), title: p.title || '', icon: p.icon || '', t: p.t, w: r.w || 0, ...(p.mute && { mute: true }), ...(p.from && { from: p.from }), ...(p.before && { trail: p.before }) });
  }
  S.phones = [];
}

module.exports = { Phones, settleDown };
