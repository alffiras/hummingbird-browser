'use strict';
/* A page opened behind the one on screen has never been drawn, so there is no picture of it for its preview. It is drawn once,
   underneath the page on screen where nobody sees it, one page at a time. What wants to play in it goes on waiting. */
const LEAST = 1000; // ms it has at least: sites put much of a page together only once it is drawn
const MOST = 10000; // then the picture is taken as it is
const EDGE = 16; // stays inside the round corners of the page that covers it

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const soon = (p) => Promise.race([p.catch(() => {}), wait(1500)]); // a page can be too busy to answer, or gone

class Peeks {
  constructor(B) {
    this.B = B;
    this.line = []; // page ids, the next one first
    this.asked = new Map(); // page id -> those waiting for its picture
    this.run = null; // the page being drawn now
    this.where = null; // the window it is drawn in; another may come to the front meanwhile
    B.on('changed', () => this.next());
    B.on('page-gone', (id) => { this.line = this.line.filter((x) => x !== id); this.tell(id); });
  }

  wanted(id) { const run = this.B.live.get(id); return !!run?.fresh && !run.drawn && !run.err && !this.B.onScreen(id); }

  /** Its turn comes as soon as a page is on screen to cover it. */
  want(id) { if (this.wanted(id) && !this.line.includes(id)) { this.line.push(id); this.next(); } }

  /** The picture of a page someone is pointing at. It goes before the others. */
  async see(id) {
    const run = this.B.live.get(id);
    if (run?.thumb) this.want(id);
    if (run?.thumb || !this.wanted(id) || (this.run !== run && !this.cover())) return run?.thumb || '';
    if (this.run !== run) this.line = [id, ...this.line.filter((x) => x !== id)];
    const seen = new Promise((r) => this.asked.set(id, [...(this.asked.get(id) || []), r]));
    this.next();
    await seen;
    return run.thumb;
  }

  tell(id) { const l = this.asked.get(id); this.asked.delete(id); l?.forEach((f) => f()); }

  /** Where a page can be drawn unseen: under the widest page on screen. */
  cover() {
    const { B } = this, W = B.window;
    if (!W.visible) return null;
    const r = W.rects().filter(({ id }) => { const run = B.live.get(id); return run && !run.err && run.view.getVisible() && W.win.contentView.children.includes(run.view); }).sort((a, b) => b.width - a.width)[0];
    return r && r.width > 300 && r.height > 300 ? { x: r.x + EDGE, y: r.y + EDGE, width: Math.min(1200, r.width - 2 * EDGE), height: Math.min(800, r.height - 2 * EDGE) } : null;
  }

  async next() {
    if (this.run || !this.line.length) return;
    const at = this.cover();
    if (!at) return;
    const id = this.line.shift(), run = this.B.live.get(id);
    if (!this.wanted(id)) { this.tell(id); return this.next(); }
    this.run = run;
    this.where = this.B.window;
    try { await this.draw(run, at); } catch {}
    const again = this.run !== run && this.wanted(id); // the pages on screen changed meanwhile
    this.stop();
    if (again) this.line.unshift(id); else this.tell(id);
    if (again) await wait(300);
    this.next();
  }

  async draw(run, at) {
    const { win } = this.where, { view, wc } = run, end = Date.now() + MOST, mine = () => this.run === run && !wc.isDestroyed();
    wc.setBackgroundThrottling(false); // or it isn't drawn at all, being covered
    this.B.film.free(view);
    win.contentView.addChildView(view, 0);
    view.setBounds(at);
    let from = Date.now(), done = false;
    const anew = () => { from = Date.now(); };
    wc.on('dom-ready', anew); // it went on to another address
    while (mine() && !done && Date.now() < end) {
      await wait(200);
      if (run.loading || Date.now() - from < LEAST || !(await soon(wc.executeJavaScript(`(${filmed})()`)))) continue;
      await soon(run.snap(() => (done = mine() && !run.err)));
    }
    if (!wc.isDestroyed()) wc.removeListener('dom-ready', anew);
    if (!mine()) return;
    if (done) run.drawn = true; else await soon(run.snap(() => mine() && !run.err)); // as far as it got; there is another picture when it has loaded
  }

  /** Takes the page from under the others again; also at once when those change, or it would lie over the new one. */
  stop() {
    const { run } = this, win = this.where?.win;
    this.run = this.where = null;
    if (run && !run.wc.isDestroyed()) run.wc.setBackgroundThrottling(true);
    if (run && win && !win.isDestroyed() && win.contentView.children.includes(run.view) && !this.B.onScreen(this.B.idOf(run.wc))) win.contentView.removeChildView(run.view);
  }
}

/** Runs inside the page: its films have their first picture. */
function filmed() { return ![...document.querySelectorAll('video')].some((v) => v.clientWidth > 200 && v.currentSrc && !v.error && v.readyState < 2); }

module.exports = { Peeks };
