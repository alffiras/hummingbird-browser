'use strict';
const { EventEmitter } = require('events');
const path = require('path');
const { app, dialog, screen } = require('electron');
const { isWeb, hostOf, siteName, tidy, wayOf } = require('./address');
const { PageWindow } = require('./window');
const { openView, idOf } = require('./page');
const { Naps } = require('./naps');
const { Film } = require('./film');
const { Peeks } = require('./peeks');
const { Phones, settleDown } = require('./phone');
const { ready, toFront } = require('./edge');
const { WORDS } = require('./words');
const { Faces } = require('./faces');

const FRESH = {
  v: 1, next: 1, cur: 'home', night: false, hinted: false, win: null, mode: 'rail',
  dock: { e: 'left', p: 0.25, d: null }, tools: ['clip', 'colour', 'note'],
  pins: [{ url: 'https://www.youtube.com/', name: 'YouTube' }, { url: 'https://mail.google.com/', name: 'Gmail' }],
  rooms: [
    { id: 'home', name: 'Home', icon: 'home', color: '#ff8a3d', clear: true, sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [] },
    { id: 'uni', name: 'University', icon: 'cap', color: '#f7c62f', sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [] },
  ],
  notes: {}, folders: [], clips: [], clipStay: 24, picked: [], phones: [], phoneAt: null, filmAt: null, zoom: {}, allowed: {}, icons: {}, hosts: {},
  /* what the settings change; settings.js says what each may be */
  tint: 'red', size: 60, rest: 'stay', nightBy: 'me', engine: 'google', hints: true, words: WORDS, history: -1, nap: 5, low: null, auto: null, habits: null, folder: '', byroom: false, ask: false, keys: {}, text: 100, awake: {}, stopped: 0,
};

const body = (v) => (Number.isFinite(v) ? Math.max(30, Math.min(70, Math.round(v))) : undefined); // how solid a room's glass is; left out, it is the usual

/* A room can have several windows. The room itself says what is in the one in front: `w` is its number, `panes`, `split`, `focus`
   and `ratio` the pages on screen there. The others wait in `behind`, the one used last at the end. A page says in `w` where it is. */
const sight = (v) => ({ w: v.w || 0, panes: v.panes || [], split: v.split || null, focus: v.focus || 0, ratio: v.ratio || 50, b: v.b || null, max: !!v.max });

/** The room that remembers nothing. Its pages live in a session of their own that is only ever in memory. */
const PRIVATE = { id: 'private', name: 'Private', icon: 'lock', color: '#8e6bf2', secret: true, sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [] };

/** Rooms, the pages open in each, and everything the bar can ask for. `S` is what is remembered between launches. */
class Browser extends EventEmitter {
  constructor(store, past) {
    super();
    this.store = store;
    this.S = store.data;
    this.past = past; // visited pages, for search
    this.needs = new Map(); // address -> the width it needs, for pages that need more than a narrow window has
    this.live = new Map(); // page id -> its running view; pages from last time have none until they are opened
    this.faces = new Map(); // icons of sites in the private room, which are never saved
    this.icons = new Faces(path.join(path.dirname(store.file), 'icons'), this.S.icons); // all others
    this.icons.kept = () => this.save();
    this.windows = new Map(); // number -> window; 0 is shared by all rooms
    this.face = null; // the bird on them, in the colour chosen in the settings
    this.on('changed', () => { for (const W of this.windows.values()) if (W.visible) W.paint(); });
    this.naps = new Naps(this);
    this.peeks = new Peeks(this);
    this.film = new Film(this);
    this.phones = new Phones(this); // pages in their phone version, each in a small window of its own
    this.loads = new Set(); // downloads under way
    this.naming = 0; // pictures that are here and get their name
    this.loaded = null; // the one that finished last, until the person has seen it: when, and how to tell of it again
    this.quitting = false;
    this.hostOf = hostOf;
    this.S.mode = 'rail'; // it always opens as just the bar
    this.S.rooms = this.S.rooms.filter((r) => r?.id); // never trust a file blindly
    for (const r of this.S.rooms) for (const k of ['sites', 'pages', 'panes', 'closed']) if (!Array.isArray(r[k])) r[k] = [];
    if (!this.S.rooms.some((r) => r.secret) && !this.S.noPrivate) this.S.rooms.push(structuredClone(PRIVATE));
    if (!this.S.rooms.some((r) => !r.secret)) this.S.rooms.unshift(structuredClone(FRESH.rooms[0])); // all others could be deleted once
    if (this.S.rooms.find((r) => r.id === this.S.cur)?.secret) this.S.cur = this.S.rooms.find((r) => !r.secret).id;
    settleDown(this.S);
    for (const r of this.S.rooms) {
      r.pages = r.pages.filter((p) => isWeb(p?.url));
      this.mend(r);
      r.clear ??= r.id === 'home' && r.color === '#ff8a3d'; // a room has no colour until one is chosen for it
    }
  }

  idOf(wc) { return idOf(this, wc); }

  save(ms) { this.store.save(ms); }

  /** Tell the bar, once per burst of changes. */
  changed(ms) {
    this.save(ms);
    if (this.pending) return;
    this.pending = setImmediate(() => { this.pending = null; this.emit('changed'); });
  }

  room(id = this.S.cur) { return this.S.rooms.find((r) => r.id === id) || this.S.rooms[0]; }
  page() { const r = this.room(); return r.pages.find((p) => p.id === r.panes[r.focus]) || null; }
  /* ---------- the windows of a room ---------- */
  viewOf(r, w) { return r.w === w ? r : r.behind.find((v) => v.w === w); }
  pagesIn(r, w = r.w) { return r.pages.filter((p) => p.w === w); }
  windowAt(w) { if (!this.windows.has(w)) this.windows.set(w, new PageWindow(this, w)); return this.windows.get(w); }
  /** The window in front: the one the bar and the shortcuts act on. */
  get window() { return this.windowAt(this.room().w); }
  /** The window page `id` is in. */
  windowOf(id) { return this.phones.get(id) || this.windowAt(this.find(id)?.p.w ?? this.room().w); }
  /** Whether any window of pages shows. */
  get shows() { return [...this.windows.values()].some((W) => W.visible); }

  /** Makes a room whole: every page is in a window that exists, and every window has a page. */
  mend(r) {
    Object.assign(r, sight(r));
    const nums = new Set([r.w]);
    r.behind = (r.behind || []).map(sight).filter((v) => !nums.has(v.w) && nums.add(v.w));
    for (const p of r.pages) if (!nums.has(p.w)) p.w = r.w;
    for (const v of [r, ...r.behind]) {
      const own = this.pagesIn(r, v.w), has = (id) => own.some((p) => p.id === id);
      v.panes = v.panes.filter(has);
      if (!v.panes.length && own.length) v.panes = [own[0].id];
      v.focus = Math.min(v.focus, Math.max(0, v.panes.length - 1));
      if (v.panes.length > 1) v.split = [...v.panes]; else if (!v.split?.every(has)) v.split = null;
    }
    r.behind = r.behind.filter((v) => v.panes.length);
    if (!r.panes.length) this.empty(r, r.w);
  }

  /** Window `w` comes to the front of its room. */
  front(r, w) {
    const v = r.w !== w && this.viewOf(r, w);
    if (!v) return;
    r.behind = r.behind.filter((x) => x !== v);
    if (r.panes.length) r.behind.push(sight(r));
    Object.assign(r, sight(v));
  }

  /** The person went to window `w`. */
  toFront(w) {
    const r = this.room();
    if (r.w === w || !this.viewOf(r, w)) return;
    this.front(r, w);
    this.page().t = Date.now();
    this.changed();
  }

  /** Window `w` of a room has no pages left; the one used before it is in front now. */
  empty(r, w) {
    if (r.w !== w) { r.behind = r.behind.filter((v) => v.w !== w); return; }
    const next = r.behind.findLast((v) => this.windows.get(v.w)?.visible) || r.behind.at(-1);
    r.behind = r.behind.filter((v) => v !== next);
    Object.assign(r, sight(next || { ratio: r.ratio }));
  }

  /** A window was minimised: one that still shows is in front now. */
  lowered(W) {
    const r = this.room(), v = r.w === W.w && r.behind.findLast((x) => this.windows.get(x.w)?.visible);
    if (v) this.toFront(v.w);
  }

  /** A window came back from the taskbar: pages that fell asleep in it wake up. */
  raised(W) { if (W.view?.panes.length) this.fill(W, false); }

  /** Windows nobody needs any more are let go. */
  tidy() {
    for (const [w, W] of this.windows) {
      W.drop();
      if (w && !W.win && !this.S.rooms.some((r) => this.viewOf(r, w))) this.windows.delete(w);
    }
  }

  find(id) { for (const r of this.S.rooms) { const p = r.pages.find((q) => q.id === id); if (p) return { r, p }; } const p = this.S.phones.find((q) => q.id === id); return p ? { r: this.phones.roomOf(p), p } : null; }
  display() { return screen.getAllDisplays().find((d) => d.id === this.S.dock.d) || screen.getPrimaryDisplay(); }
  secret(id) { return !!this.find(id)?.r.secret; }
  /** How large a site's text is: its own size, or the one chosen for every site. */
  zoomOf(url) { return this.S.zoom[hostOf(url)] || this.S.text / 100; }
  rezoom() { for (const [id, r] of this.live) { r.text = this.zoomOf(this.find(id)?.p.url); r.size(); } }
  /** For the circle: how many files are on their way, how much of them is here in percent (-1 while a site doesn't say how large one is), and whether one has just arrived. */
  loading() {
    const l = [...this.loads].filter((x) => x.getSavePath?.()), all = l.map((x) => x.getTotalBytes()), sum = (a) => a.reduce((x, y) => x + y, 0);
    return l.length ? { n: l.length, part: all.every((x) => x > 0) ? Math.min(100, Math.round(sum(l.map((x) => x.getReceivedBytes())) / sum(all) * 100)) : -1 } : this.naming ? { n: this.naming, part: 100 } : this.loaded ? { done: true } : null;
  }
  /** The person looked at the circle: the tick goes. When the message about the file is gone by then, it comes once more. */
  sawLoaded() { const x = this.loaded; if (!x || this.loads.size) return; this.loaded = null; if (Date.now() - x.at > 9000) x.tell(); this.emit('loads'); }

  /** Where downloads go. */
  folder() { return this.S.folder || app.getPath('downloads'); }
  /** Every download goes to the Downloads folder until the person chooses another one, for all rooms or for one. */
  folderFor(r) { return (this.S.byroom && r?.folder) || this.folder(); }
  /** How page `p` is connected (see wayOf). Nothing is said of one that failed or has not arrived where its address says. */
  way(p) {
    const run = this.live.get(p.id), from = (url) => { try { return new URL(url).origin; } catch { return ''; } };
    return run && (run.err || !from(run.at) || from(run.at) !== from(p.url)) ? '' : wayOf(p.url);
  }

  onScreen(id) { return !!this.phones.get(id)?.visible || [...this.windows.values()].some((W) => W.visible && W.shown.includes(id)); }

  /* ---------- pages ---------- */
  add(url, r = this.room(), more = {}) {
    const p = { id: this.S.next++, url, title: '', icon: this.S.hosts[hostOf(url)] || '', t: Date.now(), w: r.w, ...more };
    r.pages.push(p);
    return p;
  }

  /** Start a page's view if it isn't running yet. `behind` when it isn't shown now: then nothing plays in it until it is. */
  wake(p, options) {
    if (!this.live.has(p.id)) this.live.set(p.id, openView(this, p, options));
    return this.live.get(p.id);
  }

  open(url, { quiet = false, typed = false, title = '' } = {}) {
    if (!isWeb(url)) return null;
    const p = this.add(url, this.room(), { title, ...(quiet && { by: this.page()?.id }) });
    const run = this.wake(p, { typed, behind: quiet });
    if (!quiet) this.show(p.id);
    else { run.view.setBounds({ x: 0, y: 0, width: 1200, height: 800 }); this.changed(); }
    return p;
  }

  /** A saved site: go to the page it already has open in this room, or open it. `been`: a page from the history, where only the very same one will do. */
  visit(url, been = false) {
    const r = this.room(), key = tidy(url), root = new URL(url).pathname === '/', phone = !been && [...this.S.pins, ...r.sites, ...this.inFolders()].some((x) => x.phone && tidy(x.url) === key);
    if (phone && this.phones.has(url)) return this.phones.site(url);
    const p = r.pages.find((q) => (!been && q.from === key) || tidy(q.url) === key) || (root && !been && r.pages.find((q) => hostOf(q.url) === hostOf(url)));
    if (p && phone) { p.from = key; return this.phones.take(p.id); }
    if (p) return this.show(p.id);
    if (phone) return this.phones.site(url);
    const q = this.open(url);
    if (q && !been) q.from = key;
  }

  show(id) {
    const at = this.find(id);
    if (!at) return;
    if (at.p.phone) return this.phones.show(id);
    const { r } = at;
    this.go(r.id);
    this.front(r, at.p.w);
    this.arrange(r, id);
    this.present();
  }

  /** Every window of the room is minimised. The one in front goes last, so it is still the one in front afterwards. */
  sink() {
    const r = this.room(), l = [...r.behind, r].map(({ w }) => this.windowAt(w)).filter((W) => W.visible);
    for (const W of l) for (const id of W.shown) this.live.get(id)?.snap();
    for (const W of l) { W.sunk = true; W.win.minimize(); }
  }

  /** Page `id` comes to the front. When its window was minimised together with others, those come back as well, behind it. */
  rise(id) {
    const at = this.find(id), W = at && this.windowAt(at.p.w);
    if (!at) return;
    if (at.r === this.room() && W.sunk && W.win?.isMinimized()) for (const v of [...at.r.behind, at.r]) { const V = this.windowAt(v.w); if (V !== W && V.sunk && V.win?.isMinimized()) V.reveal(false); }
    if (W.win) ready(W.win);
    this.show(id);
    const up = () => { const w = this.windowOf(id); if (this.page()?.id === id && w.visible) { toFront(w.win); w.focusPage(); } };
    if (process.platform === 'win32') up();
    clearTimeout(this.rising); this.rising = setTimeout(up, 200); // a window that was minimised takes a moment, and what is asked of it meanwhile can get lost
  }

  /** Page `id` gets a window of its own, as it is: nothing in it starts again. Pulled out of the strip it opens at `spot`, and the only
      page of a window takes that window along; otherwise that one stays where it is, and a copy opens. */
  async apart(id, spot) {
    const at = this.find(id);
    if (!at || at.r !== this.room()) return;
    const { r, p } = at, only = this.pagesIn(r, p.w).length < 2;
    if (spot && only) return this.windowAt(p.w).put(spot);
    const w = this.S.next++, b = spot || this.windowAt(p.w).beside();
    const q = !only ? p : await this.twin(p, true);
    if (!q || r !== this.room()) return;
    r.behind.push(sight({ w, panes: [q.id], b }));
    this.carry(r, q, w);
    this.show(q.id);
  }

  /** Page `id` goes to window `w` of its room. */
  join(id, w) {
    const at = this.find(id);
    if (!at || at.p.w === w || !this.viewOf(at.r, w)) return;
    this.carry(at.r, at.p, w);
    this.show(id);
  }

  carry(r, p, w) {
    const was = p.w, k = this.pagesIn(r, was).indexOf(p);
    p.w = w;
    this.leave(r, p.id, was, k);
  }

  /** The person doesn't want to hear page `id`, or does again. It stays so wherever the page goes, and after a restart. */
  mute(id) {
    const p = this.find(id)?.p;
    if (!p) return;
    if (p.mute) delete p.mute; else p.mute = true;
    this.live.get(id)?.hush();
    this.windowOf(id).paint();
    this.changed(); this.save();
  }

  /** The same page once more, right after the first. It waits behind the one on screen and plays nothing until it is opened. */
  async copy(id) {
    const at = this.find(id), q = at && await this.twin(at.p);
    if (!q) return;
    this.wake(q, { behind: true }).view.setBounds({ x: 0, y: 0, width: 1200, height: 800 });
    this.changed();
    return q;
  }

  /** `still` when it is shown at once: what plays in the first page doesn't start in this one too. */
  async twin(p, still = false) {
    const rest = await this.naps.like(p.id), r = this.find(p.id)?.r;
    if (!r) return null; // closed meanwhile
    const q = this.add(p.url, r, { title: p.title, icon: p.icon, w: p.w, ...(p.trail && { trail: structuredClone(p.trail) }) });
    r.pages.splice(r.pages.indexOf(p) + 1, 0, r.pages.pop());
    if (rest) this.naps.kept.set(q.id, { ...rest, fresh: !still });
    return q;
  }

  /** Two pages side by side stay a pair: either one brings both back, and any other page opens on its own. */
  arrange(r, id) {
    r.panes = r.split?.includes(id) ? [...r.split] : id ? [id] : [];
    r.focus = Math.max(0, r.panes.indexOf(id));
  }

  /** Put the current room's pages on screen, or only the bar when it has none. */
  present(focus = true) {
    const r = this.room(), all = [...this.windows.values()];
    if (!r.panes.length) { for (const W of all) W.hide(); return this.changed(); }
    const film = this.window.full;
    if (film && !r.panes.includes(film)) { this.live.get(film)?.wc.executeJavaScript('document.exitFullscreen()').catch(() => {}); this.fullScreen(film, false); } // or it would lie over the page that was asked for
    this.snapHidden();
    this.page().t = Date.now();
    for (const v of r.behind) { const W = this.windowAt(v.w), { low } = v; delete v.low; if (low && W.win) W.lower(); else if (!W.win?.isMinimized() || W.away) this.fill(W, false); } // one the person minimised stays so
    this.fill(this.window, focus);
    this.clear(focus);
    this.changed();
  }

  fill(W, focus) {
    const { panes } = W.view;
    for (const id of panes) this.wake(this.find(id).p);
    W.reveal(focus);
    for (const id of panes) this.live.get(id)?.opened();
  }

  /** Windows with nothing of this room in them go out of sight. */
  clear(calm) {
    for (const W of this.windows.values()) if (!W.view) W.hide(calm);
    setImmediate(() => this.tidy());
  }

  /** A page went from window `w` of a room. When it was the last one there, the other windows stay as they are and none takes the keyboard.
      One that wasn't `seen` leaves the keyboard where it is, as with search. */
  after(r, w, ended, seen = true) {
    if (r !== this.room()) return;
    if (ended && r.pages.length) this.clear(); else if (ended || this.windowAt(w).visible) this.present(w === r.w && (seen || this.windowAt(w).win.isFocused()));
  }

  focusPane(id) {
    const r = this.room();
    if (r.pages.some((p) => p.id === id) && this.windowOf(id).visible) this.toFront(this.find(id).p.w); // a window being minimised hands the keyboard to its page once more
    const i = r.panes.indexOf(id);
    if (i < 0 || i === r.focus) return;
    r.focus = i;
    this.page().t = Date.now();
    this.window.paint();
    this.changed();
  }

  close(id) {
    const at = this.find(id);
    if (!at) return;
    if (at.p.phone) return this.phones.close(id);
    const { r, p } = at, { w } = p, k = this.pagesIn(r, w).indexOf(p), seen = this.viewOf(r, w).panes.includes(id);
    r.closed = [...r.closed, { url: p.url, title: p.title, t: Date.now() }].slice(-15);
    r.pages.splice(r.pages.indexOf(p), 1);
    this.after(r, w, this.leave(r, id, w, k, p.by), seen);
    this.end(id);
    this.changed();
  }

  /** Page `id`, once number `k` in window `w`, is gone from it: show the other half of its pair, the page it was opened from (`by`), or a neighbour. True when it was the last one there. */
  leave(r, id, w, k, by) {
    const v = this.viewOf(r, w), left = this.pagesIn(r, w), seen = v.panes.includes(id), other = v.panes.find((x) => x !== id);
    if (!left.length) { this.empty(r, w); return true; }
    if (v.split?.includes(id)) v.split = null;
    if (seen) this.arrange(v, other ?? (left.find((p) => p.id === by) || left[Math.max(0, k - 1)]).id);
    return false;
  }

  /** Stop a page for good, with all it was running: the small windows it opened, its site's background worker, and the window
      behind it when it was the last one. */
  end(id) {
    this.naps.take(id);
    const run = this.live.get(id);
    this.live.delete(id);
    this.emit('page-gone', id);
    setImmediate(() => this.tidy());
    if (!run) return;
    for (const W of this.windows.values()) {
      if (W.full === id) { W.full = null; W.stretch(); }
      W.layout();
      W.win?.contentView.removeChildView(run.view);
    }
    for (const w of run.own) w.destroy();
    const swept = () => this.naps.sweep().catch(() => {});
    if (run.wc.isDestroyed()) return void swept();
    run.wc.once('destroyed', swept);
    run.wc.close();
  }

  closeOthers(id) { const at = this.find(id); if (at) { this.show(id); for (const q of this.pagesIn(at.r, at.p.w)) if (q.id !== id) this.close(q.id); } }
  reopen() { const c = this.room().closed.pop(); if (c) this.open(c.url, { title: c.title }); }

  /** Put a page on the left (0), on the right (1) or on its own (2). */
  put(what, zone) {
    const r = this.room();
    const id = typeof what === 'number' ? what : (this.pagesIn(r).find((q) => tidy(q.url) === tidy(what)) || (isWeb(what) ? this.add(what) : null))?.id, p = r.pages.find((q) => q.id === id);
    if (!p) return;
    if (p.w !== r.w) { if (zone === 2) return this.show(id); this.carry(r, p, r.w); } // from another window, to stand beside the page in this one
    if (zone === 2) { if (r.split?.includes(id)) r.split = null; r.panes = [id]; r.focus = 0; }
    else {
      let other = r.panes.length > 1 ? r.panes[1 - zone] : r.panes[0];
      if (other === id) other = r.panes.length > 1 ? r.panes[zone] : this.pagesIn(r).filter((q) => q.id !== id).sort((a, b) => b.t - a.t)[0]?.id;
      r.panes = other === undefined ? [id] : zone ? [other, id] : [id, other];
      r.focus = r.panes.indexOf(id);
      r.split = r.panes.length > 1 ? [...r.panes] : null;
    }
    this.present();
  }

  /** Page `id` moves in front of page `next`, or to the end. */
  sort(id, next) {
    const { pages } = this.room(), p = pages.find((q) => q.id === id);
    if (!p || id === next) return;
    pages.splice(pages.indexOf(p), 1);
    const k = pages.findIndex((q) => q.id === next);
    pages.splice(k < 0 ? pages.length : k, 0, p);
    this.changed();
  }

  /** The two pages change places, each keeping its width. */
  swap() {
    const r = this.room();
    if (r.panes.length < 2) return;
    r.panes.reverse(); r.split = [...r.panes]; r.focus = 1 - r.focus; r.ratio = 100 - r.ratio;
    this.window.layout();
    this.changed();
  }

  setRatio(v) {
    const r = this.room();
    if (r.panes.length < 2) return; // one of the two closed while the divider was held
    if (v < 12 || v > 88) { r.panes = [r.panes[v < 12 ? 1 : 0]]; r.split = null; r.focus = 0; r.ratio = 50; return this.present(); }
    const { least } = this.window;
    r.ratio = Math.max(least, Math.min(100 - least, v));
    this.window.layout();
    this.changed();
  }

  history(step, id) {
    const p = id ? this.find(id)?.p : this.page(), run = p && this.live.get(p.id);
    if (!run) return;
    const h = run.wc.navigationHistory;
    if (step < 0 ? h.canGoBack() : h.canGoForward()) { if (step < 0) h.goBack(); else h.goForward(); }
  }

  reload(hard, id) {
    const p = id ? this.find(id)?.p : this.page(), run = p && this.live.get(p.id);
    if (!run) return;
    if (run.err) return run.go(p.url);
    if (run.posted) return this.resend(run, p);
    if (hard) run.wc.reloadIgnoringCache(); else run.wc.reload();
  }

  /** A page that came from a form: loading it again sends the form again. The engine alone would do nothing at all then, so it is asked here, as other browsers do. */
  async resend(run, p) {
    if (run.asking) return;
    run.asking = true;
    const { response } = await dialog.showMessageBox(this.windowOf(p.id).win, { type: 'question', message: 'Send the form again?', detail: `${hostOf(p.url)} made this page from what you sent. Loading it again sends that once more, so something could be ordered or posted twice.`, buttons: ['Send again', 'Cancel'], defaultId: 1, cancelId: 1, noLink: true });
    run.asking = false;
    if (!response && !run.wc.isDestroyed()) run.wc.executeJavaScript('location.reload()').catch(() => {});
  }

  fullScreen(id, on) {
    const W = this.windowOf(id);
    if (!W.win || (on ? W.full : W.full !== id)) return;
    W.full = on ? id : null;
    W.stretch();
    W.layout();
    this.changed();
    if (on) this.fillWhole(W, id);
  }

  /** While a picture is taken of a page, such as the two rows that give the strip its colour, the engine shows it in full screen no larger
      than that picture, and leaves it so: a film is then a thin line on black. Setting its size again, once that picture is there, puts it right. */
  async fillWhole(W, id) {
    for (const ms of [120, 300, 800, 2000]) {
      await new Promise((r) => setTimeout(r, ms));
      const run = this.live.get(id), full = () => W.full === id && W.win && this.live.get(id) === run && !run.wc.isDestroyed();
      if (!full()) return;
      const [w, h] = await run.wc.executeJavaScriptInIsolatedWorld(1207, [{ code: '[innerWidth, innerHeight]' }]).catch(() => []), z = run.wc.isDestroyed() ? 1 : run.wc.getZoomFactor();
      if (!full()) return;
      const [{ id: _, ...r }] = W.rects();
      if (w * z < r.width - 8 || h * z < r.height - 8) { run.view.setBounds({ ...r, height: r.height - 1 }); run.view.setBounds(r); }
    }
  }

  /** A window's own close button: every page of window `w` closes, without a question. Minimising is what keeps them. */
  shut(w = this.room().w) {
    const r = this.room(), gone = this.pagesIn(r, w), t = Date.now(), closed = [...r.closed, ...gone.map((p) => ({ url: p.url, title: p.title, t }))].slice(-15);
    if (!gone.length) return;
    if (!r.behind.length) this.sweep([r]);
    else {
      r.pages = r.pages.filter((p) => p.w !== w);
      this.empty(r, w);
      this.clear();
      for (const p of gone) this.end(p.id);
      this.changed();
    }
    r.closed = closed;
  }

  /** Keep a small picture of pages about to leave the screen, for the previews. */
  snapHidden() {
    const r = this.room(), stay = [r, ...r.behind].flatMap((v) => v.panes);
    for (const W of this.windows.values()) if (W.visible) for (const id of W.shown) if (!stay.includes(id)) this.live.get(id)?.snap();
  }

  /* ---------- rooms ---------- */
  enter(id, focus = true) {
    if (!this.S.rooms.some((r) => r.id === id)) return;
    for (const W of this.windows.values()) if (W.visible) for (const v of W.shown) this.live.get(v)?.snap();
    this.go(id);
    this.present(focus);
    if (!focus) for (const { w } of [...this.room().behind, this.room()]) if (this.windowAt(w).visible) this.windowAt(w).win.moveTop(); // over the other apps, while the keyboard stays where it is
  }

  /** From one room to another. The private one is emptied the moment it is left. */
  go(id) {
    const was = this.room();
    this.S.cur = id;
    if (was.id === id) return;
    for (const v of was.behind) { const W = this.windows.get(v.w); if (W?.win?.isMinimized() && !W.away) v.low = true; }
    if (was.secret) { for (const W of this.windows.values()) if (W.full) W.hide(); this.forget(was); } // a film's window leaves the whole screen when it shows again; hidden halfway, it kept it and covered the bar
    if (this.room().secret) this.emit('say', 'Nothing in here is remembered');
  }

  forget(r) {
    const some = r.pages.length + this.phones.clear(true).length;
    this.emptyRoom(r.id);
    this.faces.clear();
    this.emit('forget', some);
  }

  makeRoom(o) { this.enter(this.addRoom(o).id); }

  addRoom({ name, icon, color, clear, glass }) {
    const r = { id: `r${Date.now()}${this.S.rooms.length}`, name: clean(name, 24) || 'Room', icon: clean(icon, 12), color: hex(color), clear: !!clear, glass: body(glass), sites: [], pages: [], closed: [], ...sight({}), behind: [] };
    this.S.rooms.push(r);
    this.changed();
    return r;
  }

  editRoom(id, { name, icon, color, clear, glass }) {
    const r = this.S.rooms.find((x) => x.id === id);
    if (!r) return;
    if (name !== undefined && clean(name, 24)) r.name = clean(name, 24);
    if (icon) r.icon = clean(icon, 12);
    if (color) { r.color = hex(color); r.clear = false; }
    if (clear) r.clear = true;
    if (glass !== undefined) r.glass = body(glass);
    this.changed();
  }

  emptyRoom(id) {
    const r = this.S.rooms.find((x) => x.id === id);
    if (!r) return;
    const gone = r.pages.map((p) => p.id);
    Object.assign(r, sight({ ratio: r.ratio }), { behind: [], pages: [], closed: [] });
    if (r === this.room()) for (const W of this.windows.values()) W.hide();
    for (const p of gone) this.end(p);
    this.changed();
  }

  /** Close every page of these rooms, and hand back a way to undo it. Only their addresses are kept for that; nothing goes on running. */
  sweep(rooms = this.S.rooms) {
    const seen = this.shows, full = rooms.filter((r) => r.pages.length).map((r) => [r, { ...sight(r), behind: r.behind, pages: r.pages, closed: r.closed }]);
    const phones = rooms === this.S.rooms ? this.phones.clear() : [];
    if (!full.length && !phones.length) return null;
    for (const [r] of full) this.emptyRoom(r.id);
    this.changed();
    return { n: full.reduce((n, [, was]) => n + was.pages.length, phones.length), undo: () => {
      const back = full.filter(([r]) => this.S.rooms.includes(r) && (!r.secret || r === this.room())); // a private room that was left stays forgotten
      for (const [r, was] of back) { Object.assign(r, was, { pages: [...was.pages, ...r.pages] }); this.mend(r); }
      if (back.some(([r]) => r === this.room()) && (seen || this.shows)) this.present(); else this.changed();
      for (const x of phones) this.phones.again(x);
    } };
  }

  deleteRoom(id) {
    const gone = this.S.rooms.find((r) => r.id === id);
    if (!gone || (!gone.secret && !this.S.rooms.some((r) => !r.secret && r !== gone))) return; // the private room can't be the only one
    for (const f of this.mixed(id).filter((x) => x.id)) this.place(f.id, (this.S.rooms.find((r) => r.id === this.S.cur && r !== gone && !r.secret) || this.S.rooms.find((r) => !r.secret && r !== gone)).id); // a folder never goes with a room
    if (gone.secret) { this.S.noPrivate = true; this.forget(gone); } else this.emptyRoom(id);
    const here = this.S.cur === id;
    this.S.rooms = this.S.rooms.filter((r) => r.id !== id);
    if (here) this.S.cur = this.S.rooms.find((r) => !r.secret).id;
    this.changed();
  }

  /* ---------- saved sites ---------- */
  list(where) { return where === 'pins' ? this.S.pins : (this.S.folders.find((f) => f.id === where) || this.room(where)).sites; }
  /** Sites in folders (folders.js). */
  inFolders() { return this.S.folders.flatMap((f) => f.sites); }

  /* Folders stand among the sites of the bar and of the rooms. A folder says in `at` how many sites are before it in its room, and behind the point which one it is of those that stand together.
     `pin` is the same for the bar, where it can stand as well: it is one folder in two places. */
  /** Sites and folders of one place, as they stand. */
  mixed(where) {
    if (!where) return this.S.folders.filter((f) => !f.in);
    const bar = where === 'pins', k = bar ? 'pin' : 'at', out = [...this.list(where)], l = this.S.folders.filter((f) => (bar ? f.pin !== undefined : f.in === where)).sort((a, b) => a[k] - b[k]);
    l.forEach((f, i) => out.splice(Math.min(Math.floor(f[k]) + i, out.length), 0, f));
    return out;
  }
  /** Writes that order back. */
  settle(where, list) {
    const sites = [];
    list.forEach((x, i) => { const n = sites.length + (i + 1) / 10000; if (!x.sites) sites.push(x); else if (where === 'pins') x.pin = n; else { x.in = where; x.at = n; } });
    if (where) this.list(where).splice(0, Infinity, ...sites);
  }
  /** A folder goes to that room, or to another place in the same list. In the bar it stands besides. */
  place(id, where, at) {
    const f = this.S.folders.find((o) => o.id === id);
    if (!f) return;
    if (where !== 'pins' && f.in !== where) { const from = f.in, was = this.mixed(from); was.splice(was.indexOf(f), 1); f.in = null; this.settle(from, was); }
    const list = this.mixed(where), i = list.indexOf(f);
    let to = Number.isInteger(at) && at >= 0 ? Math.min(at, list.length) : list.length;
    if (i >= 0) { list.splice(i, 1); if (i < to) to--; }
    list.splice(to, 0, f);
    this.settle(where, list);
    this.changed();
  }

  /** A folder goes from the bar, and stays where it is besides. */
  unpin(id) {
    const l = this.mixed('pins'), f = l.find((o) => o.id === id);
    if (!f) return;
    delete f.pin; this.settle('pins', l.filter((o) => o !== f));
    this.changed();
  }

  /** `from` is the list it is moved out of. `at` counts the folders there too. */
  keep(where, x, at, from) {
    const url = String(x.url), list = this.mixed(where);
    if (!isWeb(url)) return;
    const k = list.findIndex((o) => o.url && tidy(o.url) === tidy(url));
    let i = Number.isInteger(at) ? at : list.length;
    const item = k >= 0 ? list.splice(k, 1)[0] : { url, name: clean(x.name, 40) || siteName(url), icon: x.icon || this.S.hosts[hostOf(url)] || '', ...(x.phone && { phone: true }) };
    if (k >= 0 && k < i) i--;
    if (k >= 0 && x.typed) item.name = clean(x.name, 40) || item.name; // a site saved once more by hand takes the name given now
    list.splice(i, 0, item);
    this.settle(where, list);
    if (!item.icon) this.emit('icon-wanted', url);
    if (from && this.list(from) !== this.list(where)) this.drop(from, url);
    this.changed();
  }

  /** Whether a click on this saved site always opens it as a phone, wherever it is saved. */
  alwaysPhone(url, on) {
    for (const x of [...this.S.pins, ...this.S.rooms.flatMap((r) => r.sites), ...this.inFolders()]) if (tidy(x.url) === tidy(url)) { if (on) x.phone = true; else delete x.phone; }
    this.changed();
  }

  drop(where, url) {
    const list = this.mixed(where), k = list.findIndex((o) => o.url === url);
    if (k >= 0) { list.splice(k, 1); this.settle(where, list); }
    this.changed();
  }

  /** Out of a room by one press in a menu, with the way back: the same site, at the same place in the list. */
  takeOut(id, url) {
    const r = this.S.rooms.find((o) => o.id === id), was = r ? this.mixed(id) : [], k = was.findIndex((o) => o.url === url);
    if (k < 0) return null;
    const x = was[k];
    this.settle(id, was.filter((o) => o !== x));
    this.changed();
    return { name: r.name, undo: () => { if (!this.S.rooms.includes(r) || r.sites.some((o) => tidy(o.url) === tidy(url))) return; const now = this.mixed(id); now.splice(Math.min(k, now.length), 0, x); this.settle(id, now); this.changed(); } };
  }

  /** The icon of that name with its picture, also one of the private room. */
  iconOf(key) { return this.icons.whole(key) || this.faces.get(key); }

  /** An icon belongs to every page and saved site of its host that has none, or an older one. */
  setIcon(host, key, icon, secret) {
    const { S } = this, old = S.hosts[host];
    if (secret) { // shown while the page is open, never kept
      this.faces.set(key, icon);
      this.emit('icon-new', key, icon);
      for (const p of [...S.rooms.filter((r) => r.secret).flatMap((r) => r.pages), ...S.phones.filter((p) => p.secret)]) if (hostOf(p.url) === host && !p.icon) p.icon = key;
      return this.changed();
    }
    const was = S.icons[old];
    if (was && icon.px < (was.v === 2 ? Math.min(64, was.px) : 32)) return; // this page of the site only names a small one
    this.icons.put(key, icon);
    S.hosts[host] = key;
    this.emit('icon-new', key, icon);
    for (const x of [...S.pins, ...S.rooms.flatMap((r) => r.sites), ...this.inFolders()]) if (hostOf(x.url) === host && (!x.icon || x.icon === old || S.icons[x.icon]?.v !== 2)) x.icon = key;
    for (const p of [...S.rooms.flatMap((r) => r.pages), ...S.phones.filter((p) => !p.secret)]) if (hostOf(p.url) === host && S.icons[p.icon]?.v !== 2) p.icon = key;
    this.changed();
  }
}

const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n).replace(/[\u200d\ud800-\udbff]+$/, ''); // never half an emoji
const hex = (c) => (/^#[\da-f]{6}$/i.test(c) ? c.toLowerCase() : '#8e6bf2');

module.exports = { Browser, FRESH, clean };
