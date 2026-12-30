'use strict';
/* The film of a page in a small window above everything. The film itself moves there, still playing, and leaves an empty place in its page. The window
   is a page's own for this (Document Picture-in-Picture), which has nothing on it, so its buttons, its corners and where it goes are the browser's
   (src/film). A film in a frame, or on a site without https, may not have one: there the window shows what the film shows, and the film stays where
   it is. When neither can be had, it is the engine's own small window, which can't be changed. */
const crypto = require('crypto');
const { WebContentsView, screen, ipcMain } = require('electron');
const { hostOf } = require('./address');
const { covered } = require('./edge');
const { Stage, piece, inside, meet, fit, grown, beside, TAB, EDGE, REST: GAP } = require('./phone');

const BAND = 18, ROUND = 18, HOLD = 8, CORNER = 14, SLACK = 4; // the shadow around it, its corners, how much can be pulled to resize (outside its edges, and inside at a corner), and how much longer it keeps the pointer it has
const PULL = 40; // it rests as far from the sides of the screen as a phone (GAP), and is drawn there from this far on
const LEAST = 256, MOST = 0.8; // its width, and the part of the screen it may fill
const NEAR = 6; // closer than this to its resting place it is at that side
const BAR = 84; // room left for the bar, the first time

/* ---------- what runs in the page ---------- */
/* In every frame: the largest film there, one that plays before one that doesn't. */
const seek = () => {
  const all = [], into = (root) => { all.push(...root.querySelectorAll('video')); if (!all.length) for (const e of root.querySelectorAll('*')) if (e.shadowRoot) into(e.shadowRoot); };
  into(document);
  let best = null, most = 0;
  for (const v of all) { const r = v.getBoundingClientRect(), size = r.width * r.height * (v.paused ? 1 : 100); if (v.readyState && v.videoWidth && r.width >= 200 && r.height >= 110 && size > most) { best = v; most = size; } }
  return best && { best, most };
};
/* Moves the film out. What the browser asks of it afterwards is kept under `key`. Answers false when it can't have such a window. */
const leave = async (find, key) => {
  const f = find();
  if (!f) return false;
  const v = f.best, own = self === top && isSecureContext && 'documentPictureInPicture' in window;
  let w, copy = null, stand = null, wake = null, news = true, gone = false;
  try {
    const stream = own ? null : v.captureStream(); // refused for a film from elsewhere that says nothing about who may have it
    w = own ? await documentPictureInPicture.requestWindow({ width: 480, height: 270 }) : open('about:blank', '_blank', 'popup');
    if (!w) return false;
    const css = new w.CSSStyleSheet(); // a pixel larger than the window: its own size is never quite the shape of the film, and a black line showed at a side. The filter changes nothing, but keeps the corners round: without one Windows shows a film as a square surface of its own (see veil.js)
    css.replaceSync('html,body{margin:0;height:100%;overflow:hidden;background:#000}video{all:initial!important;position:fixed!important;inset:-1px!important;width:calc(100% + 2px)!important;height:calc(100% + 2px)!important;object-fit:contain!important;background:#000!important;filter:brightness(1)!important}canvas{position:fixed;inset:-1px;width:calc(100% + 2px);height:calc(100% + 2px)}video::-webkit-media-controls{display:none!important}');
    w.document.adoptedStyleSheets = [css];
    if (own) {
      stand = document.createElement('div');
      const c = getComputedStyle(v), say = document.createElement('span'), put = (e, l) => { for (const [k, x] of Object.entries(l)) e.style.setProperty(k, x, 'important'); };
      for (const k of ['position', 'left', 'top', 'right', 'bottom', 'width', 'height', 'margin', 'transform', 'float', 'flex', 'grid-area', 'align-self', 'justify-self', 'vertical-align', 'z-index', 'border-radius', 'box-sizing', 'padding', 'max-width']) stand.style.setProperty(k, c.getPropertyValue(k), 'important');
      put(stand, { display: c.display === 'inline' ? 'inline-block' : c.display, background: '#000', overflow: 'hidden', ...(c.position === 'static' && { position: 'relative' }) });
      put(say, { position: 'absolute', inset: '0', display: 'grid', 'place-items': 'center', color: '#b8bac2', font: '500 15px/1.4 system-ui, sans-serif' });
      say.textContent = 'Playing in picture in picture'; stand.append(say);
    } else { copy = w.document.createElement('video'); copy.muted = copy.autoplay = true; copy.srcObject = stream; w.document.body.append(copy); }
  } catch { w?.close(); return false; }

  /* The engine makes a film smaller by leaving points out: from 1080p to this size only one in three is left, and letters fall to pieces. So a film much
     larger than its window is drawn over it once more, halved until it nearly fits, which takes all of its points in. Not one with a lock on it, which can't be drawn. */
  const shown = own ? v : copy, fine = w.document.createElement('canvas'), half = [];
  let due = 0;
  const pen = (c, wide, high) => { if (c.width !== wide || c.height !== high) { c.width = wide; c.height = high; } return c.getContext('2d', { alpha: false }); };
  const draw = () => {
    const k = w.devicePixelRatio, W = Math.round((w.innerWidth + 2) * k), H = Math.round((w.innerHeight + 2) * k); let x = shown.videoWidth, y = shown.videoHeight;
    const by = Math.min(W / x, H / y), on = shown.readyState > 1 && !v.mediaKeys && by < 0.72;
    fine.hidden = !on;
    if (!on) return;
    try {
      let from = shown;
      for (let i = 0; by * shown.videoWidth / x <= 0.5; i++) { x = Math.ceil(x / 2); y = Math.ceil(y / 2); const c = half[i] ||= w.document.createElement('canvas'); pen(c, x, y).drawImage(from, 0, 0, x, y); from = c; }
      const g = pen(fine, W, H), a = shown.videoWidth * by, b = shown.videoHeight * by;
      if (a < W - 2 || b < H - 2) g.clearRect(0, 0, W, H);
      g.drawImage(from, (W - a) / 2, (H - b) / 2, a, b);
    } catch { fine.hidden = true; }
  };
  const step = () => { draw(); due = shown.requestVideoFrameCallback(step); };

  const controls = v.controls;
  if (own) { v.replaceWith(stand); w.document.body.append(v); v.controls = false; }
  w.document.body.append(fine); step(); w.addEventListener('resize', draw); shown.addEventListener('emptied', draw);
  const tell = () => { news = true; if (wake) { wake(); wake = null; } };
  const back = (pause) => {
    if (gone) return;
    gone = true;
    for (const e of heard) v.removeEventListener(e, tell);
    watch?.disconnect(); shown.cancelVideoFrameCallback(due); shown.removeEventListener('emptied', draw); fine.remove();
    if (pause) v.pause();
    if (own && v.ownerDocument === w.document) { if (stand.isConnected) stand.replaceWith(v); else { v.pause(); v.remove(); } v.controls = controls; } // the site has put something else in its place
    stand?.remove();
    if (copy) { for (const t of copy.srcObject.getTracks()) t.stop(); copy.srcObject = null; }
    tell();
  };
  const heard = ['timeupdate', 'play', 'pause', 'ended', 'volumechange', 'seeked', 'durationchange', 'loadedmetadata', 'resize', 'emptied'];
  for (const e of heard) v.addEventListener(e, tell);
  const watch = own ? new w.MutationObserver(() => { if (v.ownerDocument !== w.document || !v.isConnected) back(); }) : null; // the site took its film away
  watch?.observe(w.document.body, { childList: true });
  w.addEventListener('pagehide', () => back());
  Object.defineProperty(window, Symbol.for(key), { configurable: true, value: {
    back,
    /** Answers when something has changed. */
    next: async () => {
      if (!news && !gone) await new Promise((r) => { wake = r; });
      news = false;
      return gone ? null : { t: v.currentTime, d: Number.isFinite(v.duration) ? v.duration : 0, paused: v.paused, loud: v.volume, mute: v.muted, w: v.videoWidth, h: v.videoHeight };
    },
    play: () => (v.paused ? v.play() : v.pause()),
    skip: (s) => { v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + s)); },
    at: (k) => { if (Number.isFinite(v.duration)) v.currentTime = k * v.duration; },
    loud: (k) => { v.volume = k; v.muted = !k; },
    mute: (on) => { v.muted = on; if (!on && v.volume < 0.05) v.volume = 0.5; },
  } });
  return true;
};
const there = `(() => { const f = (${seek})(); return document.pictureInPictureElement ? -1 : f ? f.most : 0; })()`;
/* The engine's own window. Answers once the film is small, with the promise of how it ends kept for `ends`: the cross stops the film, which is told right after the window is gone; the button back to the page leaves it playing. */
const shrink = `(async () => { const f = (${seek})(); if (!f) return false; const v = f.best; v.disablePictureInPicture = false; await v.requestPictureInPicture(); return true; })()`;
const ends = `new Promise((done) => { const v = document.pictureInPictureElement; if (!v) return done(false); v.addEventListener('leavepictureinpicture', () => setTimeout(() => done(!v.paused), 120), { once: true }); })`;
const home = 'document.pictureInPictureElement ? document.exitPictureInPicture().then(() => true) : false';

const late = (p, ms, or) => Promise.race([p, new Promise((r) => setTimeout(r, ms, or))]);

/* ---------- the window ---------- */
class Small {
  constructor(film, wc) {
    Object.assign(this, { film, B: film.B, wc, ratio: 16 / 9, state: null, hot: false, grab: null, glides: null, tuck: null, corner: '', looked: 0, all: new Map() /* the stage asks for the phones on it */ });
    this.view = new WebContentsView({ webContents: wc });
    this.view.setBackgroundColor('#000000'); this.view.setBorderRadius(ROUND);
    this.top = piece('../film/film.html');
    this.top.again = () => this.paint();
    this.box = this.place();
    this.stage = this.stageAt(this.box);
    for (const v of [this.view, this.top]) this.stage.add(v);
    this.layout();
  }

  first() { return null; }
  stageAt(box) { return new Stage(this, screen.getDisplayMatching(box), { focusable: false }); } // pressing it leaves the keyboard where it is

  show() { if (!this.shown && !this.gone) { this.shown = true; this.stage.win.showInactive(); this.timer = setInterval(() => this.tick(), 33); this.B.emit('window-focus'); } }

  /* ---------- where it is ---------- */
  /** The part of the screen at `c` it rests in. */
  area(c = this.middle()) { const a = screen.getDisplayNearestPoint(c).workArea; return { x: a.x + GAP, y: a.y + GAP, width: a.width - 2 * GAP, height: a.height - 2 * GAP }; }
  middle(b = this.box) { return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }; }
  sized(width, a) { const w = Math.max(Math.min(LEAST, a.width), Math.min(width, a.width * MOST, a.height * MOST * this.ratio)); return { width: Math.round(w), height: Math.round(w / this.ratio) }; }

  place() {
    const { S } = this.B, W = this.B.window, old = S.filmAt, d = old ? screen.getDisplayMatching({ ...old, height: old.width }) : W.visible ? screen.getDisplayMatching(W.win.getBounds()) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), a = this.area(this.middle(d.workArea));
    const s = this.sized(old?.width || fit(a.width * 0.27, 360, 560), a), side = S.dock.e === 'right' && this.B.display().id === d.id ? BAR : 0;
    if (!old) return this.keep({ x: a.x + a.width - s.width - side, y: a.y + a.height - s.height, ...s }, a);
    return this.keep({ x: old.right ? a.x + a.width - s.width : old.x, y: old.low ? a.y + a.height - s.height : old.y, ...s }, a);
  }
  keep(b, a) { return { ...b, x: fit(b.x, a.x, a.x + a.width - b.width), y: fit(b.y, a.y, a.y + a.height - b.height) }; }
  /** The sides of the screen it rests at. */
  sides(b = this.box, a = this.area(this.middle(b))) { return { w: b.x <= a.x + NEAR, e: b.x + b.width >= a.x + a.width - NEAR, n: b.y <= a.y + NEAR, s: b.y + b.height >= a.y + a.height - NEAR }; }
  /** The corners and edges by which it can be resized: not those that lie at the screen's own. */
  ways() { const at = this.sides(); return [...['nw', 'ne', 'sw', 'se'].filter((c) => !(at[c[0]] && at[c[1]])), ...['n', 's', 'w', 'e'].filter((c) => !at[c])]; }

  put(box) { this.box = box; this.layout(); }
  layout() {
    if (this.gone || this.stage.gone) return;
    const r = this.stage.here(this.box), k = `${r.x},${r.y},${r.width},${r.height}`;
    if (this.at !== k) { this.at = k; this.view.setBounds(r); }
    this.top.put(grown(r, BAND));
    for (const v of [this.view, this.top]) if (v.getVisible() !== !this.hidden) v.setVisible(!this.hidden);
    this.paint();
  }
  /** It goes on to the screen where `c` is. */
  move(c) {
    if (this.stage.id === screen.getDisplayNearestPoint(c).id) return;
    this.film.free(this.film.B.live.get(this.film.on?.id)?.view); // it follows with the next step
    const was = this.stage, to = this.stage = this.stageAt({ ...c, width: 1, height: 1 });
    for (const v of [this.view, this.top, this.tuck?.view]) if (v) { was.take(v); to.add(v); v.at = ''; }
    this.view.setBorderRadius(ROUND); this.at = '';
    if (this.shown) to.win.showInactive();
    was.win.hide(); setTimeout(() => was.drop(), 1500);
  }
  refit() { this.stage.fit(); const a = this.area(), at = this.sides(), s = this.sized(this.box.width, a); this.move(this.middle()); this.put(this.keep({ x: at.e ? a.x + a.width : this.box.x, y: at.s ? a.y + a.height : this.box.y, ...s }, a)); this.line(); }
  lift() { for (const { win, gone } of [this.stage]) if (!gone && win.isVisible()) win.setAlwaysOnTop(true, 'screen-saver'); }

  /** The film has another shape now, as when an advertisement is over. */
  shaped(w, h) {
    const r = w && h ? Math.max(0.4, Math.min(3, w / h)) : this.ratio;
    if (Math.abs(r - this.ratio) < 0.01) return;
    const { box } = this, a = this.area(), at = this.sides(), size = Math.sqrt(box.width * box.height * r);
    this.ratio = r;
    const s = this.sized(size, a);
    this.grab = null;
    this.put(this.keep({ x: at.e && !at.w ? box.x + box.width - s.width : box.x, y: at.s && !at.n ? box.y + box.height - s.height : box.y, ...s }, a));
  }

  /* ---------- the pointer ---------- */
  tick() {
    if (this.gone || this.stage.gone || this.B.quitting) return;
    const c = screen.getCursorScreenPoint();
    this.film.keep(); this.glides?.();
    if (this.grab) { this.tint(this.grab.what === 'size' ? this.grab.dir : '', true); return this.pull(c); }
    const more = this.hot ? SLACK : 0, { box: b } = this, l = this.hidden ? [] : this.ways(), at = `${c.y < b.y + CORNER ? 'n' : c.y >= b.y + b.height - CORNER ? 's' : ''}${c.x < b.x + CORNER ? 'w' : c.x >= b.x + b.width - CORNER ? 'e' : ''}`;
    const hot = !this.hidden && (inside(c, b) || (l.includes(at) && inside(c, b, (at.length > 1 ? BAND - SLACK : HOLD) + more)));
    this.tint(hot && at.length > 1 && l.includes(at) ? at : '');
    if (hot !== this.hot) { this.hot = hot; this.paint(); }
    this.stage.let(hot || (!!this.tuck && inside(c, this.tuck.b)));
  }
  /** Whether it is light behind the arc at corner `at`, as with the phones. Not while the hand moves: a look takes Windows about 10 ms. */
  tint(at, held) {
    const now = Date.now(), fresh = !!at && at !== this.corner, was = fresh ? undefined : this.arc;
    this.corner = at;
    if (!at || at.length < 2 || (!fresh && now - this.looked < (held ? 250 : 800)) || (held && now - this.grab.t < 60)) return;
    this.looked = now; this.arc = was;
    const b = this.box, w = at[1] === 'w', n = at[0] === 'n', far = 44; // seen from the middle of the corner's curve, outside the arc
    this.arc = this.B.phones.lit(this, 'arc', { x: w ? b.x + ROUND - far : b.x + b.width - ROUND, y: n ? b.y + ROUND - far : b.y + b.height - ROUND, width: far, height: far }, (X, Y) => { const r = Math.hypot(w ? far - X : X, n ? far - Y : Y); return r > 32 && r < far; }, held);
    if (fresh || this.arc !== was) this.paint();
  }
  hurry() { const on = !!this.grab || !!this.glides; if (on && !this.fast) this.fast = setInterval(() => this.tick(), 8); if (!on) { clearInterval(this.fast); this.fast = null; } }

  seize(what, dir) {
    if (what === 'size' && !this.ways().includes(dir)) return;
    const c = screen.getCursorScreenPoint(), { tuck: t } = this;
    if ((what === 'tab') !== !!t) return;
    this.glides = null;
    this.grab = { what, dir, c, last: c, box: this.box, at: this.sides(), a: this.area(), heard: Date.now(), t: 0, ...(t && { off: c.y - (t.b.y + t.b.height / 2) }) };
    if (t) { t.moved = 0; return this.hurry(); } // the film may still be on its way out
    this.paint(); this.hurry();
  }

  pull(c) {
    const g = this.grab, { box } = g, dx = c.x - g.c.x, dy = c.y - g.c.y;
    if (Date.now() - g.heard > 700 && (c.x !== g.last.x || c.y !== g.last.y)) return this.letGo(); // the button may be let go where nobody hears of it
    if (c.x === g.last.x && c.y === g.last.y) return;
    g.last = c; g.t = Date.now();
    if (g.what === 'tab') return this.swing(g, c);
    g.moved = true;
    if (g.what === 'size') return this.put(this.stretched(g, dx, dy));
    this.move(c);
    const a = this.area(c);
    this.put({ ...box, x: Math.round(drawn(box.x + dx, a.x, a.x + a.width - box.width)), y: Math.round(drawn(box.y + dy, a.y, a.y + a.height - box.height)) });
  }

  /** Its size when the edge or corner `g.dir` has been pulled by that much. It keeps its shape, stays at the sides it rests at, and grows only to where there is room. */
  stretched({ dir, box, at, a }, dx, dy) {
    const x = /w/.test(dir) ? 'w' : /e/.test(dir) ? 'e' : '', y = /n/.test(dir) ? 'n' : /s/.test(dir) ? 's' : '', by = [];
    if (x && !at[x]) by.push(x === 'w' ? -dx : dx);
    if (y && !at[y]) by.push((y === 'n' ? -dy : dy) * this.ratio);
    const more = by.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0);
    /* the side that stands still: the one it rests at, or else the one across from where it is pulled */
    const left = at.w && !at.e ? true : at.e ? false : x !== 'w', above = at.n && !at.s ? true : at.s ? false : y !== 'n', right = box.x + box.width, below = box.y + box.height;
    const roomX = Math.max(box.width, left ? a.x + a.width - box.x : right - a.x), roomY = Math.max(box.height, above ? a.y + a.height - box.y : below - a.y);
    const s = this.sized(Math.min(box.width + more, roomX, roomY * this.ratio), a);
    return { x: left ? box.x : right - s.width, y: above ? box.y : below - s.height, ...s };
  }

  letGo() {
    const g = this.grab;
    if (!g) return;
    this.pull(screen.getCursorScreenPoint());
    this.grab = null; this.hurry(); this.paint();
    if (!g.moved) return;
    if (g.what === 'tab') { this.B.phones.line(); return; }
    const a = this.area(g.last), b = this.box, near = (v, from, to) => (Math.abs(v - from) < PULL * 0.6 ? from : Math.abs(v - to) < PULL * 0.6 ? to : v), to = g.what === 'move' ? this.keep({ ...b, x: near(b.x, a.x, a.x + a.width - b.width), y: near(b.y, a.y, a.y + a.height - b.height) }, a) : b;
    this.glide(to, 180);
    this.remember(to);
    this.B.emit('window-focus'); // the bar stays in front
  }
  remember(b) { const at = this.sides(b); this.B.S.filmAt = { x: b.x, y: b.y, width: b.width, ...(at.e && { right: true }), ...(at.s && { low: true }) }; this.B.save(); }

  /** From where it is to `to`, coming to rest softly. */
  glide(to, ms, then) {
    const from = this.box, t0 = Date.now();
    if (from.x === to.x && from.y === to.y) return then?.();
    this.glides = () => {
      const k = Math.min(1, (Date.now() - t0) / ms), e = 1 - (1 - k) ** 3;
      if (k === 1) { this.glides = null; this.hurry(); }
      this.put(k < 1 ? { ...to, x: Math.round(from.x + (to.x - from.x) * e), y: Math.round(from.y + (to.y - from.y) * e) } : to);
      if (k === 1) then?.();
    };
    this.hurry(); this.paint();
  }

  /* ---------- hidden at the side, while it plays on ---------- */
  hide() {
    if (this.tuck) return;
    const { workArea: a } = screen.getDisplayNearestPoint(this.middle()), side = this.sideAt(this.middle()), view = piece('knob.html');
    this.tuck = { side, y: this.middle().y, view, back: this.box, b: { x: 0, y: 0, width: 0, height: 0 } };
    view.again = () => view.say({ tab: this.tuck?.side || side, name: 'Film' });
    this.stage.add(view); this.line();
    this.wc.setBackgroundThrottling(false);
    this.glide({ ...this.box, x: side === 'left' ? a.x - this.box.width - BAND : a.x + a.width + BAND }, 220, () => { this.hidden = true; this.hot = false; this.layout(); });
  }
  /** The side of the screen nearer to `c`, or the other one where the next screen begins behind it. */
  sideAt(c) { const d = screen.getDisplayNearestPoint(c), a = d.workArea, l = ['left', 'right'], { phones } = this.B; if (c.x >= a.x + a.width / 2) l.reverse(); return l.find((x) => phones.open(d, x)) || l[0]; }
  /** Its tab is held: it goes up and down with the pointer, and over to the other side. */
  swing(g, c) {
    const { tuck: t } = this;
    if (!t || (!g.moved && Math.hypot(c.x - g.c.x, c.y - g.c.y) < 5)) return; // a press that shakes a little is still one
    g.moved = true; t.moved = Date.now(); t.y = c.y - g.off; t.side = this.sideAt(c);
    this.move(c); this.line(); t.view.again(); this.stage.let(true);
  }
  bring() {
    const { tuck: t } = this;
    if (!t) return;
    const a = screen.getDisplayNearestPoint(t.b).workArea, to = beside(t.b, t.side, { ...t.back, ...this.sized(t.back.width, this.area(t.b)) }, a, this.B.phones.bar); // beside the tab that was pressed, not where it was before
    this.tuck = null; this.hidden = false; this.glides = null; this.grab = null; this.hurry();
    this.box = { ...to, x: t.side === 'left' ? a.x - to.width - BAND : a.x + a.width + BAND };
    this.stage.take(t.view); if (!t.view.webContents.isDestroyed()) t.view.webContents.close();
    this.layout(); this.glide(to, 260); this.remember(to);
    this.B.phones.line();
  }
  /** Puts its tab beside the bar and the tabs of the phones, never over them. */
  line() {
    const { tuck: t } = this;
    if (!t || this.gone) return;
    const a = screen.getAllDisplays().find((d) => d.id === this.stage.id)?.workArea || this.area(), { phones } = this.B, taken = [phones.bar, ...[...phones.tabs.values()].filter((x) => x.shown).map((x) => x.b)].filter(Boolean);
    const at = (top) => ({ x: t.side === 'left' ? a.x : a.x + a.width - TAB.width, y: fit(top, a.y + 4, a.y + a.height - TAB.height - 4), ...TAB }), mid = t.y - TAB.height / 2;
    const ways = [mid, ...taken.flatMap((b) => [b.y - TAB.height - 10, b.y + b.height + 10])].map(at).sort((p, q) => Math.abs(p.y - mid) - Math.abs(q.y - mid)), b = t.b = ways.find((p) => !taken.some((x) => meet(p, x, 6))) || ways[0];
    t.view.put(this.stage.here({ x: t.side === 'left' ? b.x : b.x - EDGE, y: b.y - EDGE, width: TAB.width + EDGE, height: TAB.height + 2 * EDGE }));
  }

  /* ---------- what it shows ---------- */
  paint() {
    if (this.gone) return;
    const { state: s, grab: g, B } = this, p = B.find(this.film.on?.id)?.p;
    this.top.say({
      on: (this.hot || g?.what === 'move') && g?.what !== 'size', held: g?.what === 'move', dir: g?.what === 'size' ? g.dir : '', beat: !!g || !!this.glides, ways: this.ways(), wide: this.box.width,
      light: this.arc, name: p ? hostOf(p.url).replace(/^www\./, '') : '', icon: (B.S.icons[p?.icon] || B.faces?.get(p?.icon))?.png || '', ...(s && { t: Math.floor(s.t), d: Math.floor(s.d), paused: s.paused, loud: Math.round(s.loud * 100), mute: s.mute || !!p?.mute || !s.loud }),
    });
  }

  drop() {
    if (this.gone) return;
    this.gone = true;
    clearInterval(this.timer); clearInterval(this.fast);
    const { stage } = this;
    for (const v of [this.view, this.top, this.tuck?.view]) if (v) { stage.take(v); if (v !== this.view && !v.webContents.isDestroyed()) v.webContents.close(); }
    if (!this.wc.isDestroyed()) this.wc.close({ waitForBeforeUnload: false });
    stage.let(false); if (!stage.gone) stage.win.hide();
    setTimeout(() => stage.drop(), 1500); // as the phones do it, see `tidy` there
  }
}

/** `v`, drawn softly to `from` or `to` when it is near, and never beyond them. */
function drawn(v, from, to) {
  const soft = (d) => (d <= 0 ? 0 : d < PULL ? PULL * (d / PULL) ** 2 : d);
  return v < (from + to) / 2 ? from + soft(v - from) : to - soft(to - v);
}

class Film {
  constructor(B) {
    this.B = B; this.due = null; // the page that is about to get its window
    this.on = null; // the page whose film is small: { id, small }, without `small` for the engine's own window
    B.on('page-gone', (id) => { if (this.on?.id === id) this.over(this.on); });
    B.on('page-new', (run) => { if (this.on?.small && this.B.live.get(this.on.id) === run) this.over(this.on); }); // another page came in its place
    B.on('changed', () => this.on?.small?.paint());
    ipcMain.on('phone', (e, what, more) => this.hear(e.sender, what, more));
  }

  frames(id) { const run = this.B.live.get(id); return run && !run.err && !run.wc.isDestroyed() ? run.wc.mainFrame.framesInSubtree : []; }
  ask(f, code) { return f.executeJavaScript(code, true).catch(() => 0); }
  tell(what) { const { on } = this; return on?.small ? this.ask(on.frame, `window[Symbol.for('${on.key}')]?.${what}`) : null; }

  /** 'film' when there is one to be seen in page `id`, 'small' while it is in the small window. A page that is too busy to answer has none. */
  async of(id) {
    if (this.on?.small && this.on.id === id) return 'small';
    const l = await late(Promise.all(this.frames(id).map((f) => this.ask(f, there))), 200, []);
    return l.includes(-1) ? 'small' : l.some((x) => x > 0) ? 'film' : '';
  }

  /** The film goes into the small window, or back into its page. */
  async turn(id) {
    if (this.on?.small && this.on.id === id) { await this.back(); return true; }
    const L = this.frames(id), sizes = await late(Promise.all(L.map((f) => this.ask(f, there))), 1000, []), small = sizes.indexOf(-1);
    if (small >= 0) { this.on = null; await this.ask(L[small], home); this.B.show(id); return true; }
    const frame = L[sizes.indexOf(Math.max(0, ...sizes))];
    if (!frame || !sizes.some((x) => x > 0)) return false;
    if (this.on?.small) await this.close();
    const on = this.on = { id, frame, key: crypto.randomUUID() }; // before the one that is small now has to go
    if (await this.move(on)) return true;
    if (this.on !== on) return false;
    if (!(await this.ask(frame, shrink))) { if (this.on === on) this.on = null; return false; }
    this.ask(frame, ends).then((plays) => { if (this.on !== on) return; this.on = null; if (plays) { this.B.show(id); this.B.window.reveal(); } });
    return true;
  }

  /** Into a window of ours. */
  async move(on) {
    const { wc } = this.B.live.get(on.id), NEW = '-add-new-contents', own = wc.rawListeners(NEW);
    /* Electron turns this kind of window away because it doesn't know its name ('other'). As an ordinary new one it goes through. */
    wc.removeAllListeners(NEW);
    for (const f of own) wc.on(NEW, function (e, w, kind, ...more) { return f.call(this, e, w, kind === 'other' ? 'new-window' : kind, ...more); });
    this.due = { wc, on };
    const done = await late(this.ask(on.frame, `(${leave})(${seek}, '${on.key}')`), 4000, false);
    this.due = null;
    if (!wc.isDestroyed()) { wc.removeAllListeners(NEW); for (const f of own) wc.on(NEW, f); }
    if (!done || !on.small || this.on !== on) { on.small?.drop(); on.small = null; return false; }
    this.follow(on);
    return true;
  }

  /** What to do with a window that a page wants to open: nothing, unless it is the one asked for above. */
  opens(wc, url, webPreferences) {
    const { due } = this;
    if (due?.wc !== wc || (url && url !== 'about:blank')) return null;
    this.due = null;
    return { action: 'allow', overrideBrowserWindowOptions: { webPreferences: { ...webPreferences, preload: undefined, backgroundThrottling: false } }, createWindow: ({ webContents: w }) => {
      const small = due.on.small = new Small(this, w), over = () => { if (this.on === due.on) this.over(due.on); };
      w.setWindowOpenHandler(() => ({ action: 'deny' }));
      w.on('will-navigate', (e) => e.preventDefault());
      w.once('render-process-gone', over); w.once('close', over); w.once('destroyed', () => { small.drop(); over(); });
      return w;
    } };
  }

  async follow(on) {
    while (this.on === on) {
      const s = await this.tell('next()');
      if (this.on !== on) return;
      if (!s) return this.over(on); // the film or its frame is gone
      on.small.state = s; on.small.shaped(s.w, s.h); on.small.paint(); on.small.show();
    }
  }

  /** The engine shows a film only as long as the page it comes from is in some window: without one, four pictures a second were left of it, while its
      sound went on. So the page that no window shows stands behind the film, out of sight, and is not told that nobody looks at it: many sites stop then. */
  keep() {
    const { on, B } = this, s = on?.small, run = B.live.get(on?.id);
    if (!s || s.gone || s.stage.gone || !run || run.wc.isDestroyed()) return;
    if (run.wc.getBackgroundThrottling()) run.wc.setBackgroundThrottling(false);
    const wins = [s.stage.win, ...[...B.windows.values()].map((W) => W.win), ...[...B.phones.stages.values()].filter((x) => !x.gone).map((x) => x.win)];
    if (wins.some((w) => w && !w.isDestroyed() && w.contentView.children.includes(run.view))) return;
    run.view.setVisible(false); s.stage.win.contentView.addChildView(run.view, 0);
  }
  /** Lets go of it, as when a window wants to show it. */
  free(view) { const st = this.on?.small?.stage; if (st && !st.gone && st.win.contentView.children.includes(view)) { st.take(view); view.setVisible(true); } }

  over(on) {
    const run = this.B.live.get(on.id);
    if (this.on === on) {
      if (run && on.small) { this.free(run.view); if (!run.wc.isDestroyed() && !this.B.phones.get(on.id)?.hidden) run.wc.setBackgroundThrottling(true); }
      this.on = null;
    }
    on.small?.drop();
  }
  /** The browser quits. With such a window still there, the engine never came to its end. */
  end() { if (this.on) this.over(this.on); }
  /** Stops the film and puts it back into its page, which stays where it is. */
  async close() { const { on } = this; await late(this.tell('back(true)'), 500); this.over(on); }
  /** It plays on in its page, which comes to the front. */
  async back() { const { on, B } = this; await late(this.tell('back()'), 500); this.over(on); B.show(on.id); B.window.reveal(); }

  covered() { const s = this.on?.small?.stage; return !!s && !s.gone && s.win.isVisible() && covered(s.win, true); }
  lift() { this.on?.small?.lift(); }
  refit() { this.on?.small?.refit(); }
  line() { this.on?.small?.line(); }

  hear(wc, what, more) {
    const { on } = this, s = on?.small, p = s && this.B.find(on.id)?.p, k = Math.max(0, Math.min(1, +more || 0));
    if (!s || s.gone) return;
    if (s.tuck?.view.webContents === wc) { if (what === 'open' && Date.now() - (s.tuck.moved || 0) > 300) s.bring(); if (what === 'tab') s.seize('tab'); if (what === 'held' && s.grab) { s.grab.heard = Date.now(); s.tick(); } if (what === 'drop') s.letGo(); return; }
    if (s.top.webContents !== wc) return;
    const does = {
      beat: () => s.tick(), held: () => { if (s.grab) s.grab.heard = Date.now(); s.tick(); }, drop: () => s.letGo(), move: () => s.seize('move'), size: () => s.seize('size', String(more)),
      play: () => this.tell('play()'), less: () => this.tell('skip(-10)'), more: () => this.tell('skip(10)'), seek: () => this.tell(`at(${k})`),
      loud: () => { if (k && p?.mute) this.B.mute(on.id); this.tell(`loud(${k})`); },
      mute: () => { const dull = !!p?.mute || s.state?.mute || !s.state?.loud; if (dull && p?.mute) this.B.mute(on.id); this.tell(`mute(${!dull})`); },
      hide: () => s.hide(), page: () => this.back(), close: () => this.close(),
    };
    if (Object.hasOwn(does, what)) does[what]();
  }
}

module.exports = { Film, drawn };
