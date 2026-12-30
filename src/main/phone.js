'use strict';
/* A page in its phone version, on top of everything. The site fills the whole phone. While the pointer is on it, a thin line stands above it, by
   which it is moved, and its buttons beside it, on a small piece of glass (the pill). Pushed against a side of the screen the phone hides there,
   and a small tab that stays at that side brings it back.
   A see-through window that changes its size flickers: Windows shows the new size before anything is drawn in it. So there is one such window over
   the whole screen that never changes, as with the bar (the stage), and the phones, the pill and the tabs are views that move about in it. */
const path = require('path');
const { app, BaseWindow, WebContentsView, ipcMain, screen } = require('electron');
const { getDomain } = require('tldts-experimental');
const { hostOf, tidy } = require('./address');
const { ownAgent } = require('./agent');
const { covered, piece: pixels } = require('./edge');

const BAND = 18, TOP = 26, HOLD = 8; // the shadow around the phone, more of it above for the line, and how much of it can be pulled to resize
const LEAST = { width: 300, height: 380 }, USUAL = { width: 390, height: 780 }, MOST = 620, ROUND = 30, CORNER = 34; // how near to a corner its arc comes
const PILL = { width: 44, height: 173 }, MORE = 104 /* so much higher it is with the line for the volume */, TAB = { width: 30, height: 72 }, EDGE = 12; // the glass itself, that of the tab at the side, and the room for a shadow
const GAP = 20; // between the phone and its pill
const REST = 14; // the space a phone keeps to every side of the screen
const SLACK = 4; // what has the pointer keeps it a little longer, or at the very edge it goes back and forth with every pixel
const BAR = 84; // room left for the bar, the first time a phone opens
const STAY = 350; // ms the pill waits after the pointer has left, so that nobody has to hurry over to it
const HIDE = 0.25; // with this much of it pushed over the side of the screen, the phone hides there
const AHEAD = 110; // ms: one that is thrown counts as being where it would be after this time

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
const lineOf = (b) => { const width = 130; return { x: Math.round(b.x + (b.width - width) / 2), y: b.y - TOP, width, height: TOP }; };
const nameOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };
/** Where a window of the size of `box` comes out beside its tab `t` at `side` of the screen `a`: as high as the tab, and beside the bar if that is there. `top` is room for what stands above it. */
const beside = (t, side, box, a, bar, top = REST) => {
  const { width, height } = box, y = fit(t.y + t.height / 2 - height / 2, a.y + top, a.y + a.height - height - REST), left = side === 'left', b = { x: left ? a.x + REST : a.x + a.width - width - REST, y, width, height };
  const x = bar && meet(b, bar, 4) ? (left ? bar.x + bar.width + REST : bar.x - width - REST) : b.x;
  return { ...b, x: x >= a.x + REST && x + width <= a.x + a.width - REST ? x : b.x };
};
const grown = (b, by) => ({ x: b.x - by, y: b.y - by, width: b.width + 2 * by, height: b.height + 2 * by });

/** What is drawn around a page: the phone's edge, the pill or a tab, as a see-through view. */
function piece(file) {
  const view = new WebContentsView({ webPreferences: { preload: path.join(__dirname, '../preload/phone.js'), sandbox: true, contextIsolation: true, spellcheck: false, backgroundThrottling: false } }), wc = view.webContents, clear = () => view.setBackgroundColor('#00000000');
  clear(); wc.on('dom-ready', clear); // it shares the bar's process, and loses it otherwise
  const load = () => { if (!wc.isDestroyed()) wc.loadFile(path.join(__dirname, '../phone', file)).catch(() => {}); };
  wc.on('will-navigate', (e) => e.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('render-process-gone', () => setTimeout(load, 300));
  wc.on('did-finish-load', () => { view.ready = true; view.told = ''; view.again?.(); });
  view.say = (s) => { const k = JSON.stringify(s); if (!view.ready || wc.isDestroyed() || view.told === k) return; view.told = k; wc.send('paint', s); };
  view.show = (on) => { if (view.getVisible() !== on) view.setVisible(on); };
  view.put = (b) => { const k = `${b.x},${b.y},${b.width},${b.height}`; if (view.at !== k) { view.at = k; view.setBounds(b); } };
  load();
  return view;
}

/** The see-through window over the whole of screen `d`, in which phones stand. A tool window ('toolbar'), as the bar's: Windows takes any other one
    that has the pointer for solid, however see-through, and then the engine stops drawing the pages below, as nobody could see them: their films stutter. */
class Stage {
  constructor(all, d, more) {
    Object.assign(this, { all, id: d.id, through: null });
    const win = this.win = new BaseWindow({ ...this.room(d), type: 'toolbar', show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false, thickFrame: false, alwaysOnTop: true, title: 'Hummingbird Browser', ...more });
    win.setMenu(null);
    win.setAlwaysOnTop(true, 'screen-saver'); // as the bar: the lower places are behind the taskbar
    if (process.platform === 'win32') win.setOpacity(1); // keeps one kind of window, or it blinks as the pointer comes and goes
    win.on('focus', () => { all.B.emit('window-focus'); const f = all.first(this); setImmediate(() => { if (f && !f.gone && ![...all.all.values()].some((x) => x.run?.wc.isFocused())) f.focusPage(); }); });
    win.on('closed', () => { this.gone = true; for (const f of all.all.values()) if (f.stage === this) f.gone = true; }); // the browser quits: nothing may ask it for anything any more
    /* as with every window: when all of them are closed at once, that is quitting, and the page is kept */
    win.on('close', (e) => { if (this.gone || all.B.quitting) return; e.preventDefault(); setTimeout(() => { const f = all.first(this); if (!all.B.quitting && f) all.B.close(f.id); }, 150); });
    this.let(false);
  }

  /** The screen without the taskbar. One pixel short, so Windows never takes it for a full-screen app. */
  room(d = screen.getAllDisplays().find((x) => x.id === this.id) || screen.getPrimaryDisplay()) { const a = d.workArea; return { x: a.x, y: a.y, width: a.width, height: a.height - 1 }; }
  /** All of the screen while a film `full` is shown. */
  fit(full) { if (this.gone) return; const d = screen.getAllDisplays().find((x) => x.id === this.id) || screen.getPrimaryDisplay(), b = full ? d.bounds : this.room(d), o = this.win.getBounds(); if (['x', 'y', 'width', 'height'].some((k) => o[k] !== b[k])) this.win.setBounds(b); }
  /** `b` on the screen, as it is in here. */
  here(b) { const o = this.win.getBounds(); return { ...b, x: b.x - o.x, y: b.y - o.y }; }
  add(view) { if (!this.gone) this.win.contentView.addChildView(view); } // one that is here already comes to the front
  take(view) { if (!this.gone && this.win.contentView.children.includes(view)) this.win.contentView.removeChildView(view); }
  /** Whether the pointer goes to what is on the stage, or through it to what lies below. */
  let(on) { if (this.gone || on === this.on) return; this.on = on; this.win.setIgnoreMouseEvents(!on); }
  drop() { if (this.gone) return; this.gone = true; this.win.destroy(); }
}

/** One phone. To the rest of the browser it is the window its page is in, with what they ask of one (see window.js). */
class Phone {
  constructor(all, p, box) {
    Object.assign(this, { all, B: all.B, p, id: p.id, box, full: null, hidden: false, t: Date.now(), shown: [p.id] });
    this.edge = piece('phone.html');
    this.edge.again = () => this.paint();
    this.stage = all.stageOf(box);
    this.stage.add(this.edge);
  }

  get win() { return this.stage.win; }
  get run() { return this.B.live.get(this.id); }
  get visible() { return !this.gone && !this.hidden && !this.stage.gone && this.win.isVisible(); }
  get view() { return { panes: this.shown, focus: 0 }; }
  named() { this.rise(); } // the page was pressed
  look() {}

  rects() { if (this.full) { const [width, height] = this.win.getContentSize(); return [{ id: this.id, x: 0, y: 0, width, height }]; } return [{ id: this.id, ...this.stage.here(this.box) }]; }

  /** Puts the phone, without its shadow, at `box`. */
  put(box) { this.box = box; this.layout(); }

  /** It goes to the screen that has `box`. */
  move(box) {
    const to = this.all.stageOf(box);
    if (to === this.stage || this.full) return;
    const { stage, run } = this;
    for (const v of [this.edge, run?.view]) if (v) { stage.take(v); to.add(v); }
    this.stage = to; this.rounded = null; this.edge.at = '';
    if (!to.win.isVisible()) to.win.showInactive();
    this.all.tidy();
  }

  layout() {
    const { run } = this;
    if (this.gone || this.stage.gone || !run) return;
    const [{ id, ...r }] = this.rects(), bad = !!run.err, { view } = run, k = `${r.x},${r.y},${r.width},${r.height}`;
    if (!this.win.contentView.children.includes(view)) { this.stage.add(view); this.rounded = null; }
    if (!this.full) this.edge.put(around(r));
    if (this.at !== k || view !== this.put_) { this.at = k; this.put_ = view; view.setBounds(r); run.sized(r.width); }
    const round = this.full ? 0 : ROUND;
    if (this.rounded !== round) { this.rounded = round; view.setBorderRadius(round); }
    this.edge.show(!this.hidden && !this.full);
    if (view.getVisible() !== (!bad && !this.hidden)) view.setVisible(!bad && !this.hidden); // when it failed, its message shows instead
    this.paint();
  }

  /** To the front of the other phones. */
  rise() { this.t = Date.now(); if (this.all.top === this || this.gone) return; this.all.top = this; this.stage.add(this.edge); if (this.run) this.stage.add(this.run.view); this.fore = null; this.all.above(); }

  /** The arc at its corner in front of its page, or behind it. */
  front(on) { const { arc } = this.all; if (this.fore === on || !this.run || this.gone || !arc || arc.stage !== this.stage) return; this.fore = on; if (!on) { this.stage.add(arc); this.stage.add(this.run.view); } else this.stage.add(arc); this.all.above(); }

  /** The film in it takes the whole screen, or gives it back. */
  stretch() { if (this.gone) return; if (this.full) { this.all.top = null; this.rise(); this.all.away(); } this.stage.fit(this.full); this.layout(); this.all.tick(); }

  reveal() {
    const wc = this.run?.wc;
    this.hidden = false;
    this.layout();
    this.all.top = null; this.rise();
    if (!this.win.isVisible()) this.win.show();
    this.win.focus(); this.focusPage();
    if (wc && !wc.isDestroyed()) wc.setBackgroundThrottling(true);
    this.B.emit('window-focus'); // the bar stays in front
  }

  /** Out of sight, while its page goes on as if it were seen: many sites stop their sound on a phone that is put away. */
  tuck() { this.run?.wc.setBackgroundThrottling(false); this.hidden = true; this.layout(); }

  focusPage() { const wc = this.run?.wc; if (this.visible && wc && !wc.isDestroyed() && !this.run.err && !wc.isFocused()) wc.focus(); }

  paint() {
    if (this.gone) return;
    const { run, all } = this, held = all.grab?.f === this && all.grab.what !== 'tab' && all.grab;
    this.edge.say({ night: this.B.S.night, err: run?.err || null, on: all.on === this || held?.what === 'move', light: this.light, beat: !!held || !!this.glides });
    all.paint();
  }

  /** From where it is to `to`, in `ms`. It starts as fast as it goes now (`v`, px per ms) and comes to rest softly. */
  glide(to, ms, v = 0, then) {
    const from = this.box, t0 = Date.now(), dx = to.x - from.x, dy = to.y - from.y, s = Math.max(0, Math.min(4, dx ? (v * ms) / dx : 3));
    if (!dx && !dy) return then?.();
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / ms), q = 1 - k, e = (z) => 1 - q * q * q * (1 + (3 - z) * k); // rests at the end, and leaves with the speed z
      if (this.gone) return;
      this.put(k < 1 ? { ...from, width: to.width, height: to.height, x: Math.round(from.x + dx * e(s)), y: Math.round(from.y + dy * e(3)) } : to);
      if (k === 1) { this.glides = null; this.all.hurry(); this.paint(); then?.(); }
    };
    this.glides = step; this.all.hurry(); this.paint();
  }

  drop() {
    this.gone = true;
    const { stage, edge } = this, view = this.run?.view;
    if (view) stage.take(view);
    stage.take(edge); if (!edge.webContents.isDestroyed()) edge.webContents.close();
  }
}

class Phones {
  constructor(B) {
    this.B = B;
    this.all = new Map(); // page id -> Phone
    this.stages = new Map(); // screen -> the window over it
    this.tabs = new Map(); // page id -> its tab at the side, while it is hidden there: { view, stage, b }
    this.pill = this.arc = null; this.on = null; // the pill, the arc, and the phone it stands beside now
    this.top = null; // the phone in front of the others
    this.corner = ''; // the corner of `on` that the pointer is near
    this.near = 0; // when the pointer was last on that phone or its pill
    this.pixels = pixels; this.looked = 0; // reads a piece of the screen, for how light it is behind the line and the arc
    this.grab = null; // what the pointer holds: { what, id, c, box, heard, seen }
    this.bar = null; // where the bar is on the screen
    ipcMain.on('phone', (e, what, more) => this.hear(e.sender, what, more));
    B.on('changed', () => this.settle());
  }

  get list() { return this.B.S.phones; }
  get(id) { return this.all.get(id); }
  /** The phone whose page `id` of the engine is. */
  of(wcId) { for (const f of this.all.values()) if (f.run?.wc.id === wcId) return f; return null; }

  /** The window for a phone at `box`. */
  stageOf(box) { const d = screen.getDisplayMatching(box); if (!this.stages.has(d.id) || this.stages.get(d.id).gone) this.stages.set(d.id, new Stage(this, d)); return this.stages.get(d.id); }
  first(stage) { return [...this.all.values()].filter((f) => f.stage === stage && !f.hidden).sort((a, b) => b.t - a.t)[0]; }
  /** The pill and the tabs stay in front of the phones. */
  above() { for (const { view, stage } of this.tabs.values()) stage.add(view); if (this.pill && this.on) this.on.stage.add(this.pill); }
  /** Windows without a phone or a tab are let go: out of sight at once, and gone only when all that was in them is. Closed in one go with the page that has the keyboard, the engine now and then looked for the next one to get it in the window that was just gone, and stopped. */
  tidy() {
    for (const s of this.stages.values()) {
      const used = [...this.all.values()].some((f) => f.stage === s) || [...this.tabs.values()].some((t) => t.stage === s && t.shown);
      if (used) { clearTimeout(s.end); s.end = 0; } else if (!s.end) {
        for (const v of [this.pill, this.arc]) if (v?.stage === s) { s.take(v); v.stage = null; }
        for (const t of this.tabs.values()) if (t.stage === s) { s.take(t.view); t.stage = null; }
        s.let(false); if (!s.gone) s.win.hide();
        s.end = setTimeout(() => { if (this.stages.get(s.id) === s) this.stages.delete(s.id); s.drop(); }, 1500);
      }
    }
  }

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

  has(url) { const key = tidy(url), r = this.B.room(); return this.list.find((p) => !p.secret === !r.secret && (p.from === key || tidy(p.url) === key)); }

  /** A saved site opens as a phone, or the phone it has open already comes. */
  site(url) {
    const r = this.B.room(), key = tidy(url), has = this.has(url);
    if (has) return this.B.show(has.id);
    this.start({ url, title: '', icon: this.B.S.hosts[hostOf(url)] || '', from: key }, r);
  }

  start(about, r, rest) {
    const { B } = this, p = { t: Date.now(), ...about, id: B.S.next++, phone: true, room: r.id, home: about.home || nameOf(about.url), ...(r.secret && { secret: true }) };
    this.list.push(p);
    if (rest) B.naps.kept.set(p.id, { origin: rest.origin, store: rest.store, video: rest.video, url: rest.url, thumb: '', scroll: 0, fresh: true });
    const f = new Phone(this, p, this.place());
    this.all.set(p.id, f); this.tidy();
    B.wake(p);
    f.reveal();
    this.timer ||= setInterval(() => this.tick(), 16);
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
    if (this.top === f) this.top = null;
    this.untab(f.id);
    f.drop();
    this.all.delete(f.id);
    this.B.end(f.id);
    if (!this.all.size) { clearInterval(this.timer); clearInterval(this.fast); this.timer = this.fast = null; for (const k of ['pill', 'arc']) { const v = this[k]; this[k] = null; if (!v) continue; v.stage?.take(v); if (!v.webContents.isDestroyed()) v.webContents.close(); } } // nothing of it stays in memory
    this.tidy();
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

  show(id) { const f = this.get(id); if (!f) return; if (f.hidden) this.untuck(f); else { f.reveal(); if (this.filmed() && !f.full) return; } }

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

  /** `b`, wholly inside `a`, with its line, and with a little space around it. */
  keep(b, a = screen.getDisplayMatching(b).workArea) {
    const width = Math.min(b.width, a.width - 2 * REST), height = Math.min(b.height, a.height - TOP - REST);
    return { x: fit(b.x, a.x + REST, a.x + a.width - width - REST), y: fit(b.y, a.y + TOP, a.y + a.height - height - REST), width, height };
  }

  /** The screens changed. */
  refit() { for (const s of this.stages.values()) s.fit(); for (const f of this.all.values()) { const b = this.keep(f.box); f.move(b); f.put(b); f.stretch(); } this.line(); }
  covered() { return [...this.stages.values()].some((s) => !s.gone && s.win.isVisible() && covered(s.win, true)); }
  lift() { for (const s of this.stages.values()) if (!s.gone && s.win.isVisible()) s.win.setAlwaysOnTop(true, 'screen-saver'); }

  /** The bar says where it is. */
  barAt(b) { this.bar = b; this.line(); this.B.film.line(); }

  /** Whether no other screen lies behind that side of screen `d`, at the height `y`. */
  open(d, side, y = d.bounds.y + d.bounds.height / 2) { const x = side === 'left' ? d.bounds.x - 40 : d.bounds.x + d.bounds.width + 40, e = screen.getDisplayNearestPoint({ x, y }); return e.id === d.id || !inside({ x, y }, e.bounds); }

  /** Which side of the screen `box` is pushed against, with the pointer at `c`. A side with another screen behind it is none. */
  sideOf(box, c) {
    const d = screen.getDisplayNearestPoint(c), a = d.workArea;
    if ((box.x + box.width > a.x + a.width + box.width * HIDE || c.x >= a.x + a.width - 4) && this.open(d, 'right', c.y)) return 'right';
    if ((box.x < a.x - box.width * HIDE || c.x <= a.x + 4) && this.open(d, 'left', c.y)) return 'left';
    return '';
  }

  /* ---------- the pointer ---------- */
  tick() {
    if (!this.all.size || this.B.quitting) return;
    const c = screen.getCursorScreenPoint(), now = Date.now();
    for (const f of this.all.values()) f.glides?.();
    this.tint(now);
    if (this.grab) return this.pull(c, now);
    const l = [...this.all.values()].filter((f) => f.visible).sort((a, b) => (b === this.top) - (a === this.top) || b.t - a.t), was = this.on, hit = (f, by) => inside(c, f.box, HOLD + by) || inside(c, grown(lineOf(f.box), by)) || this.near_(c, f.box, by);
    const hot = l.find((f) => !f.full && !f.glides && hit(f, f === was && this.held === f ? SLACK : 0));
    this.held = hot;
    if (was && (was.gone || !was.visible || was.full || was.glides)) this.away();
    else if (was && hot !== was && (this.tuning(now) || this.reach(c, was))) { this.near = now; this.corner_(''); } // on its way to the pill, or there
    else if (hot) { this.near = now; if (this.on !== hot || !this.shows) this.beside(hot); } else if (was && now - this.near > STAY) this.away();
    if (this.on && hot === this.on) this.corner_(this.near_(c, hot.box, this.corner ? SLACK : 0), c); else if (!hot) this.corner_('', c);
    if (this.shows && this.on) this.open_(c, now);
    /* what is on the stage takes the pointer only where it is */
    for (const s of this.stages.values()) s.let(l.some((f) => f.stage === s && (f.full || f === hot || (f.glides && inside(c, f.box)))) || (this.shows && this.on?.stage === s && (this.tuning(now) || inside(c, this.at, 2))) || [...this.tabs.values()].some((t) => t.stage === s && t.shown && inside(c, t.b)));
  }

  /* ---------- how light it is behind the line and the arc ---------- */
  /** They are light over what is dark, and a soft grey over what is light. Looked at only while they can be seen, and nothing of it is kept.
      A look takes Windows about 10 ms, so while the phone is moved it waits for the hand to rest. */
  tint(now) {
    const f = this.grab?.f || this.on, held = !!this.grab;
    if (!f || f.gone || f.full || f.hidden || now - this.looked < (held ? 250 : 800) || (held && now - this.grab.way?.at(-1)?.[0] < 60)) return;
    this.look(f, held);
  }
  look(f, quick) {
    const b = f.box, { corner } = this, x = b.x + b.width / 2, was = `${f.light}${f.arc}`;
    this.looked = Date.now();
    /* beside the line and above it, also when it is wide */
    f.light = this.lit(f, 'light', { x: x - 66, y: b.y - TOP, width: 132, height: 16 }, (X, Y) => X < 14 || X > 118 || Y < 6, quick);
    if (corner) {
      const w = corner[1] === 'w', n = corner[0] === 'n', far = 54; // outside the arc, seen from the middle of the corner's curve
      f.arc = this.lit(f, 'arc', { x: w ? b.x + ROUND - far : b.x + b.width - ROUND, y: n ? b.y + ROUND - far : b.y + b.height - ROUND, width: far, height: far }, (X, Y) => { const r = Math.hypot(w ? far - X : X, n ? far - Y : Y); return r > 45 && r < far; }, quick);
    }
    if (`${f.light}${f.arc}` !== was) { f.paint(); if (corner) this.bend(); }
  }
  /** Whether it is light (1) or dark (0) in the part `r` of the screen where `at` says so, or what it was where that can't be told. In between it stays what it
      was, and unless it is `quick` it changes only when it is seen twice: a film behind it is light and dark in turn. */
  lit(f, what, r, at, quick) {
    const was = f[what], doubt = `${what}?`, { bounds: d, scaleFactor: k } = screen.getDisplayMatching(r), px = (p) => (process.platform === 'win32' ? screen.dipToScreenPoint({ x: Math.round(p.x), y: Math.round(p.y) }) : { x: Math.round(p.x * k), y: Math.round(p.y * k) });
    const o = px(r), a = px(d), W = Math.round(r.width * k), H = Math.round(r.height * k), p = this.pixels(o.x, o.y, W, H);
    if (!p) return was;
    let sum = 0, n = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      if (!at(x / k, y / k) || o.x + x < a.x || o.y + y < a.y || o.x + x >= a.x + d.width * k || o.y + y >= a.y + d.height * k) continue;
      const j = (y * W + x) * 4; sum += p[j] * 0.11 + p[j + 1] * 0.59 + p[j + 2] * 0.3; n++;
    }
    p.fill(0); // nothing of the screen stays
    if (n < 8) return was;
    const now = sum / n > 135 + (was === 1 ? -25 : was === 0 ? 25 : 0) ? 1 : 0;
    if (now === was) { f[doubt] = 0; return was; }
    if (was !== undefined && !quick && !f[doubt]) { f[doubt] = 1; return was; }
    f[doubt] = 0;
    return now;
  }

  /** The corner of `b` that `c` is near: 'nw', 'se' ... `by`: how much farther away it may be. */
  near_(c, b, by) {
    const x = c.x < b.x + b.width / 2 ? b.x : b.x + b.width, y = c.y < b.y + b.height / 2 ? b.y : b.y + b.height;
    return Math.abs(c.x - x) < CORNER + by && Math.abs(c.y - y) < CORNER + by && inside(c, b, BAND) ? `${y === b.y ? 'n' : 's'}${x === b.x ? 'w' : 'e'}` : '';
  }
  corner_(at, c) {
    const f = this.on;
    if (at !== this.corner) { this.corner = at; if (at && f && !f.gone) { f.arc = undefined; this.look(f); } this.bend(); }
    if (!at || !f || f.gone) return;
    /* the page's own rounded corner is cut away, yet it would still take the pointer there: then the arc lies over the page, and stays there a little farther in */
    const b = f.box; f.front(Math.hypot(c.x - (at[1] === 'w' ? b.x + ROUND : b.x + b.width - ROUND), c.y - (at[0] === 'n' ? b.y + ROUND : b.y + b.height - ROUND)) > ROUND - (f.fore ? SLACK : 0));
  }

  /** The arc at the corner that the pointer is near. */
  bend() {
    const at = this.corner, f = this.on;
    if (!at || !f || f.gone) { if (this.arc) { this.arc.say({ off: true }); clearTimeout(this.fades); this.fades = setTimeout(() => { if (!this.corner) this.arc?.show(false); }, 160); } f?.front(false); return; }
    clearTimeout(this.fades);
    const arc = this.arc ||= piece('knob.html');
    arc.again = () => this.bend();
    if (arc.stage !== f.stage) { arc.stage?.take(arc); arc.stage = f.stage; f.fore = null; }
    this.curl(); arc.show(true); arc.say({ arc: at, light: f.arc });
  }
  curl() { const at = this.corner, b = this.on.box, k = ROUND + BAND; this.arc.put(this.on.stage.here({ x: at[1] === 'w' ? b.x - BAND : b.x + b.width - ROUND, y: at[0] === 'n' ? b.y - BAND : b.y + b.height - ROUND, width: k, height: k })); }

  /** The pill, and the way there from the phone. */
  reach(c, f) {
    const b = this.at;
    if (!b) return false;
    const x = Math.min(b.x, f.box.x + (b.x > f.box.x ? f.box.width : 0)), right = Math.max(b.x + b.width, b.x > f.box.x ? 0 : f.box.x);
    return inside(c, { x, y: b.y, width: right - x, height: b.height }, 14);
  }

  /** Where the pill of a phone at `box` is: on the left, or on the right where there is no room or the bar is in the way. */
  spot(box) {
    const a = screen.getDisplayMatching(box).workArea, y = fit(box.y + 26, a.y + 4, a.y + a.height - PILL.height - MORE - 4), at = (x) => ({ x: Math.round(x), y, ...PILL });
    const l = at(box.x - GAP - PILL.width), r = at(box.x + box.width + GAP), good = (b) => b.x >= a.x && b.x + b.width <= a.x + a.width && !(this.bar && meet({ ...b, height: b.height + MORE }, this.bar, 4));
    return good(l) ? l : good(r) ? r : l.x >= a.x ? l : r.x + r.width <= a.x + a.width ? r : at(box.x + 8);
  }

  beside(f) {
    const was = this.on;
    this.on = f;
    if (was !== f) { was?.paint(); f.paint(); }
    this.pill ||= piece('knob.html');
    this.pill.again = () => this.paint();
    clearTimeout(this.going);
    if (this.pill.stage && this.pill.stage !== f.stage) this.pill.stage.take(this.pill);
    if (this.pill.stage !== f.stage || was !== f) { this.pill.stage = f.stage; f.stage.add(this.pill); }
    this.shows = true;
    if (was !== f) { f.light = undefined; this.look(f); }
    this.move(f.box);
    this.pill.show(true);
    this.paint();
  }
  move(box) {
    const b = this.spot(box), whole = { ...b, height: b.height + MORE };
    this.at = this.more ? whole : b;
    this.pill?.put(this.on.stage.here(grown(this.more || this.folds ? whole : b, EDGE)));
  }

  /** Near its lowest button, the one for the sound, the pill grows and shows the line for the volume. */
  open_(c, now) {
    const { at } = this, want = this.shows && (this.tuning(now) || inside(c, { ...at, y: at.y + PILL.height - 46, height: at.height - PILL.height + 46 }, this.more ? SLACK : 0));
    if (want === !!this.more) { this.due = 0; return; }
    this.due ||= now + (want ? 60 : 250);
    if (now >= this.due) this.grow(want);
  }
  grow(on) {
    this.due = 0; this.more = on; this.folds = !on;
    clearTimeout(this.folding); if (!on) this.folding = setTimeout(() => { this.folds = false; if (this.on && this.shows) this.move(this.on.box); }, 200); // it shrinks first
    this.move(this.on.box); this.paint();
  }
  tuning(now = Date.now()) { return !!this.tunes && now - this.tunes < 60000; } // the line is held

  /** How loud phone `f` is, from 0 to 1, for it alone. Nothing at all is the same as muted, and what it was before comes back. */
  loud(f, v) {
    const { p, run } = f;
    if (!v !== !!p.mute) this.B.mute(p.id);
    if (v && v !== (p.loud ?? 1)) {
      p.loud = v;
      if (run && !run.wc.isDestroyed()) for (const x of run.wc.mainFrame.framesInSubtree) { try { x.send('phone:loud', v); } catch {} } // one that is just going
    }
    this.paint();
  }
  hush(f) { const v = f.p.loud ?? 1; this.loud(f, !f.p.mute ? 0 : v < 0.05 ? 0.5 : v); }

  away() {
    const was = this.on;
    this.on = null; this.shows = false; this.at = null; this.more = this.folds = false; this.due = this.tunes = 0; clearTimeout(this.folding);
    if (this.corner) { this.corner = ''; this.bend(); }
    if (was && !was.gone) was.paint();
    if (!this.pill) return;
    this.pill.say({ off: true });
    clearTimeout(this.going);
    this.going = setTimeout(() => { if (!this.shows) this.pill?.show(false); }, 160); // it fades first
  }

  paint() {
    const { on: f, pill } = this;
    if (!f || !pill) return;
    const h = f.run && !f.run.wc.isDestroyed() && f.run.wc.navigationHistory;
    pill.say({ pill: true, back: !!h && h.canGoBack(), loud: f.p.mute ? 0 : f.p.loud ?? 1, more: !!this.more });
  }

  /** What the phones, the pill and the tabs at the side say. */
  hear(wc, what, more) {
    const f = [...this.all.values()].find((x) => !x.gone && x.edge.webContents === wc), id = [...this.tabs].find(([, t]) => t.view.webContents === wc)?.[0], own = this.pill?.webContents === wc && this.on, bent = this.arc?.webContents === wc && this.on;
    if (!f && !id && !own && !bent) return;
    if (what === 'held') { if (this.grab) this.grab.heard = Date.now(); return this.tick(); } // the steps of the pointer come with the pictures of the screen
    if (what === 'beat') return this.tick();
    if (what === 'drop') return this.letGo();
    if (f && what === 'retry') return f.run?.go(f.p.url);
    if (f && what === 'move') return this.seize('move', f);
    if ((f || bent) && what === 'size' && /^[ns]?[ew]?$/.test(more) && more) return this.seize('size', f || bent, more);
    if (own && what === 'close') return this.B.close(own.id);
    if (own && what === 'page') return this.back(own.id);
    if (own && what === 'back') { this.B.history(-1, own.id); return own.focusPage(); }
    if (own && what === 'mute') { this.hush(own); return own.focusPage(); }
    if (own && what === 'loud' && more >= 0 && more <= 1) { if (this.tunes) this.tunes = Date.now(); return this.loud(own, Math.round(more * 100) / 100); }
    if (own && what === 'tune') { this.tunes = more ? Date.now() : 0; if (!more) own.focusPage(); return; }
    if (id && what === 'tab') return this.hang(id);
    if (id && what === 'open' && Date.now() - (this.tabs.get(id).moved || 0) > 300) return this.show(id); // it was not pressed but moved
  }

  seize(what, f, dir) {
    const c = screen.getCursorScreenPoint(), now = Date.now();
    if (this.grab) this.letGo();
    f.glides = null; f.rise(); if (dir?.length > 1) { this.corner = dir; this.on ||= f; this.bend(); f.front(true); }
    this.grab = { what, dir, id: f.id, f, c, box: f.box, last: c, heard: now, way: [[now, c.x]] };
    if (what === 'move') { this.away(); this.tabFor(f); } // its buttons come back where it is let go
    f.stage.let(true);
    f.paint();
    this.hurry();
  }

  /** While something moves, the pointer is asked for more often. */
  hurry() { const on = !!this.grab || [...this.all.values()].some((f) => f.glides); if (on && !this.fast) this.fast = setInterval(() => this.tick(), 8); if (!on) { clearInterval(this.fast); this.fast = null; } }

  pull(c, now) {
    const g = this.grab, { f, box } = g, dx = c.x - g.c.x, dy = c.y - g.c.y;
    if (c.x === g.last.x && c.y === g.last.y) return;
    if (now - g.heard > 700) return this.letGo(); // the button may be let go where nobody hears of it: the window that is held no longer has the pointer
    g.last = c;
    if (g.what === 'tab') return this.swing(g, c);
    g.moved = true;
    g.way.push([now, c.x]); while (g.way.length > 2 && now - g.way[0][0] > 90) g.way.shift();
    const a = screen.getDisplayNearestPoint(c).workArea;
    if (g.what === 'size') {
      const most = { width: Math.min(MOST, a.width - 2 * REST), height: a.height - TOP - REST }, west = g.dir.includes('w'), north = g.dir.includes('n'), right = box.x + box.width, below = box.y + box.height;
      const width = /[ew]/.test(g.dir) ? fit(box.width + (west ? -dx : dx), LEAST.width, Math.min(most.width, west ? right - a.x - REST : a.x + a.width - REST - box.x)) : box.width, height = /[ns]/.test(g.dir) ? fit(box.height + (north ? -dy : dy), LEAST.height, Math.min(most.height, north ? below - a.y - TOP : a.y + a.height - REST - box.y)) : box.height;
      f.put({ x: west ? right - width : box.x, y: north ? below - height : box.y, width, height });
      if (this.on === f) { this.move(f.box); if (this.corner) this.curl(); }
      return;
    }
    const b = { ...box, x: box.x + dx, y: fit(box.y + dy, a.y + TOP, a.y + a.height - box.height - REST) }; // over a side it can go, to hide there, but never under the lower edge
    f.move({ x: c.x, y: c.y, width: 1, height: 1 });
    f.put(b);
    g.side = this.sideOf(b, c);
    this.tease(f, g.side, c); // its tab looks out: there it goes when it is let go
  }

  letGo() {
    const g = this.grab;
    if (!g) return;
    const { f } = g, c = screen.getCursorScreenPoint();
    this.pull(c, g.heard); // the last step
    this.grab = null; this.hurry();
    if (f.gone) return;
    if (g.what === 'tab') { if (g.moved) g.t.moved = Date.now(); this.B.save(); return this.tick(); }
    const [t0, x0] = g.way[0], v = g.what === 'move' && Date.now() - g.way.at(-1)[0] < 60 && Date.now() > t0 ? (c.x - x0) / (Date.now() - t0) : 0, side = g.what === 'move' && g.moved ? this.sideOf({ ...f.box, x: f.box.x + v * AHEAD }, c) : '';
    if (side) return this.tuck(f, side, c, v);
    if (g.what === 'move') this.untab(f.id);
    f.paint();
    this.near = Date.now();
    const to = this.keep(f.box, screen.getDisplayNearestPoint(c).workArea);
    if (g.moved) f.glide(to, 220, v, () => this.tick());
    if (this.on === f) this.move(f.box);
    this.B.S.phoneAt = to; this.B.save();
    this.B.emit('window-focus');
  }

  /* ---------- hidden at the side ---------- */
  tuck(f, side, c, v = 0) {
    const a = screen.getDisplayNearestPoint(c).workArea;
    this.away();
    f.p.tuck = { side, y: c.y, d: screen.getDisplayNearestPoint(c).id };
    this.tabFor(f);
    this.line();
    f.glide({ ...f.box, x: side === 'left' ? a.x - f.box.width - BAND : a.x + a.width + BAND }, 240, v, () => { f.tuck(); this.B.changed(); });
  }

  /** It comes back beside its tab. */
  untuck(f) {
    const { side = 'right', d } = f.p.tuck || {}, t = this.tabs.get(f.id)?.b, a = (screen.getAllDisplays().find((x) => x.id === d) || screen.getDisplayMatching(f.box)).workArea;
    const size = this.keep(f.box, a), to = t ? beside(t, side, size, a, this.bar, TOP) : size;
    delete f.p.tuck; this.untab(f.id);
    f.move(to);
    f.box = { ...to, x: side === 'left' ? a.x - to.width - BAND : a.x + a.width + BAND };
    f.reveal();
    f.glide(to, 300, 0, () => this.tick());
    this.line(); this.B.changed();
  }

  /** Its tab is held: it goes up and down with the pointer, and over to the other side. */
  hang(id) {
    const f = this.get(id), t = this.tabs.get(id), c = screen.getCursorScreenPoint();
    if (!f?.p.tuck || !t?.shown) return;
    if (this.grab) this.letGo();
    t.moved = 0;
    this.grab = { what: 'tab', id, f, t, c, off: c.y - (t.b.y + t.b.height / 2), last: c, heard: Date.now() };
    this.hurry();
  }
  swing(g, c) {
    if (!g.moved && Math.hypot(c.x - g.c.x, c.y - g.c.y) < 5) return; // a press that shakes a little is still one
    const d = screen.getDisplayNearestPoint(c), a = d.workArea, side = c.x < a.x + a.width / 2 ? 'left' : 'right';
    g.moved = true; g.t.moved = Date.now();
    g.f.p.tuck = { side: this.open(d, side) ? side : this.open(d, side === 'left' ? 'right' : 'left') ? (side === 'left' ? 'right' : 'left') : g.f.p.tuck.side, y: c.y - g.off, d: d.id };
    this.line(); g.t.stage.let(true);
  }

  /** The tab of `f`, still out of sight. */
  tabFor(f) { let t = this.tabs.get(f.id); if (!t) { const view = piece('knob.html'); view.setVisible(false); t = { view, stage: null, b: null, shown: false }; view.again = () => this.face(f, t); this.tabs.set(f.id, t); } return t; }
  untab(id) { const t = this.tabs.get(id); if (!t) return; this.tabs.delete(id); t.shown = false; t.view.say({ off: true }); setTimeout(() => { t.stage?.take(t.view); if (!t.view.webContents.isDestroyed()) t.view.webContents.close(); }, 180); }

  /** While `f` is held over `side`, its tab shows there, beside the pointer. */
  tease(f, side, c) {
    const t = this.tabFor(f);
    if (side) f.p.tuck = { side, y: c.y, d: screen.getDisplayNearestPoint(c).id }; else delete f.p.tuck;
    if (side) this.line(); else if (t.shown) { t.shown = false; t.view.say({ off: true }); }
  }

  /** Puts every tab at its side, as near as can be to where the phone was let go, and never under the bar or over another tab. */
  line() {
    const own = this.B.film?.on?.small?.tuck?.b, taken = [this.bar, own].filter(Boolean), film = this.filmed();
    for (const [id, t] of this.tabs) {
      const f = this.get(id);
      if (!f?.p.tuck) continue;
      const { side, y, d } = f.p.tuck, s = screen.getAllDisplays().find((x) => x.id === d) || screen.getDisplayMatching(f.box), a = s.workArea, at = (top) => ({ x: side === 'left' ? a.x : a.x + a.width - TAB.width, y: fit(top, a.y + 4, a.y + a.height - TAB.height - 4), ...TAB });
      const mid = y - TAB.height / 2, ways = [mid, ...taken.flatMap((b) => [b.y - TAB.height - 10, b.y + b.height + 10])].map(at).sort((p, q) => Math.abs(p.y - mid) - Math.abs(q.y - mid)), b = t.b = ways.find((p) => !taken.some((x) => meet(p, x, 6))) || ways[0], stage = this.stageOf(b);
      taken.push(b);
      if (t.stage !== stage) { t.stage?.take(t.view); t.stage = stage; stage.add(t.view); }
      t.view.put(stage.here({ x: side === 'left' ? b.x : b.x - EDGE, y: b.y - EDGE, width: TAB.width + EDGE, height: TAB.height + 2 * EDGE }));
      t.shown = !film; t.view.show(!film);
      this.face(f, t);
    }
  }
  /** A film has the whole screen to itself. */
  filmed() { return [...this.B.windows.values()].some((W) => W.visible && W.full) || [...this.all.values()].some((f) => f.full); }

  face(f, t) { const { p } = f; if (t.shown) t.view.say({ tab: p.tuck?.side, name: p.title || hostOf(p.url) }); }

  settle() { if (!this.all.size) return; const film = this.filmed(); if (film !== this.film) { this.film = film; this.line(); } for (const [id, t] of this.tabs) if (this.get(id)) this.face(this.get(id), t); this.paint(); for (const f of this.all.values()) f.paint(); }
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

module.exports = { Phones, settleDown, Stage, piece, inside, meet, fit, grown, beside, TAB, EDGE, REST };
