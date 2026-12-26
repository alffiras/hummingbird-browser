'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { app, nativeImage } = require('electron');
const { Store } = require('./store');
const { isWeb, hostOf, siteName, shortName, tidy } = require('./address');
const { ARTICLE, colours } = require('./tools');
const { about, chosen, spot, fetched } = require('./about');

const WORLD = 1207; // apart from the page's own scripts, like the reading view
const WAIT = 30 * 864e5; // what was let go waits this long
const KINDS = ['shot', 'note', 'picture', 'quote', 'words', 'todo', 'colour', 'page', 'video', 'book', 'recipe', 'thing'];
const TYPES = { png: /^\x89PNG/, jpg: /^\xff\xd8\xff/, gif: /^GIF8/, webp: /^RIFF....WEBP/s, avif: /^....ftypavi[fs]/s, bmp: /^BM/, svg: /^\s*(<\?xml[^>]*>|<!--.*?-->|<!doctype[^>]*>|\s)*<svg[\s>]/is };

/** Notes: everything the person keeps, each on a card of its own. All of it stays on this PC.
    notes/notes.json has the cards, the collections and the text that is still being written. It is read when notes are used and
    leaves memory a while after. Next to it are the pictures: <id>.<type> as it came and <id>-s.jpg, a small one for the card.
    A card has: id, k (its kind), at (when it was kept), r (its room), t (name), x (text), by, tags, c (its colours), pin, gone (when it was let go), mine (what the
    person says about it); a picture has file, w and h; what came from a page has url and site, and to find the very place again
    y, box, hold (a few words in it, and how far they are from its corner) or src; words are those inside a shot. */
class Notes {
  constructor(B, { clips, draw }) {
    Object.assign(this, { B, clips, draw });
    this.dir = path.join(app.getPath('userData'), 'notes');
    this.store = null; this.inUse = false; this.last = 0;
    B.S.noted ||= {};
    if (Object.keys(B.S.notes || {}).length) this.moveOld();
    B.on('page-arrived', (id) => { const at = B.find(id), c = at?.p.spot; if (!c) return; delete at.p.spot; this.point(id, c); });
  }

  /* ---------- the file ---------- */
  get data() {
    if (!this.store) {
      fs.mkdirSync(this.dir, { recursive: true });
      this.store = new Store(path.join(this.dir, 'notes.json'), { v: 1, cards: [], cols: [], draft: '' });
      this.empty((c) => c.gone && Date.now() - c.gone > WAIT);
    }
    clearTimeout(this.rest);
    if (!this.inUse) this.rest = setTimeout(() => this.leave(), 60000);
    return this.store.data;
  }
  leave() { if (this.inUse || !this.store) return; clearTimeout(this.rest); this.store.flush(); this.store = null; }
  flush() { if (this.store) this.store.flush(); }
  save() {
    const n = {};
    for (const c of this.data.cards) if (c.site && !c.gone) n[c.site] = (n[c.site] || 0) + 1;
    this.store.save();
    if (JSON.stringify(n) !== JSON.stringify(this.B.S.noted)) { this.B.S.noted = n; this.B.changed(); }
  }
  get(id) { return this.data.cards.find((c) => c.id === id); }
  file(name) { return path.join(this.dir, path.basename(name)); }

  /** The one text each site had before there were cards becomes a note of that site. */
  moveOld() {
    const { S } = this.B;
    for (const [host, text] of Object.entries(S.notes)) if (String(text).trim()) this.put({ k: 'note', x: String(text), url: `https://${host}/`, r: '' });
    this.save(); this.store.flush();
    if (!fs.existsSync(this.store.file)) return; // the disk is full, so the old ones stay for now
    S.notes = {}; this.B.save();
  }

  /* ---------- cards ---------- */
  room() { const r = this.B.room(); return r.secret ? '' : r.id; }

  /** A new card, or the same one again: then it only comes to the front. */
  put(o, same) {
    const { cards } = this.data, old = same && cards.find((c) => c.k === o.k && same(c));
    if (old) { old.at = Date.now(); delete old.gone; this.save(); return { ...old, again: true }; }
    let at = Date.now();
    if (at <= this.last) at = this.last + 1; // two in the same moment
    this.last = at;
    const c = { id: `n${at.toString(36)}`, at, r: this.room(), tags: [], ...clean(o) };
    c.tags = [...new Set([...c.tags, ...this.tagsFor(c)])].slice(0, 6);
    cards.push(c);
    this.save();
    return c;
  }

  /** Tags come from the words the person already uses, so nothing has to leave the PC. */
  tagsFor(c) {
    const text = ` ${[c.t, c.x, c.by, c.words, ...(c.items || []).map((i) => i[0])].join(' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `, own = new Set(this.data.cards.flatMap((o) => (o.gone ? [] : o.tags)));
    return [...own].filter((t) => text.includes(` ${t} `) || text.includes(` ${t}s `)).slice(0, 4);
  }

  edit(id, o) {
    const c = this.get(id);
    if (!c) return;
    const n = clean({ ...c, ...o, k: c.k, file: c.file });
    for (const k of Object.keys(o)) if (k in n) c[k] = n[k]; else delete c[k];
    this.save();
  }

  cols(l) {
    this.data.cols = (Array.isArray(l) ? l : []).slice(0, 200).map((k) => ({ id: text(k.id, 40), t: text(k.t, 28), c: hex(k.c) || '#b9a4f5', F: (k.F || []).slice(0, 30).map((f) => ({ f: text(f.f, 10), v: text(f.v, 200), ...(f.not ? { not: 1 } : {}) })), ids: (k.ids || []).map(String), not: (k.not || []).map(String) }));
    this.save();
  }

  /** Cards that are gone for good, with their pictures. */
  empty(is) {
    const { data } = this.store, out = data.cards.filter(is);
    if (!out.length) return;
    data.cards = data.cards.filter((c) => !out.includes(c));
    for (const c of out) for (const f of [c.file, c.small]) if (f) fs.rm(this.file(f), { force: true }, () => {});
    this.store.save();
  }

  /* ---------- pictures ---------- */
  /** Keeps a picture's bytes and a small one of it. Undefined when it isn't a picture. */
  async picture(bytes) {
    const head = bytes.subarray(0, 1000).toString('latin1'), type = Object.keys(TYPES).find((k) => TYPES[k].test(head));
    if (!type || bytes.length > 40e6) return undefined;
    let img = nativeImage.createFromBuffer(bytes), size = img.getSize();
    if (img.isEmpty()) { // a kind only a page can read
      const d = await this.draw(`data:image/${{ jpg: 'jpeg', svg: 'svg+xml' }[type] || type};base64,${bytes.toString('base64')}`);
      if (!/^data:image\/jpeg;base64,/.test(d?.jpg)) return undefined;
      img = nativeImage.createFromDataURL(d.jpg); size = { width: d.w, height: d.h };
    }
    if (img.isEmpty() || size.width < 2 || size.height < 2) return undefined;
    const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, small = `${name}-s.jpg`;
    void this.data; // the folder is there
    await fs.promises.writeFile(this.file(`${name}.${type}`), bytes);
    await fs.promises.writeFile(this.file(small), (img.getSize().width > 600 ? img.resize({ width: 600, quality: 'best' }) : img).toJPEG(82));
    return { file: `${name}.${type}`, small, w: size.width, h: size.height, c: colours(img, 4) };
  }

  /** A clip, as it is now with what was drawn on it. The clip itself may go; this one stays. */
  async fromClip(id) {
    const c = this.clips.get(id);
    if (!c) return null;
    let more = {};
    try { more = JSON.parse(await fs.promises.readFile(this.clips.file(id, '.json'), 'utf8')); } catch {} // an older clip has none
    const pic = await this.picture(await fs.promises.readFile(this.clips.now(id)));
    if (!pic) return null;
    const was = this.data.cards.find((o) => o.clip === id);
    if (was) { // drawn on again after it was saved
      for (const f of [was.file, was.small]) fs.rm(this.file(f), { force: true }, () => {});
      Object.assign(was, pic, { words: c.words || '', hold: holdOf(more), at: Date.now() }); delete was.gone;
      this.save();
      return { ...was, again: true };
    }
    return this.put({ k: 'shot', ...pic, t: shortName(c.title, c.url), url: c.url, y: c.y, box: c.box, words: c.words, hold: holdOf(more), clip: id });
  }

  /** What a file or the clipboard brought. */
  async fromFile(from, name) {
    let bytes = null;
    try {
      if (/^data:/.test(from)) bytes = Buffer.from(from.slice(from.indexOf(',') + 1), 'base64');
      else if (path.isAbsolute(from) && (await fs.promises.stat(from)).size < 40e6) bytes = await fs.promises.readFile(from);
    } catch {}
    const pic = bytes && await this.picture(bytes);
    return pic ? this.put({ k: 'picture', ...pic, t: path.parse(text(name, 200) || (/^data:/.test(from) ? '' : from)).name.replace(/^image$/i, '') }) : null;
  }

  /* ---------- from a page ---------- */
  run(p, code) { return p.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]).catch(() => null); }
  /** The bytes behind an address, asked for the way the page itself would. */
  async bytes(run, src, from) {
    try {
      if (/^data:/.test(src)) { const [, b64, body] = /^data:[^,]*?(;base64)?,(.*)$/s.exec(src); return Buffer.from(b64 ? body : decodeURIComponent(body), b64 ? 'base64' : 'utf8'); }
      if (/^blob:/.test(src)) return Buffer.from(await this.run(run.wc, `(${fetched})(${JSON.stringify(src)})`), 'base64');
      if (!isWeb(src)) return null;
      const r = await run.wc.session.fetch(src, { headers: { Referer: new URL(from).origin + '/' }, signal: AbortSignal.timeout(12000) });
      return r.ok && !(+r.headers.get('content-length') > 40e6) ? Buffer.from(await r.arrayBuffer()) : null;
    } catch { return null; }
  }

  /** A picture dragged out of page `id`. */
  async fromPicture(id, src) {
    const at = this.B.find(id), run = this.B.live.get(id);
    if (!at || !run) return null;
    const { url, title } = at.p, [place, bytes] = await Promise.all([this.run(run.wc, `(${chosen})(${JSON.stringify(src)})`), this.bytes(run, src, url)]);
    let pic = bytes && await this.picture(bytes);
    if (!pic && place?.see) { const z = run.wc.getZoomFactor(), [x, y, width, height] = place.see.map((v) => Math.round(v * z)), img = await run.wc.capturePage({ x, y, width, height }).catch(() => null); if (img && !img.isEmpty()) pic = await this.picture(img.toPNG()); } // as it can be seen
    const web = isWeb(src) ? src : '';
    return pic ? this.put({ k: 'picture', ...pic, t: place?.alt || shortName(title, url), url, src: web, y: place?.y, box: place?.box }, web && ((c) => c.src === web)) : null;
  }

  /** The words that are selected in the page on screen. */
  async fromWords(words) {
    const p = this.B.page(), run = this.B.live.get(p?.id), x = String(words).trim();
    if (!p || !x) return null;
    const place = run && await this.run(run.wc, `(${chosen})()`);
    return this.put({ k: 'words', x, t: shortName(p.title, p.url), url: p.url, y: place?.y, box: place?.box, hold: { t: x.slice(0, 400), dx: 0, dy: 0 } }, (c) => c.url === p.url && c.x === x);
  }

  /** A whole page: what it is, its picture, and its text to read and to search. */
  async fromPage(id) {
    const at = this.B.find(id), run = this.B.live.get(id);
    if (!at) return null;
    const { url, title } = at.p, secret = at.r.secret, a = (run && !run.err && await this.run(run.wc, `${ARTICLE};(${about})(${!secret})`)) || {}, bytes = a.image && await this.bytes(run, a.image, url), pic = (bytes && await this.picture(bytes)) || {};
    return this.put({ k: a.kind || 'page', ...pic, t: shortName(a.title || title, url) || siteName(url), url, x: a.text, by: a.by, min: a.min, price: a.price, tags: a.tags }, (c) => tidy(c.url) === tidy(url));
  }

  /** The colours of the page on screen. */
  fromColours(cols) { const p = this.B.page(); return this.put({ k: 'colour', cols, t: p ? `Colours of ${siteName(p.url)}` : '', url: p?.url }); }

  /** Back to the page a card came from, at the very place, which lights up for a moment. */
  visit(id) {
    const c = this.get(id), { B } = this;
    if (!isWeb(c?.url)) return;
    const place = c.box || c.hold || c.src ? { y: c.y, box: c.box, hold: c.hold, src: c.src } : null;
    const r = B.room(), p = r.pages.find((q) => tidy(q.url) === tidy(c.url)), on = p && B.live.has(p.id) && !B.live.get(p.id).err;
    if (on) { B.show(p.id); if (place) this.point(p.id, place); return; }
    const q = p || B.add(c.url, r, { title: c.t });
    if (place) q.spot = place;
    B.show(q.id);
  }
  point(id, c) { const run = this.B.live.get(id); if (run) this.run(run.wc, `(${spot})(${JSON.stringify(c)})`); }

  /* ---------- what the bar may ask for ---------- */
  get does() {
    const list = (ids) => (Array.isArray(ids) ? ids : []).map((id) => this.get(id)).filter(Boolean);
    return {
      notes: () => { this.inUse = true; const { cards, cols, draft } = this.data; const faces = {}; for (const c of cards) if (c.site) faces[c.site] ??= this.B.S.hosts[c.site] || ''; return { cards, cols, draft, faces, dir: `${pathToFileURL(this.dir).href}/` }; },
      noteDir: () => { fs.mkdirSync(this.dir, { recursive: true }); return `${pathToFileURL(this.dir).href}/`; },
      notesShut: () => { this.inUse = false; this.leave(); this.B.naps.clear(); },
      noteDraft: (t) => { this.data.draft = text(t, 50000); this.store.save(); },
      noteKeep: (o) => this.put({ ...o, file: undefined, small: undefined }), noteEdit: (id, o) => this.edit(id, o), noteCols: (l) => this.cols(l),
      noteGo: (ids) => { for (const c of list(ids)) c.gone = Date.now(); this.save(); }, noteBack: (ids) => { for (const c of list(ids)) delete c.gone; this.save(); },
      noteEmpty: () => { void this.data; this.empty((c) => c.gone); },
      noteClip: (id) => this.fromClip(String(id)), noteFile: (from, name) => this.fromFile(String(from), name), notePicture: (id, src) => this.fromPicture(id, String(src)), noteWords: (t) => this.fromWords(t), notePage: (id) => this.fromPage(id), noteColours: (l) => this.fromColours(l),
      noteVisit: (id) => this.visit(id),
      noteCopy: (id) => { const c = this.get(id); return c?.file ? this.clips.paste.put(`note-${c.id}`, this.file(c.file)) : false; },
    };
  }
}

const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const hex = (v) => (/^#[\da-f]{6}$/i.test(v) ? v.toLowerCase() : '');
/** Only what a card may have, and no more of it than fits. */
function clean(o) {
  const out = { k: KINDS.includes(o.k) ? o.k : 'note' }, url = isWeb(o.url) ? String(o.url).slice(0, 4000) : '';
  for (const [k, n] of [['t', 200], ['x', 50000], ['by', 200], ['mine', 5000], ['words', 20000], ['min', 24], ['price', 24], ['file', 60], ['small', 60], ['src', 4000], ['clip', 20], ['r', 40]]) if (typeof o[k] === 'string' && (o[k] || k === 'r')) out[k] = o[k].replace(/\0/g, '').slice(0, n);
  for (const k of ['t', 'by', 'min', 'price']) if (out[k]) out[k] = out[k].replace(/\s+/g, ' ').trim();
  for (const k of ['c', 'cols']) if (Array.isArray(o[k])) out[k] = o[k].map(hex).filter(Boolean).slice(0, 12);
  for (const k of ['w', 'h', 'y']) if (Number.isFinite(o[k])) out[k] = Math.round(o[k]);
  if (Array.isArray(o.tags)) out.tags = [...new Set(o.tags.map((t) => text(t, 28).replace(/\s+/g, ' ').trim().toLowerCase()).filter(Boolean))].slice(0, 20);
  if (Array.isArray(o.items)) out.items = o.items.slice(0, 500).map((i) => [text(i?.[0], 500), i?.[1] ? 1 : 0]).filter((i) => i[0]);
  if (o.pin) out.pin = 1;
  if (url) { out.url = url; out.site = hostOf(url); }
  if (o.box && ['x', 'y', 'w', 'h', 'W'].every((k) => Number.isFinite(o.box[k]))) out.box = Object.fromEntries(['x', 'y', 'w', 'h', 'W'].map((k) => [k, Math.round(o.box[k])]));
  if (text(o.hold?.t, 400)) out.hold = { t: text(o.hold.t, 400), dx: +o.hold.dx || 0, dy: +o.hold.dy || 0 };
  return out;
}

/** A few words in a clip that stand together and were not blurred: with them its place is found again when the page has moved. */
function holdOf({ words = [], marks = [] }) {
  const L = marks.filter((m) => m.t === 'blur').flatMap((m) => m.r), seen = ({ r: [x, y, w, h], t }) => t && !L.some((r) => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]);
  let best = null;
  for (let i = 0; i < words.length; i++) {
    const own = words[i].in?.[0], l = [];
    if (i && words[i - 1].in?.[0] === own) continue; // only from the start of a text
    for (let j = i; j < words.length && l.length < 8 && words[j].in?.[0] === own && seen(words[j]); j++) l.push(words[j]);
    const t = l.map((w) => w.t).join(' ');
    if (t.length >= 4 && (!best || t.length > best.t.length)) best = { t, dx: l[0].r[0], dy: l[0].r[1] };
    if (best?.t.length > 24) break;
  }
  return best;
}

module.exports = { Notes };
