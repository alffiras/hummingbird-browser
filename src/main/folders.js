'use strict';
const fs = require('fs');
const path = require('path');
const { shell } = require('electron');
const { isWeb, tidy } = require('./address');
const { clean } = require('./browser');
const { fits, every } = require('./emoji');
const { thumbOf, openFile, SEEN } = require('./downloads');

/* What a folder is painted in. The first of each is its front, which is also what Notes shows beside its name. */
const COLOURS = { red: '#ff6259', blue: '#3f84ff', yellow: '#ffcf24', green: '#48cf8e', lilac: '#cdb4f0', orange: '#ff9f1c' };
const MOST = 200, SHOWN = 60; // folders; what the window of one shows of its notes and files

/** Folders: sites, notes and files about one thing.
    S.folders (browser.json) has the folder itself: id, name, c (its colour), e (its emoji), in (the room it stands in, or '' for
    only in Notes), at (its place among the sites there, see Browser.mixed), pin (the same for the bar, when it is pinned), sites, files ({ id, file, name, size, at }; the files stay where they are), order
    (the notes and files as the person put them: 'n:' and 'f:' with their ids; what is not in it is newer and comes first), used, and n, p and urls: how many
    notes it has, their colours and the addresses among them (for the ticks in the menus), so that the bar can draw it without reading the notes.
    Which notes are in it is written with them, in `cols` of notes.json under the same id. Those were the collections, and versions before 1.13 still read them. */
class Folders {
  constructor(B, { notes, clips, ask, toast }) {
    Object.assign(this, { B, notes, clips, ask, toast });
    this.look = null; this.last = Date.now();
    B.S.folders = B.S.folders.filter((f) => f?.id).map((f) => ({ ...this.blank(), ...f, sites: (Array.isArray(f.sites) ? f.sites : []).filter((x) => isWeb(x?.url)), files: (Array.isArray(f.files) ? f.files : []).filter((x) => x?.id && typeof x.file === 'string'), order: Array.isArray(f.order) ? f.order : [], c: COLOURS[f.c] ? f.c : 'red' }));
    for (const f of B.S.folders) if (f.in === 'pins') { f.pin = f.at; f.in = this.home().id; f.at = 1e6; } // up to 1.13.0-test.4 a pinned one stood in no room
    for (const f of B.S.folders) if (f.in && !B.S.rooms.some((r) => r.id === f.in && !r.secret)) f.in = '';
  }
  blank() { return { name: 'New folder', c: 'red', e: '⭐', in: '', at: 0, sites: [], files: [], order: [], n: 0, p: [], urls: [], used: 0 }; }

  get list() { return this.B.S.folders; }
  get(id) { return this.list.find((f) => f.id === id); }
  col(id) { return this.notes.data.cols.find((k) => k.id === id); }
  /** The room something goes to when it needs one: never the private one. */
  home() { const r = this.B.room(); return r.secret ? this.B.S.rooms.find((o) => !o.secret) : r; }

  /* ---------- one list, whether it is seen from the bar or from Notes ---------- */
  /** Makes the folders and the notes' own list of them agree. Nothing is ever lost here: what only one side has, the other side gets.
      An older version writes only the notes' side, so a name changed there is the newer one. */
  agree() {
    const { cols } = this.notes.data, { S } = this.B;
    let on = false, told = false;
    for (let i = cols.length; i--;) { // one that stands there twice came back after it was deleted
      const k = cols[i], first = cols.find((o) => o.id === k.id);
      if (first !== k) { first.ids = [...new Set([...first.ids, ...k.ids])]; if (!first.F.length) first.F = k.F; first.not = [...new Set([...first.not, ...k.not])]; cols.splice(i, 1); told = true; }
    }
    for (const k of cols) {
      const f = this.get(k.id);
      if (!f) { S.folders.push({ ...this.blank(), id: k.id, name: clean(k.t, 28) || 'Folder', c: nearest(k.c), e: this.fits(k.t)[0], as: k.t }); on = true; } else if (f.as !== undefined && f.as !== k.t) { f.name = clean(k.t, 28) || f.name; f.as = k.t; on = true; } else if (f.as === undefined) { f.as = k.t; on = true; }
    }
    for (const f of S.folders) if (!cols.some((k) => k.id === f.id)) { cols.push({ id: f.id, t: f.name, c: COLOURS[f.c], F: [], ids: [], not: [] }); f.as = f.name; on = told = true; }
    if (told) this.notes.store.save();
    if (this.count() || on) this.B.changed();
  }
  /** Notes were read or changed: how many are in each folder, and what they look like from outside. */
  count() {
    const cards = this.notes.data.cards.filter((c) => !c.gone);
    let on = false;
    for (const f of this.list) {
      const l = this.cards(f.id, cards), p = l.slice(0, 2).map((c) => (c.k === 'colour' ? c.cols : c.c)?.[0] || (c.k === 'quote' ? '#ffd9d2' : '#ffffff'));
      const urls = l.filter((c) => c.url && ['page', 'video', 'book', 'recipe', 'thing'].includes(c.k)).map((c) => tidy(c.url));
      if (f.n !== l.length || String(f.p) !== String(p) || String(f.urls) !== String(urls)) { f.n = l.length; f.p = p; f.urls = urls; on = true; }
    }
    return on;
  }
  /** The same rules by which Notes finds its cards (src/ui/notes/look.js), read only when a folder fills itself. */
  get rules() {
    if (!this.look) { const w = {}; new Function('window', 'I', fs.readFileSync(path.join(__dirname, '../ui/notes/look.js'), 'utf8'))(w, {}); this.look = w.NoteLook({ esc: String, ic: () => '', face: () => '', ask: async (n, l) => this.notes.find(l) }); }
    return this.look;
  }
  /** The cards of a folder, in its order. */
  cards(id, all = this.notes.data.cards.filter((c) => !c.gone)) {
    const k = this.col(id);
    if (!k) return [];
    const ids = new Set(k.ids), not = new Set(k.not), l = all.filter((c) => !not.has(c.id) && (ids.has(c.id) || (k.F.length > 0 && this.rules.match(c, k.F))));
    const at = new Map((this.get(id)?.order || []).map((r, i) => [r, i])), place = (c) => at.get(`n:${c.id}`) ?? -1;
    return l.sort((a, b) => place(a) - place(b) || b.at - a.at);
  }
  /** Notes and files as they lie there: what is new first, then the order the person gave them. */
  stream(f) {
    const at = new Map(f.order.map((r, i) => [r, i])), l = [...this.cards(f.id).map((c) => ({ ref: `n:${c.id}`, at: c.at, card: c })), ...f.files.map((x) => ({ ref: `f:${x.id}`, at: x.at, file: x }))];
    return l.sort((a, b) => (at.get(a.ref) ?? -1) - (at.get(b.ref) ?? -1) || b.at - a.at);
  }
  /** `ref` comes to the top, and everything else stays where it is. */
  top(f, ref) { f.order = [ref, ...this.stream(f).map((x) => x.ref).filter((r) => r !== ref)]; }
  changed(f) { if (f) f.used = Date.now(); if (this.notes.store) { this.notes.store.save(); this.count(); } /* the notes are put away a minute after they were used */ this.B.changed(); }

  /* ---------- the folder itself ---------- */
  fits(name) { let tags = null; try { tags = this.notes.sight.words; } catch {} return fits(clean(name, 28), tags); }
  id() { this.last = Math.max(Date.now(), this.last + 1); return `c${this.last.toString(36)}`; }

  /** A new one. `where` is a room, or 'pins' for the bar and the room one is in; `what` goes into it at once. */
  async make({ name, c, e, in: where, at, what = [], F = [] } = {}) {
    if (this.list.length >= MOST) { this.B.emit('say', `${MOST} folders is the most there can be`); return null; }
    const { B } = this, title = clean(name, 28) || 'New folder', bar = where === 'pins', to = (B.S.rooms.find((r) => r.id === where && !r.secret) || this.home()).id;
    const f = { ...this.blank(), id: this.id(), name: title, c: COLOURS[c] ? c : 'red', e: emoji(e) || this.fits(title)[0], as: title, used: Date.now() };
    const { cols } = this.notes.data; // first: when the notes are only read now, what one side lacks is put there
    B.S.folders.push(f);
    cols.push({ id: f.id, t: title, c: COLOURS[f.c], F: this.notes.filters(F), ids: [], not: [] });
    B.place(f.id, to, bar ? undefined : at);
    if (bar) B.place(f.id, 'pins', at);
    for (const w of [].concat(what)) await this.add(f, w);
    this.changed(f);
    return f.id;
  }
  edit(id, { name, c, e }) {
    const f = this.get(id), k = f && this.col(id);
    if (!f) return;
    if (name !== undefined) { f.name = clean(name, 28) || f.name; f.as = f.name; k.t = f.name; }
    if (COLOURS[c]) { f.c = c; k.c = COLOURS[c]; }
    if (emoji(e)) f.e = emoji(e);
    this.changed(f);
  }
  /** Moves it to a room, or ('') out of all of them. 'pins' puts it in the bar, and it stays in its room. */
  keep(id, where, at) {
    const f = this.get(id), r = this.B.S.rooms.find((o) => o.id === where);
    if (!f || r?.secret || (where && where !== 'pins' && !r)) return;
    const was = [f.in, this.B.mixed(f.in).findIndex((x) => x.id === id)];
    this.B.place(id, where, at); this.changed();
    if (!where) this.still(f, was);
  }
  /** Off the bar. It stays in its room. */
  unpin(id) {
    const f = this.get(id), was = f ? this.B.mixed('pins').indexOf(f) : -1;
    if (was < 0) return;
    this.B.unpin(id); this.changed();
    this.still(f, ['pins', was]);
  }
  /** It left one place, and this says where it still is. `was`: the way back. */
  still(f, was) { this.toast(`${f.name} is still ${f.in ? `in ${this.B.S.rooms.find((r) => r.id === f.in)?.name}` : f.pin !== undefined ? 'in the bar' : 'in Notes'}`, ['Undo', () => { if (this.get(f.id)) { this.B.place(f.id, ...was); this.changed(); } }]); }
  /** The folder goes, and nothing that was in it: its sites go back to the room, its notes stay in Notes and its files on the PC. */
  del(id) {
    const { B } = this, f = this.get(id), { data } = this.notes, i = data.cols.findIndex((k) => k.id === id);
    if (!f) return;
    const room = B.S.rooms.find((r) => r.id === f.in) || this.home(), list = B.mixed(room.id), at = list.indexOf(f), k = data.cols[i], back = f.sites.filter((x) => ![...B.S.pins, ...room.sites].some((o) => tidy(o.url) === tidy(x.url))), was = [f.in, B.mixed(f.in).indexOf(f)], pin = B.mixed('pins').indexOf(f);
    B.S.folders = this.list.filter((x) => x !== f);
    if (at >= 0) list.splice(at, 1);
    list.splice(at >= 0 ? at : list.length, 0, ...back);
    B.settle(room.id, list);
    data.cols.splice(i, 1);
    this.changed();
    this.toast(back.length ? `${f.name} is deleted. ${back.length === 1 ? 'Its site is' : 'Its sites are'} in ${room.name}` : `${f.name} is deleted`, ['Undo', () => {
      if (this.get(id)) return;
      if (B.S.rooms.includes(room)) B.settle(room.id, B.mixed(room.id).filter((x) => !back.includes(x)));
      const { cols } = this.notes.data; this.list.push(f); cols.splice(Math.min(i, cols.length), 0, k);
      if (was[0] && !B.S.rooms.some((r) => r.id === was[0])) { f.in = ''; was[0] = this.home().id; }
      B.place(id, ...was); if (pin >= 0) { delete f.pin; B.place(id, 'pins', pin); }
      this.changed();
    }]);
  }

  /* ---------- what goes in ---------- */
  /** Whether an address is a whole site, which stands in a folder as its icon, and not one article, film or thing on it. */
  whole(url) { const { S } = this.B; return new URL(url).pathname === '/' && !new URL(url).search || [...S.pins, ...S.rooms.flatMap((r) => r.sites), ...this.list.flatMap((f) => f.sites)].some((x) => tidy(x.url) === tidy(url)); }

  /** Puts one thing in. Comes back with the way out again, or null when there was nothing to put in. */
  async add(f, o) {
    const { B } = this, { url } = o, site = o.site || (o.page ? (({ p } = {}) => p && this.whole(p.url) && { url: p.url, name: new URL(p.url).pathname === '/' ? '' : p.title, icon: p.icon })(B.find(o.page)) : url && isWeb(url) && this.whole(url) && { url, name: new URL(url).pathname === '/' ? '' : o.name });
    if (site) {
      if (!isWeb(site.url)) return null;
      const had = f.sites.some((x) => tidy(x.url) === tidy(site.url)), from = o.from && B.mixed(o.from), i = from ? from.findIndex((x) => x.url && tidy(x.url) === tidy(site.url)) : -1, was = i >= 0 && from[i];
      B.keep(f.id, was || site, o.at);
      if (was && o.from !== f.id) { const l = B.mixed(o.from); l.splice(l.indexOf(was), 1); B.settle(o.from, l); }
      return () => { if (!had) f.sites = f.sites.filter((x) => tidy(x.url) !== tidy(site.url)); if (was && !B.list(o.from).includes(was)) { const l = B.mixed(o.from); l.splice(Math.min(i, l.length), 0, was); B.settle(o.from, l); } };
    }
    const file = o.down ? this.downs.get(o.down)?.file : o.path;
    if (file) {
      if (!path.isAbsolute(file)) return null;
      const st = await fs.promises.stat(file).catch(() => null), had = f.files.find((x) => x.file === file), order = [...f.order];
      if (!st) { B.emit('say', 'That file is not there any more'); return null; }
      const x = had || { id: this.id(), file, name: path.basename(file), size: st.isDirectory() ? 0 : st.size, at: Date.now(), ...(st.isDirectory() && { dir: true }) };
      if (!had) f.files.push(x);
      this.top(f, `f:${x.id}`);
      return () => { f.order = order; if (!had) f.files = f.files.filter((y) => y !== x); };
    }
    const { notes } = this, fresh = async () => (o.note ? notes.put({ k: 'note', ...(typeof o.note === 'string' ? { x: o.note } : o.note), file: undefined, small: undefined }) : o.page ? notes.fromPage(o.page) : url ? notes.fromLink(url, o.name) : o.picture ? notes.fromPicture(o.id, o.picture) : o.words ? notes.fromWords(o.words) : o.clip ? (this.clips.reading = notes.fromClip(String(o.clip))) : null);
    const cards = o.cards ? o.cards.map((id) => notes.get(String(id))).filter(Boolean) : [await fresh()].filter(Boolean), k = this.col(f.id);
    if (!cards.length || !k) return null;
    const [ids, not, order] = [[...k.ids], [...k.not], [...f.order]], out = o.from && o.from !== f.id && this.get(o.from), wasOut = out && this.cardsOut(out, cards.map((c) => c.id));
    for (const c of [...cards].reverse()) { if (!k.ids.includes(c.id)) k.ids.push(c.id); k.not = k.not.filter((i) => i !== c.id); this.top(f, `n:${c.id}`); if (!o.cards) notes.look(c.id)?.then((n) => n && notes.send('note-seen', [n])); }
    return () => { const l = this.col(f.id); if (l) { l.ids = ids; l.not = not; } f.order = order; if (wasOut) wasOut(); if (!o.cards) for (const c of cards) if (!c.again) { const now = notes.get(c.id); if (now) now.gone = Date.now(); } };
  }
  /** Cards leave one folder. They stay in Notes, and where a filter would bring them back they are kept out. */
  cardsOut(f, ids) {
    const k = this.col(f.id), was = [k.ids, k.not, f.order], self = k.F.length > 0;
    k.ids = k.ids.filter((i) => !ids.includes(i)); if (self) k.not = [...new Set([...k.not, ...ids])];
    f.order = f.order.filter((r) => !ids.includes(r.slice(2)) || r[0] !== 'n');
    return () => { const l = this.col(f.id); if (l) [l.ids, l.not, f.order] = was; };
  }
  /** Puts things into a folder and says so. */
  async put(id, what, quiet) {
    const f = this.get(id), l = [].concat(what), undo = [];
    if (!f) return false;
    for (const w of l) { const back = await this.add(f, w).catch((e) => { console.error(e); return null; }); if (back) undo.unshift(back); }
    if (!undo.length) return false;
    this.changed(f);
    if (!quiet) this.toast(`${undo.length > 1 ? `${undo.length} things are` : l[0].note ? 'Your note is' : 'It is'} in ${f.name}`, ['Undo', () => { for (const u of undo) u(); this.changed(); }]);
    return true;
  }
  /** Takes something out of the folder, and out of nothing else. */
  out(id, what) {
    const f = this.get(id);
    if (!f) return;
    let back;
    if (what.url) {
      const i = f.sites.findIndex((x) => tidy(x.url) === tidy(what.url));
      if (i >= 0) { const [x] = f.sites.splice(i, 1); back = () => f.sites.splice(Math.min(i, f.sites.length), 0, x); } else return this.out(id, { cards: this.cards(id).filter((c) => c.url && tidy(c.url) === tidy(what.url)).map((c) => c.id) });
    } else if (what.file) {
      const x = f.files.find((y) => y.id === what.file), order = [...f.order];
      if (!x) return;
      this.top(f, `f:${x.id}`); f.order = order; f.files = f.files.filter((y) => y !== x); f.order = f.order.filter((r) => r !== `f:${x.id}`);
      back = () => { f.files.push(x); f.order = order; };
    } else if (what.cards?.length) back = this.cardsOut(f, what.cards.map(String));
    if (!back) return;
    this.changed();
    this.toast(`Removed from ${f.name}`, ['Undo', () => { if (!this.get(id)) return; back(); this.changed(); }]);
  }
  /** From one folder into another. */
  async move(from, to, what) {
    const a = this.get(from);
    if (!a || !this.get(to) || from === to) return;
    if (what.file) {
      const x = a.files.find((y) => y.id === what.file), f = this.get(to), order = [[...a.order], [...f.order]], had = x && f.files.find((y) => y.file === x.file);
      if (!x) return;
      a.files = a.files.filter((y) => y !== x); a.order = a.order.filter((r) => r !== `f:${x.id}`);
      if (!had) f.files.push(x);
      this.top(f, `f:${(had || x).id}`); this.changed(f);
      return this.toast(`It is in ${f.name}`, ['Undo', () => { if (!had) f.files = f.files.filter((y) => y !== x); a.files.push(x); [a.order, f.order] = order; this.changed(); }]);
    }
    return this.put(to, { ...what, from });
  }
  /** The order the person gave: `sites` are addresses, `refs` the notes and files that were on screen. */
  sort(id, { sites, refs }) {
    const f = this.get(id);
    if (!f) return;
    if (sites) f.sites = [...sites.map((u) => f.sites.find((x) => x.url === u)).filter(Boolean), ...f.sites.filter((x) => !sites.includes(x.url))];
    if (refs) { const all = this.stream(f).map((x) => x.ref), l = refs.filter((r) => all.includes(r)); f.order = all.map((r) => (l.includes(r) ? r : '')).map(((i) => (r, j) => (r ? l[i++] : all[j]))(0)); } // what wasn't on screen there stays at its place
    this.changed();
  }

  /* ---------- opening ---------- */
  /** What its window shows. */
  async view(id, most = SHOWN) {
    const f = this.get(id), k = f && this.col(id);
    if (!f) return null;
    if (k.F.some((x) => x.f === 'text')) await this.rules.learn(k.F).catch(() => {});
    f.used = Date.now();
    if (this.count()) this.B.changed(); else this.B.save();
    const l = this.stream(f), some = l.slice(0, Math.min(+most || SHOWN, 300)), there = new Map(), gone = async (x) => there.set(x.id, await Promise.race([fs.promises.access(x.file).then(() => true, () => false), new Promise((r) => setTimeout(r, 600, true))]));
    await Promise.all(some.filter((x) => x.file).map((x) => gone(x.file)));
    const faces = {}; for (const { card: c } of some) if (c?.site) faces[c.site] ??= this.B.S.hosts[c.site] || '';
    return { id, all: l.length, F: k.F, faces, dir: this.notes.does.noteDir(), items: some.map(({ ref, card, file: x }) => (card ? { ref, card: this.notes.shown(card) } : { ref, file: { id: x.id, name: x.name, size: x.size, dir: x.dir, gone: !there.get(x.id), seen: SEEN(x.file) } })) };
  }
  file(id, n) { return this.get(id)?.files.find((x) => x.id === n); }
  async openFile(id, n, show) {
    const x = this.file(id, n);
    if (!x || !fs.existsSync(x.file)) return;
    if (show) return shell.showItemInFolder(x.file);
    return openFile(x.file, (t) => this.B.emit('say', t));
  }
  /** Files chosen in Windows' own window. */
  async pick(id) {
    const { canceled, filePaths = [] } = await this.ask({ title: `Add files to ${this.get(id)?.name}`, properties: ['openFile', 'multiSelections'] });
    if (!canceled && filePaths.length) await this.put(id, filePaths.reverse().map((p) => ({ path: p })), true);
  }

  /** Notes and pages in folders whose own words match, for the search. */
  find(typed) {
    const words = String(typed).toLowerCase().trim().split(/\s+/).filter(Boolean), out = [];
    if (!words.length || !this.list.some((f) => f.n)) return out;
    for (const f of [...this.list].sort((a, b) => b.used - a.used)) {
      if (!f.n) continue;
      for (const c of this.cards(f.id)) {
        if (out.length >= 3) return out;
        const t = `${c.t || ''} ${(c.x || '').slice(0, 4000)} ${(c.items || []).map((i) => i[0]).join(' ')} ${c.site || ''} ${c.tags.join(' ')}`.toLowerCase();
        if (words.every((w) => t.includes(w)) && !out.some((o) => o.id === c.id)) out.push({ id: c.id, folder: f.id, name: (c.t || c.x || c.items?.[0]?.[0] || c.site || 'Note').replace(/\s+/g, ' ').slice(0, 80), k: c.k, url: c.url || '' });
      }
    }
    return out;
  }
  picture() { return this.list.map(({ order, as, files, ...f }) => ({ ...f, files: files.map(({ id, name }) => ({ id, name })) })); }

  get does() {
    return {
      folderCols: () => this.notes.data.cols.map((k) => ({ ...k, order: this.get(k.id)?.order || [] })),
      folder: (id, most) => this.view(id, most), folderMake: (o) => this.make(o), folderEdit: (id, o) => this.edit(id, o), folderKeep: (id, where, at) => this.keep(id, where, at), folderUnpin: (id) => this.unpin(id), folderDel: (id) => this.del(id),
      folderPut: (id, what, quiet) => this.put(id, what, quiet), folderOut: (id, what) => this.out(id, what), folderMove: (a, b, what) => this.move(a, b, what), folderSort: (id, o) => this.sort(id, o),
      folderFile: (id, n, show) => this.openFile(id, n, show), folderPick: (id) => this.pick(id), folderThumb: (id, n) => { const x = this.file(id, n); return x ? thumbOf(x.file) : ''; },
      emojiFits: (name) => this.fits(String(name)), emojiAll: (text) => every(String(text || '')),
    };
  }
}

/** One emoji, whatever was sent. */
const emoji = (e) => (typeof e === 'string' && e.length <= 24 && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(e) && !/[<>&"']/.test(e) ? e : '');
/** The one of the six that is most like a colour a collection had. */
function nearest(hex) {
  const n = parseInt((/^#[\da-f]{6}$/i.test(hex) ? hex : '#ff6259').slice(1), 16), at = (v) => [v >> 16, v >> 8 & 255, v & 255], a = at(n);
  return Object.entries(COLOURS).map(([k, c]) => [k, at(parseInt(c.slice(1), 16)).reduce((s, v, i) => s + (v - a[i]) ** 2, 0)]).sort((x, y) => x[1] - y[1])[0][0];
}

module.exports = { Folders, COLOURS };
