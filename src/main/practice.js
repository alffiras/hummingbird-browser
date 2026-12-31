'use strict';
/* “Try it” in What's new: what the person needs to try one of the new things for real (src/ui/news/coach.js says what to do). It works on pages of our own
   (src/practice), served by this PC to itself for as long as the try lasts, so that it goes with nothing open, without the internet, and touches no page
   of the person's. Afterwards nothing is left of them: not in the history, Notes, Clips, the rooms, or on the clipboard; and what was on screen before is there again. */
const fs = require('fs');
const path = require('path');
const http = require('http');
const { screen } = require('electron');
const { HOST, isPractice } = require('./address');

const DIR = path.join(__dirname, '../practice'), BIRDS = path.join(__dirname, '../ui/birds'), FONT = path.join(__dirname, '../ui/fonts/onest-latin-wght-normal.woff2');
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webm': 'video/webm', '.css': 'text/css', '.woff2': 'font/woff2' };
/** Name in the strip, colour, what is on it. */
const PAGES = {
  page: ['Practice page', 'red'], one: ['Page one', 'red', 'One'], two: ['Page two', 'honey', 'Two'], three: ['Page three', 'mint', 'Three'],
  film: ['Practice film', 'blue'], letter: ['Practice letter', 'mint'], boat: ['Sailing boat', 'blue'], words: ['Practice text', 'honey'],
};
const COLOURS = { red: ['#ff9688', '#f7605e', '#3c141d'], honey: ['#ffdc80', '#ffb744', '#42250d'], mint: ['#9ce3c3', '#4fbf98', '#102521'], blue: ['#93c6ff', '#5596f7', '#131c33'] };
/** The pages of each try; the first one is shown. None: it needs no page. */
const NEEDS = { flick: ['page'], scroll: ['one', 'two', 'three'], phone: ['page'], video: ['film'], plus: ['page'], files: [], hide: ['letter'], tags: ['boat'], folders: [], answers: [], text: ['words'], keep: ['boat'], paste: [], rest: ['page'] };
/** Those that need a folder to put something in. */
const INTO = ['text', 'keep', 'paste'];

function html(name) {
  const [title, tint, word] = PAGES[name], [o, m, ink] = COLOURS[tint];
  const body = name === 'words' ? '<p class="t">The first train leaves at ten past six.</p><p>Try things here. All of it is removed afterwards.</p>' : name === 'film' ? '<video src="/film.webm" autoplay loop muted playsinline></video>' : name === 'boat' ? '<img class="pic" src="/boat.jpg" alt="A sailing boat on the sea">' : name === 'letter' ? '<div class="let"><div><h2>Your parcel</h2><p>It is for <span>Sara Ahmed</span>, on Monday<br>12 Palm Street, Riyadh<br>Order 4471 902</p></div><img src="/boat.jpg" alt="A sailing boat on the sea"></div>'
    : word ? `<h1 class="n">${word}</h1>` : `<img class="b" src="/${tint}.png" alt="" draggable="false"><h1>Practice page</h1><p>Try things here. All of it is removed afterwards.</p>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="only light"><link rel="icon" href="/red.png"><link rel="stylesheet" href="/page.css"></head><body style="--o:${o};--m:${m};--ink:${ink}"><svg class="sky" viewBox="0 0 1180 620" preserveAspectRatio="none" aria-hidden="true"><path d="M-40-60h1260v430c-120 120-300 60-470 96s-330 60-520-10C80 400-10 420-40 380z"/></svg><main>${body}</main></body></html>`;
}
function serve(q, r) {
  const { pathname } = new URL(q.url, 'http://x'), name = pathname.slice(1), type = TYPES[path.extname(name)];
  if (Object.hasOwn(PAGES, name)) { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(html(name)); }
  const file = name === 'onest.woff2' ? FONT : /^(red|honey|mint|blue)\.png$/.test(name) ? path.join(BIRDS, name) : /^(page\.css|film\.webm|boat\.jpg)$/.test(name) ? path.join(DIR, name) : '';
  if (!file) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', type); r.setHeader('cache-control', 'no-store'); r.end(fs.readFileSync(file)); // read whole, as it may lie inside the app's archive
}

class Practice {
  constructor(B, { clips, notes, folders, over, refit }) {
    Object.assign(this, { B, clips, notes, folders, over, refit });
    this.on = null; this.server = null;
    if (B.S.practising) this.wipe(); // it was closed in the middle of a try
  }

  port() { return new Promise((done) => { if (this.server) return done(this.server.address().port); const s = http.createServer(serve); s.on('error', () => done(0)); s.listen(0, '127.0.0.1', () => { this.server = s; s.unref(); done(s.address().port); }); }); }

  /** Gets the pages for `kind` on screen. False when that can't be. */
  async start(kind) {
    if (!Object.hasOwn(NEEDS, kind)) return false;
    if (this.on) this.end(true);
    const { B } = this, r = B.room(), W = B.window, on = this.on = { kind, room: r.id, page: B.page()?.id, shows: B.shows, dock: B.S.dock.d };
    let names = NEEDS[kind];
    if (kind === 'folders') { // two saved sites of ours to make one with
      const port = !r.secret && await this.port();
      if (!port || this.on !== on) return false;
      B.S.practising = B.S.folders.map((f) => f.id); // what is made from now on goes again
      B.settle(r.id, [['one', 'One'], ['two', 'Two']].map(([n, name]) => ({ url: `http://${HOST}:${port}/${n}`, name })).concat(B.mixed(r.id)));
      B.changed();
      return true;
    }
    if (kind === 'scroll' && B.pagesIn(r).length + r.behind.length > 1) { if (!B.shows) B.present(); names = []; } // the person's own pages are better
    if (INTO.includes(kind)) {
      if (r.secret) return false; // nothing is kept from there
      B.S.practising = B.S.folders.map((f) => f.id);
      if (!await this.folders().make({ name: 'Practice', c: 'green', e: '🐦', in: r.id })) return false; // there are as many as there can be
    }
    if (!names.length) return this.on === on;
    const port = await this.port();
    if (!port || this.on !== on) return false;
    B.S.practising ||= true;
    const [first] = names.map((n, i) => { const p = B.open(`http://${HOST}:${port}/${n}`, { quiet: i > 0, title: PAGES[n][0] }); if (p) delete p.by; return p; });
    on.id = first?.id;
    if (!first) return false;
    /* the bar can only draw on the screen it is on */
    const win = B.window.win, d = win && screen.getDisplayMatching(win.getBounds());
    if (d && d.id !== B.display().id) { B.S.dock.d = d.id; this.refit(); }
    for (let i = 0; i < 100 && B.live.get(first.id)?.loading !== false && this.on === on; i++) await new Promise((q) => setTimeout(q, 50));
    return this.on === on;
  }

  /** How it stands, for the hints: where the page is, its name in the strip and the plus, in the bar's own places; and what the bar can't see by itself. */
  async sees() {
    const { B, on } = this;
    if (!on) return null;
    const p = on.id ? B.find(on.id)?.p : B.page(), W = B.window, win = W.win, o = this.over.getBounds(), out = { film: !!B.film.on?.small, phone: B.S.phones.some((x) => isPractice(x.url)), naming: !!W.naming, shows: B.shows, gone: !!on.id && !p, got: INTO.includes(on.kind) && this.notes.data.cards.some((x) => isPractice(x.url)) };
    out.above = [B.film.on?.small, ...B.S.phones.filter((x) => isPractice(x.url)).map((x) => B.phones.get(x.id))].filter((x) => x?.box).map(({ box: b }) => ({ x: b.x - o.x, y: b.y - o.y, w: b.width, h: b.height })); // they lie over the bar
    if (!p || p.phone || !win || !B.onScreen(p.id)) return out;
    const c = win.getContentBounds(), dx = c.x - o.x, dy = c.y - o.y, r = W.rects().find((x) => x.id === p.id);
    out.page = r && { x: dx + r.x, y: dy + r.y, w: r.width, h: r.height };
    const l = await win.webContents.executeJavaScript(`[...document.querySelectorAll('[data-id="${+p.id}"][role=tab],#strip .plus,#strip [aria-label^="Search or open"],.small[aria-label="Minimise"]')].map((e)=>{const r=e.getBoundingClientRect();return [e.getAttribute('role')==='tab'?'name':e.matches('.small')?'mini':'plus',r.x,r.y,r.width,r.height]})`).catch(() => []);
    for (const [k, x, y, w, h] of l) if (w && !out[k]) out[k] = { x: dx + x, y: dy + y, w, h };
    return out;
  }

  /** It is over: what was there before comes back. `next` when another try follows at once. */
  end(next = false) {
    const { B, on } = this;
    this.on = null;
    if (!on) return;
    if (B.film.on?.small && isPractice(B.find(B.film.on.id)?.p.url)) B.film.close();
    this.wipe();
    if (B.S.dock.d !== on.dock) { B.S.dock.d = on.dock; this.refit(); }
    if (this.server) { this.server.closeAllConnections?.(); this.server.close(); this.server = null; }
    if (next || B.room().id !== on.room) return;
    const was = on.page && B.find(on.page);
    if (was && !was.p.phone && on.shows) { if (B.page()?.id !== on.page || !B.shows) B.show(on.page); } else if (B.shows && !on.shows) B.sink();
  }

  /** Nothing of the practice pages stays. */
  wipe() {
    const { B } = this, { S } = B, ours = (x) => isPractice(x?.url);
    for (const p of [...S.phones.filter(ours), ...S.rooms.flatMap((r) => r.pages.filter(ours))]) B.close(p.id);
    for (const r of S.rooms) { r.closed = r.closed.filter((x) => !ours(x)); r.sites = r.sites.filter((x) => !ours(x)); }
    S.pins = S.pins.filter((x) => !ours(x));
    void this.notes.data; this.notes.empty(ours);
    const { cols, cards } = this.notes.data, was = Array.isArray(S.practising) && S.practising;
    for (const f of [...S.folders]) {
      const k = cols.findIndex((c) => c.id === f.id);
      f.sites = f.sites.filter((x) => !ours(x));
      if (was && !was.includes(f.id) && !f.sites.length && !f.files.length && !cards.some((c) => cols[k]?.ids.includes(c.id))) { S.folders = S.folders.filter((x) => x !== f); if (k >= 0) cols.splice(k, 1); this.notes.store.save(); } // made while trying, with nothing of theirs in it
    }
    for (const c of S.clips.filter(ours)) this.clips.drop(c.id);
    for (const k of Object.keys(S.hosts)) if (k.startsWith(HOST)) { B.icons.drop(S.hosts[k]); delete S.hosts[k]; }
    delete S.practising;
    B.changed();
  }

  get does() {
    return { practice: (kind) => this.start(String(kind)), practiceSees: () => this.sees(), practiceEnd: () => this.end() };
  }
}

module.exports = { Practice };
