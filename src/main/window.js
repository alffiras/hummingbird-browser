'use strict';
const path = require('path');
const { BrowserWindow, screen } = require('electron');
const { shortName } = require('./address');

const STRIP = 28; // the slim strip above a page, in the page's own colour, with every open page of the room in it
const GAP = 8; // between two pages
const ROUND = 16; // the corners of a page; Windows itself would only give the window 8, and a line around it
const BAR = 84; // room left beside the window for the bar, the first time it opens

/**
 * The window that pages live in. It only exists while there is a page to show;
 * closing it closes the pages of the room, minimising it leaves them waiting: holding the bar's circle shows them.
 */
class PageWindow {
  constructor(browser) {
    this.browser = browser;
    this.win = null;
    this.shown = []; // page ids on screen, left to right
    this.full = null; // id of the page that asked for full screen
    this.all = false; // F11
    this.max = false;
    this.before = null; // where the window was before it filled the screen
    this.sent = null; // icons the strip already has; null until it can listen
    browser.on('changed', () => { if (this.visible) this.paint(); });
  }

  get visible() { return !!this.win && !this.win.isDestroyed() && this.win.isVisible() && !this.win.isMinimized(); }

  create() {
    const S = this.browser.S;
    const win = new BrowserWindow({
      ...this.startBounds(), show: false, minWidth: 420, minHeight: 320, title: 'Hummingbird Browser',
      frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, maximizable: false, fullscreenable: false, // see-through, so the pages in it can have corners of their own
      webPreferences: { preload: path.join(__dirname, '../preload/shell.js'), sandbox: true, contextIsolation: true },
    });
    this.win = win;
    if (this.face) win.setIcon(this.face); // the bird in the colour chosen in the settings
    win.setMenu(null);
    win.loadFile(path.join(__dirname, '../shell/index.html'));
    this.max = !!S.win?.max; this.all = false; this.before = null;
    this.stretch();
    const moved = () => { this.freed(); this.layout(); this.remember(); this.browser.changed(); };
    for (const e of ['resize', 'move', 'restore', 'minimize', 'show', 'hide']) win.on(e, moved);
    win.on('moved', () => this.dropped());
    win.on('focus', () => { this.browser.emit('window-focus'); this.focusPage(); });
    /* The setup and Task Manager close every window of the browser at once. That is quitting, and the pages are kept for the
       next start, so it waits a moment to see if the bar was closed too. */
    win.on('close', (e) => { if (!this.browser.quitting) { e.preventDefault(); setTimeout(() => { if (!this.browser.quitting) this.browser.shut(); }, 150); } });
    const tones = setInterval(() => { if (this.visible) this.lookAll(); }, 1500);
    win.on('closed', () => { clearInterval(tones); if (this.win === win) this.win = this.sent = null; });
    win.on('app-command', (e, cmd) => { // the side buttons of a mouse
      if (cmd === 'browser-backward') this.browser.history(-1);
      if (cmd === 'browser-forward') this.browser.history(1);
    });
    win.webContents.on('dom-ready', () => win.setBackgroundColor('#00000000')); // said again: the strip shares the bar's process, and its page starts out white there, which showed in the corners
    win.webContents.on('did-finish-load', () => { this.sent = new Set(); this.sentFor = null; this.paint(); });
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    return win;
  }

  /** Remembered size if it still fits a screen, otherwise a large window that leaves the bar uncovered. */
  startBounds() {
    const { win, dock } = this.browser.S;
    if (win?.b && !this.tooWide(win.b) && screen.getAllDisplays().some(({ workArea: a }) => win.b.x < a.x + a.width - 80 && win.b.x + win.b.width > a.x + 80 && win.b.y >= a.y - 10 && win.b.y < a.y + a.height - 80)) return win.b;
    const a = this.browser.display().workArea;
    const m = 14, inset = { left: m, right: m, top: m, bottom: m, [dock.e]: BAR };
    const all = { x: a.x + inset.left, y: a.y + inset.top, width: a.width - inset.left - inset.right, height: a.height - inset.top - inset.bottom };
    const width = Math.min(all.width, Math.max(1280, Math.round(a.height * 1.9))), spare = all.width - width; // lines a whole ultrawide screen long are hard to read
    return { ...all, width, x: all.x + (dock.e === 'left' ? 0 : dock.e === 'right' ? spare : Math.round(spare / 2)) };
  }

  /** Version 1.0 opened across the whole of an ultrawide screen. That size was never chosen, so it isn't kept. */
  tooWide(b) { return screen.getAllDisplays().some(({ workArea: a }) => a.width > a.height * 2.2 && Math.abs(a.width - BAR - 14 - b.width) < 4 && Math.abs(a.height - 28 - b.height) < 4); }

  remember() {
    if (!this.visible) return;
    this.browser.S.win = { b: this.before || this.win.getBounds(), max: this.max };
    this.browser.save();
  }

  reveal(focus = true) {
    if (!this.win) this.create();
    if (this.win.isMinimized()) this.win.restore();
    this.stretch();
    if (!this.win.isVisible()) { if (focus) this.win.show(); else this.win.showInactive(); }
    this.layout();
    if (focus) { this.win.focus(); this.focusPage(); }
  }

  /** No page is running any more: the window itself goes too, and is made again when it is needed. Minimised it stays for pages that sleep. */
  drop() {
    if (!this.win || this.visible || this.browser.live.size || (this.win.isMinimized() && this.browser.room().panes.length)) return;
    clearTimeout(this.clearing);
    const { win } = this;
    this.win = this.sent = null; // before it goes, so nothing takes it for one that is still there
    win.destroy();
  }

  hide() {
    if (!this.win?.isVisible()) return;
    const mine = this.win.isFocused();
    this.win.hide();
    if (mine) this.browser.emit('alone'); // or Windows would hand the keyboard to whichever app is behind
  }

  focusPage() {
    const p = this.browser.page();
    const wc = p && this.browser.live.get(p.id)?.wc;
    if (wc && !wc.isDestroyed() && this.visible) wc.focus();
  }

  /** A page that fills the screen has square corners. */
  get corner() { return this.fills ? 0 : ROUND; }

  get fills() { return !!this.full || this.all || this.max; }

  /**
   * Filling the screen is done by size. Once Windows itself has maximised a see-through window, its corners stay black.
   * A pixel is left free at the bottom where the taskbar hides itself, or it could no longer be called up.
   */
  area() {
    const d = screen.getDisplayMatching(this.before || this.win.getBounds()), a = d.workArea;
    return this.full || this.all ? d.bounds : { ...a, height: a.height - (a.height === d.bounds.height ? 1 : 0) };
  }

  stretch() {
    if (!this.win || this.win.isMinimized() || (!this.fills && !this.before)) return;
    if (this.fills) this.before ||= this.win.getBounds();
    const b = this.fills ? this.area() : this.before;
    if (!this.fills) this.before = null;
    this.placed = Date.now();
    if (!same(b, this.win.getBounds())) this.win.setBounds(b);
    this.layout();
  }

  toggleMax() { this.max = !(this.max || this.all); this.all = false; this.stretch(); }
  toggleAll() { this.all = !this.all; this.stretch(); }

  /** Taken by an edge or by its handle, a window that filled the screen no longer does. */
  freed() {
    if (!this.max || this.full || this.all || this.win.isMinimized() || Date.now() - this.placed < 400) return;
    const now = this.win.getBounds(), a = this.area();
    if (same(now, a)) return;
    this.max = false;
    this.loose = now.width === a.width && now.height === a.height ? this.before : null; // moved: it gets its own size back when let go
    this.before = null;
  }

  /** Let go after a move. At the top of the screen it fills the screen, as other windows do. */
  dropped(c = screen.getCursorScreenPoint()) {
    const { loose } = this, now = this.win.getBounds(), a = screen.getDisplayNearestPoint(c).workArea;
    this.loose = null;
    if (!this.fills && c.y <= a.y + 1) { if (loose) this.before = loose; this.max = true; return this.stretch(); }
    if (loose) this.win.setBounds({ ...loose, x: Math.round(c.x - loose.width * (c.x - now.x) / now.width), y: now.y });
  }

  /** Where each page of the room sits, in the window's own coordinates. */
  rects() {
    if (!this.win) return [];
    const [w, h] = this.win.getContentSize();
    const { panes, ratio } = this.browser.room();
    if (this.full) return [{ id: this.full, x: 0, y: 0, width: w, height: h }];
    const top = STRIP, height = Math.max(0, h - STRIP);
    if (panes.length < 2) return panes.map((id) => ({ id, x: 0, y: top, width: w, height }));
    const a = Math.round((w - GAP) * ratio / 100);
    return [{ id: panes[0], x: 0, y: top, width: a, height }, { id: panes[1], x: a + GAP, y: top, width: w - GAP - a, height }];
  }

  layout() {
    if (!this.win) return;
    const rects = this.rects(), box = this.win.contentView, { live, peeks } = this.browser, now = JSON.stringify(rects.map((r) => [r, !!live.get(r.id)?.err]));
    if (now !== this.laid) { this.laid = now; peeks.stop(); }
    for (const { id, ...r } of rects) {
      const run = live.get(id);
      if (!run) continue;
      if (!box.children.includes(run.view)) box.addChildView(run.view, 0); // under the page it replaces, which goes once this one has drawn
      run.view.setBounds(r);
      run.view.setBorderRadius(this.corner);
      run.view.setVisible(!run.err); // a page that failed shows its message instead
    }
    const gone = box.children.filter((v) => v !== peeks.run?.view && ![...live].some(([id, run]) => run.view === v && rects.some((r) => r.id === id)));
    this.shown = rects.map((r) => r.id);
    clearTimeout(this.clearing);
    if (gone.length) this.clearing = setTimeout(() => { if (this.win) for (const v of gone) if (box.children.includes(v)) box.removeChildView(v); }, 70);
    this.paint();
  }

  /** The strip takes the colour the page has along its top, so the two read as one. */
  async look(id) {
    const run = this.browser.live.get(id), r = this.rects().find((q) => q.id === id);
    if (!run || run.err || run.looking || this.full || !this.visible || !r) return;
    run.looking = true;
    try {
      const img = await run.wc.capturePage({ x: 0, y: 0, width: r.width, height: 2 }), tone = img.isEmpty() ? null : commonest(img.toBitmap());
      if (tone && tone !== run.tone) { run.tone = tone; this.paint(); }
    } catch {}
    run.looking = false;
  }

  /** A page that keeps its colour is asked less and less often, until something happens in it. */
  lookAll() {
    for (const id of this.shown) {
      const run = this.browser.live.get(id), k = run && `${run.tone} ${run.scroll} ${run.input}`;
      if (!run) continue;
      if (k !== run.lookKey) { run.lookKey = k; run.calm = 0; }
      if (run.calm < 4 || run.calm % 10 === 0) this.look(id);
      run.calm++;
    }
  }

  /** The strip, the messages for pages that failed and the grip between two pages. */
  paint() {
    if (!this.win || this.win.webContents.isDestroyed()) return;
    const B = this.browser, night = B.S.night, two = this.shown.length > 1, p = B.page(), r = B.room();
    this.win.setTitle(p ? `${p.title || p.url} - Hummingbird Browser` : 'Hummingbird Browser');
    if (!this.sent) return;
    if (this.sentFor !== r.id) { this.sentFor = r.id; this.sent.clear(); } // the strip forgets a room's icons as well when it is left
    const pics = {};
    for (const { icon } of r.pages) { const i = B.S.icons[icon] || B.faces.get(icon); if (i && !this.sent.has(icon)) { this.sent.add(icon); pics[icon] = { png: i.png, kind: i.kind }; } }
    this.win.webContents.send('paint', {
      room: r.id, now: p?.id, pics, tabs: r.pages.map((q) => ({ id: q.id, name: shortName(q.title, q.url), letter: (B.hostOf(q.url)[0] || '?').toUpperCase(), icon: q.icon, load: !!B.live.get(q.id)?.loading, sound: !!B.live.get(q.id)?.sound && !this.shown.includes(q.id), duo: !two && !!r.split?.includes(q.id) })),
      night, two, full: !!this.full, max: this.max || this.all, round: this.corner, strip: STRIP,
      panes: this.rects().map((r) => {
        const q = B.find(r.id)?.p, run = B.live.get(r.id), tone = (!run?.err && run?.tone) || (night ? '#141414' : '#ffffff');
        return { ...r, tone, ink: inkOn(tone), title: q?.title || '', host: B.hostOf(q?.url), back: can(run, 'canGoBack'), fwd: can(run, 'canGoForward'), err: run?.err || null };
      }),
    });
  }
}

const can = (run, what) => !!run && !run.wc.isDestroyed() && run.wc.navigationHistory[what]();
/** The colour most of a picture's pixels have. `px` holds blue, green, red and alpha. */
function commonest(px) {
  const n = new Map();
  let top = 0, best = 0;
  for (let i = 0; i < px.length; i += 4) { const c = px[i + 2] << 16 | px[i + 1] << 8 | px[i], k = (n.get(c) || 0) + 1; n.set(c, k); if (k > best) { best = k; top = c; } }
  return `#${top.toString(16).padStart(6, '0')}`;
}
const same = (a, b) => ['x', 'y', 'width', 'height'].every((k) => a[k] === b[k]);
/** Black or white, whichever reads better on a colour. */
const inkOn = (c) => { const n = parseInt(c.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255) > 150 ? '#161616' : '#ffffff'; };

module.exports = { PageWindow };
