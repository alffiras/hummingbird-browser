'use strict';
/* The settings, notes and what is new are drawn in the bar's own process. It keeps some 20 MB of theirs after they close, in
   pieces too scattered to give back. So once nothing is open and the bar is at rest, its process is ended and a new one draws
   the bar, in the same place and shape. For the moment in between, a picture of the bar lies where it was.
   The graphics process is ended the same way. Nothing the browser draws outlives that, so there Windows holds the picture.
   Both also happen under the settings while those stand open and nobody touches them: whoever looks at the Memory page after
   closing everything would otherwise keep the memory from coming back by looking. The picture is of all of it then, and the
   new process has them open at the same place. */
const { ImageView, app, nativeImage, screen } = require('electron');
const { lay } = require('./cover');
const { shoot } = require('./shot');

const LATE = 5000; // ms for the bar to be there again; the picture never stays longer

/** What `f` hands to its argument, or nothing after `ms`. */
const soon = (ms, f) => new Promise((done) => { const t = setTimeout(done, ms); f((v) => { clearTimeout(t); done(v); }); });

class Anew {
  /** `send` tells the bar something, `load` loads its page, `cover` lays a picture on the screen (cover.js). */
  constructor(over, { send, load, cover = process.platform === 'win32' && lay }) { Object.assign(this, { over, send, load, cover, as: null, asked: null, drawn: null }); }

  /** Whether the bar is at rest, and how it stands: `{ mini, home, met, x, y, w, h }`, or nothing. With `desk` the settings are open in it, at that place. */
  rests() { return soon(1000, (done) => { this.asked = done; this.send('resting'); }); }
  resting(how) { this.asked?.(how); }

  /** The bar is on screen again. */
  back() { this.drawn?.(); }

  /** The bar at rest and its picture: `{ how, box, shot }`, or nothing. */
  async look() {
    const { over } = this, how = await this.rests();
    if (!how) return null;
    const box = { x: Math.max(0, Math.floor(how.x)), y: Math.max(0, Math.floor(how.y)), width: Math.ceil(how.w), height: Math.ceil(how.h) }, shot = await shoot(over.webContents, box).catch(() => null);
    return shot && !shot.isEmpty() && !over.isDestroyed() ? { how, box, shot } : null; // always at one pixel for one (shot.js)
  }

  /** The bar's page is out of sight or back, once that was drawn. */
  veil(on, ms) { return soon(ms, (done) => this.over.webContents.executeJavaScript(`new Promise((r) => { document.body.style.opacity = ${on ? 0 : "''"}; requestAnimationFrame(() => requestAnimationFrame(r)); })`).then(done, done)); }

  /** A new graphics process: `end` ends the old one. Resolves to whether it did. On Windows, where that takes a while, it only does with a picture to hold the place. */
  async graphics(still, end) {
    const { over } = this, seen = !this.as && await this.look();
    if (!seen || !still()) return false;
    if (!this.cover) { end(); return true; }
    if (!this.cover(over, seen.box, seen.shot)) return false;
    try {
      await this.veil(true, 100);
      await soon(LATE, (done) => { app.once('child-process-gone', done); end(); });
      await this.veil(true, LATE); // drawn by the new one, and nothing is drawn before it is there
      over.webContents.executeJavaScript("dispatchEvent(new Event('fresh'))").catch(() => {}); // what was painted by hand went with the old one
      await this.veil(false, 1000);
      await soon(50, () => {}); // until it is on the screen
      return true;
    } finally { this.cover(); if (!over.isDestroyed()) this.veil(false, 100); }
  }

  /** Resolves to whether there is a new process. `still` says, right before the end of the old one, whether that is fine. */
  async run(still) {
    const { over } = this, wc = over.webContents;
    if (this.as) return false;
    const seen = await this.look();
    if (!seen || !still()) return false;
    if (seen.how.desk && seen.how.desk.tab !== 'memory') return false; // on the others something may be half done
    const { how, box, shot } = seen, cover = new ImageView(), k = screen.getDisplayMatching(over.getBounds()).scaleFactor;
    cover.setImage(nativeImage.createFromBuffer(shot.toPNG(), { scaleFactor: k }));
    cover.setBounds(box);
    this.as = { mini: how.mini, home: how.home, met: how.met, desk: how.desk, solid: how.solid };
    over.contentView.addChildView(cover);
    try {
      await this.veil(true, 100); // glass over the same glass would look darker
      const there = await soon(LATE, (done) => { this.drawn = () => done(true); wc.once('render-process-gone', this.load); process.kill(wc.getOSProcessId()); });
      if (!there && !over.isDestroyed()) this.load(); // once more, without a picture over it
      if (!over.isDestroyed() && over.isFocused()) over.webContents.focus(); // the keys go to the new one
      return true;
    } finally {
      this.drawn = this.as = null;
      if (!over.isDestroyed()) over.contentView.removeChildView(cover);
    }
  }
}

module.exports = { Anew };
