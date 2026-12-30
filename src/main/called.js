'use strict';
/* A proper name for a downloaded picture. Many sites give theirs only a number, such as 5e7ff54e6abd2bd3376820850846640f.jpg. Such a name, and no other,
   is replaced: by what the page says about the picture (src/preload/page.js), and when it says nothing by what can be seen on it (sight.js, and
   the names in src/sight/called.txt). All of it happens on the PC. */
const fs = require('fs');
const path = require('path');
const { ipcMain, nativeImage } = require('electron');
const { brief } = require('./brief');

const DIR = path.join(__dirname, '../sight'), D = 768;
const KINDS = /\.(jpe?g|jfif|jpe|png|gif|webp|bmp|avif|heic|tiff?|svg)$/i, LONG = 64, ASKED = 400, PATIENCE = 5000;
/** Words that stand in the names of all kinds of pictures and tell nothing about any of them. */
const EMPTY = new Set(`image images img imgs imgres photo photos foto picture pictures pic pics pict download downloads downloaded unnamed untitled unknown noname file files default original originals orig large medium small thumb thumbs thumbnail
  full fullsize size sized hq hd uhd sd maxresdefault hqdefault sddefault mqdefault index media asset assets main web header hero banner featured avatar profile user copy final version scaled resized resize crop cropped screen res resolution jpg jpeg jfif png webp gif avif bmp svg
  temp tmp upload uploads uploaded attachment blob content static cdn slide page item items product gallery fit fill width height max min auto format quality optimized compressed edited edit export exported output result generated get show view display preview square
  frame group rectangle design object layer the and for with from your our this that new old alt null undefined none nan www http https com net org html php aspx pexels unsplash pixabay freepik istock istockphoto shutterstock gettyimages adobestock stock stockphoto depositphotos alamy dreamstime pinterest pinimg
  normal standard mobile desktop retina lossy lossless progressive master base raw data src url uri link node number num code hash uuid guid key token sample placeholder img_ dsc dscf dscn pxl mvimg click tap zoom enlarge close open loading icon text`.split(/\s+/));
const CAMERA = /^(img|dsc|dscf|dscn|pxl|mvimg|p|gopr|dji|sam|vid)[_-]?\d{3,}|^\d{8}[_-]\d{6}/i;
/** Names from the list that are not to be shortened: the museum of the future, coffee with latte art. */
const WHOLE = / of (?:the |pisa|china)|^christ |latte art/;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

const PERSON = /^(person|people|portrait|group of people|family|couple|crowd of people|child|baby$|baby sleeping|face|eyes?$)/, UNKIND = /\b(monkey|gorilla|chimpanzee|orangutan|baboon|lemur|(?<!guinea )pig|cow|hippo|rhino|whale|mouse|snake|toad|monster|zombie|alien|skeleton|skull|clown|scarecrow|mannequin|doll|witch|ghost|robot)\b/;

let book = null, late = 0;
/** The words people use, to tell them from letters thrown together. Not kept for longer than a minute. */
function known() {
  clearTimeout(late); late = setTimeout(() => { book = null; }, 60000); late.unref?.();
  if (book) return book;
  const j = JSON.parse(fs.readFileSync(path.join(DIR, 'words.json'), 'utf8')), words = new Set(), parts = new Set();
  for (const s of [...j.words, ...j.tags.map((t) => t[0]), ...j.topics.map((t) => t[0]), ...j.names.flatMap((n) => n[1]), ...Object.keys(j.isa)]) for (const w of s.toLowerCase().split(/[^a-z]+/)) if (w.length > 2) { words.add(w); const x = `^${w}$`; for (let i = 0; i + 3 <= x.length; i++) parts.add(x.slice(i, i + 3)); }
  return book = { words, parts };
}
/** Whether letters without a gap are a word, or could be one, such as the name of a place. */
function word(w) {
  w = w.toLowerCase();
  if (w.length < 3 || EMPTY.has(w)) return false;
  const { words, parts } = known();
  if (words.has(w) || (/s$/.test(w) && words.has(w.slice(0, -1)))) return true;
  if (w.length < 5 || /^[a-f]+$/.test(w) || !/[aeiouy]/.test(w)) return false;
  const x = `^${w}$`; let n = 0;
  for (let i = 0; i + 3 <= x.length; i++) if (parts.has(x.slice(i, i + 3))) n++;
  return n / (x.length - 2) >= 0.8;
}

/** Whether a file's name tells something about what is in it. */
function says(name) {
  let s = String(name || '');
  try { s = decodeURIComponent(s); } catch {}
  s = s.normalize('NFKC'); while (KINDS.test(s)) s = s.replace(KINDS, '');
  if (/(?![A-Za-z])\p{L}(\p{M}*(?![A-Za-z])\p{L})+/u.test(s.normalize('NFD').normalize('NFC').replace(/[\u00c0-\u024f]/g, 'a'))) return true; // Arabic, Chinese and others: nobody makes numbers out of those
  s = s.normalize('NFD').replace(/\p{M}/gu, '');
  for (const t of s.replace(/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/gi, ' ').split(/[^A-Za-z0-9]+/)) {
    const m = /^(?:\d{1,4})?([A-Za-z]+)(?:\d{1,4})?$/.exec(t);
    if (!m) continue; // letters and digits mixed
    const l = m[1].match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+/g) || [];
    if (l.length > 2 && m[1].length / l.length < 3.4) continue; // GfKxQWXcAAb
    if (l.some(word) || (l.length > 1 && word(m[1]))) return true;
  }
  return false;
}

/** What a page says about a picture, as the name of a file. Empty when it says nothing. */
function fine(text) {
  let s = String(text || '').normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufe0f]|\p{Extended_Pictographic}/gu, '').replace(/[\s\x00-\x1f\x7f]+/g, ' ').trim();
  if (/^(https?:|data:|blob:|www\.)/i.test(s)) return '';
  s = s.replace(/^(?:free|premium|stock) (?:ai )?(?:photo|vector|psd|image|picture|illustration)s?\s*[|:–—-]\s*/i, '');
  /* What sites put before it by themselves: Pinterest "This may contain: ", Facebook and Instagram "Photo by … May be an image of " */
  s = s.replace(/^.*\bmay (?:contain|be)\b:?\s*/i, '').replace(/^(?:an? |the )?(?:close-?up |stock |generated |ai |black and white )?(?:image|photo|picture|photograph|graphic|screenshot|illustration)s? (?:of|showing|that shows|depicting)\s+/i, (m) => (/screenshot|illustration/i.test(m) ? m : '')).replace(/^(?:pin on |(?:image|photo|picture|generated image|alt|caption|pin|description)\s*[:–—-]\s*)/i, '').replace(/^text (?:that says|saying)\s*/i, '');
  while (KINDS.test(s)) { s = s.replace(KINDS, ''); if (!/\s/.test(s)) s = s.replace(/[-_+.]+/g, ' '); }
  s = s.replace(/["“”„«»`]|(?<!\p{L})['‘’]|['‘’](?!\p{L})/gu, '').replace(/\s*[|]\s*/g, ' - ').replace(/(?<=\d):(?=\d)/g, '.').replace(/\s*:\s*/g, ', ').replace(/\s+[/\\]\s+/g, ' - ').replace(/[/\\]/g, '-').replace(/\b(\w) - (?=\w)/g, '$1-').replace(/[<>?*]+/g, ' ').replace(/#(?=\p{L})/gu, '').replace(/\s+/g, ' ').replace(/^[\s.,;!·•–—_-]+/, '');
  const end = s.search(/[.!؟。]\s/); if (end >= 12) s = s.slice(0, end); // the first sentence is enough
  s = brief(s.replace(/(?:^|,| and| or)\s*(?:indoor|outdoor)s?$/i, ''));
  if (s.length > LONG) { const cut = s.slice(0, LONG + 1), at = cut.lastIndexOf(' '); s = at > 24 ? cut.slice(0, at) : [...cut].slice(0, LONG).join('').replace(/[\ud800-\udbff]$/, ''); s = s.replace(/(?:[\s,;&+–—-]+(?:an?|the|of|with|on|and|in|at|for|to|from|by|is|are|or|as|its|his|her|their|that|which|under|over|into))+$/i, ''); }
  s = s.replace(/^(?:[Aa]n?|[Tt]he) (?=\p{Ll})/u, '').replace(/[\s.,;:&·•–—_-]+$/, '').trim();
  if (!s || RESERVED.test(s) || !says(s)) return '';
  return s[0].toUpperCase() + s.slice(1);
}

/** Finds a name by what is on a picture. `v` are the numbers of the picture. */
class Names {
  constructor() {
    const b = fs.readFileSync(path.join(DIR, 'called.bin')), n = this.n = b.readUInt32LE(0); this.scale = b.readFloatLE(4);
    const some = (at) => new Float32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + 4 * n));
    this.middle = some(8); this.spread = some(8 + 4 * n); this.all = new Int8Array(b.buffer, b.byteOffset + 8 + 8 * n, n * D);
    this.l = fs.readFileSync(path.join(DIR, 'called.txt'), 'utf8').split('\n').map((s, i) => { const [name, bare] = s.split('|'); return { name, bare: bare === undefined ? i : +bare }; });
  }
  /** How sure it is about every name, the surest first. */
  rank(v) {
    const { all, middle, spread, scale } = this;
    return this.l.map((o, i) => { let s = 0; for (let k = 0; k < D; k++) s += v.n[k] * all[i * D + k]; s /= v.long * scale; const sure = 112.6 * s - 16.77; return { ...o, i, sure, by: (s - middle[i]) / spread[i] + 0.5 * (sure + 4) }; });
  }
  /** The surest one, or nothing when none is sure. A person is never called an animal or a monster: where there may be one, such names don't count. */
  pick(v) {
    const l = this.rank(v).sort((a, b) => b.by - a.by), person = l.some((o) => PERSON.test(o.name) && o.sure > -6.5), best = l.find((o) => !(person && UNKIND.test(o.name)));
    return best && best.sure >= -5.6 && best.by >= 3.5 ? best.name : '';
  }
}

class Called {
  /** `sight` looks at pictures, `draw` turns one that only a page can read into one that anything can. */
  constructor({ sight, draw }) {
    Object.assign(this, { sight, draw }); this.ready = new Map(); this.asked = new Map(); this.n = 0;
    ipcMain.on('page:called', (e, n, l) => this.asked.get(n)?.(e.sender, l));
  }

  /** Whether this file is a picture that needs a name. One the person picked on a page may also have the number a camera gave it; one a site hands over may be their own. */
  wants(name, mime, picked) { return (/^image\//.test(mime) || KINDS.test(name)) && !says(name) && (picked || !CAMERA.test(name)); }

  /** What page `wc` says about the picture with this address: the first that can be a name. `pressed`: the page itself may have begun it, and then what was pressed there last tells which one is meant. */
  ask(wc, url, name, pressed) {
    if (!wc || wc.isDestroyed()) return Promise.resolve('');
    return new Promise((done) => {
      const n = ++this.n, end = (s) => { clearTimeout(t); this.asked.delete(n); done(s); }, t = setTimeout(() => end(''), ASKED);
      let frames = []; try { frames = wc.mainFrame.framesInSubtree.slice(0, 40); } catch {}
      let left = frames.length;
      this.asked.set(n, (from, l) => { if (from !== wc) return; const s = Array.isArray(l) ? l.slice(0, 12).map((x) => fine(String(x).slice(0, 2000))).find(Boolean) : ''; if (s || --left <= 0) end(s || ''); });
      if (!left) return end('');
      for (const f of frames) try { f.send('page:called', n, url.length < 8e6 ? url : '', String(name || '').replace(KINDS, ''), !!pressed); } catch { left--; }
    });
  }

  /** The same before the download begins, for a picture that is picked on a page. */
  async before(wc, url) { const s = await this.ask(wc, url, '', false); if (s) { this.ready.set(url, s); setTimeout(() => this.ready.delete(url), 20000).unref?.(); } }
  taken(url) { const s = this.ready.get(url); this.ready.delete(url); return s || ''; }

  /** What is on the picture in this file. Empty when nothing sure can be said. */
  async look(file) {
    const bytes = await fs.promises.readFile(file), kind = path.extname(file).slice(1).toLowerCase();
    if (!bytes.length || bytes.length > 40e6) return '';
    let img = nativeImage.createFromBuffer(bytes);
    if (img.isEmpty()) { const d = await this.draw(`data:image/${kind === 'svg' ? 'svg+xml' : kind || 'webp'};base64,${bytes.toString('base64')}`); img = nativeImage.createFromDataURL(d?.jpg || 'data:,'); }
    if (img.isEmpty() || Math.min(...Object.values(img.getSize())) < 24) return '';
    const { open } = require('./tags'), v = open(await this.sight().see(img));
    return new Names().pick(v);
  }
  /** The name for a picture that has arrived: what the page said, or what is on it. Not waited for longer than a moment. */
  async name(said, file) {
    const s = await said;
    if (s) return s;
    const seen = await Promise.race([this.look(file).catch(() => ''), new Promise((r) => setTimeout(r, PATIENCE, ''))]);
    const short = WHOLE.test(seen) ? seen : brief(seen);
    return short && short[0].toUpperCase() + short.slice(1);
  }
}

/** A kind of ending that Windows gives to pictures it is not sure about becomes the usual one. */
const ending = (file) => path.extname(file).replace(/^\.(jfif|jpe)$/i, '.jpg');

module.exports = { Called, Names, says, fine, ending };
