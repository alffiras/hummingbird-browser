'use strict';
/* The film of a page in a small window above everything. The window is the engine's own (picture in picture): it can be dragged, resized, paused and
   closed, and has a button that leads back to the page. */

/* Runs in every frame of a page: the largest film there, one that plays before one that doesn't. */
const seek = () => {
  const all = [], into = (root) => { all.push(...root.querySelectorAll('video')); if (!all.length) for (const e of root.querySelectorAll('*')) if (e.shadowRoot) into(e.shadowRoot); };
  into(document);
  let best = null, most = 0;
  for (const v of all) { const r = v.getBoundingClientRect(), size = r.width * r.height * (v.paused ? 1 : 100); if (v.readyState && v.videoWidth && r.width >= 200 && r.height >= 110 && size > most) { best = v; most = size; } }
  return best && { best, most };
};
const there = `(() => { const f = (${seek})(); return document.pictureInPictureElement ? -1 : f ? f.most : 0; })()`;
/* Answers once the film is small, with the promise of how it ends kept for `ends`. */
const shrink = `(async () => { const f = (${seek})(); if (!f) return false; const v = f.best; v.disablePictureInPicture = false; await v.requestPictureInPicture(); return true; })()`;
/* The cross stops the film, which is told right after the window is gone. The button back to the page leaves it playing. */
const ends = `new Promise((done) => { const v = document.pictureInPictureElement; if (!v) return done(false); v.addEventListener('leavepictureinpicture', () => setTimeout(() => done(!v.paused), 120), { once: true }); })`;
const back = `document.pictureInPictureElement ? document.exitPictureInPicture().then(() => true) : false`;

const late = (p, ms, or) => Promise.race([p, new Promise((r) => setTimeout(r, ms, or))]);

class Film {
  constructor(B) { this.B = B; this.on = null; /* the page whose film is small: { id } */ B.on('page-gone', (id) => { if (this.on?.id === id) this.on = null; }); }

  frames(id) { const run = this.B.live.get(id); return run && !run.err && !run.wc.isDestroyed() ? run.wc.mainFrame.framesInSubtree : []; }
  ask(f, code) { return f.executeJavaScript(code, true).catch(() => 0); }

  /** 'film' when there is one to be seen in page `id`, 'small' while it is in the small window. A page that is too busy to answer has none. */
  async of(id) {
    const l = await late(Promise.all(this.frames(id).map((f) => this.ask(f, there))), 200, []);
    return l.includes(-1) ? 'small' : l.some((x) => x > 0) ? 'film' : '';
  }

  /** The film goes into the small window, or back into its page. */
  async turn(id) {
    const L = this.frames(id), sizes = await late(Promise.all(L.map((f) => this.ask(f, there))), 1000, []), small = sizes.indexOf(-1);
    if (small >= 0) { this.on = null; await this.ask(L[small], back); this.B.show(id); return true; }
    const f = L[sizes.indexOf(Math.max(0, ...sizes))];
    if (!f || !sizes.some((x) => x > 0)) return false;
    const on = this.on = { id }; // before the one that is small now has to go
    if (!(await this.ask(f, shrink))) { if (this.on === on) this.on = null; return false; }
    this.ask(f, ends).then((plays) => { if (this.on !== on) return; this.on = null; if (plays) { this.B.show(id); this.B.window.reveal(); } });
    return true;
  }
}

module.exports = { Film };
