'use strict';
/* Saves the films on a page. page.js tells which film lies under a right-click. One that is a plain file is saved like any other file. Most sites send
   theirs in pieces by a list (HLS or DASH), or as one file for the picture and one for the sound: these are noticed as the page asks for them, and the
   one that is as long as the film belongs to it. The pieces are fetched as the page fetches them, and put together by join.js.
   What a site protects stays with it: a film with a key is never offered, and neither is one of YouTube, whose terms forbid it. */
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { app, dialog, ipcMain, utilityProcess } = require('electron');
const { hostOf, isWeb, shortName } = require('./address');
const { hls, hlsOf, dash, peek, index, linesOf, extOf } = require('./streams');
const { freeName } = require('./rules');

const LOCKED = 'This site locks its videos, so they can’t be saved', YOUTUBE = 'YouTube doesn’t allow its videos to be saved', LIVE = 'This is live, so it can’t be saved', NONE = 'This one can’t be saved: its video wasn’t found';
const TUBE = /(^|\.)(youtube(-nocookie|education)?\.com|youtu\.be|youtube\.googleapis\.com|googlevideo\.com)$/;
const LISTS = 40, WHOLES = 60, AT_ONCE = 4, TRIES = 4, HEAD = 65536, INDEX = 8e6;
const isTube = (url) => { try { return TUBE.test(new URL(url).hostname); } catch { return false; } };
/* A file that a player asks for bit by bit, with the bytes in its address. */
const whole = (url) => { const u = new URL(url); for (const k of ['bytestart', 'byteend', 'range', 'bytes']) u.searchParams.delete(k); return u.href; };
const near = (a, b) => a > 0 && b > 0 && Math.abs(a - b) <= Math.max(1.5, b * 0.02);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class Films {
  constructor(B) {
    Object.assign(this, { B, seen: new Map(), last: new Map(), waits: new Map(), found: new Map(), n: 0, names: new Map(), mine: new Set(), takes: new Map() });
    this.dir = path.join(app.getPath('userData'), 'films');
    fs.rm(this.dir, { recursive: true, force: true }, () => {}); // what a sudden end left behind
    ipcMain.on('page:film', (e, film) => this.told(e, film));
  }

  /* ---------- noticing ---------- */
  watch(ses) {
    ses.webRequest.onResponseStarted({ urls: ['http://*/*', 'https://*/*'] }, (d) => { try { this.saw(d); } catch {} });
  }
  saw(d) {
    if (d.resourceType === 'mainFrame') { this.seen.delete(d.webContentsId); return; }
    if (!d.webContentsId && this.mine.has(d.url)) return; // what is asked for here belongs to no page
    if (d.statusCode < 200 || d.statusCode > 299 || !/^(xhr|media|other|object)$/.test(d.resourceType)) return;
    const head = (n) => { const k = Object.keys(d.responseHeaders || {}).find((x) => x.toLowerCase() === n); return k ? String(d.responseHeaders[k][0]) : ''; };
    const type = head('content-type').toLowerCase(), at = new URL(d.url).pathname.toLowerCase();
    const kind = /mpegurl/.test(type) || at.endsWith('.m3u8') ? 'hls' : /dash\+xml/.test(type) || at.endsWith('.mpd') ? 'dash' : /^(video|audio)\/mp4/.test(type) || (/octet-stream/.test(type) && /\.(mp4|m4[av])$/.test(at)) ? 'file' : '';
    if (!kind || isTube(d.url)) return;
    if (kind === 'file' && d.statusCode !== 206 && whole(d.url) === new URL(d.url).href) return; // a piece among many: its list is what counts
    const key = d.webContentsId || 0, url = kind === 'file' ? whole(d.url) : d.url, l = this.seen.get(key) || [];
    this.seen.set(key, [{ url, kind, frame: d.frame?.routingId, host: hostOf(d.referrer) }, ...l.filter((x) => x.url !== url)].filter((x, i, a) => a.slice(0, i).filter((y) => (y.kind === 'file') === (x.kind === 'file')).length < (x.kind === 'file' ? WHOLES : LISTS)));
    if (this.seen.size > 200) this.seen.delete(this.seen.keys().next().value);
  }

  /** A right-click on a page: the film under it, or null. It comes just before or after the click itself. */
  told(e, film) {
    const ok = film && typeof film === 'object' && typeof film.src === 'string', num = (v) => (Number.isFinite(+v) ? +v : 0), wc = e.sender, f = e.senderFrame;
    const x = { at: Date.now(), film: ok ? { src: film.src.slice(0, 1e4), more: (Array.isArray(film.more) ? film.more : []).slice(0, 8).filter((s) => isWeb(s?.src)).map((s) => ({ src: String(s.src), name: String(s.name || '').slice(0, 40) })), long: film.long === -1 ? -1 : num(film.long), w: num(film.w), h: num(film.h), locked: !!film.locked, frame: f?.routingId, page: f?.url || wc.getURL() } : null };
    if (!this.last.has(wc.id)) { const { id } = wc; wc.once('destroyed', () => { for (const m of [this.last, this.waits, this.seen]) m.delete(id); }); }
    this.last.set(wc.id, x); this.waits.get(wc.id)?.(x);
  }
  async pointed(wc) {
    let x = this.last.get(wc.id);
    if (!x || x.used || Date.now() - x.at > 400) x = await Promise.race([new Promise((r) => { this.waits.set(wc.id, r); }), wait(120)]);
    this.waits.delete(wc.id);
    if (x) x.used = true;
    if (!x?.film) return null;
    const { film } = x, id = ++this.n, page = wc.getURL(), title = shortName(this.B.find(this.B.idOf(wc))?.p.title || wc.getTitle(), page);
    const it = { id, wc, ses: wc.session, film, page, name: title || hostOf(page) || 'Video' };
    this.found.clear(); this.found.set(id, it);
    if (isTube(film.page) || isTube(page) || isTube(film.src)) return { id, no: YOUTUBE };
    if (film.locked) return { id, no: LOCKED };
    it.ways = this.look(it).catch(() => ({ no: NONE })); // begun while the person still reads the menu
    return { id };
  }

  /* ---------- which qualities there are ---------- */
  /** For the menu: { name, list: [{ name, size, sure, sound }] } or { no }. */
  async choices(id) {
    const it = this.found.get(id);
    if (!it) return { no: NONE };
    const { list, no } = await it.ways;
    return no ? { no } : { name: it.name, list: list.map(({ name, size, sure, sound }) => ({ name, size: Math.round(size) || 0, sure: !!sure, sound: !!sound })) };
  }

  /** Asks for something the way the page does. */
  get(it, url, { from, to, signal } = {}) {
    if (this.mine.size > 999) this.mine.clear();
    this.mine.add(new URL(url).href.split('#')[0]);
    const own = it.film.page, a = isWeb(own) ? new URL(own) : null, b = new URL(url), apart = a && a.origin !== b.origin;
    return it.ses.fetch(url, { credentials: 'include', signal, headers: { ...(a && !(a.protocol === 'https:' && b.protocol === 'http:') && { Referer: apart ? `${a.origin}/` : own.split('#')[0] }), ...(apart && { Origin: a.origin }), ...(from !== undefined && { Range: `bytes=${from}-${to ?? ''}` }) } });
  }
  async text(it, url) {
    const r = await this.get(it, url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok || +r.headers.get('content-length') > 2e7) throw new Error('no list');
    return { text: await r.text(), url: r.url || url };
  }
  /** What a file is: { size, list (it is a list of pieces), ...peek }. */
  async file(it, url) {
    const part = async (from, n) => {
      const stop = new AbortController(), late = setTimeout(() => stop.abort(), 12000);
      try {
        const r = await this.get(it, url, { from, to: from + n - 1, signal: stop.signal });
        if (!r.ok || (from && r.status !== 206)) return null;
        const all = [], type = r.headers.get('content-type') || ''; let got = 0;
        for (const reader = r.body.getReader(); got < n;) { const { done, value } = await reader.read(); if (done) break; all.push(value); got += value.length; }
        stop.abort(); // a server that sends the whole file is not waited for
        return { type, b: Buffer.concat(all).subarray(0, n), size: +/\/(\d+)$/.exec(r.headers.get('content-range') || '')?.[1] || (r.status === 200 && +r.headers.get('content-length')) || 0 };
      } catch { return null; } finally { clearTimeout(late); }
    };
    const a = await part(0, HEAD);
    if (!a) return null;
    if (/mpegurl/i.test(a.type) || /^\uFEFF?#EXTM3U/.test(a.b.toString('utf8', 0, 12))) return { list: true };
    let says = peek(a.b);
    const at = says ? null : index(a.b);
    if (at) {
      const n = at.size || (await part(at.from, 16).then((x) => (x?.b.length >= 8 && x.b.toString('latin1', 4, 8) === 'moov' ? x.b.readUInt32BE(0) : 0)));
      if (n && n < INDEX) { const m = await part(at.from, n); says = m && peek(m.b); }
    }
    return { type: a.type, size: a.size, ...says, known: !!says };
  }

  async look(it) {
    const { film } = it;
    if (/^blob:/.test(film.src)) return this.pieces(it);
    if (!isWeb(film.src)) return { no: NONE };
    const first = await this.file(it, film.src);
    if (first?.list) return await this.list(it, { url: film.src, kind: 'hls' }) || { no: NONE };
    if (first?.locked) return { no: LOCKED };
    const list = [{ url: film.src, lines: linesOf(film.w, film.h), size: first?.size, at: first }];
    await Promise.all(film.more.filter((s) => s.src !== film.src).map(async ({ src, name }) => { // the same film once more, in another size or kind
      const f = await this.file(it, src), lines = f?.known ? linesOf(f.w, f.h) : +/(\d{3,4})/.exec(name)?.[1] || 0;
      if (f && !f.list && !f.locked && lines && (!f.long || film.long <= 0 || near(f.long, film.long))) list.push({ url: src, lines, size: f.size, at: f });
    }));
    const best = [...new Map(list.map((x) => [x.lines, x]).reverse()).values()].sort((a, b) => b.lines - a.lines);
    const small = best.at(-1), ways = best.slice(0, 6).map((x) => ({ name: x.lines ? `${x.lines}p` : 'Video', size: x.size, sure: true, file: x.url }));
    if (!(small.at?.known && !small.at.audio)) ways.push({ name: 'Audio only', sound: true, size: 0, tracks: [{ pieces: [{ url: small.url, dur: film.long }], ext: extOf(small.url) || 'mp4', size: small.size }] });
    return { list: ways };
  }

  /** The film comes in pieces: the list or the files that belong to it. */
  async pieces(it) {
    const seen = [...(this.seen.get(it.wc.id) || []), ...(this.seen.get(0) || []).filter((x) => x.host === hostOf(it.film.page))], lists = seen.filter((x) => x.kind !== 'file').sort((a, b) => (b.frame === it.film.frame) - (a.frame === it.film.frame)), below = new Set();
    let live = null, sole = [], locked = null, one = null; // one: the pieces of a single quality, which can belong to a list of several that is still to come
    for (const x of lists.slice(0, 12)) {
      if (below.has(x.url)) continue;
      const r = await this.list(it, x, below).catch(() => null);
      if (!r) continue;
      if (r.locked) locked = r; else if (r.live) live ||= r; else { r.from = x.url; if (!near(r.long, it.film.long)) sole.push(r); else if (r.single) one ||= r; else return r; }
    }
    if (one && !below.has(one.from)) return one;
    const f = await this.halves(it, seen.filter((x) => x.kind === 'file'));
    if (f) return f;
    sole = sole.filter((r) => !below.has(r.from));
    if (locked) return locked;
    if (it.film.long <= 0 && !live && sole.length === 1) return sole[0];
    if (live && (it.film.long === -1 || !sole.length)) return live;
    return { no: NONE };
  }

  /** The qualities in one list. `below` gathers the lists it names, which are no films of their own. */
  async list(it, { url, kind }, below = new Set()) {
    const got = await this.text(it, url), x = kind === 'dash' ? dash(got.text, got.url) : hls(got.text, got.url);
    if (!x) return null;
    if (x.locked) return { no: LOCKED, locked: true };
    if (kind === 'dash') {
      if (x.live) return { no: LIVE, live: true };
      const sounds = x.tracks.filter((t) => t.kind === 'audio').sort((a, b) => b.first - a.first || /mp4a/.test(b.codecs) - /mp4a/.test(a.codecs) || b.rate - a.rate);
      return { list: this.ways(x.tracks.filter((t) => t.kind === 'video').map((v) => ({ ...v, tracks: [v, sounds.find((s) => s.ext === v.ext) || sounds[0]].filter(Boolean) })), sounds[0] && [sounds[0]], x.long, it), long: x.long };
    }
    if (x.track) return x.live ? { no: LIVE, live: true } : { list: this.ways([{ w: it.film.w, h: it.film.h, rate: 0, codecs: '', tracks: [x.track] }], [x.track], x.track.long, it), long: x.track.long, single: true };
    for (const w of [...x.ways, ...x.sounds]) below.add(w.url);
    const track = (u) => ({ list: u }), sound = (w) => { const l = x.sounds.filter((s) => s.group === w.sound); return l.find((s) => s.first) || l[0]; };
    const onlySound = (w) => !w.h && !!w.codecs && w.codecs.split(',').every((c) => /^\s*(mp4a|ac-3|ec-3|opus|flac|mp3)/i.test(c)), films = x.ways.filter((w) => !onlySound(w)), heard = x.ways.filter(onlySound);
    if (!films.length) return null;
    const one = await this.text(it, films[0].url).then((t) => hls(t.text, t.url));
    if (one?.locked) return { no: LOCKED, locked: true };
    if (!one?.track) return null;
    if (one.live) return { no: LIVE, live: true };
    const least = films.reduce((a, w) => (w.rate < a.rate ? w : a)), by = sound(least)?.url || heard[0]?.url, silent = films.every((w) => w.codecs && !/mp4a|ac-3|ec-3|opus|mp3|flac/i.test(w.codecs) && !w.sound);
    return { list: this.ways(films.map((w) => ({ ...w, all: true, tracks: [track(w.url), ...(sound(w) && sound(w).url !== w.url ? [track(sound(w).url)] : [])] })), silent ? null : [track(by || least.url)], one.track.long, it), long: one.track.long };
  }

  /** Files with only the picture or only the sound, which a player asks for bit by bit. */
  async halves(it, files) {
    if (!files.length) return null;
    const all = (await Promise.all(files.slice(0, 24).map(async (x) => ({ url: x.url, ...await this.file(it, x.url) })))).filter((f) => f.known && near(f.long, it.film.long));
    if (all.some((f) => f.locked)) return { no: LOCKED };
    const track = (f) => ({ pieces: [{ url: f.url, dur: f.long }], ext: 'mp4', size: f.size }), sound = all.filter((f) => f.audio && !f.video).sort((a, b) => b.size - a.size)[0], films = all.filter((f) => f.video);
    return films.length ? { list: this.ways(films.map((f) => ({ w: f.w, h: f.h, codecs: f.codec || '', rate: f.size / f.long * 8, tracks: [track(f), ...(!f.audio && sound ? [track(sound)] : [])] })), sound ? [track(sound)] : films[0].audio ? [track(films.at(-1))] : null, it.film.long, it), long: it.film.long } : null;
  }

  /** One line for each quality, the best first. Where one comes in two kinds, H.264 is taken: every PC plays it. */
  ways(films, sound, long, it) {
    const kind = (f) => (/avc|^$/.test(f.codecs) ? 2 : /vp0?9|av01/.test(f.codecs) ? 1 : 0), by = new Map();
    for (const f of films.sort((a, b) => kind(b) - kind(a) || b.rate - a.rate)) { const n = linesOf(f.w, f.h) || (films.length < 2 ? linesOf(it.film.w, it.film.h) : 0) || `${Math.round(f.rate / 1000)} kbit/s`; if (!by.has(n)) by.set(n, f); }
    const sizeOf = (l) => { const known = l.reduce((s, t) => s + (t.size || 0), 0); return known || l.reduce((s, t) => s + (t.rate || 0), 0) * long / 8; };
    const l = [...by].sort((a, b) => (+b[0] || 0) - (+a[0] || 0) || b[1].rate - a[1].rate).slice(0, 6).map(([n, f]) => ({ name: typeof n === 'number' ? `${n}p` : f.rate ? n : 'Video', size: f.all ? f.rate * long / 8 : sizeOf(f.tracks), sure: f.tracks.every((t) => t.size), tracks: f.tracks, long }));
    if (sound) l.push({ name: 'Audio only', sound: true, size: sizeOf(sound), sure: sound.every((t) => t.size), tracks: sound, long });
    return l;
  }

  /* ---------- saving ---------- */
  async save(id, i) {
    const it = this.found.get(id), way = it && (await it.ways).list?.[i];
    if (!way) return;
    if (way.file) {
      if (!it.wc.isDestroyed()) { this.names.set(way.file, `${it.name}.${/^(mp4|webm|mov|m4v|mkv|ogv)$/.test(extOf(way.file)) ? extOf(way.file) : 'mp4'}`); it.wc.downloadURL(way.file, { headers: { Referer: it.film.page.split('#')[0] } }); }
      return;
    }
    this.begin(it, way);
  }
  begin(it, way) {
    const item = new Film(this, it, way);
    this.takes.get(it.ses)?.(item, it.wc.isDestroyed() ? undefined : it.wc);
    item.begin();
    return item;
  }
  /** A better name for a file than the one in its address. */
  nameOf(item) { const [url] = item.getURLChain(), n = this.names.get(url); this.names.delete(url); return n || item.getFilename(); }
}

/** A film on its way here. For the list of downloads and the circle it is like one of the engine's own downloads. */
class Film extends EventEmitter {
  constructor(films, it, way) {
    super();
    Object.assign(this, { films, it, way, film: true, state: 'progressing', paused: false, got: 0, dir: path.join(films.dir, `${Date.now()}-${++films.n}`), file: '', speeds: [] });
    this.name = `${it.name}.${way.sound ? 'm4a' : 'mp4'}`;
  }
  getURLChain() { return [`${this.way.tracks[0].list || this.way.tracks[0].pieces[0].url}#${this.way.name}`]; }
  getURL() { return this.it.page; }
  getFilename() { return this.name; }
  getSavePath() { return this.file; }
  setSavePath(f) { this.file = f; }
  setSaveDialogOptions(o) { this.asks = o; }
  getState() { return this.state; }
  isPaused() { return this.paused; }
  getReceivedBytes() { return this.got; }
  /** Before the end this is a guess, from the pieces that are here. */
  getTotalBytes() {
    const { jobs } = this;
    if (this.state === 'completed') return this.got;
    if (!jobs) return this.way.size || 0;
    let sum = 0;
    for (const t of this.tracks) { const l = t.jobs, have = l.filter((j) => j.done), all = l.reduce((s, j) => s + (j.dur || 0), 0), dur = have.reduce((s, j) => s + (j.dur || 0), 0), size = have.reduce((s, j) => s + j.got, 0); sum += have.length === l.length ? size : dur > 0 && all > 0 ? size / dur * all : l.reduce((s, j) => s + (j.size || 0), 0) || (this.way.size || 0) / this.tracks.length; }
    return Math.max(this.got, Math.round(sum));
  }
  getCurrentBytesPerSecond() { const l = this.speeds, a = l[0], b = l.at(-1); return l.length > 1 && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0; }
  /** The same once more, from the start. */
  again() { return this.films.begin(this.it, this.way); }

  tick() { const now = Date.now(); if (now - (this.told || 0) < 250) return; this.told = now; this.speeds = [...this.speeds, [now, this.got]].filter(([t]) => now - t < 6000); this.emit('updated', {}, 'progressing'); }
  end(state) {
    if (/^(completed|cancelled)$/.test(this.state)) return;
    this.state = state; this.stop?.abort(); this.maker?.kill();
    fs.rm(this.dir, { recursive: true, force: true, maxRetries: 5 }, () => {});
    this.emit('done', {}, state);
  }
  cancel() { this.end('cancelled'); }
  pause() { if (this.state !== 'progressing') return; this.paused = true; this.stop?.abort(); }
  resume() { if (/^(completed|cancelled)$/.test(this.state)) return; this.paused = false; this.state = 'progressing'; this.speeds = []; this.run(); }

  async begin() {
    if (this.asks) { const { filePath, canceled } = await dialog.showSaveDialog(this.asks); if (canceled || !filePath) return this.end('cancelled'); this.file = filePath; }
    this.emit('updated', {}, 'progressing');
    this.run();
  }
  async run() {
    if (this.running) { await this.running; if (this.paused || this.state !== 'progressing') return; }
    const { signal } = this.stop = new AbortController();
    this.running = this.work(signal).then(() => this.end('completed'), (e) => { if (signal.aborted || this.state !== 'progressing') return; this.state = 'interrupted'; this.why = e; this.emit('updated', {}, 'interrupted'); }).finally(() => { this.running = null; });
  }
  async work(signal) {
    const { films, it, dir } = this;
    await fs.promises.mkdir(dir, { recursive: true });
    if (!this.jobs) {
      const tracks = [];
      for (const [i, t] of this.way.tracks.entries()) {
        let track = t;
        if (t.list) { const l = await films.text(it, t.list), x = hls(l.text, l.url); if (!x?.track || x.live) throw new Error('no pieces'); ({ track } = x); }
        const jobs = [], maps = new Map(), add = (p) => { const j = { url: p.url, from: p.from, to: p.to, dur: p.map === undefined && p.dur === undefined ? 0 : p.dur, file: path.join(dir, `${i}-${jobs.length}.part`), got: 0, size: track.pieces.length < 2 ? track.size : 0 }; jobs.push(j); return j; };
        for (const p of track.pieces) { if (p.map && !maps.has(p.map)) maps.set(p.map, add({ ...p.map, dur: 0 })); add(p).map = p.map ? maps.get(p.map) : null; jobs.at(-1).cut = p.cut; }
        tracks.push({ ...track, jobs, maps: new Set(maps.values()) });
      }
      this.tracks = tracks; this.jobs = tracks.flatMap((t) => t.jobs);
    }
    const left = this.jobs.filter((j) => !j.done), stop = new AbortController(), both = AbortSignal.any([signal, stop.signal]);
    try { await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let j; (j = left.shift());) await this.fetch(j, both); })); } catch (e) { stop.abort(); throw e; }
    signal.throwIfAborted();
    await this.join(signal);
  }
  /** One piece. When the connection breaks it goes on where it was, if the site lets it. */
  async fetch(j, signal) {
    for (let n = 0; ; n++) {
      signal.throwIfAborted();
      const still = new AbortController();
      let late = 0, out = null;
      const alive = () => { clearTimeout(late); late = setTimeout(() => still.abort(), 30000); };
      try {
        alive();
        const from = (j.from || 0) + j.got, part = j.to !== undefined || from > 0, r = await this.films.get(this.it, j.url, { ...(part && { from, to: j.to }), signal: AbortSignal.any([signal, still.signal]) });
        if (r.status === 416 && j.got) { j.done = true; return; }
        if (!r.ok || (j.to !== undefined && r.status !== 206)) throw Object.assign(new Error(`${r.status}`), { code: r.status });
        if (j.got && r.status !== 206) { this.got -= j.got; j.got = 0; }
        const goes = +r.headers.get('content-length') || 0;
        if (this.jobs.length < 4 && goes && !r.headers.get('content-encoding')) j.size = j.got + goes;
        out = await fs.promises.open(j.file, j.got ? 'a' : 'w');
        for await (const b of r.body) { await out.write(b); j.got += b.length; this.got += b.length; n = 0; alive(); this.tick(); }
        j.done = true;
        return;
      } catch (e) {
        if (signal.aborted || e.code === 'ENOSPC' || n + 1 >= TRIES || /^4(0[0134]|10)$/.test(e.code)) throw e;
        await wait(500 * 2 ** n);
      } finally { clearTimeout(late); await out?.close(); }
    }
  }
  async join(signal) {
    const { dir, file, tracks } = this, ext = path.extname(file), from = [], own = path.join(dir, 'film');
    for (const [i, t] of tracks.entries()) {
      const l = t.jobs.filter((j) => !t.maps.has(j)), f = path.join(dir, `${i}.${t.ext === 'hls' ? 'm3u8' : l.length > 1 && t.ext !== 'webm' ? 'm3u8' : t.ext}`);
      if (f.endsWith('.m3u8')) await fs.promises.writeFile(f, hlsOf(l, (j) => path.basename(j.file)));
      else if (t.jobs.length === 1) await fs.promises.rename(t.jobs[0].file, f).catch((e) => { if (!fs.existsSync(f)) throw e; });
      else { const out = fs.createWriteStream(f); for (const j of t.jobs) for await (const b of fs.createReadStream(j.file)) if (!out.write(b)) await new Promise((r) => out.once('drain', r)); await new Promise((r) => out.end(r)); }
      from.push(f);
    }
    const made = await new Promise((yes, no) => {
      const m = this.maker = utilityProcess.fork(path.join(__dirname, 'join.js'), [], { serviceName: 'Hummingbird Video', stdio: 'ignore' }), gone = () => m.kill();
      m.on('message', ({ done, wrong }) => { if (done) yes(done); else if (wrong) no(new Error(wrong)); });
      m.once('exit', () => no(new Error('stopped')));
      signal.addEventListener('abort', gone, { once: true });
      m.postMessage({ from, out: own, sound: !!this.way.sound });
    }).finally(() => { this.maker?.kill(); this.maker = null; });
    const kind = path.extname(made.file);
    if (kind !== ext) this.file = freeName(path.dirname(file), `${path.basename(file, ext)}${kind}`);
    await fs.promises.rename(made.file, this.file).catch(async (e) => { if (e.code !== 'EXDEV') throw e; await fs.promises.copyFile(made.file, this.file); }); // the folder can be on another drive
    this.got = made.size;
  }
}

module.exports = { Films, Film };
