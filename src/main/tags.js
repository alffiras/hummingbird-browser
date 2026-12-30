'use strict';
/* Chooses the tags of a card. eye.js turns a picture and a text into 768 numbers, in such a way that what belongs together points the same
   way. words.json and words.bin hold the same numbers for some 1,600 things that can be seen, 430 topics a text can be about and 5,000 other
   words, made once by build/sight/make.py. A tag counts when a card is much more like it than cards mostly are.
   Nothing here knows a page or a file: numbers and words go in, tags come out. */
const fs = require('fs');
const path = require('path');
const { Subject, IS, CART, flat } = require('./subject');

const WIDTH = 768;
const LOOK = { least: 3.6, share: 0.45, dim: 0.9, own: 6, all: 8 }, READ = { hint: 2.4, more: 1, site: 2, least: 5, bare: 7.4, share: 0.42, own: 5 };
/** How sure the model is by itself that this belongs to that: 0 is one half. */
const surely = (cos) => 112.6 * cos - 16.77;
/** Words that mean too many things to point to the tag of the same name. */
const VAGUE = new Set(['windows', 'cloud', 'pop', 'rock', 'fish', 'bed', 'event', 'notes', 'desk', 'magic', 'english', 'arabic', 'map', 'beach', 'for kids', 'tablet', 'mouse', 'bag', 'icon', 'texture', 'template', 'exam', 'culture', 'nature', 'art', 'horse', 'hair', 'nails', 'interview', 'quotes', 'fantasy', 'romance', 'bird', 'cat', 'plants', 'traffic', 'album', 'bedroom', 'kitchen', 'train', 'comic', 'boat', 'spreadsheet', 'phone']);
/** Seen on nearly everything that is on a screen; and what a picture is, which may be said when the model is not so sure. */
const ALWAYS = new Set(['photo']), LOOSE = new Set(['night', 'neon', 'snow', 'black and white', 'car', 'bed', 'hat', 'fog', 'rain', 'sunset']);
/** On the small picture of a page these say how the picture was made, not what the page is about. */
const FRAME = new Set(['website', 'screenshot', 'text', 'thumbnail', 'icon', 'poster', 'typography', 'lettering', 'sign', 'social media post', 'landing page', 'mobile app', 'photo grid', 'collage', 'mockup', 'pattern', 'texture', 'gradient', 'blur', 'bokeh', 'product photo', 'slide', 'infographic', 'document', 'magazine', 'advertisement', 'photo', 'digital art', 'caricature', 'vector art', 'portrait', 'close-up', 'food photography', 'packaging', 'logo', 'book cover', 'album cover']);

/** Never guessed, only when it is said: the model finds them in every mosque and every town nearby. */
const SAID = new Set(['hajj', 'ramadan']);
/** Things that can be seen, but are mostly said in passing. */
const PASSING = new Set('photo text model face hands eyes view modern bright dark golden cute sad funny hill wall floor window door plate bowl cup jar bar shop market park square sign letter paper key lock ring glass metal plastic machine tools cards ball working reading writing running walking sitting flying jumping driving eating drinking singing shopping traveling studying fighting stage studio office school field stone water ice fire smoke space earth moon sun sky stars summer spring winter autumn rain snow night king queen giant angel worker artist crowd family couple man woman boy girl child bat seal mouse crow duck goose turtle shell cable monitor speaker lens tablet battery compass globe tank engine wheel table bench chair bed shelf mirror tie suit cap coat belt watch hat dome arch column gate fence roof building house home interior icon logo sticker stamp pattern texture game chart screenshot magazine code money warrior cinema wood tree box iron switch bolt nail screw hinge scales safe spotlight chain torch binder crane stop'.split(' '));

const AR = /[\u0600-\u06ff]/;
/** A text without what only decorates it, Arabic in one spelling. */
const plain = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[’']/g, '')
  .replace(/[^\p{L}\p{N}+#.&]+/gu, ' ').replace(/\.(?=\s|$)|(?<=\s|^)\.|&(?=\s|$)|(?<=\s|^)&/g, ' ').replace(/\s+/g, ' ').trim();
/** Its words, each in its plain form, with a space on both sides: an Arabic word without "the", "and", "in"; an English one without its s. */
const form = (s) => ` ${plain(s).split(' ').map((w) => (AR.test(w) ? w.replace(/^(?:[وف]?(?:[بكل]?ال|لل)|[وف](?=.{4}))/, '') : w.length > 3 && /s$/.test(w) && !/ss$|^canvas$/.test(w) ? w.slice(0, -1) : w)).join(' ')} `;
const times = (s, k) => { let n = 0; for (let i = s.indexOf(k); i >= 0; i = s.indexOf(k, i + k.length - 1)) n++; return n; };

class Tags {
  constructor(dir) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, 'words.json'), 'utf8')), b = fs.readFileSync(path.join(dir, 'words.bin'));
    const [seen, words, phrases, asks, d] = [0, 4, 8, 12, 16].map((o) => b.readUInt32LE(o)), n = seen + words;
    let at = 24;
    const some = (k) => { const f = new Float32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + 4 * k)); at += 4 * k; return f; };
    this.scale = b.readFloatLE(20);
    this.middle = some(n); this.spread = some(n); this.mean = some(j.topics.length); this.wide = some(j.topics.length); this.seenMean = some(d); this.topicMean = some(d);
    this.all = new Int8Array(b.buffer, b.byteOffset + at, (n + phrases + asks) * d); this.asks = n + phrases;
    this.groups = j.groups; this.seen = j.tags; this.isa = j.isa; this.words = j.words; this.wider = new Map(Object.entries(j.wider)); this.above = new Map(Object.entries(j.above)); this.forms = new Set(j.forms); this.sites = new Map(Object.entries(j.sites)); this.places = new Set(j.places); this.same_ = new Map(Object.entries(j.same));
    this.subject = new Subject(new Set(fs.readFileSync(path.join(dir, 'common.txt'), 'utf8').split('\n')));
    this.row = new Map([...j.tags.map((t) => t[0]), ...j.words].map((w, i) => [w, i]));
    const parents = new Set([].concat(...this.wider.values())); this.loose = (t) => parents.has(t) || LOOSE.has(t);
    let k = n; this.topics = j.topics.map(([t, c]) => { const o = { t, at: k, n: c, hints: [...new Set([...(j.hints[t] || []), ...(VAGUE.has(t) ? [] : [t])].map(form))] }; k += c; return o; });
    this.names = j.names.map(([t, l, ask]) => ({ t, ask, l: [...new Set(l.map(form))].filter((x) => x.trim()) }));
    this.known = new Set([...j.tags.map((t) => t[0]), ...j.topics.map((t) => t[0]), ...j.names.map((x) => x[0])]);
  }

  dot(v, i) { const { all } = this, at = i * WIDTH; let s = 0; for (let k = 0; k < WIDTH; k++) s += v.n[k] * all[at + k]; return s / (v.long * this.scale); }
  /** How much picture `v` is like word number `i`, against how much any picture is: 0 is ordinary, 4 is a lot. */
  like(v, i) { const near = this.dot(v, i); return { near, z: (near - this.middle[i]) / this.spread[i], sure: surely(near) }; }
  /** How much two tags mean the same, 0 to 1. `mean` is what all of them have in common. */
  same(a, b, mean) { const { all, scale } = this; let s = 0, x = 0, y = 0; for (let k = 0; k < WIDTH; k++) { const p = all[a * WIDTH + k] / scale - mean[k], q = all[b * WIDTH + k] / scale - mean[k]; s += p * q; x += p * p; y += q * q; } return s / Math.sqrt(x * y || 1); }
  /** What a tag always is as well: a labrador is a dog and an animal. */
  up(t, map, s = new Set()) { for (const u of map.get(t) || []) if (!s.has(u)) { s.add(u); this.up(u, map, s); } return s; }

  /* ---------- a picture ---------- */
  /** What is on a picture, the surest first: [{ t, sure }]. `page` is for the small picture of a page: only what is certain, and nothing about how it was made. */
  look(v, { page = false } = {}) {
    const { groups, seen, wider } = this, n = {}, out = [], P = LOOK;
    let l = seen.map(([t, g, least], i) => { const o = this.like(v, i); return { t, g, i, z: o.z, sure: o.sure, by: o.z + 0.5 * (o.sure + 4), v: o.z + 0.5 * (o.sure + 4), least }; }).filter((o) => !ALWAYS.has(o.t));
    const first = [...l].sort((a, b) => b.by - a.by)[0], top = first.by;
    const certain = (o) => o.sure >= (o.least ?? (this.loose(o.t) ? -6.4 : this.up(o.t, wider).has('animal') ? -3.3 : out.length ? -4.6 : -5.2));
    /* a second animal has to be really there: most often it is only what the first one looks like too */
    const twin = (o) => { const a = this.up(o.t, wider); return a.has('animal') && out.some((x) => { const b = this.up(x.t, wider); return b.has('animal') && !b.has(o.t) && !a.has(x.t); }) && (o.sure < -2 || o.by < 0.6 * top); };
    l = l.filter((o) => o.v > 1);
    while (out.length < P.own) {
      l = l.filter((o) => (n[o.g] || 0) < groups[o.g][1] && certain(o) && !twin(o)).sort((a, b) => b.v - a.v);
      const o = l.shift();
      if (!o || o.v < Math.max(P.least, P.share * top)) break;
      if (out.length && o.v < (this.loose(o.t) ? 3.9 : 4.4)) continue; // beside another it has to be surer
      out.push(o); n[o.g] = (n[o.g] || 0) + 1;
      const ups = this.up(o.t, wider); // what looks like this one is explained by it already
      for (const q of l) if (!ups.has(q.t)) q.v -= P.dim * Math.max(0, this.same(o.i, q.i, this.seenMean) - 0.35) / 0.65 * Math.max(o.by, 0) * (q.g === o.g ? 1.3 : 1);
    }
    if (page) return out.filter((o) => !FRAME.has(o.t) && (o.sure > -2.6 || (this.loose(o.t) && o.by > 5.5)));
    return out.length ? out : [first];
  }

  /* ---------- a text ---------- */
/** What is known about a site: [what it is about, what it is called]. */
  about(url) { let h = ''; try { h = new URL(url).hostname.replace(/^www\.|^m\./, ''); } catch { return []; } const p = h.split('.'); return this.sites.get(p.slice(0, 2).join('.')) || p.slice(0, -1).map((x) => this.sites.get(x)).find(Boolean) || []; }
  site(url) { return this.about(url)[0] || ''; }

  /** The names in a text that are a tag. One inside a longer one is not meant: "Swift" in "Taylor Swift". `v` settles what a word with two meanings means here. */
  named(text, v) {
    let s = text; const l = [];
    for (const [k, o] of this.names.flatMap((o) => o.l.map((k) => [k, o])).sort((a, b) => b[0].length - a[0].length)) {
      const at = s.indexOf(k);
      if (at < 0) continue;
      if (o.ask >= 0 && !(v && this.dot(v, this.asks + o.ask) > this.dot(v, this.asks + o.ask + 1) + 0.01)) continue;
      s = s.replaceAll(k, ' \u0000 '); if (!l.some((x) => x.t === o.t)) l.push({ t: o.t, at });
    }
    return l.sort((a, b) => a.at - b.at).map((x) => x.t);
  }

  /** What a text is about, the surest first: [{ t, x }]. `v` are its numbers; `head` is its title, `more` the words after that, which count less; `site` what the site is known for. */
  read(v, { head = '', more = '', site = '' }) {
    const P = READ, h = form(head), m = form(more), { topics } = this;
    const near = topics.map((o) => { let best = -1; for (let i = 0; i < o.n; i++) best = Math.max(best, this.dot(v, o.at + i)); return best; }), mid = near.reduce((a, x) => a + x, 0) / near.length;
    const f = topics.map((o, i) => {
      let said = 0, k = 0;
      for (const w of o.hints) if (h.includes(w)) k += k ? P.more : P.hint; else if (m.includes(w)) said++;
      if (!k && said) k = Math.min(2, said) * 0.8;
      const x = (near[i] - mid - this.mean[i]) / this.wide[i], s = site === o.t ? P.site : 0;
      k = Math.min(k, P.hint + 2 * P.more);
      return { t: o.t, i: o.at, x, k, s, v: x + k + s };
    }), top = Math.max(...f.map((o) => o.v)), out = [];
    let l = f.filter((o) => !this.forms.has(o.t) && o.v > 1 && (o.k || !SAID.has(o.t)));
    while (out.length < P.own) {
      const o = l.sort((a, b) => b.v - a.v).find((q) => q.v >= Math.max(q.k || q.s ? P.least : P.bare, P.share * top) && (q.x > 1.5 || q.k > P.hint));
      if (!o) break;
      l = l.filter((q) => q !== o); out.push(o);
      for (const q of l) q.v -= Math.max(0, this.same(o.i, q.i, this.topicMean) - 0.12) * o.x * (q.k ? 0.5 : 1);
    }
    const forms = f.filter((o) => this.forms.has(o.t) && (o.k || o.s || o.x > 8) && o.x >= (o.s ? 0.8 : 2) && o.v >= (o.k ? 4 : 5)).sort((a, b) => b.v - a.v).slice(0, 2);
    if (!out.length && !forms.length) { const g = f.filter((q) => q.k || !SAID.has(q.t)).sort((a, b) => b.v - a.v), o = g.find((q) => q.k && q.x >= 0.4) || g.find((q) => q.x >= 4.5); if (o) out.push(o); }
    return { about: out, forms };
  }

  /** Things a text names that it is really about: of all that can be seen, they are among the few that go best with it. */
  things(v, head) {
    const h = form(head), l = this.seen.map(([t], i) => [t, i]).filter(([t]) => !PASSING.has(t) && h.includes(form(t)));
    if (!l.length) return [];
    const all = this.seen.map((_, i) => this.dot(v, i));
    return l.map(([t, i]) => [t, all.filter((x) => x > all[i]).length]).filter(([t, n]) => n <= (t.includes(' ') ? 3 : 1)).sort((a, b) => a[1] - b[1]).map((x) => x[0]).filter((t, i, m) => !m.some((o) => o !== t && ` ${o} `.includes(` ${t} `))).slice(0, 2);
  }

  /** Names a long text comes back to, even when its title doesn't say them. Only those that mean one thing. A place only counts in a real article, one at most: pages name the
      town a visitor is in, the shops they have and the languages they speak. */
  back(body, head = '') {
    const s = form(body), h = form(head), long = s.length > 1500, l = this.names.filter((o) => o.ask < 0).map((o) => [o.t, Math.max(...o.l.map((k) => times(s, k))), o.l.some((k) => h.includes(k))]).filter(([t, n, on]) => !on && n >= (this.places.has(t) ? 5 : 3) && (long || !this.places.has(t))).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    const at = l.find((t) => this.places.has(t)); return l.filter((t) => !this.places.has(t) || t === at).slice(0, 2);
  }
  /** With what they always are as well, as long as there is room. */
  whole(l, map, most) { const out = l.slice(0, most); for (const t of l) for (const u of this.up(t, map)) if (out.length < most && !out.includes(u)) out.push(u); return out; }
  /** The places a tag is in or is itself: the Burj Khalifa is in Dubai and the Emirates. */
  where(t) { return [t, ...this.up(t, this.wider), ...this.up(t, this.above)].flatMap((x) => [x, ...this.up(x, this.above)]).filter((x) => this.places.has(x)); }
  /** What contradicts what stands before it goes: a thing is in one country. `sure` are names from the title, which may be of two. */
  settled(l, sure) {
    const out = [], lands = new Set();
    for (const t of l) {
      const w = this.where(t), land = w.at(-1);
      if (land && lands.size && !lands.has(land) && !sure.includes(t) && !w.some((x) => lands.has(x))) continue;
      for (const x of w) lands.add(x);
      out.push(t);
    }
    return out;
  }
  /** One word for one thing: "gaming" and "game" are video games. */
  once(l) { return [...new Set(l.map((t) => this.same_.get(t) || t))]; }

  /** The tags of a card from everything that is known about it. `page` is a page itself, `shot` a clip of one, `written` what the person wrote. `v` and `q` are the numbers of its picture and
      of its words, `head` and `more` those words, `title` its whole title, `body` its text, `words` those inside a clip, `is` what the page says it is ({ sort, name, brand, shop, big }). */
  card({ page, shot, written, head = '', more = '', title = '', body = '', words = '', say = '', url = '', price = '', kind = '', is = {}, v, q }) {
    const { subject } = this, web = page || shot, asked = web ? Subject.asked(url) : '', sort = web && !asked ? Subject.sort(url, is.sort) || (kind === 'thing' ? 'product' : '') : '', work = sort && sort !== 'product' && sort !== 'recipe';
    const [topic = '', brand = ''] = web ? this.about(url) : [], front = web && /^https?:\/\/[^/]+\/?$/.test(url), full = page || (shot && words.split(/\s+/).length >= 12);
    const seen = v ? this.picture(v, { page: full }) : [], some = !full && seen.length > 0 && !written;
    const near = q ? this.read(q, { head, more, site: { recipe: 'recipe', book: 'book' }[kind] || topic }) : { about: [], forms: [] };
    const named = this.named(form(head), q).slice(0, 3), sure = [...named];
    if (is.big) for (const t of this.named(form(is.big), q)) if (named.length < 4 && !named.includes(t) && !this.places.has(t)) named.push(t);
    let own = [];
    if (asked) { if (!named.length && asked.split(' ').length < 4 && subject.word(asked)) own = [subject.short(asked)]; }
    else if (work) own = [subject.name(is.name || title, sort)];
    else if (sort === 'product') own = named.some((t) => !this.places.has(t)) ? [] : [((flat(`${title} ${is.name}`).includes(flat(is.brand)) || this.named(form(is.brand), q).length) && subject.short(is.brand || '')) || subject.make(is.name || title)]; // a seller nobody knows, who isn't named in it, is no brand
    else if (!written && !front) own = subject.inside(title, `${body} ${say} ${words}`);
    const site = flat(brand), host = flat((/^https?:\/\/([^/:]+)/.exec(url)?.[1] || '').replace(/^www\./, ''));
    own = own.filter((t) => { if (!t || (flat(t).length > 2 && (flat(t) === site || host.startsWith(flat(t))))) return false; const k = this.named(form(t), q); for (const x of k) if (!named.includes(x)) named.push(x); return !k.length; });
    const shop = !work && !front && !asked && (sort === 'product' || !!price || !!is.shop || topic === 'shopping' || (shot && CART.test(words)));
    if (own.length || named.length || seen.length || shop) near.about = near.about.filter((o) => o.v >= 4.5 && (o.k || o.s || o.x >= 4.5)); // with something certain to say, a guess is not needed
    const things = q ? this.things(q, head).filter((t) => !named.includes(t)) : [], { about, forms } = near, first = about[0]?.t, places = shop ? [] : named.filter((t) => this.places.has(t)), names = named.filter((t) => !this.places.has(t));
    const said = [...(front && topic ? [topic] : []), ...own, ...names, ...(first ? [first] : []), ...(work && IS[sort] ? [IS[sort]] : []), ...(shop ? ['shopping'] : []), ...places, ...(brand && !front ? [brand] : []), ...things, ...forms.map((x) => x.t), ...about.slice(1, some ? 2 : 5).map((x) => x.t), ...(body && !asked && !shop ? this.back(body, head) : [])];
    const l = some ? [...seen.slice(0, 4), ...said, ...seen.slice(4)] : [...said.slice(0, 7), ...seen, ...said.slice(7)];
    const all = this.settled(this.once([...l, ...l.flatMap((t) => [...this.up(t, this.above)])]), sure);
    return (all.includes('video games') && !/^(film|series)$/.test(sort)) || (all.includes('tv series') && is.sort !== 'Movie') ? all.filter((t) => t !== 'movie') : all; // the trailer of a game
  }

  picture(v, o) { return this.whole(this.look(v, o).map((x) => x.t), this.wider, LOOK.all); }
}

/** The numbers of a card, kept as text of one byte each, and back. */
const pack = (y) => { const most = y.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9); return Buffer.from(Int8Array.from(y, (v) => Math.round(v / most * 127)).buffer).toString('base64'); };
const opened = new Map();
function open(s) {
  let v = opened.get(s);
  if (!v) { const b = Buffer.from(s, 'base64'), n = new Int8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); v = { n, long: Math.sqrt(n.reduce((a, x) => a + x * x, 0)) || 1 }; if (opened.size > 3000) opened.clear(); opened.set(s, v); }
  return v;
}
/** How much two cards are alike, 0 to 1. */
const alike = (a, b) => { let s = 0; for (let k = 0; k < WIDTH; k++) s += a.n[k] * b.n[k]; return s / a.long / b.long; };

module.exports = { Tags, Subject, form, plain, pack, open, alike, WIDTH };
