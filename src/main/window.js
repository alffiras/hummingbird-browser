'use strict';
const path = require('path');
const { BaseWindow, BrowserWindow, screen } = require('electron');
const { shortName } = require('./address');
const { edge } = require('./edge');
const { actionFor } = require('./keys');
const { shoot } = require('./shot');

const STRIP = 28; // the slim strip above a page, in the page's own colour, with every open page of the room in it
const GAP = 8; // between two pages
const ROUND = 16; // the corners of two pages side by side; those of the window are Windows' own, as every other window on the PC has them
const BUTTONS = process.platform === 'win32' || !!process.env.HUMMINGBIRD_BUTTONS; // minimise, maximise and close are the system's own, so that resting on maximise shows the layouts of Windows Snap
const BAR = 84; // room left beside the window for the bar, the first time it opens

/**
 * A window that pages live in. It only exists while there is a page to show;
 * closing it closes the pages in it, minimising it leaves them waiting: holding the bar's circle shows them.
 * Number 0 is the one every room uses. The others belong to one room, and are out of sight while another room is open.
 */
class PageWindow {
  constructor(browser, w = 0) {
    this.browser = browser;
    this.w = w;
    this.win = null;
    this.shown = []; // page ids on screen, left to right
    this.full = null; // id of the page that asked for full screen
    this.all = false; // F11
    this.max = false;
    this.sent = null; // icons the strip already has; null until it can listen
    this.hem = null; // the thin line that closes the gap at a hidden taskbar
    this.naming = 0; // the page whose address is being changed in the strip, which has the keyboard meanwhile
    this.away = false; // put out of sight with its room, not minimised by the person
  }

  /** What is in it, while its room is the one on screen. */
  get view() { return this.browser.viewOf(this.browser.room(), this.w); }

  get visible() { return !!this.win && !this.win.isDestroyed() && this.win.isVisible() && !this.win.isMinimized(); }

  create() {
    const S = this.browser.S, plain = S.night ? '#141414' : '#ffffff';
    const win = new BrowserWindow({
      ...this.startBounds(), show: false, minWidth: 420, minHeight: 320, title: 'Hummingbird Browser',
      ...(BUTTONS ? { titleBarStyle: 'hidden', titleBarOverlay: bar(plain) } : { frame: false }), fullscreenable: false, backgroundColor: plain, // never see-through: Windows leaves such a window out of Snap
      webPreferences: { preload: path.join(__dirname, '../preload/shell.js'), sandbox: true, contextIsolation: true },
    });
    this.win = win;
    if (this.browser.face) win.setIcon(this.browser.face); // the bird in the colour chosen in the settings
    win.setMenu(null);
    win.loadFile(path.join(__dirname, '../shell/index.html'));
    this.max = !!(this.w ? this.view : S.win)?.max; this.all = false; this.lined = this.barred = '';
    const moved = () => { this.layout(); this.remember(); this.browser.changed(); };
    for (const e of ['resize', 'move', 'restore', 'minimize', 'show', 'hide']) win.on(e, moved);
    const redraw = () => { if (this.win === win && this.visible && win.webContents.isCrashed()) win.webContents.reload(); }; // never while it is minimised: that would bring it up
    for (const e of ['restore', 'show']) win.on(e, redraw);
    win.on('minimize', () => this.browser.lowered(this));
    win.on('restore', () => { this.sunk = false; this.browser.toFront(this.w); this.browser.raised(this); });
    /* However it came to fill the screen: its button, a drag to the top, the Windows key with an arrow, or a double click on the strip. */
    win.on('maximize', () => { if (this.whole) return; this.max = true; moved(); });
    win.on('unmaximize', () => { if (this.whole || win.isMinimized()) return; this.max = false; moved(); });
    win.on('leave-full-screen', () => { this.all = false; this.stretch(); });
    win.on('blur', () => this.browser.emit('window-blur', this));
    win.on('focus', () => { if (win.isMinimized()) return; /* on its way down it is told so once more */ this.browser.toFront(this.w); this.browser.emit('window-focus'); this.focusPage(); });
    /* The setup and Task Manager close every window of the browser at once. That is quitting, and the pages are kept for the
       next start, so it waits a moment to see if the bar was closed too. */
    win.on('close', (e) => { if (!this.browser.quitting) { e.preventDefault(); setTimeout(() => { if (!this.browser.quitting) this.browser.shut(this.w); }, 150); } });
    const tones = setInterval(() => { if (this.visible) this.lookAll(); }, 1500);
    win.on('closed', () => { clearInterval(tones); this.hem?.destroy(); this.hem = null; if (this.win === win) this.win = this.sent = null; });
    win.on('app-command', (e, cmd) => { // the side buttons of a mouse
      if (cmd === 'browser-backward') this.browser.history(-1);
      if (cmd === 'browser-forward') this.browser.history(1);
    });
    win.webContents.on('did-finish-load', () => { if (this.win !== win) return; /* closed before it was there */ this.sent = new Set(); this.sentFor = null; this.naming = 0; this.paint(); });
    win.webContents.on('before-input-event', (e, i) => { // the strip or the message of a page that failed has the keyboard
      const act = actionFor(i, S.keys);
      if (!act) return;
      if (act !== 'esc' && act !== 'up') e.preventDefault();
      this.browser.emit('key', act);
    });
    win.webContents.on('render-process-gone', () => setTimeout(redraw, 300)); // it shares the bar's process, and the strip is drawn again as well
    win.webContents.on('context-menu', (e, d) => { if (d.isEditable) this.browser.emit('strip-menu', this, d); });
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    return win;
  }

  /** Where a page pulled out of this window's strip and let go at `c` gets its own: as large as this one, with the pointer on its strip. */
  landing(c) {
    const b = this.win.getNormalBounds(), a = screen.getDisplayNearestPoint(c).workArea, width = Math.min(b.width, a.width - 60), height = Math.min(b.height, a.height - 60);
    const fit = (v, from, room) => Math.round(Math.max(from, Math.min(v, from + room)));
    const q = { x: fit(c.x - Math.min(120, width / 4), a.x, a.width - width), y: fit(c.y - STRIP / 2, a.y, a.height - height), width, height }, B = this.browser, moves = B.pagesIn(B.room(), this.w).length < 2; // then it is this window that goes there
    for (let i = 0; i < 9 && this.taken(q, moves && this); i++) { q.x = Math.max(a.x, q.x - 36); q.y = Math.max(a.y, q.y - 36); } // near the edges large windows end up in one place, and one would hide the other
    return q;
  }

  /** Whether a window other than `but` stands right there. */
  taken(q, but) { return [...this.browser.windows.values()].some((W) => { const o = W !== but && W.visible && W.win.getBounds(); return o && Math.abs(o.x - q.x) < 20 && Math.abs(o.y - q.y) < 20; }); }

  get strip() { return STRIP; }

  /** Whether a point of the screen is on it. */
  over(c) { const b = this.win.getContentBounds(); return c.x >= b.x && c.x < b.x + b.width && c.y >= b.y && c.y < b.y + b.height; }

  /** The whole window goes there. */
  put(b) { if (!this.win) return; if (this.max || this.all) { this.max = this.all = false; this.stretch(); } this.win.setBounds(b); }

  /** Remembered size if it still fits a screen, otherwise a large window that leaves the bar uncovered. */
  startBounds() {
    const { win, dock } = this.browser.S, b = this.w ? this.view?.b : win?.b;
    if (b && (this.w || !this.tooWide(b)) && screen.getAllDisplays().some(({ workArea: a }) => b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80)) return b;
    const a = this.browser.display().workArea;
    const m = 14, inset = { left: m, right: m, top: m, bottom: m, [dock.e]: BAR };
    const all = { x: a.x + inset.left, y: a.y + inset.top, width: a.width - inset.left - inset.right, height: a.height - inset.top - inset.bottom };
    const width = Math.min(all.width, Math.max(1280, Math.round(a.height * 1.9))), spare = all.width - width; // lines a whole ultrawide screen long are hard to read
    return { ...all, width, x: all.x + (dock.e === 'left' ? 0 : dock.e === 'right' ? spare : Math.round(spare / 2)) };
  }

  /** Where a new window opens: in the free space beside this one, or else a step away from it, so both can be seen. */
  beside() {
    const { dock } = this.browser.S, b = this.win ? this.win.getNormalBounds() : this.startBounds(), d = screen.getDisplayMatching(b), a = d.workArea, m = 14, step = 36;
    const at = (e) => (dock.e === e && d.id === this.browser.display().id ? BAR : m), left = a.x + at('left'), right = a.x + a.width - at('right'), top = a.y + at('top'), low = a.y + a.height - at('bottom');
    const L = b.x - m - left, R = right - b.x - b.width - m, width = Math.min(b.width, Math.max(L, R));
    const away = (q) => { const w = Math.min(q.width, right - left - step), h = Math.min(q.height, low - top - step); return { width: w, height: h, x: Math.max(left, Math.min(q.x + step, right - w)), y: Math.max(top, Math.min(q.y + step, low - h)) }; };
    let q = !this.fills && width >= 640 ? { ...b, width, x: R >= L ? b.x + b.width + m : b.x - m - width } : away(b);
    for (let i = 0; i < 9 && this.taken(q); i++) q = away(q);
    return q;
  }

  /** Version 1.0 opened across the whole of an ultrawide screen. That size was never chosen, so it isn't kept. */
  tooWide(b) { return screen.getAllDisplays().some(({ workArea: a }) => a.width > a.height * 2.2 && Math.abs(a.width - BAR - 14 - b.width) < 4 && Math.abs(a.height - 28 - b.height) < 4); }

  remember() {
    if (!this.visible) return;
    const at = { b: this.win.getNormalBounds(), max: this.max };
    if (!this.w) this.browser.S.win = at; else if (this.view) Object.assign(this.view, at);
    this.browser.save();
  }

  reveal(focus = true) {
    if (!this.win) this.create();
    this.away = false;
    this.sunk = false; // minimised together with the room's other windows, by the wheel on the circle
    if (this.win.isMinimized()) this.win.restore();
    if (!this.win.isVisible()) { if (this.max && !this.win.isMaximized()) this.win.maximize(); /* shows it too */ else if (focus) this.win.show(); else this.win.showInactive(); }
    this.stretch();
    if (focus) { this.win.focus(); this.focusPage(); }
  }

  /** None of its pages is running any more: the window itself goes too, and is made again when it is needed. Minimised it stays for pages that sleep. */
  drop() {
    const B = this.browser;
    if (!this.win || this.visible || [...B.live.keys()].some((id) => B.find(id)?.p.w === this.w) || (this.win.isMinimized() && !this.away && this.view?.panes.length)) return;
    clearTimeout(this.clearing);
    const { win } = this;
    for (const v of [...win.contentView.children]) win.contentView.removeChildView(v); // a page that went to another window or room lives on
    this.win = this.sent = null; // before it goes, so nothing takes it for one that is still there
    win.destroy();
  }

  /** Its room is back, and it was minimised there: so it is again. */
  lower() { this.away = false; this.win.minimize(); }

  /** `calm` when another window has the keyboard already. */
  hide(calm = false) {
    if (!this.win || !(this.win.isVisible() || this.win.isMinimized())) return;
    const mine = this.win.isFocused() && !calm;
    this.away = true;
    this.win.hide();
    if (mine) this.browser.emit('alone'); // or Windows would hand the keyboard to whichever app is behind
  }

  /** Only a page that hasn't the keyboard is given it: that brings its window to the front as well, and two windows would take it from each other for ever. */
  focusPage() {
    if (this.naming && this.view?.panes[this.view.focus] !== this.naming) this.named();
    if (this.naming) { const w = this.win?.webContents; if (w && this.visible && !w.isFocused()) w.focus(); return; }
    const v = this.view, run = v && this.browser.live.get(v.panes[v.focus]), wc = run?.err ? this.win?.webContents : run?.wc; // the message of a page that failed is drawn by the window itself
    if (wc && !wc.isDestroyed() && this.visible && !wc.isFocused()) wc.focus();
  }

  /** The address of page `id` can be changed, where its name stands. */
  name(id, url) { this.naming = id; this.focusPage(); if (this.naming) this.win.webContents.send('edit', id, url); }
  /** It is done, or something else was chosen. */
  named() { if (!this.naming) return; this.naming = 0; if (this.win && !this.win.webContents.isDestroyed()) this.win.webContents.send('edit', 0); }

  /** The whole screen, for a film or with F11. */
  get whole() { return !!this.full || this.all; }

  get fills() { return this.whole || this.max; }

  /** Only two pages side by side have round corners of their own, and not where Windows makes the window's square. */
  get corner() { return this.shown.length < 2 || this.fills || this.win?.isSnapped?.() ? 0 : ROUND; }

  /** Makes the window as large as it should be. Windows itself does that, so Snap, its keys and the taskbar agree on where the window is. */
  stretch() {
    const { win, whole } = this;
    if (!win || win.isMinimized() || !win.isVisible()) return;
    if (win.isFullScreen() !== whole) { win.setFullScreenable(true); win.setFullScreen(whole); win.setFullScreenable(false); } // only from here: a page with a film would do it as well, before it is known here
    else if (!whole && win.isMaximized() !== this.max) { if (this.max) win.maximize(); else win.unmaximize(); }
    this.layout();
  }

  toggleMax() { this.max = !(this.max || this.all); this.all = false; this.stretch(); }
  toggleAll() { this.all = !this.all; this.stretch(); }

  /** The least part of the width one of two pages has: no page gets narrower than 260 px. */
  get least() { return Math.max(22, Math.min(50, 26000 / (this.win?.getContentSize()[0] || 1200))); }

  /** Where each page on screen sits, in the window's own coordinates. */
  rects() {
    if (!this.win) return [];
    const [w, h] = this.win.getContentSize();
    const { panes, ratio } = this.view || { panes: [] };
    if (this.full) return [{ id: this.full, x: 0, y: 0, width: w, height: h }];
    const top = STRIP, height = Math.max(0, h - STRIP);
    if (panes.length < 2) return panes.map((id) => ({ id, x: 0, y: top, width: w, height }));
    const { least } = this, a = Math.round((w - GAP) * Math.max(least, Math.min(100 - least, ratio)) / 100); // also when the window got smaller since; larger again, they are as before
    return [{ id: panes[0], x: 0, y: top, width: a, height }, { id: panes[1], x: a + GAP, y: top, width: w - GAP - a, height }];
  }

  layout() {
    if (!this.win) return;
    const rects = this.rects(); this.shown = rects.map((r) => r.id);
    const box = this.win.contentView, { live, peeks } = this.browser, now = JSON.stringify(rects.map((r) => [r, !!live.get(r.id)?.err]));
    if (now !== this.laid) { this.laid = now; if (peeks.where === this || (peeks.run && rects.some((r) => live.get(r.id) === peeks.run))) peeks.stop(); }
    let turned = false; // the page that is used failed, or is back: the keyboard goes along
    for (const { id, ...r } of rects) {
      const run = live.get(id);
      if (!run) continue;
      if (id === this.view?.panes[this.view.focus] && run.view.getVisible() === !!run.err) turned = true;
      if (!box.children.includes(run.view)) for (const W of this.browser.windows.values()) if (W !== this) W.win?.contentView.removeChildView(run.view); // it came from another window
      if (!box.children.includes(run.view)) this.browser.film.free(run.view); // or from behind its small film
      if (!box.children.includes(run.view)) box.addChildView(run.view, 0); // under the page it replaces, which goes once this one has drawn
      run.view.setBounds(r);
      run.view.setBorderRadius(this.corner);
      run.sized(r.width);
      run.view.setVisible(!run.err); // a page that failed shows its message instead
    }
    if (turned && this.win.isFocused()) this.focusPage();
    const gone = box.children.filter((v) => v !== peeks.run?.view && ![...live].some(([id, run]) => run.view === v && rects.some((r) => r.id === id)));
    clearTimeout(this.clearing);
    if (gone.length) this.clearing = setTimeout(() => { if (this.win) for (const v of gone) if (box.children.includes(v)) box.removeChildView(v); }, 70);
    this.sew();
    this.paint();
  }

  /** Where the taskbar hides itself, the engine keeps a large window two pixels short of that side, or the taskbar would never come up over it.
      The desktop could be seen there. A line in the page's colour, a window of its own that lets the pointer through, lies over it, and the taskbar still comes. */
  sew() {
    const at = this.visible && this.max && !this.whole ? gapAt(this.win.getContentBounds(), screen.getDisplayMatching(this.win.getBounds())) : null;
    if (!at) { if (this.hem?.isVisible()) this.hem.hide(); return; }
    if (!this.hem) {
      this.hem = new BaseWindow({ ...at, parent: this.win, show: false, frame: false, thickFrame: false, roundedCorners: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, backgroundColor: this.lined || '#ffffff' });
      this.hem.setIgnoreMouseEvents(true);
    }
    this.hem.setBounds(at);
    if (!this.hem.isVisible()) this.hem.showInactive();
  }

  /** The strip takes the colour the page has along its top, so the two read as one, and the window's edge the one along its side. */
  async look(id) {
    const run = this.browser.live.get(id), r = this.rects().find((q) => q.id === id);
    if (!run || run.err || run.looking || this.full || !this.visible || !r) return;
    run.looking = true;
    try {
      const img = await shoot(run.wc, { x: 0, y: 0, width: r.width, height: 2 }), tone = img.isEmpty() ? null : commonest(img.toBitmap());
      const side = await shoot(run.wc, { x: 0, y: 0, width: 1, height: r.height }), line = side.isEmpty() ? null : commonest(side.toBitmap());
      if ((tone && tone !== run.tone) || (line && line !== run.edge)) { run.tone = tone || run.tone; run.edge = line || run.edge; this.paint(); }
    } catch {}
    run.looking = false;
  }

  /** A page that keeps its colour is asked less and less often, until something happens in it. */
  lookAll() {
    for (const id of this.shown) {
      const run = this.browser.live.get(id), k = run && `${run.tone} ${run.scroll} ${run.input} ${run.reading} ${this.browser.S.night}`;
      if (!run) continue;
      if (k !== run.lookKey) { run.lookKey = k; run.calm = 0; }
      if (run.calm < 4 || run.calm % 10 === 0) this.look(id);
      run.calm++;
    }
  }

  /** The thin line Windows draws around a window takes the colour of the page beside it, and its buttons that of the strip, so neither stands out. */
  dress() {
    const { win } = this, id = this.shown.at(-1), run = this.browser.live.get(id), tone = (!run?.err && run?.tone) || (this.browser.S.night ? '#141414' : '#ffffff');
    const line = (!run?.err && run?.edge) || tone;
    if (line !== this.lined) { this.lined = line; edge(win, line); this.hem?.setBackgroundColor(line); }
    const k = this.whole ? 'none' : tone;
    if (BUTTONS && k !== this.barred) { this.barred = k; win.setTitleBarOverlay(this.whole ? { color: '#00000000', symbolColor: '#00000000', height: 1 } : bar(tone)); }
  }

  /** The strip, the messages for pages that failed and the grip between two pages. */
  paint() {
    if (!this.win || this.win.webContents.isDestroyed()) return;
    const B = this.browser, night = B.S.night, two = this.shown.length > 1, r = B.room(), v = this.view, pages = B.pagesIn(r, this.w), p = pages.find((q) => q.id === v?.panes[v.focus]);
    if (!v) return; // its last page is gone, and so is the window in a moment
    this.dress();
    this.win.setTitle(p ? `${p.title || p.url} - Hummingbird Browser` : 'Hummingbird Browser');
    if (!this.sent) return;
    if (this.sentFor !== r.id) { this.sentFor = r.id; this.sent.clear(); } // the strip forgets a room's icons as well when it is left
    const pics = {};
    for (const { icon } of pages) { const i = !this.sent.has(icon) && B.iconOf(icon); if (i) { this.sent.add(icon); pics[icon] = { png: i.png, kind: i.kind }; } }
    this.win.webContents.send('paint', {
      room: r.id, now: p?.id, more: r.behind.length > 0, pics, tabs: pages.map((q) => ({ id: q.id, name: shortName(q.title, q.url), letter: ([...((B.hostOf(q.url).startsWith('xn--') && q.title) || B.hostOf(q.url))][0] || '?').toUpperCase(), icon: q.icon, load: !!B.live.get(q.id)?.loading, sound: !!B.live.get(q.id)?.sound && !q.mute && !B.onScreen(q.id), mute: !!q.mute, duo: !two && !!v.split?.includes(q.id), open: B.way(q) === 'open' })),
      night, two, full: !!this.full, max: this.max || this.all, round: this.corner, strip: STRIP, system: BUTTONS && !this.whole,
      panes: this.rects().map((r) => {
        const q = B.find(r.id)?.p, run = B.live.get(r.id), tone = (!run?.err && run?.tone) || (night ? '#141414' : '#ffffff');
        return { ...r, tone, ink: inkOn(tone), title: q?.title || '', host: B.hostOf(q?.url), back: can(run, 'canGoBack'), fwd: can(run, 'canGoForward'), err: run?.err || null };
      }),
    });
  }
}

/** The side of the screen a large window stays a little short of, as a place of two pixels: `c` is the room for pages, `d` the screen. Where a taskbar can be seen, or nothing is missing, null. */
function gapAt(c, { bounds: b, workArea: a }) {
  if (['x', 'y', 'width', 'height'].some((k) => a[k] !== b[k])) return null;
  const short = (n) => n > 0 && n <= 3, right = b.x + b.width, low = b.y + b.height;
  if (short(low - c.y - c.height)) return { x: b.x, y: low - 2, width: b.width, height: 2 };
  if (short(c.x - b.x)) return { x: b.x, y: b.y, width: 2, height: b.height };
  if (short(right - c.x - c.width)) return { x: right - 2, y: b.y, width: 2, height: b.height };
  return null;
}

const can = (run, what) => !!run && !run.wc.isDestroyed() && run.wc.navigationHistory[what]();
/** The colour most of a picture's pixels have. `px` holds blue, green, red and alpha. */
function commonest(px) {
  const n = new Map();
  let top = 0, best = 0;
  for (let i = 0; i < px.length; i += 4) { const c = px[i + 2] << 16 | px[i + 1] << 8 | px[i], k = (n.get(c) || 0) + 1; n.set(c, k); if (k > best) { best = k; top = c; } }
  return `#${top.toString(16).padStart(6, '0')}`;
}
/** Black or white, whichever reads better on a colour. */
const inkOn = (c) => { const n = parseInt(c.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255) > 150 ? '#161616' : '#ffffff'; };

const bar = (tone) => ({ color: tone, symbolColor: inkOn(tone), height: STRIP });

module.exports = { PageWindow };
