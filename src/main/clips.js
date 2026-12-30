'use strict';
const fs = require('fs');
const path = require('path');
const { app, nativeImage } = require('electron');
const { isPractice } = require('./address');
const { freeName } = require('./rules');
const { Paste } = require('./paste');
const { pieces } = require('./pieces');
const { shoot } = require('./shot');
const { Spot } = require('./spot');

const WORLD = 1207; // apart from the page's own scripts, like the reading view
const STAY = [1, 5, 24]; // hours

/** Clips: pictures taken from pages. A new one can be pasted at once, and leaves when it has been; one that is never pasted
    leaves after the hours chosen in Clips.
    In S.clips each has: id, at (when it was taken, or last put on the clipboard; a clip from before clips had a time has none, and stays until
    hours are chosen, because nobody was told that it would leave), url, title, y (how far down the page), box
    (its place in the page, with the page's width W), words (the text in it, without what was blurred) and thumb.
    In the clips folder: <id>.png as it was taken, <id>-done.png with what was drawn on it, <id>.json with the pieces and marks;
    in out/ the copies that were dragged into other programs, which may still read them a while after. */
class Clips {
  constructor(B) {
    this.B = B;
    this.dir = path.join(app.getPath('userData'), 'clips');
    fs.mkdirSync(this.dir, { recursive: true });
    this.open = ''; // the one in the editor; it stays, whatever happens
    this.paste = new Paste(this.dir, (id) => { if (id !== this.open) this.drop(id, true); });
    this.spot = new Spot((id) => this.file(id)); // finds what is inside its pictures, for the blur
    const { S } = B;
    if (!STAY.includes(S.clipStay)) S.clipStay = 24;
    this.tidy();
    setInterval(() => this.tidy(), 30000).unref();
    app.on('will-quit', () => { this.paste.end(); this.spot.end(); });
  }

  get(id) { return this.B.S.clips.find((c) => c.id === id); }
  file(id, more = '.png') { return path.join(this.dir, `${String(id).replace(/\D/g, '')}${more}`); }
  /** The picture as it is now, with what was drawn on it. */
  now(id) { const f = this.file(id, '-done.png'); return fs.existsSync(f) ? f : this.file(id); }

  /** `rect` is in the page's own view. */
  async take(id, rect) {
    const { B } = this, run = B.live.get(id), at = B.find(id);
    if (!run || !at || run.err) return null;
    const zoom = run.wc.getZoomFactor(), r = round(rect), box = { x: r.x / zoom, y: r.y / zoom, w: r.width / zoom, h: r.height / zoom };
    const [img, found] = await Promise.all([
      shot(run, r).catch(() => null),
      Promise.race([run.wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: `(${pieces})(${JSON.stringify(box)})` }]).catch(() => null), new Promise((done) => setTimeout(done, 1500, null))]),
    ]);
    if (!img || img.isEmpty()) return null;
    const { words = [], pics = [], boxes = [], frames = [], x = 0, y = 0, W = 0 } = found || {}, name = `${Date.now()}`;
    if (at.r.secret) for (const w of words) w.t = ''; // the private room keeps no text, and below neither the page nor its name
    fs.writeFileSync(this.file(name), img.toPNG());
    fs.writeFileSync(this.file(name, '.json'), JSON.stringify({ w: box.w, h: box.h, words, pics, boxes, frames, marks: [] }));
    const c = { id: name, at: Date.now(), url: at.r.secret ? '' : at.p.url, title: at.r.secret ? at.r.name : at.p.title, y: Math.max(0, Math.round(y + box.y - 80)), box: { x: Math.round(x + box.x), y: Math.round(y + box.y), w: Math.round(box.w), h: Math.round(box.h), W }, words: said(words), thumb: jpeg(img, 320) };
    B.S.clips.push(c);
    while (B.S.clips.length > 200) this.drop(B.S.clips[0].id);
    B.changed();
    const ready = !isPractice(at.p.url) && await this.paste.put(name, this.file(name)); // while someone tries it out, what they copied before stays
    return { id: name, thumb: c.thumb, ready };
  }

  async takePicture(src, id) { // a picture on a page, from its right-click menu
    const p = id ? this.B.find(id)?.p : this.B.page(), run = this.B.live.get(p?.id);
    if (!run) return null;
    const box = await run.wc.executeJavaScript(`(()=>{const i=[...document.images].find((i)=>i.currentSrc===${JSON.stringify(src)}&&i.getBoundingClientRect().bottom>0);if(!i)return null;const r=i.getBoundingClientRect(),z=${run.wc.getZoomFactor()};const x=Math.max(0,r.left),y=Math.max(0,r.top);return{x:x*z,y:y*z,width:(Math.min(innerWidth,r.right)-x)*z,height:(Math.min(innerHeight,r.bottom)-y)*z}})()`).catch(() => null);
    return box && box.width > 4 && box.height > 4 ? { ...await this.take(p.id, box), box } : null;
  }

  /** Back to the page a clip was taken from. */
  visit(id, scroll) {
    const c = this.get(id), { B } = this;
    if (!c) return;
    if (!c.url) return void B.emit('say', 'The private room doesn’t remember where that was'); // and it must not open, and be remembered, in another room
    const open = B.room().pages.find((p) => p.url === c.url);
    if (open && B.live.has(open.id)) { B.show(open.id); scroll(open.id, c.y); return; }
    const p = open || B.add(c.url, B.room(), { title: c.title });
    p.jump = c.y;
    B.show(p.id);
  }

  /** On the clipboard again. It counts as new, so it doesn't run out while it waits to be pasted. */
  async copy(id) {
    const c = this.get(id);
    if (!c) return false;
    if (c.at) c.at = Date.now();
    this.B.changed();
    return this.paste.put(id, this.now(id));
  }

  save(id) { const dir = this.B.folderFor(this.B.room()); fs.mkdirSync(dir, { recursive: true }); const to = freeName(dir, 'Clip.png'); fs.copyFileSync(this.now(id), to); return to; }

  /** The picture is dragged out of the bar, as a file any program takes. Where one took it, it counts as pasted. */
  async pull(id, wc) {
    const c = this.get(id);
    if (!c) return;
    const t = new Date(+id || c.at), two = (n) => String(n).padStart(2, '0'), dir = path.join(this.dir, 'out', `${id}-${c.rev || 0}`), file = path.join(dir, `Clip ${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())} ${two(t.getHours())}.${two(t.getMinutes())}.${two(t.getSeconds())}.png`);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(this.now(id), file);
    const img = nativeImage.createFromPath(file), { width: w, height: h } = img.getSize(), k = Math.min(1, 170 / w, 130 / h), taken = this.paste.taken();
    wc.startDrag({ file, icon: img.resize({ width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)), quality: 'best' }) }); // comes back when the button is let go
    if (!await Promise.race([taken, new Promise((r) => setTimeout(r, 1500))]) || !this.get(id)) return; // the bar draws nothing meanwhile, so it never waits long for the answer
    await new Promise((r) => setTimeout(r, 200)); await this.reading?.catch(() => {}); // a folder in the bar took it: it has to be read first (folders.js)
    this.paste.leave(id);
    this.drop(id, true);
  }

  drop(id, pasted) {
    const { S } = this.B;
    if (!pasted) this.paste.leave(id);
    S.clips = S.clips.filter((c) => c.id !== id);
    for (const more of ['.png', '-done.png', '.json']) fs.rm(this.file(id, more), { force: true }, () => {});
    this.B.emit('clip-gone', id, !!pasted);
    this.B.changed();
  }

  /** What was never pasted leaves when its time is up. */
  tidy() {
    const { S } = this.B, end = Date.now() - S.clipStay * 36e5, out = path.join(this.dir, 'out');
    for (const c of [...S.clips]) if (c.at <= end && c.id !== this.open) this.drop(c.id);
    try { for (const f of fs.readdirSync(out)) if (fs.statSync(path.join(out, f)).mtimeMs < Date.now() - 36e5 && !S.clips.some((c) => f.startsWith(c.id))) fs.rmSync(path.join(out, f), { recursive: true, force: true }); } catch {}
  }
  stay(hours) { if (!STAY.includes(hours)) return; this.B.S.clipStay = hours; for (const c of this.B.S.clips) c.at ??= Date.now(); this.tidy(); this.B.changed(); }

  /* the editor */
  async edit(id) {
    if (!this.get(id)) return null;
    this.open = id;
    let more = {};
    try { more = JSON.parse(await fs.promises.readFile(this.file(id, '.json'), 'utf8')); } catch {} // a clip from before there was an editor
    try { return { id, src: `data:image/png;base64,${(await fs.promises.readFile(this.file(id))).toString('base64')}`, words: [], pics: [], boxes: [], frames: [], marks: [], ...more }; } catch { this.open = ''; return null; }
  }

  /** Closes the editor. `marks` is what was drawn, `png` the picture with it (nothing when there are no marks), `hidden` the words that were blurred, `copy` whether to put it on the clipboard even if nothing changed. */
  async done(id, marks, png, hidden, copy) {
    this.open = ''; this.spot.end();
    const c = this.get(id);
    if (!c) return null;
    let ready = true;
    if (marks) {
      let more = {};
      try { more = JSON.parse(await fs.promises.readFile(this.file(id, '.json'), 'utf8')); } catch {}
      const done = this.file(id, '-done.png'), data = /^data:image\/png;base64,/.test(png) && Buffer.from(png.slice(22), 'base64'), gone = new Set(hidden);
      if (data) await fs.promises.writeFile(done, data); else await fs.promises.rm(done, { force: true });
      await fs.promises.writeFile(this.file(id, '.json'), JSON.stringify({ ...more, marks }));
      if (more.words) c.words = said(more.words.filter((w, i) => !gone.has(i)));
      c.thumb = jpeg(nativeImage.createFromPath(this.now(id)), 320);
      c.rev = (c.rev || 0) + 1;
    }
    if (marks || copy) ready = await this.copy(id);
    this.B.changed();
    return { id, thumb: c.thumb, ready };
  }
}

/** Exactly the pixels on the screen. On a screen at 125 % or 150 % a box can begin in the middle of a pixel, and then the whole picture comes out soft;
    so a little more is taken, from a place where pixels do begin, and cut to size. */
async function shot(run, r) {
  const all = run.view.getBounds(), x = r.x - r.x % 4, y = r.y - r.y % 4, end = (v, most) => Math.max(1, Math.min(Math.ceil(v / 4) * 4, most)), width = end(r.x + r.width, all.width) - x, height = end(r.y + r.height, all.height) - y;
  const img = await shoot(run.wc, { x, y, width, height }), s = img.getSize(), k = s.width / width, X = Math.round((r.x - x) * k), Y = Math.round((r.y - y) * k);
  return img.isEmpty() ? img : img.crop({ x: X, y: Y, width: Math.max(1, Math.min(s.width - X, Math.round(r.width * k))), height: Math.max(1, Math.min(s.height - Y, Math.round(r.height * k))) });
}
const said = (words) => words.map((w) => w.t).filter(Boolean).join(' ').slice(0, 20000);
const jpeg = (img, width) => `data:image/jpeg;base64,${img.resize({ width: Math.min(width, img.getSize().width) }).toJPEG(76).toString('base64')}`;
const round = (r) => ({ x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y)), width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) });

module.exports = { Clips };
