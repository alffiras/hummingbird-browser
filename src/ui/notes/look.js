'use strict';
/* What the cards in Notes look like, what each kind is called, how a typed text becomes a card, and how cards are filtered.
   Nothing here changes a card. `D` is what it needs of the bar (app.js). */
Object.assign(I, {
  picture: '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="m4.500 16 4.500-4 4 3.500 3-2.500 3.500 3"/><circle cx="15" cy="9.500" r="1.200"/>', quote: '<path d="M10 7c-3 1-4.500 3-4.500 6v4H10v-4.500H7.500M18.500 7c-3 1-4.500 3-4.500 6v4h4.500v-4.500H16"/>',
  words: '<path d="M5 6h14M5 10.500h14M5 15h9M5 19h6"/>', todo: '<path d="m5 7 1.500 1.500L9.500 5M13 7h6M5 16l1.500 1.500 3-3.500M13 16h6"/>', page: '<path d="M7 4h7l4 4v12H7z"/><path d="M10 12h5M10 15.500h5"/>',
  video: '<rect x="4" y="5.500" width="16" height="13" rx="3"/><path d="m10.500 9.500 4 2.500-4 2.500z"/>', book: '<path d="M12 7c-2-1.500-4.500-2-8-2v13c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V5c-3.500 0-6 .5-8 2zM12 7v13"/>',
  recipe: '<path d="M5 11h14a7 7 0 0 1-14 0zM9 20h6M9 4c-1 1.500 1 2.500 0 4M14 4c-1 1.500 1 2.500 0 4"/>', thing: '<path d="M4 5h2l2 10h9.500l2-7H7"/><circle cx="9" cy="19" r="1.200"/><circle cx="17" cy="19" r="1.200"/>',
  web: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c5.500 5 5.500 11 0 16M12 4c-5.500 5-5.500 11 0 16"/>', tag: '<path d="M4 5h7l9 9-6 6-10-9z"/><path d="M8 9h.010" stroke-width="2.600"/>', stack: '<path d="m12 4 8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4"/>',
  turn: '<path d="m6 9.500 6 6 6-6"/>', bin: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13"/>', seek: '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', all: '<path d="M5 5h6v8H5zM13 5h6v5h-6zM13 12h6v7h-6zM5 15h6v4H5z"/>',
});
window.NoteLook = (D) => {
  const { esc, ic } = D;
  /* the first is what it is called, the others are the words it is found by */
  const KIND = {
    shot: ['Shots', 'shot', 'shots', 'clip', 'clips'], note: ['Notes', 'note', 'notes'], picture: ['Pictures', 'picture', 'pictures', 'photo', 'photos', 'image', 'images'], quote: ['Quotes', 'quote', 'quotes'],
    words: ['Words from pages', 'words', 'highlight', 'highlights'], todo: ['Lists', 'list', 'lists', 'todo', 'to-do', 'todos'], colour: ['Colours', 'colours', 'colour', 'color', 'colors', 'palette'], page: ['Pages to read', 'page', 'pages', 'article', 'articles'],
    video: ['Videos', 'video', 'videos', 'film', 'films'], book: ['Books', 'book', 'books'], recipe: ['Recipes', 'recipe', 'recipes'], thing: ['Things to buy', 'thing', 'things', 'shopping', 'product'],
  };
  const kindIcon = (k) => ic(k === 'shot' ? 'clip' : k);
  const HUE = { red: '#d8262f', orange: '#f0923a', yellow: '#ffcf4d', green: '#3f8a4a', blue: '#1f6fb5', purple: '#8e6bf2', pink: '#f3a6b5', brown: '#7a4a2b', white: '#ffffff', black: '#1c1613' };
  const PALE = ['#ffd9d2', '#ffe08a', '#cfe8c6', '#c5e2f5', '#e3d6fb'];
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  /* as people type it: café is also cafe, and أحمد is also احمد */
  const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

  /* ---------- days ---------- */
  const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
  const days = (c) => Math.round((midnight(Date.now()) - midnight(c.at)) / 864e5); // since it was kept, by the calendar
  const months = (c) => { const a = new Date(), b = new Date(c.at); return (a.getFullYear() - b.getFullYear()) * 12 + a.getMonth() - b.getMonth(); };
  const ago = (c) => { const d = days(c); return Date.now() - c.at < 3e5 ? 'Just now' : d < 1 ? 'Today' : d < 2 ? 'Yesterday' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : d < 700 ? `${Math.round(d / 30)} months ago` : `${Math.round(d / 365)} years ago`; };
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const TIME = { today: (c) => days(c) < 1, yesterday: (c) => days(c) === 1, 'this week': (c) => days(c) < 7, 'last week': (c) => days(c) >= 7 && days(c) < 14, 'this month': (c) => months(c) === 0, 'last month': (c) => months(c) === 1, 'long ago': (c) => days(c) >= 60 };

  /* ---------- colours have names ---------- */
  const hsl = (h) => { const n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, x = Math.max(r, g, b), m = Math.min(r, g, b), l = (x + m) / 2, d = x - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), H = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [H * 60, s, l]; };
  const hueName = (h) => { const [H, s, l] = hsl(h); if (l > 0.93) return 'white'; if (l < 0.12) return 'black'; if (s < 0.13) return l > 0.8 ? 'white' : l < 0.2 ? 'black' : 'grey'; if (H >= 12 && H < 46 && l < 0.48 && s < 0.75) return 'brown'; if ((H > 330 || H < 15) && l > 0.76) return 'pink'; return H < 14 || H >= 346 ? 'red' : H < 41 ? 'orange' : H < 66 ? 'yellow' : H < 170 ? 'green' : H < 255 ? 'blue' : H < 300 ? 'purple' : 'pink'; };
  const ink = (h) => (hsl(h)[2] > 0.52 ? '#1c1613' : '#fff');
  const colsOf = (c) => c.cols || c.c || [];
  const names = (c) => [...new Set(colsOf(c).map(hueName))];

  /* ---------- filters: each is { f, v }, typed or picked, and `not` for what has to stay out ---------- */
  /* what a typed word means, asked of the main process once: the cards whose picture shows it, and the tags that are such a thing */
  const means = new Map(), inSight = (c, v) => { const m = means.get(v); return !!m && (m.ids.has(c.id) || c.tags.some((t) => m.tags.has(t)) || (!!m.meant && sees(c).includes(m.meant))); };
  /** Looks up the words in these filters that are new. True when there were any, so the cards have to be drawn again. */
  async function learn(F) {
    const l = [...new Set(F.filter((x) => x.f === 'text' && x.v.length > 2 && !means.has(x.v)).map((x) => x.v))];
    if (!l.length) return false;
    for (const [w, m] of Object.entries((await D.ask('noteFind', l)) || {})) means.set(w, { ids: new Map(m.ids.map((id, i) => [id, i])), tags: new Set(m.tags), meant: m.meant || '' });
    return true;
  }
  const texts = new WeakMap(); // everything in a card that can be found; forgotten when it changes
  const sees = (c) => { let t = texts.get(c); if (!t) texts.set(c, t = [c.t, c.x, c.by, c.words, c.from, c.mine, c.site, ...c.tags, ...(c.items || []).map((i) => i[0]), ...(c.cols || [])].join(' ').toLowerCase()); return t; };
  const folded = new WeakMap(), says = (c, v) => { let t = folded.get(c); if (sees(c).includes(v)) return true; if (t === undefined) folded.set(c, t = fold(sees(c))); return t.includes(fold(v)); };
  const calls = (c, v) => sees(c).includes(v) && new RegExp(`(?<![\\p{L}\\p{N}])${v}(?![\\p{L}\\p{N}])`, 'u').test(sees(c)); // the word itself: red, but not covered
  const face = (h) => D.face(h);
  const FACET = {
    kind: { t: 'Kind', i: 'all', has: (c, v) => c.k === v, of: (c) => [c.k], say: (v) => KIND[v][0], ic: kindIcon },
    site: { t: 'Site', i: 'web', has: (c, v) => c.site === v, of: (c) => (c.site ? [c.site] : []), say: (v) => v, ic: face },
    tag: { t: 'Tag', i: 'tag', has: (c, v) => c.tags.includes(v), of: (c) => c.tags, say: (v) => `#${v}`, ic: () => ic('tag') },
    colour: { t: 'Colour', i: 'colour', has: (c, v) => names(c).includes(v) || c.tags.includes(v), of: (c) => names(c).filter((n) => HUE[n]), say: cap, ic: (v) => `<i class="sw" style="background:${HUE[v] || '#9a9a9a'}"></i>` },
    day: { t: 'Day', i: 'clock', has: (c, v) => (TIME[v] ? TIME[v](c) : new Date(c.at).getMonth() === MONTHS.indexOf(v)), of: (c) => Object.keys(TIME).filter((k) => TIME[k](c)), say: cap, ic: () => ic('clock') },
    text: { t: 'Word', i: 'seek', has: (c, v) => says(c, v) || inSight(c, v), of: () => [], say: (v) => `“${v}”`, ic: () => ic('seek') },
  };
  /* filters of one kind widen each other (red or blue), different kinds narrow (red, and stairs) */
  function match(c, F, skip) {
    const g = {};
    for (const x of F) {
      if (x.f === skip || !FACET[x.f]) continue;
      const ok = FACET[x.f].has(c, x.v) || (!!x.w && !x.not && calls(c, x.w)); // “blue” was typed: what is blue, and what says so
      if (x.not ? ok : x.f === 'text' && !ok) return false;
      if (!x.not && x.f !== 'text') g[x.f] ||= ok;
    }
    return Object.values(g).every(Boolean);
  }
  /* a typed word is understood as a kind, a colour or a day, else as plain text */
  function read(w) {
    if (w[0] === '-' && w.length > 1) return { ...read(w.slice(1)), not: 1 };
    if (w[0] === '#') return { f: 'text', v: w.slice(1), tag: 1 }; // half written it finds what begins like it
    if (Object.hasOwn(TIME, w)) return { f: 'day', v: w };
    if (MONTHS.includes(w)) return { f: 'day', v: w, w };
    const k = Object.keys(KIND).find((x) => KIND[x].slice(1).includes(w)), g = w === 'gray' ? 'grey' : w;
    return k ? { f: 'kind', v: k, w } : Object.hasOwn(HUE, g) || g === 'grey' ? { f: 'colour', v: g, w } : { f: 'text', v: w };
  }
  const SMALL = ['in', 'the', 'from', 'with', 'of', 'a', 'and', 'my', 'about'];
  function parse(typed) {
    let s = typed.toLowerCase().trim();
    const out = [];
    for (const t of Object.keys(TIME)) if (t.includes(' ') && s.includes(t)) { out.push({ f: 'day', v: t }); s = s.replace(t, ' '); }
    for (const w of s.split(/\s+/)) if (w && !['-', '#', '-#'].includes(w) && !SMALL.includes(w)) out.push(read(w));
    return out;
  }
  const same = (a, b) => a.f === b.f && a.v === b.v && !a.not === !b.not;

  /* ---------- cards ---------- */
  /* the small picture on a card, or the whole one; very tall ones show their top */
  const art = (c, big) => { const [w, h] = [c.w || 3, c.h || 2], tall = !big && h > w * 1.9; return `<div class="art${c.k === 'video' ? ' play' : ''}"><img src="${D.dir}${esc(big && c.file ? c.file : c.small)}" alt="" loading="lazy" draggable="false" style="aspect-ratio:${w}/${tall ? w * 1.9 : h}${big ? `;max-width:${w}px` : ''}"></div>`; };
  const items = (c, n = 99) => `<ul>${c.items.slice(0, n).map((i, j) => `<li class="${i[1] ? 'done' : ''}"><span class="ck" data-tick="${j}">${ic('tick')}</span><span dir="auto">${esc(i[0])}</span></li>`).join('')}${c.items.length > n ? `<li>${c.items.length - n} more</li>` : ''}</ul>`;
  const h3 = (t) => (t ? `<h3 dir="auto">${esc(t)}</h3>` : ''), p = (t, n = 420) => (t ? `<p dir="auto">${esc(t.length > n ? `${t.slice(0, n)}…` : t)}</p>` : ''), small = (t) => (t ? `<small>${esc(t)}</small>` : '');
  const plain = (c) => `${c.small ? art(c) : ''}<div class="b">${h3(c.t)}${small([c.site, c.min].filter(Boolean).join(', '))}</div>`;
  const FACE = {
    picture: (c) => (c.small ? art(c) : ''), shot: (c) => `${c.small ? art(c) : ''}<div class="from">${ic('clip')}<span>${esc(c.site || c.t || '')}</span></div>`,
    note: (c) => `<div class="b">${h3(c.t)}${p(c.x)}${small(c.site)}</div>`, quote: (c) => `<div class="b">${p(c.x)}${small(c.by)}</div>`, words: (c) => `<div class="b"><p dir="auto"><mark>${esc(c.x.slice(0, 420))}${c.x.length > 420 ? '…' : ''}</mark></p>${small(c.site)}</div>`,
    todo: (c) => `<div class="b">${h3(c.t)}${items(c, 6)}</div>`, colour: (c) => `<div class="pal ${c.cols.length < 2 ? 'one' : ''}">${c.cols.map((h) => `<span style="background:${h}"></span>`).join('')}</div><div class="b">${h3(c.t || c.cols.join(', '))}</div>`,
    page: plain, video: plain, recipe: plain, book: (c) => `${c.small ? art(c) : ''}<div class="b">${h3(c.t)}${small(c.by || c.site)}</div>`, thing: (c) => `${c.small ? art(c) : ''}<div class="b"><h3 dir="auto">${c.price ? `<span class="price">${esc(c.price)}</span>` : ''}${esc(c.t || '')}</h3>${small(c.site)}</div>`,
  };
  const nameOf = (c) => c.t || (c.x || '').slice(0, 80) || (c.cols || []).join(', ') || KIND[c.k][0];
  const bg = (c) => (c.k === 'quote' ? `background:${c.c?.[0] || PALE[0]}` : '');
  /* what came from a page goes back to it; what was written opens to write on */
  const web = (c) => !!c.url && !['note', 'todo', 'quote', 'colour'].includes(c.k);
  const OFF = `<span class="off_" role="button" title="Remove" aria-label="Remove this card">${ic('shut')}</span>`;
  function paper(c) {
    const e = document.createElement('button');
    e.className = `card ${c.k}`; e.style.cssText = bg(c); e.dataset.id = c.id;
    e.setAttribute('aria-label', `${KIND[c.k][0]}: ${nameOf(c)}`);
    e.innerHTML = FACE[c.k](c) + OFF + (web(c) ? `<span class="goto">${ic('web')}Open the page</span>` : '');
    return e;
  }
  const thumb = (c) => (c.small ? `<img src="${D.dir}${esc(c.small)}" alt="" draggable="false">` : c.k === 'colour' ? `<span class="full" style="background:linear-gradient(90deg,${c.cols.map((h, i, a) => `${h} ${i / a.length * 100}% ${(i + 1) / a.length * 100}%`).join(',')})"></span>` : c.k === 'quote' ? `<span class="full" style="color:#1c1613;${bg(c)}">${ic('quote')}</span>` : c.site && D.faces[c.site] ? face(c.site) : kindIcon(c.k));

  /* ---------- the blank sheet becomes what is written on it ---------- */
  function guess(v) {
    const s = v.trim(), L = s.split('\n').map((l) => l.trim()).filter(Boolean), hex = s.match(/#[0-9a-f]{6}\b/gi);
    if (!s) return null;
    if (hex && !s.replace(/#[0-9a-f]{6}\b/gi, '').replace(/[\s,;]/g, '')) return { k: 'colour', cols: hex.map((h) => h.toLowerCase()), say: hex.length > 1 ? 'Becomes a set of colours' : 'Becomes a colour' };
    if (L.some((l) => /^([-*]\s|\[ ?\]|\[x\])\s*\S/i.test(l))) {
      const list = [], head = [];
      for (const l of L) { const m = /^(?:[-*]\s)?\s*(\[ ?\]|\[x\])?\s*(.*)$/i.exec(l); if (/^([-*]\s|\[ ?\]|\[x\])/i.test(l)) list.push([m[2], /x/i.test(m[1] || '') ? 1 : 0]); else if (list.length) list.push([l, 0]); else head.push(l); }
      return { k: 'todo', t: head.join(' '), items: list.filter((i) => i[0]), say: 'Becomes a list to tick off' };
    }
    const q = /^["“”'](.+?)["“”']\s*(?:[-–,]\s*(.+))?$/s.exec(s);
    if (q && q[1].length > 2) return { k: 'quote', x: q[1], by: q[2] || '', c: [PALE[Date.now() % PALE.length]], say: 'Becomes a quote' };
    if (/^(https?:\/\/\S+|[\w-]+(\.[\w-]+)*\.[a-z]{2,}(\/\S*)?)$/i.test(s)) { const url = /^https?:/i.test(s) ? s : `https://${s}`; return URL.canParse(url) ? { k: 'page', t: s.replace(/^https?:\/\/(www\.)?/i, ''), url, say: 'Becomes a page to read' } : null; }
    if (L.length > 1 && L[0].length < 60) return { k: 'note', t: L[0].replace(/^#+\s*/, ''), x: s.slice(s.indexOf('\n') + 1).trim(), say: 'The first line is its name' };
    return { k: 'note', x: s, say: '' };
  }

  return { KIND, HUE, TIME, FACET, cap, days, ago, ink, names, colsOf, sees, forget: (c) => { texts.delete(c); folded.delete(c); }, learn, means, inSight, unlearn: () => means.clear(), match, parse, same, art, items, nameOf, bg, web, paper, thumb, guess };
};
