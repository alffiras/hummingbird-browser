'use strict';
const { EventEmitter } = require('events');
const path = require('path');
const { app, screen } = require('electron');
const { isWeb, hostOf, siteName, tidy } = require('./address');
const { PageWindow } = require('./window');
const { openView, idOf } = require('./page');
const { Naps } = require('./naps');
const { Peeks } = require('./peeks');
const { WORDS } = require('./words');

const FRESH = {
  v: 1, next: 1, cur: 'home', night: false, hinted: false, win: null, mode: 'rail',
  dock: { e: 'left', p: 0.25, d: null }, tools: ['clip', 'colour', 'note'],
  pins: [{ url: 'https://www.youtube.com/', name: 'YouTube' }, { url: 'https://mail.google.com/', name: 'Gmail' }],
  rooms: [
    { id: 'home', name: 'Home', icon: 'home', color: '#ff8a3d', clear: true, sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [] },
    { id: 'uni', name: 'University', icon: 'cap', color: '#f7c62f', sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [] },
  ],
  notes: {}, clips: [], clipStay: 24, picked: [], zoom: {}, allowed: {}, icons: {}, hosts: {},
  /* what the settings change; settings.js says what each may be */
  tint: 'red', size: 60, rest: 'stay', nightBy: 'me', engine: 'google', hints: true, words: WORDS, history: -1, nap: 5, folder: '', byroom: false, ask: false, keys: {}, text: 100, awake: {}, stopped: 0,
};

const body = (v) => (Number.isFinite(v) ? Math.max(30, Math.min(70, Math.round(v))) : undefined); // how solid a room's glass is; left out, it is the usual

/** The room that remembers nothing. Its pages live in a session of their own that is only ever in memory. */
const PRIVATE = { id: 'private', name: 'Private', icon: 'lock', color: '#8e6bf2', secret: true, sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [] };

/** Rooms, the pages open in each, and everything the bar can ask for. `S` is what is remembered between launches. */
class Browser extends EventEmitter {
  constructor(store, past) {
    super();
    this.store = store;
    this.S = store.data;
    this.past = past; // visited pages, for search
    this.live = new Map(); // page id -> its running view; pages from last time have none until they are opened
    this.faces = new Map(); // icons of sites in the private room, which are never saved
    this.window = new PageWindow(this);
    this.naps = new Naps(this);
    this.peeks = new Peeks(this);
    this.loads = new Set(); // downloads under way
    this.walk = null;
    this.quitting = false;
    this.hostOf = hostOf;
    this.S.mode = 'rail'; // it always opens as just the bar
    if (!this.S.rooms.some((r) => r.secret) && !this.S.noPrivate) this.S.rooms.push(structuredClone(PRIVATE));
    if (this.S.rooms.find((r) => r.id === this.S.cur)?.secret) this.S.cur = this.S.rooms[0].id;
    for (const r of this.S.rooms) { // never trust a file blindly
      r.pages = r.pages.filter((p) => isWeb(p.url));
      r.panes = r.panes.filter((id) => r.pages.some((p) => p.id === id));
      if (!r.panes.length && r.pages.length) r.panes = [r.pages[0].id];
      r.focus = Math.min(r.focus, Math.max(0, r.panes.length - 1));
      if (r.panes.length > 1) r.split = [...r.panes]; else if (!r.split?.every((id) => r.pages.some((p) => p.id === id))) r.split = null;
      r.clear ??= r.id === 'home' && r.color === '#ff8a3d'; // a room has no colour until one is chosen for it
    }
  }

  idOf(wc) { return idOf(this, wc); }

  save() { this.store.save(); }

  /** Tell the bar, once per burst of changes. */
  changed() {
    this.save();
    if (this.pending) return;
    this.pending = setImmediate(() => { this.pending = null; this.emit('changed'); });
  }

  room(id = this.S.cur) { return this.S.rooms.find((r) => r.id === id) || this.S.rooms[0]; }
  page() { const r = this.room(); return r.pages.find((p) => p.id === r.panes[r.focus]) || null; }
  find(id) { for (const r of this.S.rooms) { const p = r.pages.find((q) => q.id === id); if (p) return { r, p }; } return null; }
  display() { return screen.getAllDisplays().find((d) => d.id === this.S.dock.d) || screen.getPrimaryDisplay(); }
  secret(id) { return !!this.find(id)?.r.secret; }
  /** How large a site's text is: its own size, or the one chosen for every site. */
  zoomOf(url) { return this.S.zoom[hostOf(url)] || this.S.text / 100; }
  rezoom() { for (const [id, r] of this.live) if (!r.wc.isDestroyed()) r.wc.setZoomFactor(this.zoomOf(this.find(id)?.p.url)); }
  /** Where downloads go. */
  folder() { return this.S.folder || app.getPath('downloads'); }
  /** A room's downloads go to the folder chosen for it, or else to one with its name. The private room makes none by itself. */
  folderFor(r) { return this.S.byroom && r?.folder ? r.folder : this.usualFolder(r); }
  usualFolder(r) { return this.S.byroom && r && !r.secret ? path.join(this.folder(), r.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '') || 'Room') : this.folder(); }
  onScreen(id) { return this.window.visible && this.window.shown.includes(id); }

  /* ---------- pages ---------- */
  add(url, r = this.room(), more = {}) {
    const p = { id: this.S.next++, url, title: '', icon: this.S.hosts[hostOf(url)] || '', t: Date.now(), ...more };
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
    const p = this.add(url, this.room(), { title });
    const run = this.wake(p, { typed, behind: quiet });
    if (!quiet) this.show(p.id);
    else { run.view.setBounds({ x: 0, y: 0, width: 1200, height: 800 }); this.changed(); }
    return p;
  }

  /** A saved site: go to the page it already has open in this room, or open it. */
  visit(url) {
    const r = this.room(), key = tidy(url), root = new URL(url).pathname === '/';
    const p = r.pages.find((q) => q.from === key || tidy(q.url) === key) || (root && r.pages.find((q) => hostOf(q.url) === hostOf(url)));
    if (p) return this.show(p.id);
    const q = this.open(url);
    if (q) q.from = key;
  }

  show(id) {
    const at = this.find(id);
    if (!at) return;
    const { r } = at;
    this.go(r.id);
    this.arrange(r, id);
    this.present();
  }

  /** Two pages side by side stay a pair: either one brings both back, and any other page opens on its own. */
  arrange(r, id) {
    r.panes = r.split?.includes(id) ? [...r.split] : id ? [id] : [];
    r.focus = Math.max(0, r.panes.indexOf(id));
  }

  /** Put the current room's pages on screen, or only the bar when it has none. */
  present(focus = true) {
    const r = this.room();
    if (!r.panes.length) { this.window.hide(); return this.changed(); }
    this.snapHidden();
    for (const id of r.panes) this.wake(this.find(id).p);
    if (!this.walk) this.page().t = Date.now();
    this.window.reveal(focus);
    for (const id of r.panes) this.live.get(id)?.opened();
    this.changed();
  }

  focusPane(id) {
    const r = this.room(), i = r.panes.indexOf(id);
    if (i < 0 || i === r.focus) return;
    r.focus = i;
    this.page().t = Date.now();
    this.window.paint();
    this.changed();
  }

  close(id) {
    const at = this.find(id);
    if (!at) return;
    const { r, p } = at, k = r.pages.indexOf(p);
    r.closed = [...r.closed, { url: p.url, title: p.title, t: Date.now() }].slice(-15);
    r.pages.splice(k, 1);
    this.leave(r, id, k);
    const seen = this.window.visible;
    if (r === this.room() && (seen || !r.panes.length)) this.present();
    this.end(id);
    this.changed();
  }

  /** Page `id`, once number `k` in its room, is gone from it: show the other half of its pair, or a neighbour. */
  leave(r, id, k) {
    const seen = r.panes.includes(id), other = r.panes.find((x) => x !== id);
    if (r.split?.includes(id)) r.split = null;
    if (seen) this.arrange(r, other ?? r.pages[Math.max(0, k - 1)]?.id);
  }

  /** Stop a page for good, with all it was running: the small windows it opened, its site's background worker, and the window
      behind it when it was the last one. */
  end(id) {
    this.naps.take(id);
    const run = this.live.get(id);
    this.live.delete(id);
    this.emit('page-gone', id);
    setImmediate(() => this.window.drop());
    if (!run) return;
    if (this.window.full === id) this.fullScreen(id, false);
    this.window.layout();
    this.window.win?.contentView.removeChildView(run.view);
    for (const w of run.own) w.destroy();
    run.wc.once('destroyed', () => this.naps.sweep().catch(() => {}));
    if (!run.wc.isDestroyed()) run.wc.close();
  }

  closeOthers(id) { const at = this.find(id); if (at) { for (const q of [...at.r.pages]) if (q.id !== id) this.close(q.id); this.show(id); } }
  reopen() { const c = this.room().closed.pop(); if (c) this.open(c.url, { title: c.title }); }

  /** Put a page on the left (0), on the right (1) or on its own (2). */
  put(what, zone) {
    const r = this.room();
    const id = typeof what === 'number' ? what : (r.pages.find((q) => tidy(q.url) === tidy(what)) || (isWeb(what) ? this.add(what) : null))?.id;
    if (!r.pages.some((p) => p.id === id)) return;
    if (zone === 2) { if (r.split?.includes(id)) r.split = null; r.panes = [id]; r.focus = 0; }
    else {
      let other = r.panes.length > 1 ? r.panes[1 - zone] : r.panes[0];
      if (other === id) other = r.panes.length > 1 ? r.panes[zone] : r.pages.filter((p) => p.id !== id).sort((a, b) => b.t - a.t)[0]?.id;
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
    if (v < 12 || v > 88) { r.panes = [r.panes[v < 12 ? 1 : 0]]; r.split = null; r.focus = 0; r.ratio = 50; return this.present(); }
    r.ratio = Math.max(22, Math.min(78, v));
    this.window.layout();
    this.changed();
  }

  history(step, id) {
    const p = id ? this.find(id)?.p : this.page(), run = p && this.live.get(p.id);
    if (!run) return;
    const h = run.wc.navigationHistory;
    if (step < 0 ? h.canGoBack() : h.canGoForward()) { if (step < 0) h.goBack(); else h.goForward(); }
  }

  reload(hard) {
    const p = this.page(), run = p && this.live.get(p.id);
    if (!run) return;
    if (run.err) run.go(p.url); else if (hard) run.wc.reloadIgnoringCache(); else run.wc.reload();
  }

  /** Alt+Q: to the page before this one, further back while Alt stays down. */
  flick(back) {
    const r = this.room();
    if (r.pages.length < 2) return null;
    if (!this.walk) {
      const now = this.page()?.id;
      this.walk = { ids: [...r.pages].sort((a, b) => (b.id === now) - (a.id === now) || b.t - a.t).map((p) => p.id), i: this.window.visible ? 0 : -1 };
    }
    const w = this.walk, n = w.ids.length;
    w.i = (w.i + (back ? n - 1 : 1)) % n;
    const id = w.ids[w.i];
    this.arrange(r, id);
    this.present();
    return id;
  }

  settle() { if (this.walk) { this.walk = null; const p = this.page(); if (p) p.t = Date.now(); this.changed(); } }

  fullScreen(id, on) {
    const { win } = this.window;
    if (!win || (on ? this.window.full : this.window.full !== id)) return;
    this.window.full = on ? id : null;
    this.window.stretch();
    this.window.layout();
    this.changed();
  }

  /** The window's own close button: every page of the room closes. Minimising is what keeps them. */
  shut() {
    const r = this.room(), t = Date.now(), closed = [...r.closed, ...r.pages.map((p) => ({ url: p.url, title: p.title, t }))].slice(-15), s = this.sweep([r]);
    if (!s) return;
    r.closed = closed;
    if (s.n > 1) this.emit('shut', s, r.name); // one page closes like any other, without a word
  }

  /** Keep a small picture of pages about to leave the screen, for the previews. */
  snapHidden() {
    if (!this.window.visible) return;
    for (const id of this.window.shown) if (!this.room().panes.includes(id)) this.live.get(id)?.snap();
  }

  /* ---------- rooms ---------- */
  enter(id, focus = true) {
    if (!this.S.rooms.some((r) => r.id === id)) return;
    this.walk = null;
    if (this.window.visible) for (const v of this.window.shown) this.live.get(v)?.snap();
    this.go(id);
    this.present(focus);
    if (!focus && this.window.visible) this.window.win.moveTop(); // over the other apps, while the keyboard stays where it is
  }

  /** From one room to another. The private one is emptied the moment it is left. */
  go(id) {
    const was = this.room();
    this.S.cur = id;
    if (was.id === id) return;
    if (was.secret) this.forget(was);
    if (this.room().secret) this.emit('say', 'Nothing in here is remembered');
  }

  forget(r) {
    const some = r.pages.length;
    this.emptyRoom(r.id);
    this.faces.clear();
    this.emit('forget', some);
  }

  makeRoom(o) { this.enter(this.addRoom(o).id); }

  addRoom({ name, icon, color, clear, glass }) {
    const r = { id: `r${Date.now()}${this.S.rooms.length}`, name: clean(name, 24) || 'Room', icon: clean(icon, 12), color: hex(color), clear: !!clear, glass: body(glass), sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [] };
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
    this.window.paint();
    this.changed();
  }

  emptyRoom(id) {
    const r = this.S.rooms.find((x) => x.id === id);
    if (!r) return;
    const gone = r.pages.map((p) => p.id);
    r.pages = []; r.panes = []; r.split = null; r.focus = 0; r.closed = [];
    if (r === this.room()) this.window.hide();
    for (const p of gone) this.end(p);
    this.changed();
  }

  /** Close every page of these rooms, and hand back a way to undo it. Only their addresses are kept for that; nothing goes on running. */
  sweep(rooms = this.S.rooms) {
    const seen = this.window.visible, full = rooms.filter((r) => r.pages.length).map((r) => [r, { pages: r.pages, panes: r.panes, split: r.split, focus: r.focus, closed: r.closed }]);
    if (!full.length) return null;
    for (const [r] of full) this.emptyRoom(r.id);
    return { n: full.reduce((n, [, was]) => n + was.pages.length, 0), undo: () => {
      const back = full.filter(([r]) => this.S.rooms.includes(r) && (!r.secret || r === this.room())); // a private room that was left stays forgotten
      for (const [r, was] of back) Object.assign(r, was, { pages: [...was.pages, ...r.pages] });
      if (back.some(([r]) => r === this.room()) && (seen || this.window.visible)) this.present(); else this.changed();
    } };
  }

  deleteRoom(id) {
    const gone = this.S.rooms.find((r) => r.id === id);
    if (this.S.rooms.length < 2 || !gone) return;
    if (gone.secret) { this.S.noPrivate = true; this.forget(gone); } else this.emptyRoom(id);
    const here = this.S.cur === id;
    this.S.rooms = this.S.rooms.filter((r) => r.id !== id);
    if (here) this.S.cur = this.S.rooms.find((r) => !r.secret)?.id || this.S.rooms[0].id;
    this.changed();
  }

  moveTo(id, roomId) {
    const at = this.find(id), to = this.S.rooms.find((r) => r.id === roomId);
    if (!at || !to || at.r === to) return;
    const { r, p } = at, k = r.pages.indexOf(p);
    if (r.secret || to.secret) { const q = this.add(p.url, to); if (!to.panes.length) to.panes = [q.id]; return this.close(id); } // the two share no sign-ins, so it opens again there
    r.pages.splice(k, 1);
    this.leave(r, id, k);
    to.pages.push(p);
    if (!to.panes.length) to.panes = [id];
    if (r === this.room() && this.window.visible) this.present(); else this.changed();
  }

  /* ---------- saved sites ---------- */
  list(where) { return where === 'pins' ? this.S.pins : this.room(where).sites; }

  keep(where, x, at) {
    const url = String(x.url), list = this.list(where);
    if (!isWeb(url)) return;
    const k = list.findIndex((o) => tidy(o.url) === tidy(url));
    let i = Number.isInteger(at) ? at : list.length;
    const item = k >= 0 ? list.splice(k, 1)[0] : { url, name: clean(x.name, 40) || siteName(url), icon: x.icon || this.S.hosts[hostOf(url)] || '' };
    if (k >= 0 && k < i) i--;
    list.splice(i, 0, item);
    if (!item.icon) this.emit('icon-wanted', url);
    this.changed();
  }

  drop(where, url) {
    const list = this.list(where), k = list.findIndex((o) => o.url === url);
    if (k >= 0) list.splice(k, 1);
    this.changed();
  }

  /** An icon belongs to every page and saved site of its host that has none, or an older one. */
  setIcon(host, key, icon, secret) {
    const { S } = this, old = S.hosts[host];
    if (secret) { // shown while the page is open, never kept
      this.faces.set(key, icon);
      this.emit('icon-new', key, icon);
      for (const p of S.rooms.filter((r) => r.secret).flatMap((r) => r.pages)) if (hostOf(p.url) === host && !p.icon) p.icon = key;
      return this.changed();
    }
    S.icons[key] = icon;
    S.hosts[host] = key;
    this.emit('icon-new', key, icon);
    for (const x of [...S.pins, ...S.rooms.flatMap((r) => r.sites)]) if (hostOf(x.url) === host && (!x.icon || x.icon === old)) x.icon = key;
    for (const p of S.rooms.flatMap((r) => r.pages)) if (hostOf(p.url) === host && !p.icon) p.icon = key;
    this.changed();
  }
}

const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const hex = (c) => (/^#[\da-f]{6}$/i.test(c) ? c.toLowerCase() : '#8e6bf2');

module.exports = { Browser, FRESH, clean };
