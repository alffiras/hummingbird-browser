'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { app, nativeImage, net, session } = require('electron');
const { Store } = require('./store');
const { isWeb, isPractice, hostOf, siteName, shortName, tidy } = require('./address');
const unread = require('./unread');
const { ARTICLE, colours } = require('./tools');
const { about, beneath, told, chosen, spot, fetched } = require('./about');
const { Sight } = require('./sight');
const { form, open, Subject } = require('./tags');
const { glance } = require('./glance');
const { shoot } = require('./shot');
const { within, start } = require('./icons');

const WORLD = 1207; // apart from the page's own scripts, like the reading view
const WAIT = 30 * 864e5; // what was let go waits this long
const KINDS = ['shot', 'note', 'picture', 'quote', 'words', 'todo', 'colour', 'page', 'video', 'book', 'recipe', 'thing'];
const MOST = 8; // tags a card gets by itself
const LONGEST = 2e6; // letters in one note: a whole book, as nothing that was typed may be lost
const PAGES = ['page', 'video', 'book', 'recipe', 'thing'];
const WRITTEN = ['note', 'quote', 'words', 'todo'];
const EYE = 3, SAME = 2; // who gave a card its tags last: one from before gets new ones, and is looked at again unless the eye is still the same
const TYPES = { png: /^\x89PNG/, jpg: /^\xff\xd8\xff/, gif: /^GIF8/, webp: /^RIFF....WEBP/s, avif: /^....ftypavi[fs]/s, bmp: /^BM/, svg: /^(\xef\xbb\xbf)?\s*(<(\?xml|!--|!doctype\s+svg).*?)?<svg[\s>]/is };

/** Notes: everything the person keeps, each on a card of its own. All of it stays on this PC.
    notes/notes.json has the cards, the collections and the text that is still being written. It is read when notes are used and
    leaves memory a while after. Next to it are the pictures: <id>.<type> as it came and <id>-s.jpg, a small one for the card.
    A card has: id, k (its kind), at (when it was kept), r (its room), t (name), x (text), by, tags, c (its colours), pin, gone (when it was let go), mine (what the
    person says about it); a picture has file, w and h; what came from a page has url and site, and to find the very place again
    y, box, hold (a few words in it, and how far they are from its corner) or src; words are those inside a shot or a picture, from is the
    name of the page a picture was on. v is what is on its picture and q what its words are about, in numbers (sight.js), a the eye that looked at it.
    Of its tags, auto are those it got by itself, mark those the person gave, and no the ones they took off; was are the tags from an earlier eye. */
class Notes {
  constructor(B, { clips, draw, send = () => {} }) {
    Object.assign(this, { B, clips, draw, send });
    clips.paste.draw = async (file) => (await draw(`data:image/${{ svg: 'svg+xml' }[path.extname(file).slice(1)] || path.extname(file).slice(1)};base64,${(await fs.promises.readFile(file)).toString('base64')}`))?.jpg;
    this.sight = new Sight(); this.looks = new Map(); this.failed = new Set();
    this.dir = path.join(app.getPath('userData'), 'notes');
    this.store = null; this.inUse = false; this.last = 0; this.soon = false; this.reading = 0;
    B.S.noted ||= {};
    if (Object.keys(B.S.notes || {}).length) this.moveOld();
    this.hushed = ''; B.on('forget', () => { this.hushed = ''; }); // what is half-written in the private room: only in memory, and gone with it
    B.on('page-arrived', (id) => { const at = B.find(id), c = at?.p.spot; if (!c) return; delete at.p.spot; this.point(id, c); });
  }

  /* ---------- the file ---------- */
  get data() {
    if (!this.store) {
      fs.mkdirSync(this.dir, { recursive: true });
      const file = path.join(this.dir, 'notes.json'), last = `${file}.last`, none = { v: 1, cards: [], cols: [], draft: '' };
      this.store = new Store(file, none);
      if (this.store.damaged && fs.existsSync(last)) { this.store.data = { ...none, ...new Store(last, none).data }; this.store.save(); } // as they were when they were read last
      const { data } = this.store;
      data.cards = sound(data.cards); for (const c of data.cards) if (c.a !== EYE) { if (c.a !== SAME) delete c.v; delete c.a; } data.cols = (Array.isArray(data.cols) ? data.cols : []).filter((k) => k?.id).map((k) => ({ F: [], ids: [], not: [], ...k })); data.draft = text(data.draft, LONGEST);
      if (data.cards.length && !this.store.damaged) try { fs.copyFileSync(file, last); } catch {}
      this.empty((c) => c.gone && Date.now() - c.gone > WAIT);
      this.folders?.agree();
    }
    clearTimeout(this.rest);
    if (!this.inUse) this.rest = setTimeout(() => this.leave(), 60000);
    return this.store.data;
  }
  leave() { if (this.inUse || !this.store) return; if (this.held) { this.soon = true; return; } this.soon = false; clearTimeout(this.rest); if (!this.store.timer || this.store.flush()) { this.mark(); this.store = null; } else this.rest = setTimeout(() => this.leave(), 60000); /* the disk is full: they stay until they are on it */ }
  /** Something is being looked at or read, which needs the cards. When it is done and they were to go meanwhile, they go then, not a minute later. */
  get held() { return this.looks.size > 0 || this.busy || this.reading > 0; }
  free() { if (this.soon && !this.held) this.leave(); }
  flush() { if (this.store) { if (this.store.timer) this.store.flush(); this.mark(); } }
  /** How the file stood when the browser wrote or read it last. While it is still like that, the folders know all they need of the notes, and those are not read at the start: up to 25 MB for many. */
  get stamp() { try { const s = fs.statSync(this.file('notes.json')); return `${s.size} ${Math.round(s.mtimeMs)}`; } catch { return 'none'; } }
  get known() { return this.B.S.notesAt === this.stamp; }
  mark() { const { stamp } = this; if (this.B.S.notesAt !== stamp) { this.B.S.notesAt = stamp; this.B.save(); } }
  save() {
    const n = {};
    for (const c of this.data.cards) if (c.site && !c.gone) n[c.site] = (n[c.site] || 0) + 1;
    this.store.save();
    const other = this.folders?.count();
    if (JSON.stringify(n) !== JSON.stringify(this.B.S.noted)) { this.B.S.noted = n; this.B.changed(); } else if (other) this.B.changed();
  }
  shown(c) { return face(c); }
  get(id) { return this.data.cards.find((c) => c.id === id); }
  file(name) { return path.join(this.dir, path.basename(name)); }

  /** The one text each site had before there were cards becomes a note of that site. */
  moveOld() {
    const { S } = this.B;
    for (const [host, text] of Object.entries(S.notes)) if (String(text).trim()) { const url = `https://${host}/`; this.put({ k: 'note', x: String(text), url, r: '' }, (c) => c.url === url && c.x === String(text)); } // it can be there already, when the PC went off in the middle of this
    this.save(); this.store.flush();
    if (!fs.existsSync(this.store.file)) return; // the disk is full, so the old ones stay for now
    S.notes = {}; this.B.save();
  }

  /* ---------- cards ---------- */
  room() { const r = this.B.room(); return r.secret ? '' : r.id; }

  /** A new card, or the same one again: then it comes to the front, with what it didn't have yet. */
  put(o, same) {
    const page = PAGES.includes(o.k), { cards } = this.data, old = same && cards.find((c) => (c.k === o.k || (page && PAGES.includes(c.k))) && same(c));
    if (old) {
      if (page) this.more(old, clean(o));
      if (o.file && old.file !== o.file) for (const f of [o.file, o.small]) fs.rm(this.file(f), { force: true }, () => {}); // it has its picture already
      old.at = Date.now(); delete old.gone; this.save(); return { ...old, again: true };
    }
    let at = Date.now();
    if (at <= this.last) at = this.last + 1; // two in the same moment
    this.last = at;
    const c = { id: `n${at.toString(36)}`, at, r: this.room(), tags: [], ...clean(o) };
    if (c.tags.length) c.mark = [...c.tags];
    if (o.say) c.say = text(o.say, 400);
    this.tag(c, this.atOnce(c));
    cards.push(c);
    this.save();
    return c;
  }

  /** A page that was kept from a link and is now kept itself: it tells more, such as its text. */
  more(c, n) {
    if (!n.bare) delete c.far;
    if (n.k !== 'page') c.k = n.k;
    for (const k of ['by', 'min', 'price', 'is']) if (n[k]) c[k] = n[k];
    if ((n.x || '').length > (c.x || '').length) c.x = n.x;
    if (n.x) delete c.a;
    if (!c.small && n.small) { for (const k of ['file', 'small', 'w', 'h', 'c']) c[k] = n[k]; delete c.blind; }
  }

  /* ---------- tags by themselves ---------- */
  /** The person's own tags that stand in a card's words. */
  own(c) {
    /* on a page or a clip of a whole one much is written that it isn't about: the shop's towns, its menu, what else there is. There a tag has to be in its name, or come back. */
    const web = ['shot', ...PAGES].includes(c.k), asked = web && Subject.asked(c.url), few = !web || (c.words || '').split(/\s+/).length < 40;
    const s = asked ? form(asked) : form([c.t, c.from, c.by, c.is?.big, web ? '' : (c.x || '').slice(0, 50000), ...(c.items || []).map((i) => i[0]), few ? c.words : ''].join(' ')), more = web && !asked ? form(`${(c.x || '').slice(0, 50000)} ${few ? '' : c.words}`) : '', l = new Set(this.data.cards.flatMap((o) => (o.gone ? [] : o.mark || [])));
    return [...l].filter((t) => { const k = form(t); return s.includes(k) || (more.split(k).length > 3 && !this.sight.words.places.has(t)); }).slice(0, 4);
  }
  /** What a card gets the moment it is kept, before anything was looked at: names that mean one thing only. */
  atOnce(c) { try { return [...this.own(c), ...(c.k === 'colour' ? [] : this.sight.words.named(form(saidBy(c).head)).slice(0, 3))]; } catch { return this.own(c); } }
  /** More tags for a card, but none that was taken off it, and not "mirror" beside "car mirror" unless one is a kind of the other. */
  tag(c, l) {
    const { wider, above } = this.sight.words, kin = (a, b) => [wider, above].some((m) => this.sight.words.up(a, m).has(b));
    for (const t of l) {
      if (c.tags.length >= MOST || c.tags.includes(t) || c.no?.includes(t) || c.tags.some((o) => ` ${o} `.includes(` ${t} `) && !kin(o, t))) continue;
      c.tags = [...c.tags.filter((o) => !` ${t} `.includes(` ${o} `) || c.mark?.includes(o) || kin(t, o)), t]; c.auto = [...(c.auto || []).filter((o) => c.tags.includes(o)), t];
    }
  }
  /** Reads what a card says, puts it beside what is on its picture and gives it its tags anew. Those the person gave stay, and so do those a collection is made of. */
  async think(c) {
    const { sight } = this, page = PAGES.includes(c.k), { head, more } = saidBy(c), said = `${head}${head && more ? '. ' : ''}${more}`.slice(0, 420);
    if (c.k === 'colour') { c.a = EYE; return; }
    if (said) c.q = await sight.read(said); else delete c.q;
    const { words } = sight, used = new Set(this.data.cols.flatMap((k) => k.F.filter((f) => f.f === 'tag').map((f) => f.v)));
    const l = words.card({ page, shot: c.k === 'shot', written: WRITTEN.includes(c.k), head, more, title: c.t, body: c.x, words: c.words, say: c.say, url: c.url, price: c.price, kind: c.k, is: c.is, v: c.v && open(c.v), q: c.q && open(c.q) });
    const at = l.flatMap((t) => words.where(t)), { give, spare } = sight.taste(c, this.data.cards.filter((o) => !o.gone && (o.mark?.length || o.no?.length))), mine = this.own(c);
    const keep = c.tags.filter((t) => c.mark?.includes(t) || used.has(t) || (c.auto && !c.auto.includes(t)));
    if (!c.auto && c.tags.length > keep.length) c.was = c.tags;
    c.tags = keep; c.auto = []; c.a = EYE; delete c.say;
    this.tag(c, [...mine, ...give.filter((t) => { const w = words.where(t); return !w.length || !at.length || w.some((x) => at.includes(x)); }), ...l.filter((t) => !spare.has(t))]);
  }

  /** Looks at a card: what is on its picture, what its words are about, and the words in the picture. Null when there is nothing (more) to see. */
  look(id) {
    const c = this.get(id);
    if (!c) return null;
    if (!this.looks.has(id)) this.looks.set(id, this.seen(c).catch(() => {}).then(() => { this.looks.delete(id); const out = this.get(id) ? face(c) : null; this.free(); return out; }));
    return this.looks.get(id);
  }
  /** A link kept in the private room is only asked for from in there, or the site would hear of it with the cookies of the other rooms. */
  mayAsk(c) { return !!c.r || this.B.room().secret; }
  /** Fetches what a card doesn't have yet, and looks at its picture. */
  async view(c) {
    if (this.mayAsk(c) && (c.bare || (!c.small && !c.blind && PAGES.includes(c.k) && isWeb(c.url)))) await this.fill(c); // also one from before, when a page could come without its picture
    const file = c.small, img = file && !c.v && nativeImage.createFromPath(this.file(file));
    if (!img || img.isEmpty()) return;
    const v = await this.sight.see(img).catch(() => '');
    if (v && c.small === file) c.v = v; // else it was drawn on again meanwhile
  }
  async seen(c) {
    await this.view(c);
    if (c.a !== EYE) await this.think(c).catch(() => {});
    this.named(c);
    if (!wordless(c)) return;
    this.reading++;
    this.sight.letters([() => this.whole(c)]).then(([t]) => this.spelled(c, t)).then((is) => is && this.send('note-seen', [face(c)])).catch(() => {}).finally(() => { this.reading--; this.free(); });
  }
  /** The words in a picture are known now: they say what it is about too. */
  async spelled(c, t) {
    c = this.get(c.id); if (t.length < 3 || !c) return false;
    c.words = t;
    if ((t.match(/\p{L}{3,}/gu) || []).length > 2) await this.think(c).catch(() => {});
    this.named(c);
    return true;
  }
  /** A page always has a tag, if only the name of its site. */
  named(c) { if (!c.tags.length && PAGES.includes(c.k) && c.url) this.tag(c, [siteName(c.url).toLowerCase()]); this.save(); }
  /** The picture itself where it can be opened, else its small one. */
  whole(c) { const img = nativeImage.createFromPath(this.file(c.file)); return img.isEmpty() ? nativeImage.createFromPath(this.file(c.small)) : img; }

  /** Cards the eye has not seen yet, or an earlier one has, get their tags too, a few at a time while Notes is open. */
  async lookBack() {
    if (this.busy || !this.inUse) return;
    const far = (c) => !c.small && PAGES.includes(c.k) && isWeb(c.url), now = (c) => (c.a !== EYE || (far(c) && !c.blind)) && !c.gone && !this.failed.has(c.id) && c.k !== 'colour' && !this.looks.has(c.id) && (!far(c) || (this.mayAsk(c) && net.isOnline()));
    this.busy = true;
    try {
      for (;;) {
        const l = this.data.cards.filter(now).slice(-12);
        if (!l.length || !this.inUse) break;
        for (const c of l) { const was = c.small; await this.view(c).catch(() => {}); if (!was && c.small) this.send('note-seen', [face(c)]); } // first all pictures, then all texts: only one half of the model is open at a time
        for (const c of l) { if (this.get(c.id) && (c.v || c.a !== EYE)) await this.think(c).catch(() => {}); if (c.a !== EYE) this.failed.add(c.id); if (far(c)) c.blind = 1; this.named(c); }
        this.send('note-seen', l.map(face));
        const p = l.filter(wordless), t = await this.sight.letters(p.map((c) => () => this.whole(c))), got = [];
        for (const [i, c] of p.entries()) if (await this.spelled(c, t[i])) got.push(face(c));
        if (got.length) this.send('note-seen', got);
      }
    } finally { this.busy = false; if (!this.inUse) this.soon = true; this.free(); }
  }

  /** What each typed word means: the cards whose picture shows it, and the tags that are such a thing. */
  find(words) {
    const pictures = this.data.cards.filter((c) => c.v && !c.gone), out = {}, said = (w) => this.data.cards.some((c) => !c.gone && [c.x, c.by, c.words, c.mine, c.site, ...(c.items || []).map((i) => i[0])].some((t) => t && t.toLowerCase().includes(w)));
    for (const w of (Array.isArray(words) ? words : []).slice(0, 12).map((x) => text(x, 40).toLowerCase())) {
      try {
        let f = this.sight.find(w, pictures.filter((c) => !c.no?.includes(w)));
        const own = new Set(this.data.cards.flatMap((c) => `${c.t || ''} ${c.from || ''} ${c.tags.join(' ')}`.toLowerCase().split(/[^\p{L}\p{N}]+/u))), meant = f.ids.length || f.tags.length || [...own].some((o) => o.startsWith(w)) || said(w) ? '' : this.sight.meant(w, own);
        if (meant) { f = this.sight.find(meant, pictures); f.meant = meant; }
        out[w] = f;
      } catch { out[w] = { ids: [], tags: [] }; }
    }
    return out;
  }

  /** Changes a card, and gives back its tags when those were changed. `had`: the tags it had where they were changed. The card may have got others by itself meanwhile, which nobody took off: they stay. */
  edit(id, o, had) {
    const c = this.get(id);
    if (!c) return undefined;
    const n = clean({ ...c, ...o, k: c.k, file: c.file });
    if (o.tags && Array.isArray(had) && JSON.stringify(had) !== JSON.stringify(c.tags)) {
      const l = c.tags.filter((t) => n.tags.includes(t) || !had.includes(t));
      n.tags.forEach((t, i) => { if (!l.includes(t) && !had.includes(t)) l.splice(Math.min(i, l.length), 0, t); });
      n.tags = l;
    }
    if (o.tags) { // what was taken off stays off, what was written is the person's own
      const off = c.tags.filter((t) => !n.tags.includes(t)), on = n.tags.filter((t) => !c.tags.includes(t));
      c.no = [...new Set([...(c.no || []), ...off])].filter((t) => !n.tags.includes(t)); c.mark = [...new Set([...(c.mark || []), ...on])].filter((t) => n.tags.includes(t));
    }
    const other = ['t', 'x', 'items'].some((k) => k in o && JSON.stringify(n[k] ?? '') !== JSON.stringify(c[k] ?? ''));
    for (const k of Object.keys(o)) if (k in n) c[k] = n[k]; else delete c[k];
    if (other && c.a) { delete c.a; clearTimeout(this.again); this.again = setTimeout(() => this.lookBack(), 5000); } // it says something else now
    this.save();
    return o.tags && [...c.tags];
  }

  filters(l) { return (Array.isArray(l) ? l : []).slice(0, 30).map((f) => ({ f: text(f.f, 10), v: text(f.v, 200), ...(f.w ? { w: text(f.w, 40) } : {}), ...(f.not ? { not: 1 } : {}) })); }
  cols(l) {
    this.data.cols = (Array.isArray(l) ? l : []).slice(0, 200).map((k) => ({ id: text(k.id, 40), t: text(k.t, 28), c: hex(k.c) || '#b9a4f5', F: this.filters(k.F), ids: (k.ids || []).map(String), not: (k.not || []).map(String) }));
    this.folders?.agree(); this.save();
  }

  /** Cards that are gone for good, with their pictures. */
  empty(is) {
    const { data } = this.store, out = data.cards.filter(is);
    if (!out.length) return;
    data.cards = data.cards.filter((c) => !out.includes(c));
    for (const f of ['notes.json.last', ...out.flatMap((c) => [c.file, c.small])]) if (f) fs.rm(this.file(f), { force: true }, () => {});
    this.store.save();
  }

  /* ---------- pictures ---------- */
  /** Keeps a picture's bytes and a small one of it. Undefined when it isn't a picture. */
  async picture(bytes, most = 210e6) {
    const head = bytes.subarray(0, 4000).toString('latin1'), type = Object.keys(TYPES).find((k) => TYPES[k].test(head));
    if (!type || bytes.length > 40e6 || points(bytes, type) > most) return undefined; // less than a megabyte can unpack to a whole one of 1000
    let img = nativeImage.createFromBuffer(bytes), size = img.getSize();
    if (img.isEmpty() || (type === 'jpg' && turned(bytes))) { // a kind only a page can read, or a photo that says which side is up
      const d = await this.draw(`data:image/${{ jpg: 'jpeg', svg: 'svg+xml' }[type] || type};base64,${bytes.toString('base64')}`);
      if (!/^data:image\/jpeg;base64,/.test(d?.jpg)) return undefined;
      img = nativeImage.createFromDataURL(d.jpg); size = { width: d.w, height: d.h };
    }
    if (img.isEmpty() || size.width < 2 || size.height < 2) return undefined;
    const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, small = `${name}-s.jpg`;
    void this.data; // the folder is there
    await fs.promises.writeFile(this.file(`${name}.${type}`), bytes);
    img = onPaper(size.width > 600 ? img.resize({ width: 600, quality: 'best' }) : img);
    await fs.promises.writeFile(this.file(small), img.toJPEG(82));
    return { file: `${name}.${type}`, small, w: size.width, h: size.height, c: colours(img, 4) };
  }

  /** A clip, as it is now with what was drawn on it. The clip itself may go; this one stays. */
  async fromClip(id) {
    const c = this.clips.get(id);
    if (!c) return null;
    let more = {};
    try { more = JSON.parse(await fs.promises.readFile(this.clips.file(id, '.json'), 'utf8')); } catch {} // an older clip has none
    const p = c.url && this.B.room().pages.find((o) => tidy(o.url) === tidy(c.url)), run = p && this.B.live.get(p.id), [pic, page] = await Promise.all([fs.promises.readFile(this.clips.now(id)).then((b) => this.picture(b)), run && !run.err ? this.told(run.wc, false) : {}]);
    if (!pic) return null;
    const is = { ...page.is, big: c.url ? largest(more) : '' }, say = (page.tags || []).join(', ');
    const was = this.data.cards.find((o) => o.clip === id);
    if (was) { // drawn on again after it was saved
      for (const f of [was.file, was.small]) fs.rm(this.file(f), { force: true }, () => {});
      Object.assign(was, pic, { words: c.words || '', hold: holdOf(more), at: Date.now(), is: clean({ is }).is || was.is }); delete was.gone; delete was.v; delete was.a;
      this.save();
      return { ...was, again: true };
    }
    return this.put({ k: 'shot', ...pic, t: shortName(c.title, c.url), url: c.url, y: c.y, box: c.box, words: c.words, hold: holdOf(more), clip: id, is, say });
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
  /** A picture that another company keeps for a page is fetched without its cookies, as the page itself has to. */
  quiet(src, page) { return this.B.shield.outsider(src, page) ? { credentials: 'omit' } : {}; }
  /** The bytes behind an address, asked for the way the page itself would. */
  async bytes(run, src, from) {
    try {
      if (/^data:/.test(src)) { const [, b64, body] = /^data:[^,]*?(;base64)?,(.*)$/s.exec(src); return Buffer.from(b64 ? body : decodeURIComponent(body), b64 ? 'base64' : 'utf8'); }
      if (/^blob:/.test(src)) return Buffer.from(await this.run(run.wc, `(${fetched})(${JSON.stringify(src)})`), 'base64');
      if (!isWeb(src)) return null;
      const r = await run.wc.session.fetch(src, { ...this.quiet(src, from), headers: { Referer: new URL(from).origin + '/' }, signal: AbortSignal.timeout(12000) });
      return r.ok ? await within(r, 40e6) : null;
    } catch { return null; }
  }

  /** The picture at a point of page `id`, when something lies over it. A page that is too busy to say has none. */
  async beneath(id, x, y) {
    const run = this.B.live.get(id), z = run?.wc.getZoomFactor() || 1;
    return (run && !run.err && await Promise.race([this.run(run.wc, `(${beneath})(${x / z},${y / z})`), new Promise((r) => setTimeout(r, 150))])) || '';
  }

  /** A picture of page `id`, dragged out of it or picked with a right-click. */
  async fromPicture(id, src) {
    const at = this.B.find(id), run = this.B.live.get(id);
    if (!at || !run) return null;
    const { url, title } = at.p, [place, bytes] = await Promise.all([this.run(run.wc, `(${chosen})(${JSON.stringify(src)})`), this.bytes(run, src, url)]);
    let pic = bytes && await this.picture(bytes);
    if (!pic && place?.see) { const z = run.wc.getZoomFactor(), [x, y, width, height] = place.see.map((v) => Math.round(v * z)), img = await shoot(run.wc, { x, y, width, height }).catch(() => null); if (img && !img.isEmpty()) pic = await this.picture(img.toPNG()); } // as it can be seen
    const web = isWeb(src) ? src : '';
    return pic ? this.put({ k: 'picture', ...pic, t: place?.alt || shortName(title, url), from: shortName(title, url), url, src: web, y: place?.y, box: place?.box }, web && ((c) => c.src === web)) : null;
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
    const { url, title } = at.p, secret = at.r.secret;
    if (!run || run.err) return this.fromLink(url, title); // it is asleep
    const a = await this.told(run.wc, !secret);
    let pic = await this.first(a.images, (src) => this.bytes(run, src, url));
    if (!pic) { // as it looks now. One out of sight is not drawn and would never answer: then it is as it looked last
      const late = new Promise((r) => setTimeout(r, 3000)), img = this.B.onScreen(id) ? await Promise.race([shoot(run.wc).catch(() => null), late]) : nativeImage.createFromDataURL(await Promise.race([this.B.peeks.see(id).catch(() => ''), late]) || 'data:,');
      if (img && !img.isEmpty()) pic = await this.picture(img.toPNG());
    }
    return this.put({ k: a.kind || 'page', ...pic, t: shortName(a.title && unread.bare(a.title) !== title ? a.title : title, url) || siteName(url), url, x: a.text, by: a.by, min: a.min, price: a.price, is: a.is, say: (a.tags || []).join(', ') }, (c) => tidy(c.url) === tidy(url));
  }
  /** What a page says about itself. One that is too busy to answer says nothing. */
  async told(wc, text) { return (await Promise.race([this.run(wc, `${ARTICLE};(${about})(${text})`), new Promise((r) => setTimeout(r, 4000))])) || {}; }
  /** The first of these addresses with a real picture behind it, kept. */
  async first(images, get) {
    for (const src of images || []) { const b = await get(src).catch(() => null), pic = b && await this.picture(b, 60e6); if (pic?.w >= 100 && pic.h >= 60) return pic; if (pic) for (const f of [pic.file, pic.small]) fs.rm(this.file(f), { force: true }, () => {}); }
    return null;
  }
  /** A page that isn't open, from a link to it. Its card is there at once; its name and picture come a moment later. */
  fromLink(url, name) {
    if (!isWeb(url)) return null;
    const open = this.B.room().pages.find((p) => tidy(p.url) === tidy(url) && this.B.live.has(p.id) && !this.B.live.get(p.id).err);
    return open ? this.fromPage(open.id) : this.put({ k: 'page', url, t: text(name, 200).trim() || siteName(url), bare: 1 }, (c) => tidy(c.url) === tidy(url));
  }
  async fill(c) {
    delete c.bare; if (!c.x) c.far = 1; // known from afar: its text comes when the page itself is kept
    const secret = !c.r && this.B.room().secret, from = secret ? session.fromPartition('private') : session.defaultSession, referer = new URL(c.url).origin + '/';
    const get = async (src) => { const r = await from.fetch(src, { ...this.quiet(src, c.url), headers: { Referer: referer }, signal: AbortSignal.timeout(6000) }); return r.ok ? within(r, 40e6) : null; };
    let a = {}, pic = null, page = true;
    try {
      const r = await from.fetch(c.url, { signal: AbortSignal.timeout(9000) }), type = r.headers.get('content-type') || '';
      page = /html/.test(type);
      if (r.ok && page) { a = told(await start(r, 3e6), r.url || c.url); pic = await this.first(a.images, get); } else if (r.ok && /^image\//.test(type)) { const b = await within(r, 40e6); pic = b && await this.picture(b); } else r.body?.cancel();
    } catch {}
    if (!pic && page && net.isOnline()) { // it has to be seen
      const g = await glance(c.url, { secret, ask: (wc) => this.told(wc, !secret) });
      if (g && hostOf(g.url) === hostOf(c.url)) { a = { ...a, ...g.said, is: { ...a.is, ...g.said?.is }, tags: [...(a.tags || []), ...(g.said?.tags || [])] }; pic = await this.first(a.images, get) || (g.img && await this.picture(g.img.toPNG())); }
    }
    Object.assign(c, pic || {}, a.kind && PAGES.includes(c.k) ? { k: a.kind } : {}, a.title ? { t: shortName(unread.old(a.title, c.url), c.url).slice(0, 200) } : {}, a.text ? { x: a.text } : {}, ...['by', 'min', 'price'].map((k) => (a[k] ? { [k]: text(a[k], k === 'by' ? 200 : 24) } : {})));
    if (pic) delete c.v;
    delete c.a; if (a.tags?.length) c.say = a.tags.join(', ').slice(0, 400); const { is } = clean(a); if (is) c.is = is;
    this.save();
  }

  /** The colours of the page on screen. */
  fromColours(cols) { const p = this.B.page(); return this.put({ k: 'colour', cols, t: p ? `Colours of ${siteName(p.url)}` : '', url: p?.url }, (c) => c.url === p?.url && c.cols.join() === clean({ cols }).cols?.join()); }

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
      notes: () => { this.inUse = true; const { cards, cols, draft } = this.data; const faces = {}; for (const c of cards) if (c.site) faces[c.site] ??= this.B.S.hosts[c.site] || ''; setTimeout(() => this.lookBack(), 1200); return { cards: cards.map(face), cols, draft: this.B.room().secret ? this.hushed : draft, faces, size: this.data.size, dir: `${pathToFileURL(this.dir).href}/` }; },
      noteDir: () => { fs.mkdirSync(this.dir, { recursive: true }); return `${pathToFileURL(this.dir).href}/`; },
      notesShut: () => { this.inUse = false; this.leave(); this.B.naps.clear(); },
      noteSize: (s) => { this.data.size = [0, 1].map((i) => Math.round(+s?.[i]) || 0); this.store.save(); },
      noteLook: (id) => this.look(String(id)), noteFind: (l) => this.find(l), noteNear: (id) => { const c = this.get(id); return c?.v ? this.sight.near(c.v, this.data.cards.filter((o) => o.v && !o.gone && o !== c)) : []; },
      noteDraft: (t) => { if (this.B.room().secret) { this.hushed = text(t, LONGEST); return; } this.data.draft = text(t, LONGEST); this.store.save(); },
      noteKeep: (o) => { const web = o.k === 'page' && isWeb(o.url); return this.put({ ...o, file: undefined, small: undefined, ...(web && { bare: 1 }) }, web && ((c) => tidy(c.url) === tidy(o.url))); }, noteEdit: (id, o, had) => this.edit(id, o, had), noteCols: (l) => this.cols(l),
      noteGo: (ids) => { for (const c of list(ids)) c.gone = Date.now(); this.save(); }, noteBack: (ids) => { for (const c of list(ids)) delete c.gone; this.save(); },
      noteEmpty: (ids) => { void this.data; const l = Array.isArray(ids) && new Set(ids); this.empty((c) => c.gone && (!l || l.has(c.id))); },
      noteClip: (id) => this.fromClip(String(id)), noteFile: (from, name) => this.fromFile(String(from), name), notePicture: (id, src) => this.fromPicture(id, String(src)), noteLink: (url, name) => this.fromLink(String(url), name), noteWords: (t) => this.fromWords(t), notePage: (id) => this.fromPage(id), noteColours: (l) => this.fromColours(l),
      noteVisit: (id) => this.visit(id),
      noteCopy: (id) => { const c = this.get(id); return c?.file ? this.clips.paste.put(`note-${c.id}`, this.file(c.file)) : false; },
    };
  }
}

/** Whether a photo has to be turned to be the right way up. Phones write that beside the picture. */
function turned(b) {
  for (let i = 2; i + 12 < b.length && b[i] === 0xff && b[i + 1] !== 0xda; i += 2 + b.readUInt16BE(i + 2)) {
    if (b[i + 1] !== 0xe1 || b.toString('latin1', i + 4, i + 8) !== 'Exif') continue;
    try {
      const t = i + 10, le = b[t] === 0x49, u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), d = t + (le ? b.readUInt32LE(t + 4) : b.readUInt32BE(t + 4));
      for (let n = 0; n < u16(d); n++) if (u16(d + 2 + n * 12) === 0x112) return u16(d + 10 + n * 12) > 1;
    } catch {}
    return false;
  }
  return false;
}
/** What is see-through lies on white, and what is itself nearly white on black, so that it can be seen. */
function onPaper(img) {
  const { width, height } = img.getSize(), b = img.toBitmap();
  let bare = 0, all = 0, light = 0;
  for (let i = 0; i < b.length; i += 4) { bare += 255 - b[i + 3]; all += b[i + 3]; light += b[i] + b[i + 1] + b[i + 2]; }
  if (!bare) return img;
  const paper = all && light / all / 3 > 0.9 ? [19, 22, 28] : [255, 255, 255];
  for (let i = 0; i < b.length; i += 4) { const a = (255 - b[i + 3]) / 255; for (let k = 0; k < 3; k++) b[i + k] = Math.min(255, b[i + k] + paper[k] * a); b[i + 3] = 255; }
  return nativeImage.createFromBitmap(b, { width, height });
}
/** How many points a picture has, by what its first bytes say. 0 when that isn't known. */
function points(b, type) {
  try {
    if (type === 'png') return b.readUInt32BE(16) * b.readUInt32BE(20);
    if (type === 'gif') return b.readUInt16LE(6) * b.readUInt16LE(8);
    if (type === 'bmp') return Math.abs(b.readInt32LE(18) * b.readInt32LE(22));
    if (type === 'webp') { const k = b.toString('latin1', 12, 16); if (k === 'VP8X') return (b.readUIntLE(24, 3) + 1) * (b.readUIntLE(27, 3) + 1); if (k === 'VP8L') { const n = b.readUInt32LE(21); return ((n & 0x3fff) + 1) * ((n >>> 14 & 0x3fff) + 1); } return (b.readUInt16LE(26) & 0x3fff) * (b.readUInt16LE(28) & 0x3fff); }
    if (type === 'jpg') for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return b.readUInt16BE(i + 5) * b.readUInt16BE(i + 7); i += m === 0xff ? 1 : m === 1 || (m >= 0xd0 && m <= 0xd8) ? 2 : 2 + b.readUInt16BE(i + 2); }
  } catch {}
  return 0;
}
/** A card as the bar gets it: without the numbers. */
const face = ({ v, q, no, mark, auto, was, say, is, ...c }) => ({ ...c, tags: [...c.tags] });
/** What there is to read of a card: its name, or how it begins, and what comes after that. The name of a file that says nothing is no name. */
function saidBy(c) {
  const flat = (t, n) => String(t || '').slice(0, n * 4).replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n), name = (t) => (/^(img|image|dsc|pxl|photo|picture|screenshot|screen shot|clip|untitled|download|whatsapp image|unnamed|file|scan|\d)[\s\d_.():\-ap]*(at|am|pm|copy)?[\s\d_.():\-]*$|^(\(\d+\)\s*)?(home|home ?page|feed|inbox|explore|for you|search|login|sign in|new tab|dashboard|index|الرئيسية|الصفحة الرئيسية|بحث)(\s*[\/|·-].{0,20})?$/i.test(t || '') || !/\p{L}{2}/u.test(t || '') ? '' : flat(t, 200));
  if (WRITTEN.includes(c.k)) { const body = flat(c.k === 'todo' ? (c.items || []).map((i) => i[0]).join(', ') : c.x, 520); if (name(c.t) && c.k !== 'words') return { head: name(c.t), more: body.slice(0, 240) }; const cut = /^.{30,140}?[.!?؟:\n](?=\s)/u.exec(body)?.[0].length || Math.min(140, body.length); return { head: body.slice(0, cut), more: body.slice(cut, cut + 240) }; }
  const asked = ['shot', ...PAGES].includes(c.k) && Subject.asked(c.url);
  if (asked) return { head: name(asked), more: '' }; // the answers of a search are about what was looked for, and about many other things
  const own = c.is?.name && !(c.t || '').includes(c.is.name) && c.k !== 'shot' ? name(c.is.name) : '';
  if (PAGES.includes(c.k)) return { head: name(c.t), more: flat([own, c.x?.slice(0, 260), c.say].filter(Boolean).join('. '), 340) };
  if (c.k === 'shot' && !name(c.t)) return { head: flat(c.is?.big, 140), more: flat(c.words, 260) };
  return { head: name(c.t), more: flat([c.from !== c.t && name(c.from), c.is?.big, c.words?.slice(0, c.is?.big ? 120 : 260), c.say].filter(Boolean).join('. '), 340) };
}
const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const hex = (v) => (/^#[\da-f]{6}$/i.test(v) ? v.toLowerCase() : '');
/** Cards from a file that something else has written in. */
const sound = (l) => (Array.isArray(l) ? l : []).filter((c) => c?.id).map((c) => ({ at: 0, tags: [], ...(c.k === 'todo' && { items: [] }), ...(c.k === 'colour' && { cols: [] }), ...(['words', 'quote'].includes(c.k) && { x: '' }), ...c, k: KINDS.includes(c.k) ? c.k : 'note' }));
/** Only what a card may have, and no more of it than fits. */
function clean(o) {
  const out = { k: KINDS.includes(o.k) ? o.k : 'note' }, url = isWeb(o.url) ? String(o.url).slice(0, 4000) : '';
  for (const [k, n] of [['t', 200], ['x', LONGEST], ['by', 200], ['mine', 5000], ['words', 20000], ['min', 24], ['price', 24], ['file', 60], ['small', 60], ['src', 4000], ['from', 200], ['clip', 20], ['r', 40]]) if (typeof o[k] === 'string' && (o[k] || k === 'r')) out[k] = o[k].replace(/\0/g, '').slice(0, n);
  for (const k of ['t', 'by', 'min', 'price']) if (out[k]) out[k] = out[k].replace(/\s+/g, ' ').trim();
  for (const k of ['c', 'cols']) if (Array.isArray(o[k])) out[k] = o[k].map(hex).filter(Boolean).slice(0, 12);
  for (const k of ['w', 'h', 'y']) if (Number.isFinite(o[k])) out[k] = Math.round(o[k]);
  if (Array.isArray(o.tags)) out.tags = [...new Set(o.tags.map((t) => text(t, 28).replace(/\s+/g, ' ').trim().toLowerCase()).filter(Boolean))].slice(0, 20);
  if (Array.isArray(o.items)) out.items = o.items.slice(0, 500).map((i) => [text(i?.[0], 500), i?.[1] ? 1 : 0]).filter((i) => i[0]);
  for (const k of ['pin', 'bare']) if (o[k]) out[k] = 1;
  if (url) { out.url = url; out.site = isPractice(url) ? 'Practice' : hostOf(url); }
  if (o.box && ['x', 'y', 'w', 'h', 'W'].every((k) => Number.isFinite(o.box[k]))) out.box = Object.fromEntries(['x', 'y', 'w', 'h', 'W'].map((k) => [k, Math.round(o.box[k])]));
  if (o.is && typeof o.is === 'object') { const is = Object.fromEntries([['sort', 40], ['name', 120], ['brand', 60], ['big', 200]].map(([k, n]) => [k, text(o.is[k], n).replace(/\s+/g, ' ').trim()]).concat([['shop', o.is.shop ? 1 : 0]]).filter((x) => x[1])); if (Object.keys(is).length) out.is = is; }
  if (text(o.hold?.t, 400)) out.hold = { t: text(o.hold.t, 400), dx: +o.hold.dx || 0, dy: +o.hold.dy || 0 };
  return out;
}

/** A picture, or a clip of one, whose words nobody has read yet. */
const wordless = (c) => ['picture', 'shot'].includes(c.k) && !c.words && !!c.small;
/** What is written largest in a clip, as that says most what it is about: the lines that are clearly larger than the others, without what was blurred. */
function largest({ words = [], marks = [] }) {
  const L = marks.filter((m) => m.t === 'blur').flatMap((m) => m.r), lines = new Map();
  for (const { r: [x, y, w, h], t, in: own } of words) if (t && !L.some((r) => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1])) { const k = `${own?.[0]}`, l = lines.get(k); if (l) l.t += ` ${t}`; else lines.set(k, { h, t }); }
  const all = [...lines.values()], usual = all.map((l) => l.h).sort((a, b) => a - b)[all.length >> 1] || 0;
  return all.filter((l) => l.h > usual * 1.25 && /\p{L}{2}/u.test(l.t) && l.t.length < 160).sort((a, b) => b.h - a.h).slice(0, 4).map((l) => l.t).join('. ').slice(0, 200);
}
/** A few words in a clip that stand together and were not blurred: with them its place is found again when the page has moved. */
function holdOf({ words = [], marks = [] }) {
  const L = marks.filter((m) => m.t === 'blur').flatMap((m) => m.r), seen = ({ r: [x, y, w, h], t }) => t && !L.some((r) => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]);
  let best = null;
  for (let i = 0; i < words.length; i++) {
    const own = words[i].in?.[0], l = [];
    if (i && words[i - 1].in?.[0] === own) continue; // only from the start of a text
    for (let j = i; j < words.length && l.length < 8 && words[j].in?.[0] === own && seen(words[j]) && !words[j + 1]?.more; j++) l.push(words[j]);
    const t = l.map((w) => w.t).join(' ');
    if (t.length >= 4 && (!best || t.length > best.t.length)) best = { t, dx: l[0].r[0], dy: l[0].r[1] };
    if (best?.t.length > 24) break;
  }
  return best;
}

module.exports = { points, Notes };
