'use strict';
/* The bar. The main process owns the rooms, pages and settings and sends a picture of them (S) whenever
   something changes; this file draws that picture and sends back what the person does. */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ask = window.bar.ask;
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>';
const mark_ = () => `<img src="birds/${S.tint}.png" alt="" draggable="false">`;
const TOOLS = { clip: 'Clip', colour: 'Colours', note: 'Notes', read: 'Reading view', find: 'Find on page', zoom: 'Text size', night: 'Night mode', down: 'Downloads' };
const ALL = { ...TOOLS, pages: 'All pages', go: 'Search or go to', room: 'Room', post: 'Report a bug or idea' };
const toolIcon = (t) => ic(t === 'night' ? (S.night ? 'sun' : 'dim') : t);

const app = $('#app'), bar = $('#bar'), pane = $('#glass'), see = $('#see'), inn = $('#inn'), panel = $('#panel'), track = $('#track'), puck = $('#puck'), ttl = $('#ttl');
const tip = $('#tip'), cover = $('#cover'), lasso = $('#lasso'), lensBox = $('#lens'), lensDots = $('#lens canvas'), lensCode = $('#lens b'), ghost = $('#ghost'), pop = $('#pop'), look = $('#look'), ring = $('#ring');
const ctx = $('#ctx'), drop = $('#drop'), carry = $('#carry'), cards = $('#cards'), head = $('#head'), dots = $('#dots');

let S = null, icons = {};
const thumbs = new Map(), clipThumbs = new Map();
/* what is open right now; none of this is remembered */
let mini = false, tool = null, room = null, adding = false, err = '', sel = '', selOn = 0, float = null, drag = null, picking = false;
let staying = false, copied = ''; // the clip settings are open; the clip that was just copied
let quick = false; // the clip tool came from its shortcut: only the page waits for a box, Clips stays shut
let pulling = ''; // the clip whose picture is being dragged out
let inFold = '', foldBack = false, leaves = false; // the folder whose window is open; whether it was opened from the rooms window; whether it goes once the pointer has left it
let ed = null, sure = false, mixing = false, q = '', cur = 0, palette = null, palettePage = 0;

/* ---------- names, colours and icons ---------- */
const room_ = () => S.rooms.find((o) => o.id === S.cur) || S.rooms[0];
const pages = () => room_().pages;
const beside = () => { const r = room_(); return r.pages.filter((p) => p.w === r.w); }; // the pages in the window in front
const last = () => { const r = room_(); return r.pages.find((p) => p.id === r.panes[r.focus]) || null; };
const page = () => (S.open ? last() : null); // the page on screen, if there is one
const live = (p) => S.live[p?.id] || {};
const hostOf = (url) => { try { return new URL(url).host.replace(/^www\./, ''); } catch { return ''; } };
const nameOf = (x) => x.name || x.title || hostOf(x.url) || 'New page';
const brief = (p) => S.names[p.id] || nameOf(p); // without the site's own name
const front = (url) => { try { const u = new URL(url); return u.pathname === '/' && !u.search; } catch { return false; } };
const tidy = (url) => { try { const u = new URL(url); if (!/^#[/!]/.test(u.hash)) u.hash = ''; return u.href.replace(/\/$/, ''); } catch { return url; } };
const same = (a, b) => tidy(a.url) === tidy(b.url);
/* a page being saved: a site's front page takes the site's own short name */
const asSite = (p) => ({ url: p.url, name: front(p.url) ? '' : (p.title || '').slice(0, 40).replace(/[\ud800-\udbff]$/, ''), icon: p.icon });
const openAll = () => S.rooms.reduce((n, o) => n + o.pages.length, 0); // in every room
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const lum = (h) => { const c = rgb(h); return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; };
const blend = (a, b, k) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v * k + y[i] * (1 - k))); };
/* a colour as hue 0 to 359, and strength and brightness in percent */
const hsv = (c) => { const [R_, G, B_] = rgb(c).map((v) => v / 255), hi = Math.max(R_, G, B_), d = hi - Math.min(R_, G, B_), h = !d ? 0 : hi === R_ ? ((G - B_) / d + 6) % 6 : hi === G ? (B_ - R_) / d + 2 : (R_ - G) / d + 4; return [Math.round(h * 60) % 360, Math.round(hi ? d / hi * 100 : 0), Math.round(hi * 100)]; };
const fromHsv = (h, s, v) => toHex([5, 3, 1].map((n) => { const k = (n + h / 60) % 6; return 255 * v / 100 * (1 - s / 100 * Math.max(0, Math.min(k, 4 - k, 1))); }));
const ink = (c) => (lum(c) > 150 ? '#161616' : '#ffffff');
const rv = (o) => (o.clear ? '--rc:#0e0f10;--rk:#ffffff' : `--rc:${o.color};--rk:${ink(o.color)}`);
const ri = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${(RI[k] || RI.star)[1]}</svg>`;
const chip = (o) => `<span class="rm ${o.clear ? 'glass' : ''}" style="${rv(o)}">${ri(o.icon)}</span>`;
const tintOf = (x) => icons[x.icon]?.tint || RC[[...hostOf(x.url)].reduce((a, c) => a + c.codePointAt(0), 0) % 9];
const letter = (x) => { const h = hostOf(x.url); return esc([...(x.name || (h.startsWith('xn--') && x.title) || h || '?')][0].toUpperCase()); }; // an address in Arabic letters travels as xn--, so its title tells more
const pic = (x) => (icons[x.icon] ? `<img class="${icons[x.icon].kind || ''}" src="${icons[x.icon].png}" alt="" draggable="false">` : '');
const face = (x) => { const c = tintOf(x); return icons[x.icon] ? `<i class="pict">${pic(x)}</i>` : `<i style="background:${c};color:${ink(c)}">${letter(x)}</i>`; };
/* a folder: what is in it peeks out in its colours */
const folder_ = (id) => S.folders.find((f) => f.id === id), foldIcon = (f) => Fold.small(f, [...f.sites.slice(0, 2).map(tintOf), ...f.p, ...f.files.map(() => '#ffffff')]);
const countOf = (f) => f.sites.length + f.n + f.files.length, foldSays = (f) => [[f.sites.length, 'site'], [f.n, 'note'], [f.files.length, 'file']].filter((x) => x[0]).map((x) => plural(...x)).join(', ') || 'Nothing in it yet';
/** The sites and folders of the bar ('pins') or of a room in the order they stand in (Browser.mixed has the same). */
function among(where) {
  const bar = where === 'pins', k = bar ? 'pin' : 'at', out = [...((bar ? S.pins : S.rooms.find((o) => o.id === where)?.sites) || [])], l = S.folders.filter((f) => (bar ? f.pin !== undefined : f.in === where)).sort((a, b) => a[k] - b[k]);
  l.forEach((f, i) => out.splice(Math.min(Math.floor(f[k]) + i, out.length), 0, f));
  return out;
}
const face2 = (x) => (icons[x.icon] ? `<i class="pin pict">${pic(x)}</i>` : face(x).replace('<i ', '<i class="pin" '));
const sheet = (x) => { const c = tintOf(x); return `<span class="sheet ${live(x).load ? 'busy' : ''}" style="--tn:${c};--tk:${ink(c)}">${pic(x) || `<b>${letter(x)}</b>`}</span>`; };
/* a page out of sight that can be heard */
const heard = (p) => !!live(p).sound && !p.mute && !isShown(p), loud = (o) => o.pages.some(heard);
const SND = '<svg class="snd" viewBox="0 0 24 24" role="img" aria-label="Playing sound"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/></svg>';
const thumb = (p) => { const c = tintOf(p), t = thumbs.get(p.id); return `<div class="th" style="--tn:${c};--tk:${ink(c)}" aria-hidden="true">${t ? `<img src="${t}" alt="">` : `<span>${pic(p) || letter(p)}</span>`}${heard(p) ? SND : ''}</div>`; };

/* A site's icon is kept as the site made it: its own shape, its own corners, and no bigger than it came, since stretching only blurs it.
   White paper around a logo is cut away, so a logo stands on the bar by itself. `kind` says how to show the result:
   'solid' is a picture that fills its square to the corners, 'clear' has a shape of its own, 'light' is the same but pale enough to need a dark ground. */
const N = 96;
const canvas = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
async function paintIcon(data) {
  const img = new Image();
  img.src = data;
  try { await img.decode(); } catch { return null; }
  const svg = data.startsWith('data:image/svg'), w = img.naturalWidth || N, h = img.naturalHeight || N, px = svg ? 512 : Math.max(w, h), M = Math.max(16, Math.min(px, N * 2)), k = M / Math.max(w, h);
  const [c, g] = canvas(M);
  g.drawImage(img, (M - w * k) / 2, (M - h * k) / 2, w * k, h * k);
  const whole = g.getImageData(0, 0, M, M), d = whole.data;
  const clear = (i) => d[i * 4 + 3] < 60, white = (i) => d[i * 4 + 3] >= 60 && Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 240;
  /* everything `is` that can be reached from the edge without crossing the logo */
  const flood = (is) => {
    const out = new Uint8Array(M * M), todo = [];
    const see = (i) => { if (!out[i] && is(i)) { out[i] = 1; todo.push(i); } };
    for (let i = 0; i < M; i++) { see(i); see(M * (M - 1) + i); see(i * M); see(i * M + M - 1); }
    while (todo.length) { const i = todo.pop(), x = i % M; if (x) see(i - 1); if (x < M - 1) see(i + 1); if (i >= M) see(i - M); if (i < M * (M - 1)) see(i + M); }
    return out;
  };
  const shape = (out) => {
    let a = M, b = M, e = -1, f = -1, n = 0;
    for (let i = 0; i < M * M; i++) if (!out[i] && d[i * 4 + 3] > 24) { const x = i % M, y = (i - x) / M; n++; if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; }
    const W = e - a + 1, H = f - b + 1;
    return { a, b, W, H, n, tile: n > 0 && n / (W * H) > 0.82 && W / H > 0.86 && W / H < 1.16 };
  };
  let s = shape(new Uint8Array(M * M)), cut = false;
  /* a white sheet of paper is cut away, whether it fills the square or is a tile with round corners; a white logo is not */
  const paper = s.tile && [[0.5, 0.03], [0.5, 0.97], [0.03, 0.5], [0.97, 0.5]].every(([x, y]) => white(Math.round(s.b + y * (s.H - 1)) * M + Math.round(s.a + x * (s.W - 1))));
  if (paper) {
    const rest = flood((i) => clear(i) || white(i)), t = shape(rest);
    if (t.n > M * M * 0.02) {
      /* the soft edge between logo and paper keeps the logo's colour and loses the white */
      const r = Math.max(1, Math.round(M / 48)), beside = (i) => { const x = i % M, y = (i - x) / M; for (let Y = Math.max(0, y - r); Y <= Math.min(M - 1, y + r); Y++) for (let X = Math.max(0, x - r); X <= Math.min(M - 1, x + r); X++) if (rest[Y * M + X]) return true; return false; };
      for (let i = 0; i < M * M; i++) {
        const o = i * 4;
        if (rest[i]) { d[o + 3] = 0; continue; }
        const al = Math.min(1, (255 - Math.min(d[o], d[o + 1], d[o + 2])) / 150);
        if (al < 1 && beside(i)) { for (let q = 0; q < 3; q++) d[o + q] = al ? 255 - (255 - d[o + q]) / al : 255; d[o + 3] *= al; }
      }
      s = shape(rest); cut = true;
    }
  }
  if (s.n <= 0) return null;
  /* the strongest colour, and whether the logo is nearly all black or all white */
  const seen = new Map();
  let dark = 0, pale = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    const p = [d[i], d[i + 1], d[i + 2]], hi = Math.max(...p), lo = Math.min(...p), key = p.map((v) => v >> 5).join(), o = seen.get(key) || { w: 0, n: 0, s: [0, 0, 0] };
    n++; if (hi < 90 && hi - lo < 50) dark++; if (lo > 200) pale++;
    o.w += 1 + (hi - lo) / 12; o.n++; p.forEach((v, j) => { o.s[j] += v; });
    seen.set(key, o);
  }
  const top = [...seen.values()].sort((a, b) => b.w - a.w)[0], tint = top ? toHex(top.s.map((v) => v / top.n)) : '#5c5e68';
  const full = (x, y) => d[(y * M + x) * 4 + 3] > 250, square = s.tile && [s.a, s.a + s.W - 1].every((x) => [s.b, s.b + s.H - 1].every((y) => full(x, y))) && s.n / (s.W * s.H) > 0.985;
  const kind = square ? 'solid' : !s.tile && (dark > n * 0.8 || pale > n * 0.8) ? 'light' : 'clear';
  if (kind === 'light' && dark > n * 0.8) for (let i = 0; i < d.length; i += 4) for (let q = 0; q < 3; q++) d[i + q] = 255 - d[i + q]; // a black logo turns white, or it would be lost on the bar
  g.putImageData(whole, 0, 0);
  const side = Math.max(s.W, s.H), fill = kind === 'solid' ? 1 : 0.94, n2 = Math.min(N, Math.ceil(side / fill)), z = Math.min(1, n2 * fill / side), [c2, g2] = canvas(n2), mid = (v) => (z === 1 ? Math.floor((n2 - v) / 2) : (n2 - v * z) / 2);
  g2.drawImage(c, s.a, s.b, s.W, s.H, mid(s.W), mid(s.H), s.W * z, s.H * z);
  return { png: c2.toDataURL('image/png'), tint: kind === 'light' && lum(tint) > 200 ? '#4a4e5a' : tint, kind, px: Math.round(px), cut };
}
/* Of the few a site offers, a sharp one in a shape of its own wins: then one cut out of its paper, a small one, a full square, and last a tiny one. */
const worth = (i) => (i.px < 24 ? 0 : i.kind === 'solid' ? 1 : i.px < 48 ? 2 : i.cut ? 3 : 4) * 1000 + Math.min(i.px, 256);
async function drawIcon(key, all) {
  let best = null;
  for (const data of all) { const i = await paintIcon(data); if (i && (!best || worth(i) > worth(best))) best = i; }
  if (best) ask('icon', key, best.png, best.tint, best.kind, best.px);
}

/* ---------- drawing the bar ---------- */
/* Only what differs is touched. Redrawing everything would load every icon again, and the whole bar would blink. */
const mark = (n) => { if (n.nodeType !== 1) return ''; for (const k of ['down', 'show', 'url', 'folder', 'ref', 'em', 'fc', 'ffile', 'fnote', 't', 'pop', 'enter', 'close', 'clip', 'unclip', 'copyclip', 'stay', 'run', 'copy', 'web', 'plain', 'answer', 'mnote', 'mfile', 'mclip', 'flip', 'pref', 'set']) if (k in n.dataset) return `${k} ${n.dataset.src || ''} ${n.dataset[k]}`; return ''; };
function match(old, now) {
  const known = new Map([...old.childNodes].map((n) => [mark(n), n]));
  let at = old.firstChild;
  for (const n of [...now.childNodes]) {
    const k = mark(n);
    let o = k ? known.get(k) : at;
    while (!k && o && mark(o)) o = o.nextSibling;
    known.delete(k);
    if (o?.nodeName !== n.nodeName) { old.insertBefore(n, at); continue; }
    if (o === at) at = at.nextSibling; else old.insertBefore(o, at);
    if (n.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; continue; }
    for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
    for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    match(o, n);
  }
  while (at) { const next = at.nextSibling; at.remove(); at = next; }
}
function put(el, html, fresh) {
  if (el.drawn_ === html) return;
  el.drawn_ = html;
  if (fresh) { el.innerHTML = html; return; }
  const t = document.createElement('template');
  t.innerHTML = html;
  match(el, t.content);
}
/* what is popped out: 'room' for the rooms, 'more' for tools that did not fit */
const theRoom = () => (room === 'more' ? { ...room_(), name: 'More pinned tools' } : room ? room_() : null);
const state = () => (tool && !quick ? 'drill' : mini ? 'mini' : S.mode);
const slot = `<span class="pslot">${ic('pin')}</span>`;
const pinBtn = (x, w) => (x.sites ? `<button class="t ${room === 'folder' && inFold === x.id ? 'open' : ''}" data-src="${w}" data-folder="${x.id}" aria-label="${esc(x.name)}" aria-description="Folder, ${foldSays(x)}"><i class="pin fo">${foldIcon(x)}</i></button>` : `<button class="t" data-src="${w}" data-url="${esc(x.url)}" aria-label="${esc(x.name)}"${x.phone ? ' aria-description="Opens as a phone"' : ''}>${face2(x)}${x.phone ? '<u class="ph"></u>' : ''}</button>`);
const roomGrid = () => `<div class="rooms">${S.rooms.map((o) => `<button data-enter="${o.id}" class="${o.id === S.cur ? 'now' : ''}" ${o.id === S.cur ? 'aria-current="true"' : ''}>${chip(o)}${loud(o) ? SND : ''}<span dir="auto">${esc(o.name)}</span></button>`).join('')}<button data-newroom="1"><span class="rm plus">${ic('plus')}</span><span>New room</span></button></div>`;
const isNow = (p) => S.open && p.id === last()?.id, isShown = (p) => S.open && [room_(), ...room_().behind].some((v) => v.panes.includes(p.id));
const has = (t) => (t === 'note' ? !!S.noted?.[hostOf(page()?.url)] : t === 'clip' ? S.clips.length > 0 : false);
const isOn = (t) => (t === 'read' ? !!live(page()).read : t === 'night' ? S.night : t === 'note' && !!notes);

/* Everything is made of the room's glass: the bar, and nearly solid the windows that hold text, or the words of the page behind
   would mix with their own (nothing blurs what is behind another program's window). A clear room is glass without a colour, and its windows are as dark as its open bar. Notes, messages and questions wear the same (--deep, --df, --rise, --rise2). How much shows through is the room's own setting, and a new colour washes in from the circle. */
const LEAST = 30, MOST = 70; // percent, for how solid the glass is and so for how much shows through it
const bodyOf = (o) => Math.max(LEAST, Math.min(MOST, o.glass ?? (o.clear ? LEAST : MOST)));
let glass = '';
function paintGlass(o, st, live_) {
  const deep = /^(menu|drill)$/.test(st), a = bodyOf(o), hue = o.clear ? '' : o.color;
  const dark = !o.clear && ink(o.color) !== '#ffffff', df = dark ? '#161616' : '#ffffff', dk = o.clear ? '#161616' : dark ? o.color : blend(o.color, '#000000', 0.55);
  const thin = o.clear ? `rgb(0 0 0/${a / 100})` : `color-mix(in srgb,${o.color} ${a}%,transparent)`, full = o.clear ? '#0e0f10' : o.color, rise = (k, l) => (o.clear ? k : blend(o.color, dark ? '#ffffff' : '#000000', l)); // what holds words is solid, or the page's words would be read through it
  /* on thin glass what is behind decides, so the icons are white there with a dark edge */
  const f = o.clear ? '#ffffff' : deep || a >= 45 ? df : '#ffffff', fill = deep ? full : thin;
  for (const [k, v] of [['--b', hue ? blend(o.color, '#000000', dark ? 0.86 : 0.7) : '#555b5e'], ['--f', f], ['--h', f], ['--k', deep && !o.clear ? dk : f === '#ffffff' ? (hue ? blend(o.color, '#000000', 0.55) : '#161616') : hue || '#ffffff'], ['--deep', full], ['--solid', o.clear ? '#1c1e1f' : o.color], ['--df', df], ['--dk', dk], ['--ch', hue || '#ffffff'], ['--rise', rise('#1c1e1f', 0.72)], ['--rise2', rise('#2b2e30', 0.5)], ['--sch', dark ? 'light' : 'dark']]) for (const e of [app, cards]) e.style.setProperty(k, v);
  app.classList.toggle('inky', f !== '#ffffff'); app.classList.toggle('dinky', dark); app.classList.toggle('thin', o.clear || (!deep && a < 45));
  if (fill === glass) return;
  const at = `${HALF * big()}px`; // the colour washes in from the circle
  bar.style.setProperty('--old', glass && !live_ ? glass : fill); bar.style.setProperty('--new', fill);
  bar.style.setProperty('--px', bar.dataset.gx === 'r' ? `calc(100% - ${at})` : at); bar.style.setProperty('--py', bar.dataset.gy === 'b' ? `calc(100% - ${at})` : at);
  if (glass && !live_ && hue !== paintGlass.hue) pane.animate([{ '--wash': '0px' }, { '--wash': '1100px' }], { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 800, easing: 'cubic-bezier(.3,.1,.3,1)' });
  paintGlass.hue = hue; glass = fill;
}
/* The shrunk circle has a small dot for each open page in any room, side by side along its edge, on the side that faces the screen.
   They can go all the way around. While the wheel goes through the pages of this room, only those have one. Each is white, or black where it is light behind it on the screen. */
const FACING = { left: 90, right: -90, top: 180, bottom: 0 };
function drawDots() {
  const step = 9 / (HALF * big() + 6.5) * 180 / Math.PI, n = Math.min(Math.floor(360 / step), spin ? spin.L.length : openAll()), L = $$('i:not(.out)', dots);
  for (const e of L.slice(n)) { e.className = 'out'; setTimeout(() => e.remove(), 260); }
  for (let i = L.length; i < n; i++) L.push(dots.appendChild(document.createElement('i')));
  const at = !spin ? -1 : spin.done ? spin.L.indexOf(page()?.id) : spin.i, k = Math.round(at * (n - 1) / Math.max(1, spin ? spin.L.length - 1 : 1)), back = /left|top/.test(S.dock.e); // the first page is the lowest dot, or the left one, and the wheel climbs from there
  dots.classList.toggle('spin', at >= 0);
  const big_ = at < 0 ? -1 : back ? n - 1 - k : k, more = at >= 0 && (n + 1) * step < 360 ? step / 2 : 0; // the others make room for the larger one
  L.slice(0, n).forEach((e, i) => { e.classList.toggle('at', i === big_); e.style.rotate = `${(FACING[S.dock.e] + (i - (n - 1) / 2) * step + Math.sign(i - big_) * more).toFixed(1)}deg`; });
  inkDots();
}
let light = '', shadeIn = 0, shading = false; // `light`: around the circle, from the top on, 1 where it is light (src/main/behind.js)
function inkDots() { for (const e of $$('i', dots)) e.classList.toggle('ink', light?.[Math.round((parseFloat(e.style.rotate) + 360) % 360 / 360 * light.length) % light.length] === '1'); }
/** As long as the dots can be seen, what is behind them is looked at every second, and more often while the circle is dragged. */
async function lookBehind() {
  clearTimeout(shadeIn); shadeIn = 0;
  if (shading || light === null || S.full || !dots.matches('.on:has(i)')) return;
  shading = true;
  const s = await ask('behind', parseFloat(dots.style.left), parseFloat(dots.style.top), parseFloat(dots.style.getPropertyValue('--r')));
  shading = false; light = s; // null: it can't be seen here, so they stay white
  if (s !== null) { inkDots(); shadeIn = setTimeout(lookBehind, drag ? 200 : 1000); }
}
/* A download is a line of its own around the circle, outside the one that tells how far a page was read, with a small arrow. It fills up, and when the
   file has arrived the arrow is a tick, which stays until the person comes to the bar. */
let seenIt = 0;
function drawLoads() {
  const L = S.loads, on = !!L, was_ = puck.dataset.load || '', now_ = !L ? '' : L.done ? 'done' : L.part < 0 ? 'wait' : 'part';
  if (was_ !== now_) { puck.dataset.load = now_; $('b', puck).innerHTML = on ? ic(L.done ? 'tick' : 'arrive') : ''; }
  if (on) puck.style.setProperty('--dl', L.done ? 100 : L.part < 0 ? 25 : Math.max(3, L.part));
  if (now_ !== 'done') { clearTimeout(seenIt); seenIt = 0; } else if (!seenIt && bar.matches(':hover')) seenIt = setTimeout(() => ask('sawLoaded'), 2500);
}
bar.addEventListener('pointerenter', () => { if (S?.loads?.done) drawLoads(); });
let was = '', busy = false, late = false;
/** Also under a pressed pointer, for when the press itself changes what is open. */
const drawNow = () => { const b = busy; busy = false; drawBar(); busy = b; };
function drawBar() {
  if (snapped && snapped.beside !== open_()) unsnap(true); // something else opens where it stands
  if (busy || pulling) { late = true; return; } // redrawing under a pressed pointer would drop what it is holding
  const st = state(), r = room_();
  if (spin && st !== 'mini') spinOff();
  const p = spin && !spin.done ? spun() : page(), base = p ? tintOf(p) : r.color; // the circle goes along with the wheel
  paintGlass(tool === 'room' && ed ? ed : r, st);
  app.style.display = S.full && tool !== 'go' ? 'none' : ''; // a film has the screen to itself, until search is asked for
  if (!bar.classList.contains(st)) bar.dataset.from = bar.dataset.o || ''; // how it lay before: icons that leave a standing bar fade where they are
  bar.classList.remove('mini', 'rail', 'menu', 'drill', 'wide', 'seek', 'decked');
  bar.classList.add(st);
  if (st === 'menu' || st === 'drill') bar.classList.add('wide');
  if (tool === 'go') { bar.classList.add('seek'); bar.classList.toggle('decked', deck.length > 0); bar.style.setProperty('--cols', deck.length === 4 || deck.length > 6 ? 4 : 3); }
  if (seeking !== (tool === 'go')) { seeking = !seeking; if (!seeking) turning = false; ask('seeking', seeking); setTimeout(feel); }
  const face_ = $('i', puck);
  face_.className = p ? '' : 'mark';
  put(face_, p ? pic(p) || `<span style="display:grid;place-items:center;height:100%;font-weight:600;font-size:19px;background:${base};color:${ink(base)}">${letter(p)}</span>` : mark_());
  puck.style.setProperty('--pr', p ? live(p).scroll || 0 : 0); drawLoads();
  puck.setAttribute('aria-label', `${S.loads ? S.loads.done ? 'A download is finished. ' : 'Downloading. ' : ''}${mini ? 'Open' : 'Shrink'} the bar. ${mini ? `${openAll() ? plural(openAll(), 'page') : 'No page'} open. ` : ''}Double-click, or Shift and Enter, for ${S.mode === 'menu' ? 'icons only' : 'the names'}. Press and hold to pick a page or pinned site. Drag, or use arrow keys, to move it.`);
  put(ttl, st === 'drill' ? `<b dir="auto">${esc(tool === 'room' ? ed?.name || 'New room' : staying ? 'Clip settings' : ALL[tool])}</b><small>${SUB[tool]?.() || ''}</small>${tool === 'clip' && !staying ? `<button id="stay" aria-label="Clip settings" title="Clip settings">${ic('gear')}</button>` : ''}` : st === 'menu' ? `<b dir="auto">${esc(p ? nameOf(p) : r.name)}</b>${p && nameOf(p) === hostOf(p.url) ? '' : `<small>${p ? esc(hostOf(p.url)) : 'Nothing on screen'}</small>`}` : '');
  const keep = [track.scrollLeft, track.scrollTop];
  const tb = (t) => `<button class="t" data-t="${t}" aria-label="${ALL[t]}" aria-pressed="${tool === t || isOn(t)}">${toolIcon(t)}${has(t) ? '<em></em>' : ''}</button>`;
  put(track, `<button class="t ${room === 'room' ? 'open' : ''}" data-pop="room" aria-expanded="${room === 'room'}" aria-label="Room: ${esc(r.name)}">${chip(r)}</button><hr><div class="pz ${among('pins').length ? '' : 'none'}" role="group" aria-label="Pinned sites">${among('pins').map((x) => pinBtn(x, 'pins')).join('')}${slot}</div>${S.tools.length ? '<hr>' : ''}<div class="tl">${S.tools.map(tb).join('')}</div><button class="t mo ${room === 'more' ? 'open' : ''}" data-pop="more" aria-expanded="${room === 'more'}" aria-label="More pinned tools">${ic('more')}</button>`); // kept while a panel hides it, so it is there at once afterwards
  track.scrollLeft = keep[0]; track.scrollTop = keep[1];
  drawPanel(st);
  drawCover();
  drawDots();
  const o = st !== 'rail', key = st + (tool || '');
  if (key !== was) {
    panel.classList.remove('enter');
    void panel.offsetWidth;
    if (was && (st === 'menu' || st === 'drill')) panel.classList.add('enter');
    was = key;
  }
  place();
  drawPop();
  mover?.news(); notes?.news();
}

const SUB = {
  go: () => 'The web, open pages, rooms and tools', pages: () => (room_().panes.length > 1 ? 'Two side by side' : `${plural(pages().length, 'page')} open in ${esc(apart(room_().name))}`),
  clip: () => (staying ? 'How long they wait to be pasted' : !page() ? 'Open a page to clip from it' : S.clips.length ? `${plural(S.clips.length, 'clip')} saved` : 'Drag over the page'), colour: () => (picking ? 'Click anything on the page' : page() ? `From ${esc(hostOf(page().url))}` : 'Open a page to take its colours'),
  down: () => { const n = downs.filter((d) => d.is === 'going' || d.is === 'held').length; return n ? `${n} on the way` : downs.length ? plural(downs.length, 'file') : 'Nothing here yet'; },
  find: () => esc(hostOf(page()?.url)), zoom: () => esc(hostOf(page()?.url)), post: () => esc(posting?.t?.part || ''), room: () => (ed?.secret ? 'Forgets everything when you leave' : ed?.id ? `${plural(ed.sites.length, 'site')} saved` : 'Name it and make it yours'),
};

const pageRow = (p) => `<div class="pg"><button class="mi" data-show="${p.id}" aria-current="${isNow(p)}" ${isNow(p) ? 'aria-pressed="true"' : ''}>${face2(p)}<span class="nm" dir="auto">${esc(nameOf(p))}</span>${heard(p) ? SND : ''}</button><button data-close="${p.id}" aria-label="Close ${esc(nameOf(p))}">${X}</button></div>`;
/* while a page window shows, the strip in it has the open pages; the bar lists them only when there is none */
const menu = () => `<button class="sr" data-run="go">${ic('go')}Search or go to${keyFor('seek', S.keys) ? `<kbd>${esc(keyFor('seek', S.keys))}</kbd>` : ''}</button>
  ${roomGrid()}
  <div class="sh"><span>Pinned in every room</span></div><div class="pins pz">${among('pins').map((x) => pinBtn(x, 'pins')).join('')}${slot}${among('pins').length ? '' : '<p class="nopin">Drag a site here, or right-click it and choose Pin.</p>'}</div>
  ${S.open || !pages().length ? '' : `<div class="sh"><span>Open in ${esc(apart(room_().name))}</span></div><div class="ops">${pages().map(pageRow).join('')}<button class="mi" data-run="pages">${ic('pages')}See all pages</button></div>`}
  <div class="sh"><span>Saved in ${esc(apart(room_().name))}</span></div><div class="pins" data-list="${room_().id}">${among(room_().id).map((x) => pinBtn(x, room_().id)).join('')}<button class="t" data-addsite="1" aria-label="Add a site or folder to ${esc(room_().name)}"><span class="pin plus">${ic('plus')}</span></button></div>
  ${S.tools.length ? '<div class="lab">Pinned tools</div>' : ''}<div class="pt">${S.tools.map((t) => `<button class="mi" data-run="${t}" ${t === 'read' || t === 'night' ? `aria-pressed="${isOn(t)}"` : ''}>${toolIcon(t)}<span>${ALL[t]}</span>${t === 'clip' && S.clips.length ? `<span class="n hot">${S.clips.length}</span>` : ''}</button>`).join('')}</div>`;

/* ---------- downloads: the newest first, under the day they came ---------- */
let downs = [], downMost = 60; // a long list grows as one scrolls down
const downThumbs = new Map();
const plainName = (n) => n.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ''); // marks that turn the writing around could make a program look like a picture
const sizeOf = (n) => { let i = 0; while (n >= 999.5 && i < 3) { n /= 1024; i++; } return [n < 9.95 && i ? n.toFixed(1) : Math.round(n), ['B', 'KB', 'MB', 'GB'][i]]; }; // as Windows counts
const sized = (n) => sizeOf(n).join(' ');
const soonOf = (s) => (s < 60 ? `${s} s left` : s < 3600 ? `${Math.round(s / 60)} min left` : `${Math.round(s / 3600)} h left`);
function dayOf(t) {
  const day = (d) => new Date(d).setHours(0, 0, 0, 0), n = Math.round((day(Date.now()) - day(t)) / 864e5);
  return n < 1 ? 'Today' : n < 2 ? 'Yesterday' : new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}
const saysOf = (d) => {
  if (d.is === 'going' || d.is === 'held') { const [a, u] = sizeOf(d.size), so = d.size ? `${sized(d.got).replace(` ${u}`, '')} of ${a} ${u}` : sized(d.got); return d.is === 'held' ? `Paused, ${so}` : d.left ? `${so}, ${soonOf(d.left)}` : so; }
  if (d.is === 'failed') return 'Didn’t finish';
  if (d.is === 'stopped') return 'Cancelled';
  return d.gone ? 'Moved or deleted' : [d.size && sized(d.size), d.site && esc(d.site)].filter(Boolean).join(', ');
};
const downRow = (d) => {
  const n = plainName(d.name), e = esc(n), dot = n.lastIndexOf('.'), kind = dot > 0 && n.length - dot < 6 ? n.slice(dot + 1).toUpperCase() : '', on = d.is === 'going' || d.is === 'held', done = d.is === 'done' && !d.gone, small = done && downThumbs.get(d.id);
  const b = (k, i, l) => `<button class="do" data-${k}="${d.id}" aria-label="${l}: ${e}" title="${l}">${i}</button>`;
  return `<div class="dl ${on || done ? '' : 'off'}" data-down="${d.id}" ${done ? `draggable="true" data-lug="${d.id}"` : ''}><button class="mi" ${done ? `data-opendown="${d.id}"` : 'disabled'} title="${done && d.runs ? 'Show in its folder' : e}"><i class="kd ${small ? 'pic' : ''}">${small ? `<img src="${small}" alt="" draggable="false">` : kind ? `<b class="${kind.length > 3 ? 'long' : ''}">${esc(kind)}</b>` : ic('down')}</i><span class="nm"><span dir="auto">${e}</span><small>${saysOf(d)}</small></span></button>${
    on ? b('hold', d.is === 'held' ? ic('play') : ic('pause'), d.is === 'held' ? 'Go on' : 'Pause') : done ? (d.runs ? '' : b('showdown', ic('folder'), 'Show in its folder')) : d.is !== 'done' && !d.once ? b('againdown', ic('reload'), 'Try again') : ''}${b('dropdown', X, on ? 'Cancel' : 'Take off the list')}${
    on ? `<u class="${d.size ? '' : 'wait'} ${d.is === 'held' ? 'rests' : 'going'}"><s style="width:${d.size ? Math.min(100, d.got / d.size * 100).toFixed(1) : 30}%"></s></u>` : ''}</div>`;
};
const downList = () => { let day = ''; return downs.slice(0, downMost).map((d) => { const x = dayOf(d.at), h = x === day ? '' : `<div class="lab">${x}</div>`; day = x; return h + downRow(d); }).join(''); };
const downKey = (l) => l.map((d) => `${d.id} ${d.is} ${d.name} ${!!d.gone} ${!!d.size} ${d.runs}`).join('\n');
const drawDowns = (l) => {
  if (!l) return;
  const same_ = downKey(l) === downKey(downs); downs = l;
  if (tool !== 'down') return;
  if (!same_ || drawn !== 'down') return drawBar();
  for (const d of downs.slice(0, downMost)) if (d.is === 'going') { const e = $(`[data-down="${d.id}"]`, panel); if (!e) continue; $('small', e).innerHTML = saysOf(d); if (d.size) $('u s', e).style.width = `${Math.min(100, d.got / d.size * 100).toFixed(1)}%`; }
};

/* how much longer a clip that isn't pasted stays */
const leftOf = (c) => { if (!c.at) return 'Stays here'; const m = Math.max(1, Math.round((c.at + S.clipStay * 36e5 - Date.now()) / 6e4)); return m < 60 ? `${plural(m, 'minute')} left` : `${plural(Math.round(m / 60), 'hour')} left`; };
/* clips keep their own shape: those that share a row are equally high and fill it, a wide one has a row to itself */
const shapeOf = (c) => Math.round(clamp(c.shape, 0.8, 4) * 100) / 100;
function rowsOf(l) {
  const rows = [];
  let sum = 9;
  for (const c of l) { const s = shapeOf(c); if (sum >= 2 || sum + s > 3.2) { rows.push([]); sum = 0; } rows.at(-1).push(c); sum += s; }
  return rows;
}
/* colours with their codes, all upright and in the middle: up to four side by side, more in two rows */
const codeInk = (c) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#161616' : '#ffffff'; };
const strips = (a, first = a.length > 4 ? Math.ceil(a.length / 2) : a.length) => `<div class="strips">${[a.slice(0, first), a.slice(first)].filter((l) => l.length).map((l) => `<div>${l.map((c) => `<button data-copy="${c}" aria-label="Copy ${c}" style="background:${c};color:${codeInk(c)}">${c}</button>`).join('')}</div>`).join('')}</div>`;
const PANEL = {
  go: () => `<input type="text" id="goin" dir="auto" placeholder="Search, or type an address" aria-label="Search or type an address" autocomplete="off" spellcheck="false" value="${esc(q)}">${keyFor('seek', S.keys) ? `<kbd id="gokey" aria-hidden="true">${esc(keyFor('seek', S.keys).replace(/ /g, ' + '))}</kbd>` : ''}<div class="list" id="golist">${goList()}</div>`,
  room: () => { const [h, sat, v] = hsv(ed.color), own = !ed.clear && !RC.includes(ed.color); return `<div class="edit" style="${rv(ed)}"><div class="top">${chip(ed)}<input type="text" id="rname" maxlength="24" dir="auto" placeholder="Room name" aria-label="Room name" autocomplete="off" value="${esc(ed.name)}"></div>
    ${mixing ? `<div class="mix" style="--hue:${h}"><div id="pad" tabindex="0" role="slider" aria-label="Shade" aria-valuetext="${ed.color}"><i style="left:${sat}%;top:${100 - v}%"></i></div><input type="range" id="hue" class="hue" min="0" max="359" value="${h}" aria-label="Colour"><div class="hex"><u></u><input type="text" id="rhex" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Colour code" value="${ed.color}">${'EyeDropper' in window ? `<button data-eye="1" aria-label="Take a colour from the screen" title="Take a colour from the screen">${ic('colour')}</button>` : ''}</div></div>`
    : `<div class="icons" role="group" aria-label="Icon">${Object.entries(RI).map(([k, x]) => `<button data-icon="${k}" aria-label="${x[0]}" aria-pressed="${ed.icon === k}">${ri(k)}</button>`).join('')}</div>`}
    <div class="cols" role="group" aria-label="Colour"><button data-col="clear" aria-label="Clear, no colour" title="Clear" aria-pressed="${!!ed.clear}"><u class="none"></u></button>${RC.map((c) => `<button data-col="${c}" aria-label="Colour ${c}" aria-pressed="${!ed.clear && ed.color === c}"><u style="background:${c}"></u></button>`).join('')}<button data-mix="1" aria-label="Mix your own colour" title="Mix your own" aria-expanded="${mixing}" aria-pressed="${own}"><u class="any" style="--own:${own ? ed.color : 'transparent'}"></u></button></div>
    <label class="see"><span>Transparency<b id="seen">${100 - bodyOf(ed)}%</b></span><input type="range" id="rsee" min="${100 - MOST}" max="${100 - LEAST}" value="${100 - bodyOf(ed)}"></label>
    <div class="btns" style="margin:0">${ed.id ? `<button class="b hot" data-roomdone="1">Done</button>${ed.secret || S.rooms.some((o) => !o.secret && o.id !== ed.id) ? `<button class="b" data-roomdel="1">${sure ? 'Delete it and its pages' : 'Delete room'}</button>` : ''}` : '<button class="b hot" data-roomdone="1">Create room</button>'}</div></div>`; },
  pages: () => `<div class="tiles">${pages().map((p) => `<div class="tile ${isShown(p) ? 'on' : ''}">${thumb(p)}<span>${esc(nameOf(p))}</span><button class="go" data-show="${p.id}" aria-label="Show ${esc(nameOf(p))}"></button><button class="x" data-close="${p.id}" aria-label="Close ${esc(nameOf(p))}">${X}</button></div>`).join('')}</div><p style="margin-top:10px">Drag a page to the left or right to see two at once. Shake the circle to close them all.</p>${S.open && room_().panes.length > 1 ? '<div class="btns"><button class="b hot" data-alone="1">Show only one</button></div>' : ''}`,
  clip: () => (staying ? `<div class="hours" role="group" aria-label="How long clips wait to be pasted">${[[1, '1 hour'], [5, '5 hours'], [24, 'A day']].map(([h, l]) => `<button class="mi" data-stay="${h}" aria-pressed="${S.clipStay === h}">${l}${S.clipStay === h ? ic('tick') : ''}</button>`).join('')}</div>` : S.clips.length ? `<div class="clips">${rowsOf(S.clips).map((l) => `<div>${l.map((c) => `<div class="tile" draggable="true" data-pull="${c.id}" style="--s:${shapeOf(c)}"><div class="th"><img data-clipimg="${c.id}" src="${clipThumbs.get(c.id + c.rev) || ''}" alt="" draggable="false"><button class="cp" data-copyclip="${c.id}" aria-label="Copy the clip of ${esc(c.title || hostOf(c.url))}">${copied === c.id ? `${ic('tick')}Copied` : `${ic('copy')}Copy`}</button></div><span>${esc(c.title || hostOf(c.url))}<small>${leftOf(c)}</small></span><button class="go" data-clip="${c.id}" aria-label="Go back to where you clipped ${esc(c.title || hostOf(c.url))}"></button><button class="x" data-unclip="${c.id}" aria-label="Remove clip">${X}</button></div>`).join('')}</div>`).join('')}</div><p style="margin-top:10px">${page() ? 'Drag over the page to add another. ' : ''}Click a clip to go back to it, or drag it into any app.</p>` : '<p>Draw a box around anything. It is ready to paste at once, and waits here until you have pasted it.</p>'),
  colour: () => (picking ? '<p>Its colour is copied and kept here.</p><div class="btns"><button class="b" data-pick="0">Cancel</button></div>' : `${page() && palette?.length ? strips(palette) : ''}${S.picked.length ? `<p style="margin:12px 0 8px">Picked by you</p>${strips(S.picked.slice(-6))}` : ''}${page() ? `<div class="btns even"><button class="b hot" data-pick="1">Pick a colour</button>${palette?.length ? '<button class="b" data-keepcols="1">Add to Notes</button>' : ''}</div>` : ''}`),
  post: () => '<div id="post"></div>',
  down: () => (downs.length ? `<div class="dls">${downList()}</div><p style="margin-top:10px">Click a file to open it, or drag it into any app.</p>` : `<p>Files you download are listed here${S.history ? ' for 30 days' : ' until you close the browser'}, from every room.</p>`),
  find: () => '<input type="text" id="findin" dir="auto" placeholder="Find a word" aria-label="Find on page" autocomplete="off"><div class="btns" style="align-items:center"><button class="b" data-next="1">Next</button><p id="fcount">Type a word</p></div>',
  zoom: () => `<div class="step"><button class="b" data-z="-0.1" aria-label="Smaller">${ic('zoom').replace('ic"', 'ic" style="width:16px"')}</button><output>${Math.round(S.zoom * 100)}%</output><button class="b" data-z="0.1" aria-label="Larger">${ic('zoom')}</button></div>`,
};
let drawn = '';
function drawPanel(st, again) {
  if (st === 'menu') { const y = drawn === 'menu' ? panel.scrollTop : 0; put(panel, menu(), drawn !== 'menu'); panel.scrollTop = y; if (drawn.startsWith('find')) ask('findStop'); drawn = 'menu'; return; }
  const k = st === 'drill' ? tool + (staying ? ' stay' : '') : '';
  if (drawn === 'find' && k !== 'find') ask('findStop');
  if (!k) { put(panel, ''); drawn = ''; return; }
  if (k === drawn && !again && /^(go|find|room|post)/.test(tool)) { if (tool === 'go') { const l = $('#golist'); if (l) { put(l, goList()); drawField(); } } if (tool === 'find' && foundOn && foundOn !== page()?.id) find(); return; } // someone may be typing here
  const y = drawn === k ? panel.scrollTop : 0;
  panel.drawn_ = null;
  put(panel, PANEL[tool](), drawn !== k);
  panel.scrollTop = y;
  if (tool === 'clip') for (const c of S.clips) if (!clipThumbs.has(c.id + c.rev)) { clipThumbs.set(c.id + c.rev, ''); ask('clipThumb', c.id).then((t) => { clipThumbs.set(c.id + c.rev, t || ''); const i = $(`[data-clipimg="${c.id}"]`, panel); if (i && t) i.src = t; }); }
  if (tool === 'colour' && page() && (drawn !== k || palettePage !== page().id + page().url)) { const at = page().id + page().url; if (at !== palettePage) palette = null; palettePage = at; ask('palette').then((a) => { if (at !== palettePage || `${a}` === `${palette}`) return; palette = a; if (tool === 'colour') drawPanel(state(), true); place(); }); } // each time it opens, as the page may look different by now
  if (tool === 'pages') for (const p of pages()) freshThumb(p.id);
  if (tool === 'down') {
    if (drawn !== k) { downMost = 60; ask('downs').then(drawDowns); } // whether each is still there
    for (const d of downs.slice(0, downMost)) if (d.seen && d.is === 'done' && !d.gone && !downThumbs.has(d.id)) { downThumbs.set(d.id, ''); ask('downThumb', d.id).then((t) => { if (t) { downThumbs.set(d.id, t); if (tool === 'down') drawBar(); } }); }
  }
  if (drawn !== k) { const i = $('#goin,#findin', panel) || (tool === 'room' && !ed.id && $('#rname')); if (i) { ask('focusBar'); i.focus({ preventScroll: true }); if (tool === 'go') i.select(); } }
  if (tool === 'post' && drawn !== k) { ask('focusBar'); posting.open($('#post')); }
  drawn = k;
}
async function freshThumb(id) {
  const t = await ask('thumb', id);
  if (!t) return;
  thumbs.set(id, t);
  const p = pages().find((x) => x.id === id);
  if (p) for (const box of [$(`.tile:has([data-show="${id}"]) .th,.deck [data-show="${id}"] .th`, panel), lookId === id && $('.th', look)]) if (box) box.outerHTML = thumb(p);
}

/* ---------- search ---------- */
const NONE = { q: '', past: [], sites: [], address: null, mine: { notes: [], files: [], clips: [] } };
let found = NONE, online = { q: '', sites: [], words: [] }, asking = 0, chosen = '';
let aimed = false, tardy = null, spot_ = null, lay = null, went = false; // spot_ is where the pointer is, lay where it was at the last letter, and whether it went away from there; aimed: the pointer went to a result since the last letter; what was suggested since then waits until it leaves, or the results would move away under it
const lateOnes = () => { if (tardy?.q === q.trim()) { online = tardy; listAgain(); } tardy = null; aimed = false; };
const listAgain = () => { const l = $('#golist'); if (l) { put(l, goList()); place(); feel(); } };
/* A sum, money, units, a time: worked out here while it is typed (answers.js). */
let money = { usd: null, day: '', home: 'SAR', fresh: false }, fetching = null, ratesAt = -1e6, solved_ = { t: '' };
const solve = (t) => { if (solved_.t !== t || solved_.m !== money || Date.now() - solved_.at > 6e4) solved_ = { t, m: money, at: Date.now(), a: answer(t, { rates: money.usd, home: money.home }) }; return solved_.a; };
/* Today's rates are asked for when money is typed, and only then. What was typed is not told to anyone. */
function getRates() {
  if (money.fresh || fetching || Date.now() - ratesAt < 20000) return;
  ratesAt = Date.now();
  fetching = ask('rates', true).then((r) => { if (r) money = r; }, () => {}).finally(() => { fetching = null; if (tool === 'go') listAgain(); });
}
async function lookUp() {
  if (openShelf()) return listAgain();
  const t = q.trim(), sum = t ? solve(t) : null;
  clearTimeout(asking);
  if (sum?.kind === 'money') getRates();
  if (t && !sum?.sure && !room_().secret) asking = setTimeout(async () => { const r = await ask('suggest', t); if (r && t === q.trim()) { tardy = { q: t, ...r }; if (!aimed) lateOnes(); } }, 90); // a question with an answer is not sent to the search, and nothing from the private room, also not when it is left a moment later
  const r = t ? await ask('lookUp', t) : NONE;
  if (t !== q.trim()) return;
  found = { ...r, q: t };
  if (found.mine.notes.some((c) => c.small)) forNotes.dir ??= found.mine.dir;
  listAgain();
}
/* a site that is only being suggested borrows its icon until it is opened */
const borrowed = new Set();
function guess(x) {
  const host = hostOf(x.url), key = icons[x.icon] ? x.icon : `~${host}`;
  if (!icons[key] && !borrowed.has(host) && !room_().secret) { borrowed.add(host); ask('siteIcon', host).then(async (d) => { const i = d && await paintIcon(d); if (i) { icons[key] = i; listAgain(); } }); }
  return { k: 'visit', v: x.url, url: x.url, a: x.name, b: host, i: face({ ...x, icon: key }), exact: x.exact };
}
/* what is typed finds a word also without its marks, and whichever way its letters are written: محمد finds مُحَمَّد, as in Notes */
const fold = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
/* an Arabic text inside an English line keeps its own direction, or its last ! or ? goes to the wrong side */
const apart = (t) => (/[\u0590-\u08ff]/.test(t) ? `\u2068${t}\u2069` : t);
/* the letters of an address as they are read, not as %D8%A7; anything but letters and digits stays as it is */
const plainly = (u) => u.replace(/(?:%[89a-f][\da-f])+/gi, (m) => { try { const t = decodeURIComponent(m); return /^[\p{L}\p{M}\p{N}]+$/u.test(t) ? t : m; } catch { return m; } });
/* The icon of the search in use. It comes with the browser, so it is there at once and without internet. */
const LOGOS = ['google', 'duck', 'brave'], engineIcon = () => `<i><img src="engines/${LOGOS.includes(S.engine) ? S.engine : 'google'}.svg" alt="" decoding="sync" draggable="false"></i>`;
for (const k of LOGOS) new Image().src = `engines/${k}.svg`;
const FIRST = 0, ICON = 1, LINE = 2, CARD = 3; // where something stands: over everything else, or in one of the three rows of what is in this browser
/* What is typed, and what it finds. Enter only browses: it opens an address, a site by its own name or address, or searches the web. One exception, a question
   that can hardly be anything but a sum, whose answer it copies. Notes, files, tools, settings, folders, rooms and old pages found by their title stand
   below, and wait for an arrow or a click: who types "night" wants to look it up, not to darken every page. */
function goItems() {
  if (openShelf()) return shelfItems();
  const t = q.trim(), low = fold(t), m = (s) => fold(s).includes(low), has_ = (...s) => Cards.finds(s.join(' '), t), front_ = (x) => { try { return front(x.url); } catch { return false; } };
  const open = pages().filter((p) => p.id !== page()?.id).map((p) => ({ k: 'show', v: p.id, url: p.url, a: nameOf(p), b: 'Open in this room', i: `${face(p)}${heard(p) ? SND : ''}` }));
  const saved = [...(t ? room_().sites : []), ...S.pins].map((x) => ({ k: 'visit', v: x.url, url: x.url, a: x.name, b: hostOf(x.url), i: face(x), own: true }));
  const rooms = S.rooms.filter((o) => o.id !== S.cur).map((o) => ({ k: 'enter', v: o.id, a: o.name, b: `Room, ${plural(o.pages.length, 'page')} open`, i: `<i>${chip(o)}</i>`, g: ICON }));
  const once = (l, seen = new Set()) => l.filter((x) => { const k = x.url ? tidy(x.url).replace(/^https?:\/\/(www\.)?/i, '') : `${x.k} ${x.v}`; return !seen.has(k) && seen.add(k); });
  if (!t) return once([...open, ...saved, ...rooms]).slice(0, 7);

  /* ---------- the web ---------- */
  const web = (a, v = t) => ({ k: 'web', v, a, b: S.searcher, i: engineIcon() }), look_ = web(`Search the web for “${apart(t)}”`), address = found.q === t && found.address;
  /* a site's front page often picks up a long tail of codes; it is offered by its plain name and address */
  const plain = (x) => { try { return (new URL(x.url).pathname === '/' && [...found.sites, ...online.sites].find((o) => hostOf(o.url) === hostOf(x.url))) || null; } catch { return null; } };
  const past = found.past.map((x) => { const o = plain(x); return o ? { ...guess({ ...o, icon: x.icon || o.icon }), exact: false, was: true, often: x.n > 2 } : { k: 'visit', v: x.url, url: x.url, a: x.title, b: plainly(x.url.replace(/^https?:\/\/(www\.)?/, '')).slice(0, 80), i: face(x), been: true, was: front_(x), often: x.n > 2 }; });
  const mine = once([...open.filter((x) => m(x.a) || has_(x.a, hostOf(x.url))), ...saved.filter((x) => m(x.a) || m(x.b)), ...past]);
  const hosts = new Set(mine.filter((x) => x.k === 'show' || front_(x)).map((x) => hostOf(x.url)));
  const known = [...found.sites, ...online.sites].filter((x) => { const h = hostOf(x.url); if (hosts.has(h) || (!m(x.name) && !m(h))) return false; hosts.add(h); return true; }).slice(0, 4).map(guess);
  const words = online.words.filter((w) => w.toLowerCase() !== t.toLowerCase() && (online.q === t || m(w))).map((w) => ({ k: 'plain', v: w, a: w, b: `Search ${S.searcher}`, i: engineIcon() }));
  /* The site that is meant by name: a saved one by what it is called here, one that is open or was visited a few times by the beginning of its address, and any other, also a well-known one, only when its whole name stands there: one visit to papersizes.com must not take "paper" away. */
  const named = (x) => {
    const h = fold(x.b && x.k === 'visit' && !x.been ? x.b : hostOf(x.url)), own = saved.find((o) => hostOf(o.url) === hostOf(x.url) && front_(o));
    if (x.own ? fold(x.a).startsWith(low) || h.startsWith(low) : own && fold(own.a).startsWith(low)) return true;
    if (x.k === 'show') return h.startsWith(low);
    const whole = (!x.been && fold(x.a) === low) || h === low || (h.split('.').length === 2 && h.split('.')[0] === low);
    return x.was ? whole || (x.often && (h.startsWith(low) || (!x.been && fold(x.a).startsWith(low)))) : !!x.exact && whole;
  };

  /* ---------- what is in this browser ---------- */
  const dirs = lately().filter((f) => has_(f.name) || (low.length > 2 && 'folder'.startsWith(low))).slice(0, 4).map((f) => ({ k: 'folder', v: f.id, a: f.name, b: `Folder, ${foldSays(f)}`, i: `<i class="fo">${foldIcon(f)}</i>`, g: ICON }));
  const within_ = S.folders.flatMap((f) => f.sites.filter((x) => has_(x.name, hostOf(x.url))).map((x) => ({ k: 'visit', v: x.url, url: x.url, a: x.name, b: `Site in ${apart(f.name)}`, i: face(x), g: ICON })));
  const tools = Object.entries(TOOLS).filter(([, l]) => has_(l)).map(([k, l]) => (k === 'night' ? { k: 'flip', v: k, a: l, b: S.night ? 'Tool, on' : 'Tool, off', end: `<span class="flip ${S.night ? 'on' : ''}" aria-hidden="true"></span>` } : { k: 'run', v: k, a: l, b: 'Tool' })).map((x) => ({ ...x, i: `<i>${ic(x.v === 'night' ? 'dim' : x.v)}</i>` }));
  const prefs = low.length < 3 ? [] : Rows.FIND.map(([tab, name, more]) => [has_(name) ? 0 : has_(name, more) ? 1 : 9, tab, name]).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0]).slice(0, 2).map(([, tab, name]) => { const key = Rows.HERE[name], now = String(S[key]); return { k: 'pref', v: `${tab}:${name}`, a: name === 'Night mode' ? 'When night mode comes on' : name, b: 'Setting', i: `<i>${ic('gear')}</i>`, more: key ? `<span class="pk" role="group" aria-label="${esc(name)}">${Rows.PICK[key].map(([v, l]) => `<button data-set="${key}:${v}" aria-pressed="${String(v) === now}">${l}</button>`).join('')}</span>` : '' }; });
  const M = found.q === t ? found.mine : NONE.mine, ext = (n) => /\.([^.]{1,4})$/.exec(n)?.[1].toUpperCase() || '', bald = (n) => plainName(n).replace(/\.[^.]{1,5}$/, '') || n;
  const notes_ = M.notes.map((c) => ({ k: 'mnote', v: `${c.id} ${c.folder}${c.web ? ' web' : ''}`, a: c.t || c.x || 'Note', card: { title: c.t, text: c.small && !c.t ? '' : c.t && !Cards.finds(c.x, t) ? '' : c.x, items: c.items, cols: c.k === 'colour' ? c.cols : null, src: c.small ? forNotes.dir + c.small : '', shape: c.w / c.h, foot: [c.web ? 'Page' : c.k === 'picture' || c.k === 'shot' ? 'Picture' : 'Note', c.name && `in ${apart(c.name)}`].filter(Boolean).join(' ') } }));
  const infold = S.folders.flatMap((f) => f.files.filter((x) => has_(plainName(x.name))).map((x) => ({ k: 'ffile', v: `${f.id} ${x.id}`, a: plainName(x.name), card: { title: bald(x.name), ext: ext(x.name), foot: `File in ${apart(f.name)}` } })));
  const files = [...M.files.map((d) => ({ k: 'mfile', v: d.id, a: plainName(d.name), card: { title: bald(d.name), ext: ext(d.name), src: d.seen ? downThumb(d.id) : '', file: 1, foot: 'Download' } })), ...infold].filter((x, i, l) => l.findIndex((y) => y.a === x.a) === i);
  const clips = M.clips.map((c) => ({ k: 'mclip', v: c.id, a: c.t || 'Clip', card: { title: c.x ? '' : c.t, text: c.x, src: clipThumb(c), shape: c.shape, foot: 'Clip' } }));
  /* one of each in turn, so that many notes don't hide the only file */
  const cards = []; for (let i = 0; i < 6; i++) for (const l of [notes_, files, clips]) if (l[i]) cards.push({ ...l[i], g: CARD });

  const sum = solve(t), said_ = sum && { k: 'answer', v: sum.copy, a: `${sum.v} ${sum.unit || ''}`.trim(), sum };
  /* a short word at the front says where to look */
  const [, w_, after = ''] = /^(\S+)(?:\s+([^]*))?$/.exec(t), sw = S.words.find((x) => x.w === w_.toLowerCase());
  const own = [...mine.filter((x) => x.own), ...within_], old = mine.filter((x) => !x.own);
  const top = sum?.sure && !sum.wait ? [said_, look_]
    : sw ? [{ k: 'web', v: t, a: after ? `${sw.name}: ${apart(after)}` : `Open ${sw.name}`, b: after ? 'Search there' : hostOf(sw.url), i: face({ name: sw.name, url: sw.url, icon: sw.icon }) }, { k: 'plain', v: t, a: look_.a, b: S.searcher, i: look_.i }]
    : address ? [{ k: 'web', v: t, a: `Go to ${t}`, b: 'Open this address', i: `<i>${ic('enter')}</i>` }]
    : [[...known.filter((x) => x.exact), ...mine].find(named), look_, said_].filter(Boolean);
  const rest = once([...top.filter((x) => x.url), ...own.map((x) => ({ ...x, g: ICON })), ...dirs, ...rooms.filter((x) => has_(x.a) || (low.length > 2 && 'room'.startsWith(low))), ...old.map((x) => ({ ...x, g: LINE }))]).filter((x) => !top.includes(x));
  const icons_ = rest.filter((x) => x.g === ICON).slice(0, 6), lines = [...tools.slice(0, 2), ...prefs.slice(0, tools.length ? 1 : 2), ...rest.filter((x) => x.g === LINE).slice(0, 3)].slice(0, 4).map((x) => ({ ...x, g: LINE })), many = icons_.length + lines.length + cards.length;
  const more = sum?.sure || sw ? [] : [...known.filter((x) => !top.includes(x)).slice(0, 2), ...words].slice(0, many ? 3 : 6);
  return [...top, ...more].map((x) => ({ ...x, g: FIRST })).concat(icons_, lines, cards.slice(0, lines.length > 2 ? 3 : 6));
}
/* the small pictures of downloads and clips, each asked for once */
const downThumb = (id) => { if (!downThumbs.has(id)) { downThumbs.set(id, ''); ask('downThumb', id).then((s) => { if (s) { downThumbs.set(id, s); if (tool === 'go') listAgain(); } }); } return downThumbs.get(id); };
const clipThumb = (c) => { const k = c.id + c.rev; if (!clipThumbs.has(k)) { clipThumbs.set(k, ''); ask('clipThumb', c.id).then((s) => { clipThumbs.set(k, s || ''); if (tool === 'go') listAgain(); }); } return clipThumbs.get(k); };
/* ---------- what it looks like ---------- */
const dayName = (d) => (d === new Date().toISOString().slice(0, 10) || money.fresh ? 'today’s rate' : `rate of ${new Date(`${d}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'long' })}`);
function sumRow({ sum: s, v }, on) {
  if (s.wait) return `<div class="an small" role="status"><b>${fetching ? 'Getting today’s rates' : 'Today’s rates can’t be reached'}</b><small>${esc(s.ask)}</small></div>`;
  const ask_ = `${s.ask}${s.kind === 'money' ? `, ${dayName(money.day)}` : ''}`;
  if (!s.sure) return `<button class="an small ${on ? 'sel' : ''}" data-answer="${esc(v)}"><b>${esc(s.v)}${s.unit ? ` ${esc(s.unit)}` : ''}</b><small>${esc(ask_.replace(/ =$/, ''))}${s.kind === 'sum' && !/=/.test(q) ? `. Write ${esc(q.trim())}= if you want the sum` : ''}</small></button>`;
  return `<button class="an ${on ? 'sel' : ''}" data-answer="${esc(v)}" aria-label="${esc(`${ask_} ${s.v} ${s.unit || ''}`)}, copy it"><small>${esc(ask_)}</small><span><b>${esc(s.v)}${s.unit ? `<em>${esc(s.unit)}</em>` : ''}</b><kbd>Copy${ic('ret')}</kbd></span></button>${s.more.length ? `<div class="also">${s.more.map(([n, l]) => `<button data-answer="${esc(String(n).replace(/,/g, ''))}" aria-label="${esc(`${n} ${l}`)}, copy it"><b>${esc(n)}</b><small>${esc(l)}</small></button>`).join('')}</div>` : ''}${s.kind === 'money' && money.of === 'Exchange Rate API' ? '<button class="by" data-visit="https://www.exchangerate-api.com" data-url="https://www.exchangerate-api.com">Rates By Exchange Rate API</button>' : ''}`; // the second source asks for this link
}
function drawItems(it) {
  const data = (x) => `data-${x.k}="${esc(x.v)}" ${x.url ? `data-url="${esc(x.url)}" data-name="${esc(x.a)}"` : ''} ${x.been ? 'data-been="1"' : ''}`, sel = (x) => (it[cur] === x ? 'sel' : '');
  const line = (x) => { const b = `<button class="li ${x.more ? '' : sel(x)}" ${data(x)}>${x.i}<span><b>${esc(x.a)}</b><small>${esc(x.b)}</small></span>${x.end || ''}</button>`; return x.more ? `<div class="set ${sel(x)}">${b}${x.more}</div>` : b; };
  const [top, icons_, lines, cards] = [FIRST, ICON, LINE, CARD].map((g) => it.filter((x) => (x.g || FIRST) === g));
  return top.map((x) => (x.sum ? sumRow(x, sel(x)) : line(x))).join('') + (it.length > top.length ? `<div class="lab in">In your browser</div>${icons_.length ? `<div class="apps own" style="--n:6">${icons_.map((x) => `<button class="app ${sel(x)}" ${data(x)} aria-label="${esc(`${x.a}, ${x.b}`)}">${x.i}<span dir="auto">${esc(x.a)}</span></button>`).join('')}</div>` : ''}${lines.map(line).join('')}${Cards.three(cards.map((x) => Cards.card({ ...x.card, data: data(x), sel: it[cur] === x }, q)))}` : '');
}
/* Before anything is typed the open pages stand under the search bar, the one used last in front. Holding Ctrl and pressing S
   again goes through them, as Alt and Tab do through windows, and letting go of Ctrl opens the one it stopped at. */
let lies = null; // where the pointer lies since search opened: the card under it is not pointed at until it moves
let deck = [], at_ = -1, begin = 0, turning = false, letAt = -1e4, seeking = false; // page ids, the chosen one, where to begin, whether the keys that opened search are still held, and when they were let go
const decked = () => deck.map((id) => pages().find((p) => p.id === id)).filter(Boolean);
const deckList = (L) => `<div class="deck ${lies ? 'still' : ''}" role="group" aria-label="Open pages">${L.map((p, i) => `<button class="cd ${i === at_ ? 'sel' : ''}" data-show="${p.id}" ${isShown(p) ? 'aria-current="true"' : ''}>${thumb(p)}<span class="nm">${face(p)}<b dir="auto">${esc(brief(p))}</b></span></button>`).join('')}</div>`;
function turn(d) {
  const L = decked(), n = L.length;
  if (!n) return;
  if (shelf) shutShelf(true);
  if (q) { q = $('#goin').value = ''; found = NONE; at_ = -1; }
  at_ = at_ < 0 ? (d > 0 ? begin % n : n - 1) : (at_ + d + n) % n;
  listAgain();
  $('#golist .sel')?.scrollIntoView({ block: 'nearest' });
}
/* Before anything is typed the sites saved in this room stand there as well: two lines of them, and the rest once asked for. */
let allSites = false;
function siteList() {
  const L = among(S.cur), at = shelf ? L.findIndex((x) => x.id === shelf.id) : -1, n = Math.max(3, Math.floor((Math.min(deck.length ? +bar.style.getPropertyValue('--cols') * 200 + 24 : 500, app.clientWidth - 24) - 28) / 76)), cut = !allSites && L.length > 2 * n, seen = cut ? 2 * n - 1 : L.length;
  if (shelf) shelf.x = at >= 0 && at < seen && Math.floor(at / n) === Math.ceil((seen + cut) / n) - 1 ? ((at % n) + 0.5) / n : -1; // where the open folder stands, when it is in the last line
  return L.length ? `<div class="apps own ${lies ? 'still' : ''}" style="--n:${n}" role="group" aria-label="Saved in ${esc(room_().name)}">${(cut ? L.slice(0, 2 * n - 1) : L).map((x, i) => siteBtn(x, i, S.cur)).join('')}${cut ? `<button class="app" data-allsites="1"><i class="tool">${ic('chev')}</i><span>All ${L.length}</span></button>` : ''}</div>` : '';
}
function goList() {
  if (openShelf()) return shelfList();
  const typed = !!q.trim(), own = typed ? '' : siteList();
  if (!typed && decked().length) return own + deckList(decked());
  const it = goItems(), was_ = chosen ? it.findIndex((x) => x.k + x.v === chosen) : 0;
  cur = Math.max(0, was_); // what was chosen and is gone gives its place to the first one again, never to whatever moved there
  return it.length || own ? own + (typed ? drawItems(it) : it.map((x, i) => `<button class="li ${i === cur ? 'sel' : ''}" data-${x.k}="${esc(x.v)}" ${x.url ? `data-url="${esc(x.url)}" data-name="${esc(x.a)}"` : ''}>${x.i}<span><b>${esc(x.a)}</b><small>${esc(x.b)}</small></span></button>`).join('')) : '<p style="padding:10px 8px">Type a site, such as youtube.com, or anything to look up.</p>';
}
/* A folder opened in the search window: it stands lit in the line of saved sites, and right below it lies what is in it, sites as icons, notes and files as
   cards. Its name stands in the search field, and what is typed then is looked for in it alone. */
let shelf = null; // { id, v: what the main process said is in it, x: where it stands in the line }
const openShelf = () => (shelf && !folder_(shelf.id) && (shelf = null, drawField()), shelf); // the folder may be gone meanwhile
async function openWithin(id) {
  if (shelf?.id === id) return shutShelf();
  const me = ++foldAsk, v = await ask('folder', id, 300);
  if (me !== foldAsk || tool !== 'go' || !v || !folder_(id)) return;
  Object.assign(forNotes.faces, v.faces);
  shutShelf(true); shelf = { id, v, x: -1 };
  drawField(); listAgain(); $('#golist').scrollTop = 0; $('#goin').focus({ preventScroll: true });
}
/** Back to the search as it opened. `still`: something else is drawn next. */
function shutShelf(still) {
  shelf = null; q = ''; found = NONE; cur = 0; chosen = ''; at_ = -1; tardy = null; aimed = false;
  if ($('#goin')) $('#goin').value = '';
  if (still) return drawField();
  drawField(); listAgain(); $('#goin').focus({ preventScroll: true });
}
async function lookShelf() { const s = shelf, v = s && await ask('folder', s.id, 300); if (!v || s !== shelf || JSON.stringify(v) === JSON.stringify(s.v)) return; Object.assign(forNotes.faces, v.faces); s.v = v; listAgain(); }
/** The name of the open folder at the front of the search field. */
function drawField() {
  const i = $('#goin'), f = shelf && folder_(shelf.id);
  if (!i) return;
  let c = $('#gofold');
  if (!f) { c?.remove(); i.style.paddingLeft = ''; i.placeholder = 'Search, or type an address'; return; }
  if (!c) { c = document.createElement('div'); c.id = 'gofold'; $('#golist').before(c); }
  put(c, `<button data-unshelf="1" aria-label="Leave ${esc(f.name)}" title="Back"><i class="fo">${foldIcon(f)}</i><span dir="auto">${esc(f.name)}</span>${ic('shut')}</button>`);
  i.placeholder = 'Search in this folder'; i.style.paddingLeft = `${c.firstChild.offsetWidth + 20}px`;
}
/** What of the open folder is shown: all of it, or what has the typed words, and then the web search as the last line. */
function shelfItems() {
  const { id, v } = shelf, f = folder_(id), t = q.trim(), has = (...s) => !t || Cards.finds(s.join(' '), t);
  const sites = f.sites.filter((x) => has(x.name, hostOf(x.url))).map((x) => ({ k: 'visit', v: x.url, site: x }));
  const rest = v.items.filter(({ card: c, file: x }) => (x ? has(plainName(x.name)) : has(c.t || '', c.x || '', (c.items || []).map((i) => i[0]).join(' '), c.site || '', c.by || '', (c.tags || []).join(' ')))).slice(0, t ? 30 : 60);
  const cards = rest.map(({ card: c, file: x }) => (x ? { k: 'ffile', v: `${id} ${x.id}`, file: x } : { k: 'fnote', v: `${id} ${c.id}${c.url && !['note', 'todo', 'quote', 'colour'].includes(c.k) ? ' web' : ''}`, card: c }));
  return [...sites, ...cards, ...(t ? [{ k: 'plain', v: t, a: `Search the web for “${apart(t)}”`, b: S.searcher, i: engineIcon() }] : [])];
}
const keyOf = (x) => x.k + x.v, shelfThumbs = new Map(); // small pictures of files, as they come
function shelfCard({ card: c, file: x }, data, sel, t) {
  if (x) {
    const n = plainName(x.name), dot = n.lastIndexOf('.'), ext = !x.dir && dot > 0 && n.length - dot < 6 ? n.slice(dot + 1).toUpperCase() : '', id = shelf.id;
    if (x.seen && !x.gone && !shelfThumbs.has(x.id)) { shelfThumbs.set(x.id, ''); ask('folderThumb', id, x.id).then((s) => { if (s) { shelfThumbs.set(x.id, s); if (openShelf()) listAgain(); } }); }
    return Cards.card({ data, title: ext ? n.slice(0, dot) : n, ext, src: x.gone ? '' : shelfThumbs.get(x.id), file: 1, foot: x.gone ? 'Moved or deleted' : x.dir ? 'Folder on this PC' : sized(x.size), sel, off: x.gone }, t);
  }
  const src = c.small ? shelf.v.dir + c.small : '', web = c.url && !['note', 'todo', 'quote', 'colour'].includes(c.k), more = t && !Cards.finds(c.t || '', t) && Cards.finds(c.x || '', t);
  return Cards.card({ data, src, shape: c.w && c.h ? c.w / c.h : 0, cols: c.k === 'colour' ? c.cols : null, title: c.t || (web && c.k !== 'words' && !c.x ? c.site : ''), text: ['picture', 'shot'].includes(c.k) || (web && c.t && c.k !== 'words') ? (more ? c.x : '') : c.x,
    items: t ? [...(c.items || [])].sort((a, b) => Cards.finds(b[0], t) - Cards.finds(a[0], t)) : c.items, foot: web ? c.site : c.by, label: c.t || c.x?.slice(0, 80) || c.items?.[0]?.[0] || { picture: 'Picture', shot: 'Screenshot', colour: 'Colours' }[c.k] || c.site || 'Note', sel }, t);
}
function shelfList() {
  const f = folder_(shelf.id), t = q.trim(), own = t ? '' : siteList(), it = shelfItems(), sel = it.find((x) => keyOf(x) === chosen) || it[0], n = Math.max(3, Math.floor((Math.min(deck.length ? +bar.style.getPropertyValue('--cols') * 200 + 24 : 500, app.clientWidth - 24) - 44) / 76));
  const at = (x) => `data-${x.k}="${esc(x.v)}" data-key="${esc(keyOf(x))}"`, sites = it.filter((x) => x.site), cards = it.filter((x) => x.card || x.file), web = it.find((x) => x.k === 'plain'), any = sites.length + cards.length;
  return `${own}<div class="shelf${t || shelf.x < 0 ? ' flat' : ''}" style="--x:${shelf.x}">${t ? '' : `<p class="says">${countOf(f) ? foldSays(f) : 'Nothing in here yet. Drag sites, pictures or files onto it, or right-click anything and choose a folder.'}</p>`}
${sites.length ? `<div class="apps own" style="--n:${n}" role="group" aria-label="Sites in ${esc(f.name)}">${sites.map((x) => `<button class="app ${x === sel ? 'sel' : ''}" ${at(x)} data-src="${f.id}" data-url="${esc(x.site.url)}">${face(x.site)}<span dir="auto">${esc(x.site.name)}</span></button>`).join('')}</div>` : ''}
${Cards.three(cards.map((x) => shelfCard(x, `${at(x)}${x.file?.gone ? ' aria-disabled="true"' : ''}`, x === sel, t)))}${t && !any ? `<p class="says">Nothing like that in ${esc(apart(f.name))}</p>` : ''}</div>${web ? `<button class="li ${web === sel ? 'sel' : ''}" ${at(web)}>${web.i}<span><b>${esc(web.a)}</b><small>${esc(web.b)}</small></span></button>` : ''}`;
}
/** The keys in an open folder. The arrows go to what lies next in that direction; beside letters, left and right stay with the letters. */
function shelfKey(e) {
  if (e.key === 'Enter') return $('#golist [data-key].sel')?.click();
  if (e.key === 'Backspace' && !e.target.value) { e.preventDefault(); return shutShelf(); }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d || (d[0] && q)) return;
  e.preventDefault();
  const all = $$('#golist [data-key]'), from = all.find((x) => x.classList.contains('sel'));
  if (!from) return;
  const a = from.getBoundingClientRect(), mid = (r) => [r.x + r.width / 2, r.y + r.height / 2], [ax, ay] = mid(a);
  let best = null, least = Infinity;
  for (const x of all) {
    if (x === from) continue;
    const r = x.getBoundingClientRect(), [bx, by] = mid(r), far = d[0] ? (d[0] > 0 ? r.left - a.right : a.left - r.right) : (d[1] > 0 ? r.top - a.bottom : a.top - r.bottom), over = d[0] ? Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) : Math.min(a.right, r.right) - Math.max(a.left, r.left);
    if (far < -2 || (d[0] && over <= 0)) continue;
    const m = far + (over > 0 ? 0 : 400) + Math.abs(d[0] ? by - ay : bx - ax) * 0.3;
    if (m < least) { least = m; best = x; }
  }
  if (!best) return;
  chosen = best.dataset.key; listAgain(); $('#golist .sel')?.scrollIntoView({ block: 'nearest' });
}
/* search was left without going anywhere: the keyboard goes back to the page or the app it came from */
const unseek = () => {
  const film = S.full && document.hasFocus();
  dismiss();
  if (!film) return ask('leave');
  let late = 0;
  const go = () => { clearTimeout(late); removeEventListener('keyup', go, true); if (document.hasFocus()) ask('leave'); };
  addEventListener('keyup', go, true); late = setTimeout(go, 1500); // over a film only once Escape is let go: that would end the film
};
/* Ctrl S: the bar becomes one search box, in the middle of the page or of the desktop */
function seek(text = '', outside = false) {
  closeCtx();
  if (tool === 'go' && !text) { if (!decked().length) return unseek(); turning = true; turn(1); if (performance.now() - letAt < 80) landed(); return; } // the news that the keys were let go can come first
  if (drag) return;
  mover?.end(); notesOff(); hush(); used(); sel = ''; room = null; picking = false; shelf = null; tool = 'go'; q = text; cur = 0; chosen = ''; found = NONE; online = { q: '', sites: [], words: [] }; tardy = null; aimed = false;
  const a = area(), now = page()?.id;
  deck = [...pages()].sort((x, y) => (y.id === now) - (x.id === now) || y.t - x.t).map((p) => p.id); at_ = -1; allSites = false; begin = now && !outside ? 1 : 0; turning = false; lies = {};
  float = { x: a.x + a.w / 2, y: a.y + Math.min(150, a.h * 0.16) };
  if (drawn.startsWith('go')) drawn = '';
  drawBar();
  ratesAt = -1e6; // opened anew, today's rates are tried again
  ask('rates').then((r) => { if (r) { money = r; if (tool === 'go' && q.trim()) listAgain(); } });
  for (const id of deck) freshThumb(id);
  if (text) lookUp();
}

/* ---------- the pop-out of a room ---------- */
let popped = '', poppedAs = '', held = null; // held: the place and size the rooms window opened with
const siteBtn = (x, i, w, more = '') => (x.sites ? `<button class="app${shelf?.id === x.id ? ' lit' : ''}" style="--i:${i}" data-src="${w}" data-folder="${x.id}" aria-description="Folder, ${foldSays(x)}"><i class="fo">${foldIcon(x)}</i><span dir="auto">${esc(x.name)}</span></button>` : `<button class="app" style="--i:${i}" data-src="${w}" data-url="${esc(x.url)}">${face(x)}<span dir="auto">${esc(x.name)}</span>${more}</button>`);
const inside = (o) => { const L = among(o.id), N = Math.max(3, Math.min(4, L.length + 1)); return `${roomGrid()}<header>${chip(o)}<b dir="auto">${esc(o.name)}</b></header><div class="apps" data-list="${o.id}" style="--n:${N}">${L.map((x, i) => siteBtn(x, i, o.id)).join('')}<button class="app" style="--i:${L.length}" data-add="1" aria-label="Add a site or folder"><i class="add">${ic('plus')}</i><span>Add</span></button></div>${o.pages.length ? `<div class="lab">Open in this room</div>${o.pages.map(pageRow).join('')}` : ''}`; };
/* the width and height that fit every room, so the rooms stay where they are while going from one to another
   and while one more page is opened */
function largest() {
  const m = pop.cloneNode();
  m.className = 'on'; m.style.visibility = 'hidden';
  pop.after(m);
  const l = S.rooms.map((o) => { m.innerHTML = inside({ ...o, pages: [...o.pages, { id: 0, url: '', title: '' }] }); return [m.offsetWidth, m.offsetHeight]; });
  m.remove();
  return [Math.max(...l.map((v) => v[0])), Math.max(...l.map((v) => v[1]))];
}
/** Saves a site: the page one is on (`here`), or one that is typed. */
const siteForm = (here, where) => `<form id="addsite">${here ? `<button type="button" class="b hot" data-savehere="1">Save the page you are on</button><p>Or save any other site:</p>` : ''}<input id="sname" dir="auto" placeholder="Name, such as Uni mail" aria-label="Site name" maxlength="28" autocomplete="off"><input id="surl" dir="auto" placeholder="Address, such as uni.edu" aria-label="Site address" autocomplete="off" spellcheck="false">${err ? `<p class="err" role="alert">${err}</p>` : ''}<div class="btns" style="margin:0"><button class="b hot">Save to ${where}</button><button type="button" class="b" data-cancel="1">Cancel</button></div></form>`;
let foldAt = null; // where the window of a folder began: it grows down from there
function drawPop(keepForm = true) {
  const f = room === 'folder' && folder_(inFold);
  if ((room === 'folder' && !f) || (room === 'make' && !folds?.making)) room = null; // it was deleted
  const o = theRoom();
  if (!o || mini || sel || tool) { pop.className = ''; put(pop, ''); popped = poppedAs = ''; held = been = null; clearTimeout(parting); parting = 0; if (tip.classList.contains('on')) tipAt(); return; }
  const p = page(), here = p && !(f || o).sites.some((x) => same(x, p)), k = (f ? inFold : '') + room + S.cur + adding, y0 = popped === k ? pop.scrollTop : 0;
  if (popped === k && adding && keepForm) return;
  pop.style.cssText = `${rv(o)};--rn:${Math.min(4, S.rooms.length + 1)}`;
  pop.setAttribute('aria-label', f ? f.name : room === 'make' ? 'A folder' : o.name);
  put(pop, f ? (adding ? folds.adding(f, siteForm(here, 'folder')) : folds.html(f, foldBack && o.name)) : room === 'make' ? folds.make() : room === 'more' ? `<header><b>More pinned tools</b></header><div class="apps" style="--n:3">${$$('.tl>[hidden][data-t]', track).map((x) => x.dataset.t).map((t, i) => `<button class="app" style="--i:${i}" data-t="${t}"><i class="tool">${toolIcon(t)}</i><span>${ALL[t]}</span></button>`).join('')}</div>`
    : adding ? `<header>${chip(o)}<b dir="auto">${esc(o.name)}</b></header>${siteForm(here, 'room')}` : inside(o), popped.endsWith('true') || adding || (!!f && popped !== k));
  const a = (f && [...$$(`[data-folder="${f.id}"]`, S.mode === 'menu' ? panel : track)].find((e) => e.offsetParent)) || (S.mode === 'menu' ? $('[data-addsite]', panel) : $(`[data-pop="${room === 'more' ? 'more' : 'room'}"]`, track));
  if (!a) { room = null; pop.className = ''; return; }
  const b = a.getBoundingClientRect(), n0 = inn.getBoundingClientRect(), W = app.clientWidth, H = app.clientHeight;
  if (poppedAs !== room) pop.className = `on fresh${f ? ' folder' : room === 'make' ? ' make' : ''}`; // it arrives once; after that only its contents change
  poppedAs = room;
  const all = room === 'room' && !adding && (held || largest()), up = bar.dataset.o === 'h' && bar.dataset.side === 'bottom';
  if (all) { pop.style.minWidth = `${all[0]}px`; if (up) pop.style.minHeight = `${Math.min(all[1], R.y - 24)}px`; }
  if (bar.dataset.o === 'h') pop.style.maxHeight = `${(up ? R.y : H - R.y - R.h) - 24}px`; // beside the bar, however much is open, and never over its icons
  if (f && !adding) folds.drawn(f);
  const w = pop.offsetWidth, h = pop.offsetHeight, cx = R.x + b.left - n0.left + b.width / 2, cy = R.y + b.top - n0.top + b.height / 2;
  let x, y;
  if (bar.dataset.o === 'h') { x = cx - w / 2; y = R.y - h - 12; if (y < 12) y = R.y + R.h + 12; } else { x = R.x + R.w + 16; if (x + w > W - 12) x = R.x - w - 16; y = Math.min(cy - h / 2, H - (all ? all[1] : h) - 12); }
  if (held) { x = held[2]; if (!up) y = held[3]; }
  if (f && foldAt?.k === k && bar.dataset.o !== 'h') y = foldAt.y;
  x = clamp(x, 12, W - w - 12); y = clamp(y, 12, H - h - 12);
  foldAt = f ? { k, y: foldAt?.k === k ? foldAt.y : y } : null;
  if (all) held = [all[0], all[1], x, y];
  pop.style.left = `${x}px`; pop.style.top = `${y}px`; pop.scrollTop = y0;
  pop.style.setProperty('--ox', `${clamp(cx - x, 0, w)}px`); pop.style.setProperty('--oy', `${clamp(cy - y, 0, h)}px`);
  cardsOff();
  if (popped !== k && adding) { ask('focusBar'); $(here ? '[data-savehere]' : '#sname', pop)?.focus(); }
  popped = k;
}
/* The rooms window stays while the pointer is in it, and goes a moment after it has left, so a slip off the edge closes nothing.
   One the pointer never went into waits for a press elsewhere. */
const LEAVE = 450;
let been = null, parting = 0; // been: what the window covered when the pointer was last in it; it can shrink under a still pointer
function watch(x, y) {
  if (room === 'folder' && !leaves) { if (within(pop.getBoundingClientRect(), x, y, 12)) been = pop.getBoundingClientRect(); return; } // a folder stays beside the page, until something in it was opened
  if ((room !== 'room' && room !== 'folder') || S.mode === 'menu') return;
  const r = pop.getBoundingClientRect(), icon = $('[data-pop=room]', track)?.getBoundingClientRect();
  if (within(r, x, y, 12)) been = r;
  else if (!been) return;
  else if (!within(been, x, y, 12) && !(icon && within(icon, x, y, 0))) { parting ||= setTimeout(part, LEAVE); return; }
  clearTimeout(parting); parting = 0;
}
function part() {
  parting = 0;
  if (room !== 'room' && room !== 'folder') return;
  if (adding || busy || drag || linkDrag || ctxOn()) { parting = setTimeout(part, LEAVE); return; } // in the middle of something that began in it
  const mine = document.hasFocus();
  dismiss();
  if (mine && S.open) ask('focusPage'); // the keyboard goes to the page of the room that was chosen
}

/* ---------- where things go ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(v, Math.max(a, b)));
let R = { x: 0, y: 0, w: 60, h: 60, side: 'left' }, toldAt = '';
/* the pages on screen, or the whole desktop when there are none */
function area() {
  if (!S.open || !S.rects.length) return { x: 0, y: 0, w: app.clientWidth, h: app.clientHeight, none: true };
  const x = Math.min(...S.rects.map((r) => r.x)), y = Math.min(...S.rects.map((r) => r.y));
  return { x, y, w: Math.max(...S.rects.map((r) => r.x + r.w)) - x, h: Math.max(...S.rects.map((r) => r.y + r.h)) - y };
}
/* when the bar runs out of room, pinned tools fold into one button */
function fitRail(most) {
  if (!bar.classList.contains('rail')) return;
  const D = bar.dataset.o === 'h' ? 'Width' : 'Height', T = $$('.tl>*', track);
  const over = () => inn[`offset${D}`] - track[`client${D}`] + track[`scroll${D}`] - most;
  let o = over();
  if (o > 0 && T.length > 1) { bar.classList.add('snug'); o = over(); for (let i = T.length - 1; i >= 0 && o > 0; i--) { T[i].hidden = true; o = over(); } }
}
/* how long the bar would be with nothing folded away */
function natural() {
  bar.classList.remove('snug');
  bar.style.setProperty('--mw', 'none'); bar.style.setProperty('--mh', 'none');
  for (const x of $$('.tl>*', track)) x.hidden = false;
  return bar.dataset.o === 'h' ? inn.offsetWidth : inn.offsetHeight;
}
/* The circle never moves. The bar grows out of it: to the right along the top and bottom, down or up along the sides.
   `rev` is for growing the other way: up, or to the left when there is no room on the right. */
/* The bar is laid out at one size, 60 px wide, and drawn larger or smaller by `big`, with CSS zoom and never with a scale: that way
   every line, icon and letter is drawn at its own size on whole pixels. For the same reason the circle's corner is on a whole pixel. */
const EDGE = 12, HALF = 30, big = () => (S.size || 60) / 60;
const spot = ({ e, p }) => { const W = app.clientWidth, H = app.clientHeight, half = HALF * big(), m = EDGE + half, on = (v) => Math.round(v - half) + half, x = on(clamp(p * W, m, W - m)), y = on(clamp(p * H, m, H - m)); return e === 'left' ? [m, y] : e === 'right' ? [W - m, y] : e === 'top' ? [x, m] : [x, H - m]; };
const roomFor = (c, all, rev) => (rev ? c : all - c) + HALF * big() - EDGE;
const turned = (e, c, all, need) => (e === 'left' || e === 'right' ? c > all / 2 : roomFor(c, all) < Math.min(need, 480) && roomFor(c, all, true) > roomFor(c, all));
/* The bar takes its new place at once, with everything in it where it stays. Only its glass travels there, and what is in it shows as
   far as the glass has come. So nothing in the bar moves while it opens, however often it is clicked meanwhile. */
const PACE = { duration: 340, easing: 'cubic-bezier(.3,1,.4,1)' }, still = matchMedia('(prefers-reduced-motion:reduce)');
let seat = null, flows = []; // where the bar is, with the middle of its circle in `c`; what is still on its way
function sit(to) {
  const was = seat, moves = !was || ['x', 'y', 'w', 'h'].some((k) => was[k] !== to[k]);
  if (!moves) return;
  const calm = !was || bar.classList.contains('still') || still.matches, held = !!drag && !!was && was.w === to.w && was.h === to.h; // held: it follows the pointer
  const g = !calm && !held && pane.getBoundingClientRect(), [tx = 0, ty = 0] = g && was.c && to.c && !drag ? (getComputedStyle(bar).translate.match(/-?[\d.]+/g) || []).map(Number) : [];
  seat = to;
  for (const [k, v] of [['left', to.x], ['top', to.y], ['width', to.w], ['height', to.h]]) bar.style[k] = `${v}px`;
  bar.style.transformOrigin = to.c ? `${to.c[0] - to.x}px ${to.c[1] - to.y}px` : '';
  if (held) return;
  for (const f of flows) f.cancel();
  flows = [];
  if (calm) return;
  /* a circle that goes to another edge takes along what is in it */
  const [dx, dy] = was.c && to.c && !drag ? [was.c[0] + tx - to.c[0], was.c[1] + ty - to.c[1]] : [0, 0], x = to.x + dx, y = to.y + dy;
  const from = [g.top - y, x + to.w - g.right, y + to.h - g.bottom, g.left - x].map((v) => `${v.toFixed(2)}px`).join(' ');
  flows.push(pane.animate([{ inset: from }, { inset: '0px' }], PACE), see.animate([{ clipPath: `inset(${from} round var(--half))` }, { clipPath: 'inset(0px round var(--half))' }], PACE));
  if (Math.abs(dx) + Math.abs(dy) > 0.5) flows.push(bar.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], PACE));
}
/* A question or a message keeps off the rooms window, Notes and a right-click menu: it moves beside them, or below, for as long as they are open. */
let seatOf = [0, 0]; // where the cards stand when nothing is in their way
function cardsOff() {
  let [x, y] = seatOf;
  const w = cards.offsetWidth, h = cards.offsetHeight, W = app.clientWidth, H = app.clientHeight, L = h ? [pop, ctx].filter((e) => e.classList.contains('on')).map((e) => [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight]).concat(notes?.span ? [notes.span()] : []) : [];
  const free = ([a, b]) => a >= 12 && b >= 12 && a + w <= W - 12 && b + h <= H - 12 && !L.some((r) => a < r[2] && a + w > r[0] && b < r[3] && b + h > r[1]);
  if (L.length && !free([x, y])) [x, y] = L.flatMap((r) => [[r[2] + 12, y], [r[0] - w - 12, y], [x, r[3] + 12], [x, r[1] - h - 12]]).filter(free).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0] || [x, y];
  cards.style.left = `${x}px`; cards.style.top = `${y}px`;
}
function place() {
  const W = app.clientWidth, H = app.clientHeight, st = state(), wide = st === 'menu' || st === 'drill', m = EDGE, K = big();
  if (!W) { if (cards.childElementCount) { cards.style.left = `${Math.max(12, (innerWidth - cards.offsetWidth) / 2)}px`; cards.style.top = '24px'; } return; } // over a film there is no bar to stand beside
  const side = float ? (float.y > H * 0.5 ? 'bottom' : 'top') : drag ? 'bottom' : S.dock.e, along = side === 'top' || side === 'bottom';
  bar.dataset.side = side;
  inn.style.zoom = K === 1 ? '' : K; bar.style.setProperty('--half', `${HALF * K}px`);
  const O = bar.dataset.o = wide ? 'w' : along ? 'h' : 'v', free = !!(float || drag);
  const at = [track.scrollLeft, track.scrollTop]; // measuring lets the track go, and it would jump back to its first icon
  const need = st === 'rail' ? natural() * K : 0, [cx, cy] = spot(S.dock), across = O === 'h', c = across ? cx : cy, all = across ? W : H;
  let rev = false, most = all - 2 * m, gx = 'c', gy = side === 'bottom' ? 'b' : 't';
  if (!free) {
    rev = wide ? (along ? side === 'bottom' : cy > H / 2) : turned(side, c, all, need);
    most = roomFor(c, all, rev);
    gx = wide ? (side === 'right' || (along && cx + (inn.offsetWidth - HALF) * K > W - m) ? 'r' : 'l') : side === 'right' || (across && rev) ? 'r' : 'l';
    gy = !across && rev ? 'b' : 't';
  } else if (drag) { gx = 'l'; gy = 't'; }
  if (st === 'mini' && !free && bar.dataset.gx) { rev = bar.dataset.rev === '1'; gx = bar.dataset.gx; gy = bar.dataset.gy; } // it shrinks towards the corner its circle is in, so a second click finds the circle in the same place
  bar.dataset.rev = rev ? 1 : 0; bar.dataset.gx = gx; bar.dataset.gy = gy;
  bar.style.setProperty('--mw', `${(across ? most : W - 2 * m) / K}px`); bar.style.setProperty('--mh', `${(across ? H - 2 * m : most) / K}px`);
  fitRail(most / K);
  if (st === 'rail') [track.scrollLeft, track.scrollTop] = at;
  const w = Math.round(inn.offsetWidth * K), h = Math.round(inn.offsetHeight * K), half = HALF * K, round = !(float && !drag); // `round`: it hangs on its circle
  let x, y;
  if (drag) { x = Math.round(drag.x - w / 2); y = Math.round(drag.y - h / 2); }
  else if (float) { x = Math.round(clamp(float.x - w / 2, m, W - w - m)); y = Math.round(clamp(side === 'bottom' ? float.y - h - 14 : float.y + 14, m, H - h - m)); }
  else { x = gx === 'r' ? cx + half - w : cx - half; y = gy === 'b' ? cy + half - h : cy - half; }
  sit({ x, y, w, h, c: round ? [gx === 'r' && !drag ? x + w - half : x + half, gy === 'b' && !drag ? y + h - half : y + half] : null });
  R = { x, y, w, h, side: O === 'v' ? side : 'bottom' };
  if (!drag) { const b = JSON.stringify([x, y, w, h]); if (b !== toldAt) { toldAt = b; ask('barAt', { x, y, w, h }); } } // a phone keeps clear of it
  telling(st, cx, cy);
  dots.classList.toggle('on', st === 'mini' && !ringOn); // the ring shows the pages themselves
  const stood = dots.style.left + dots.style.top;
  dots.style.left = `${drag ? drag.x : cx}px`; dots.style.top = `${drag ? drag.y : cy}px`; dots.style.setProperty('--r', `${HALF * K + 6.5}px`);
  if (!shadeIn || (!drag && stood !== dots.style.left + dots.style.top)) lookBehind();
  if (tip.classList.contains('on')) tipAt();
  const a = area();
  const cl = clamp(a.x + a.w / 2 - cards.offsetWidth / 2, 12, W - cards.offsetWidth - 12), under = side === 'top' && R.x < cl + cards.offsetWidth + 12 && R.x + R.w > cl - 12 && R.y + R.h > a.y; // the bar hangs where they would come, so they come below it
  seatOf = [cl, clamp(a.none ? (S.dock.e === 'bottom' ? R.y - 14 - (tell?.takes ? tell.takes.h + 14 : 0) : H - 24) - cards.offsetHeight : under ? R.y + R.h + 12 + (tell?.takes ? tell.takes.h + 14 : 0) : a.y + 14, 12, H - cards.offsetHeight - 12)]; cardsOff();
}
/* a new version, or what is new in it: one button beside the circle, and in the first line of the bar with names (tell.js) */
let tell = null, born = null; // born: how the bar stood in the process before this one
function telling(st, cx, cy) {
  if (S.tell && !tell) { tell = { say() {}, place() {} }; Promise.all(['tell.css', 'tell.js'].map(load)).then(() => { tell = new window.Tell(app, { update: () => ask('updateNow'), news: () => openNews() }); place(); if (born) tell.still(born.met); }); }
  const free = !(room || tool || notes || sel || float || drag || linkDrag || ringOn || mover || desk || drawing || (spin && !spin.done));
  tell?.say(S.tell); tell?.place(free, { x: cx, y: cy, r: HALF * big(), side: S.dock.e, K: big(), W: app.clientWidth, inside: st === 'menu' && { x: R.x, w: R.w, right: bar.dataset.gx === 'r' } });
}
let tt, tipY = null, tipX, named = false; // `named`: it is the name of what the pointer is on, not news
function tipAt() {
  const W = app.clientWidth, w = tip.offsetWidth, h = tip.offsetHeight, t = tell?.takes, d = t ? 20 + (R.side === 'left' || R.side === 'right' ? t.w : t.h) : dots.matches('.on:has(i)') ? 20 : 10; // clear of the dots, and of the button that tells of an update
  let x = (tipX ?? R.x + R.w / 2) - w / 2, y = R.y - h - d;
  if (y < 8) y = R.y + R.h + d;
  if (R.side === 'left') { x = R.x + R.w + d; y = tipY ?? R.y; }
  if (R.side === 'right') { x = R.x - w - d; y = tipY ?? R.y; }
  if (tipX === undefined && tipY === null && pop.className) { // what is open beside the bar would hide it: beyond that then, or beside it
    const q = pop.getBoundingClientRect(), H = app.clientHeight, clear = ([v, u]) => v >= 12 && v + w <= W - 12 && u >= 8 && u + h <= H - 8 && !(v < q.right && v + w > q.left && u < q.bottom && u + h > q.top);
    [x, y] = [[x, y], ...(R.side === 'left' || R.side === 'right' ? [] : [[x, q.top > R.y ? q.bottom + 10 : q.top - h - 10]]), [q.right + 10, y], [q.left - w - 10, y]].find(clear) || [x, y];
  }
  tip.style.left = `${clamp(x, 12, W - w - 12)}px`; tip.style.top = `${clamp(y, 8, app.clientHeight - h - 8)}px`;
}
/* News goes by itself after `ms`, wherever the pointer went meanwhile. A name (0) stays until the pointer leaves what it names. */
function say(t, ms = 1900, cx, cy) { clearTimeout(tt); named = !ms; tip.dir = ms ? '' : 'auto'; tip.classList.remove('bright'); tip.textContent = t; tipX = cx; tipY = cy ?? null; tipAt(); tip.classList.add('on'); if (ms) tt = setTimeout(() => tip.classList.remove('on'), ms); }
/* the name of a button, just above it */
function nameTip(b, t = b.getAttribute('aria-label')) {
  const c = b.getBoundingClientRect();
  say(t, 0);
  if (carried || linkDrag || pulling) tip.classList.add('bright'); // over the window it is carried in
  tip.style.left = `${clamp(c.left + c.width / 2 - tip.offsetWidth / 2, 12, app.clientWidth - tip.offsetWidth - 12)}px`;
  tip.style.top = `${c.top > 60 ? c.top - tip.offsetHeight - 6 : c.bottom + 6}px`;
}
const untip = () => { clearTimeout(tt); tip.classList.remove('on'); }, unname = () => { if (named) untip(); };
const hush = () => { lookOff(); untip(); };
const copy = (t, l) => { ask('copy', t); say(`${l || t} copied`); };
const used = () => { if (!S.hinted) { S.hinted = true; ask('set', 'hinted', true); } };

/* ---------- resting on an open page shows a picture of it ---------- */
let ct, lt, lookId = 0;
function lookOff(ms) { clearTimeout(lt); const f = () => { look.classList.remove('on'); lookId = 0; }; if (ms) lt = setTimeout(f, ms); else f(); }
/* `r` is where the page's name is: in the bar's list, or in the strip above the pages. There the close button is left out, unless the name was too narrow for one (`x`). */
const LOCK = (open) => `<svg viewBox="0 0 24 24" ${open ? 'aria-hidden="true"' : 'role="img" aria-label="Private connection"'}><rect x="5.500" y="10.500" width="13" height="9.500" rx="2.500"/><path d="${open ? 'M8.500 10.500V7.500a3.500 3.500 0 0 1 6.800-1.200' : 'M8.500 10.500V7.500a3.500 3.500 0 0 1 7 0v3'}"/></svg>`;
/** The address under a page's name: the site, softer what stands behind it, and how it is connected. */
const placeOf = (p) => {
  const { site, rest, way } = S.ways[p.id] || {}, ar = /^[\u0621-\u064a]/.test(site);
  return `<small class="at">${way === 'private' ? LOCK() : ''}<span class="${ar ? 'ar' : ''}"><bdi dir="${ar ? 'rtl' : 'ltr'}">${esc(site || '')}</bdi></span>${rest ? `<i dir="ltr">${esc(rest)}</i>` : ''}</small>${way === 'open' ? `<small class="bare">${LOCK(true)}Not secure</small>` : ''}`;
};
const called = (p) => `<b dir="auto">${esc(nameOf(p))}</b>${placeOf(p)}`;
/** The page went on to another address, or got its name, while its picture shows. */
function relook() {
  const p = lookId && pages().find((o) => o.id === lookId), box = $('.nm>div', look), b = $('[data-link]', look);
  if (!p || !box || look.said === called(p)) return;
  box.innerHTML = look.said = called(p);
  if (b) b.dataset.link = p.url;
}
function lookAt(id, r, strip, x) {
  clearTimeout(lt);
  const p = pages().find((x) => x.id === id);
  if (!p) return;
  if (lookId !== id || look.classList.contains('spin')) {
    lookId = id; look.classList.remove('spin');
    look.innerHTML = `${thumb(p)}<button class="go" data-show="${id}" tabindex="-1" aria-label="Show ${esc(nameOf(p))}"></button><div class="nm"><div>${look.said = called(p)}</div><button class="cl" data-link="${esc(p.url)}" tabindex="-1" aria-label="Copy link to ${esc(nameOf(p))}" title="Copy link">${ic('link')}</button>${strip && !x ? '' : `<button class="cl" data-close="${id}" title="Close" tabindex="-1" aria-label="Close ${esc(nameOf(p))}">${X}</button>`}</div>`;
    freshThumb(id);
  }
  const w = look.offsetWidth, h = look.offsetHeight;
  let l = r.left - w / 2, y = r.top + 6;
  if (!strip) { l = R.x + R.w + 22; if (l + w > app.clientWidth - 12) l = R.x - w - 22; y = r.top + r.height / 2 - h / 2; }
  look.style.left = `${clamp(l, 12, app.clientWidth - w - 12)}px`; look.style.top = `${clamp(y, 12, app.clientHeight - h - 12)}px`;
  look.classList.add('on');
}
look.addEventListener('pointerenter', () => clearTimeout(lt));
look.addEventListener('pointerleave', () => lookOff(160));
look.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || carried) return;
  if (b.dataset.link) {
    const o = $('small', look);
    ask('copy', b.dataset.link);
    b.innerHTML = ic('tick'); o.textContent = 'Link copied';
    clearTimeout(ct); ct = setTimeout(() => { if (b.isConnected) { b.innerHTML = ic('link'); if (o.isConnected) o.parentElement.innerHTML = look.said; } }, 1600);
    return;
  }
  if (b.dataset.close) { ask('close', +b.dataset.close); lookOff(); } else show(+b.dataset.show);
});

/* ---------- the wheel on the shrunk circle goes through the open pages of the room ----------
   The dots stand in the order of the strip. Up brings the page that was there before the windows were minimised, then the next ones, and after the
   last the first again. Down goes the other way, and before the first page everything is minimised. The circle has the icon of the chosen page at once, its dot is larger and its picture stands beside it. It
   opens when the wheel rests, so a quick turn doesn't open every page on the way. */
const RESTS = 350, NOTCH = 120; // ms; what one notch of a wheel counts. A touchpad gives small pieces of it
let spin = null; // L: the page ids in the order of the strip; i: the chosen one, -1 when all is to be minimised; set: it was asked for; done: it is there
let turnt = 0, turntAt = 0, sinceStep = 0, inquiry = false, owed = 0;
const spun = () => pages().find((p) => p.id === spin.L[spin.i]) || null;
function spinOff() { clearTimeout(spin?.wait); spin = null; owed = turnt = 0; if (look.classList.contains('spin')) lookOff(); }
/** The pages as in the strip, those of each window together. */
const inRow = () => { const l = pages(), ws = [...new Set(l.map((p) => p.w))]; return ws.flatMap((w) => l.filter((p) => p.w === w)).map((p) => p.id); };
/** Where it begins: `used` when the browser is in use. From another program the page that is open comes first, as it may lie behind that one. */
function spinFrom(used) {
  const L = inRow(), on = page(), was = last() || [...pages()].sort((a, b) => b.t - a.t)[0];
  return { L, i: on ? L.indexOf(on.id) : -1, was: L.indexOf(was.id), behind: !!on && !used };
}
/** `n` steps on from the chosen page. */
function spinOn(me, n) {
  if (n > 0 && me.i < 0) { me.i = me.was; n--; }
  me.i = n > 0 ? (me.i + n) % me.L.length : Math.max(-1, me.i + n);
}
async function spinBy(n) {
  if (!spin || spin.done) {
    owed += n;
    if (inquiry) return;
    inquiry = true;
    const used = await ask('inUse').catch(() => true);
    inquiry = false; n = owed; owed = 0;
    if (!n || state() !== 'mini' || !pages().length) return;
    clearTimeout(spin?.wait);
    spin = { ...spinFrom(used), left: !bar.matches(':hover') };
    untip();
  }
  const me = spin;
  if (me.behind) { me.behind = false; if (n > 0) n--; }
  spinOn(me, n); me.set = false;
  clearTimeout(me.wait); me.wait = setTimeout(spinTo, RESTS);
  drawBar(); spinLook();
}
/** The picture of the chosen page beside the circle, clear of the dots. */
function spinLook() {
  const p = spun();
  if (!p) return lookOff();
  clearTimeout(lt);
  if (lookId !== p.id || !look.classList.contains('spin')) {
    lookId = p.id; look.classList.add('spin');
    look.innerHTML = `${thumb(p)}<div class="nm">${face(p)}<div>${look.said = called(p)}</div></div>`;
    freshThumb(p.id);
  }
  const w = look.offsetWidth, h = look.offsetHeight, e = S.dock.e, gap = 28;
  const l = e === 'left' ? R.x + R.w + gap : e === 'right' ? R.x - w - gap : R.x + (R.w - w) / 2, y = e === 'top' ? R.y + R.h + gap : e === 'bottom' ? R.y - h - gap : R.y + (R.h - h) / 2;
  look.style.left = `${clamp(l, 12, app.clientWidth - w - 12)}px`; look.style.top = `${clamp(y, 12, app.clientHeight - h - 12)}px`;
  look.classList.add('on');
}
/** The wheel rests: the chosen page opens, or everything is minimised. */
function spinTo() {
  const me = spin, id = me.L[me.i];
  me.set = true;
  if (id) { used(); ask('rise', id); } else if (S.open) ask('sink');
  lookOff(id ? 160 : 0);
  me.wait = setTimeout(spinDone, 1500); // should it never come
  spinNews();
}
function spinDone() { if (!spin?.set) return; clearTimeout(spin.wait); spin.done = true; coach?.saw('spin'); if (spin.left) spinOff(); drawBar(); }
/** News of the pages: the chosen one is there, or it is gone. */
function spinNews() {
  if (!spin) return;
  if (spin.done) { if (page() && !spin.L.includes(page().id)) spinOff(); else spin.L = inRow(); return; } // another room, or a page that was opened otherwise
  if (spin.set && (spin.i < 0 ? !S.open : page()?.id === spin.L[spin.i])) { clearTimeout(spin.wait); spin.wait = setTimeout(spinDone, 0); return; }
  if (spin.L.some((id) => !pages().some((p) => p.id === id))) spinOff();
}
bar.addEventListener('wheel', (e) => {
  if (state() !== 'mini' || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  if (busy || drag || linkDrag || ringOn || mover || desk || drawing || ctxOn() || !pages().length) return;
  const d = e.wheelDeltaY, now = performance.now(), pad = d % NOTCH !== 0;
  if (now - turntAt > 250 || d * turnt < 0) turnt = 0;
  turntAt = now; turnt += d;
  let n = Math.trunc((turnt + Math.sign(turnt)) / NOTCH);
  if (!n) return;
  turnt = Math.abs(turnt) < NOTCH ? 0 : turnt % NOTCH;
  if (pad) { if (now - sinceStep < 110) return; n = Math.sign(n); } // a touchpad goes on by itself for a while
  sinceStep = now;
  spinBy(n);
}, { passive: false });
bar.addEventListener('pointerenter', () => { if (spin) spin.left = false; });
bar.addEventListener('pointerleave', () => { if (!spin) return; spin.left = true; if (spin.done) { spinOff(); drawBar(); } });

/* ---------- doing things ---------- */
function shutAll() { if (sel) closeCtx(); mover?.end(); notesOff(); room = null; leaves = false; folds?.shut(); adding = false; tool = null; staying = quick = false; float = null; sel = ''; picking = false; unbox?.(); }
function dismiss() { if (notes || room || tool || float || sel || picking) { shutAll(); drawBar(); } }
/* Whatever took the keyboard is done with it: the page has it again, or the next letters would be lost and the numbers would open tools. */
function giveBack() { if (S.open && document.hasFocus() && !(room || tool || notes || noting || coming || desk || drawing || mover || drag || sel || ctxOn() || $('.card input:focus'))) ask('giveBack'); } // nor while a name and password are written, when the bar goes back to its circle by itself
/* from the rooms window under the pointer, a page or site opens behind it and the window stays */
const fromRoom = () => { const on = (room === 'room' || room === 'folder') && !!been; if (on) leaves = true; return on; };
function show(id, stay) { if (!stay) shutAll(); hush(); used(); ask('show', id); drawBar(); }
function visit(url, stay, been) { if (!stay) shutAll(); hush(); used(); ask('visit', url, been); drawBar(); }
function enter(id) { hush(); used(); shutAll(); S.mode = 'rail'; ask('set', 'mode', 'rail'); ask('enter', id); drawBar(); }
/* the room they are in has pages, and none shows: after a start, or when its windows are minimised. Choosing it brings them back, as any other room would */
const unseen = () => !S.open && pages().length > 0;
/* into a room; the window stays and shows its sites and pages, and keeps the keyboard, so nothing takes the window away */
function pickRoom(id) {
  hush(); used();
  if (id !== S.cur || unseen()) { S.cur = id; ask('enter', id, false); }
  drawBar();
}
function openPop(k, add) { hush(); used(); const off = room === k && adding === !!add; shutAll(); been = null; room = off ? null : k; adding = !off && !!add; err = ''; if (mini) { mini = false; home = true; } if (room) ask('focusBar'); drawBar(); }
/* ---------- folders: their window, and the one where they are made (folders/), loaded when they are first used ---------- */
let folds = null, foldAsk = 0, coming = 0, came = -1e4; // coming: the one that is on its way, so that the keyboard isn't given back to the page meanwhile. The window would go with it. came: when it opened
async function readyFolds() {
  if (folds) return;
  await Promise.all(['folders/folders.css', 'folders/folders.js'].map(load));
  folds ||= window.Folders({
    ask, esc, ic, pop, carry, sized, plainName, siteBtn, hush, spend, faces: forNotes.faces, small: foldIcon, says: foldSays, folder: () => folder_(inFold), count: () => S.folders.length, draw: () => drawBar(), shut: dismiss,
    guess: async (t) => { await load('notes/look.js'); return window.NoteLook(forNotes).guess(t); }, copy: (t) => copy(t, 'Link'),
    page: (id) => { if (!fromRoom()) dismiss(); ask('noteVisit', id); }, note: (f, id) => notesAt(f, id),
    lift: (on) => { if (on) carried = true; else setTimeout(() => { carried = false; }, 60); bar.classList.toggle('lent', on); bar.classList.toggle('nz', on); late = true; },
    inPop: (x, y) => within(pop.getBoundingClientRect(), x, y, 4), over: overFold, loose: (f) => { loose = f; },
  });
}
/** The window of a folder beside the bar. What is on the screen stays there. `back`: it was opened from the rooms window. */
async function openFolder(id, back = false) {
  const me = ++foldAsk;
  hush(); used();
  if (room === 'folder' && inFold === id && !back) return dismiss();
  coming = me;
  try { await readyFolds(); await folds.look(id); } finally { if (coming === me) setTimeout(() => { if (coming === me) coming = 0; }); }
  if (me !== foldAsk || !folder_(id)) return;
  shutAll(); room = 'folder'; came = performance.now(); inFold = id; foldBack = back; popped = ''; been = null;
  if (mini) { mini = false; home = true; }
  ask('focusBar'); drawBar(); feel();
}
/** Something changed: what is in the open folder is asked for again. */
let foldIn = 0;
const foldSoon = () => { foldIn ||= setTimeout(() => { foldIn = 0; if (room === 'folder') folds.look(inFold); if (shelf) lookShelf(); }, 60); };
/** Where a folder is made, or `f` is changed. `o.what` goes into it at once. */
async function openMake(f, o = {}) {
  const me = ++foldAsk, over = !!notes?.all, from = room === 'folder' && inFold, back = foldBack, was = room;
  hush(); used();
  coming = me;
  try {
    await readyFolds();
    if (over) folds.shut(); else shutAll(); // from the large window of Notes it is made over it
    await folds.begin(f, { in: S.cur, ...o, done: (id) => { coach?.saw('folder'); room = null; if (over) { drawBar(); o.after?.(id); } else if (o.after) o.after(id); else if (from) openFolder(from, back); else if (was === 'room' && S.mode !== 'menu') openPop('room'); else { dismiss(); drawBar(); giveBack(); } } });
  } finally { if (coming === me) setTimeout(() => { if (coming === me) coming = 0; }); }
  if (me !== foldAsk) return;
  room = 'make'; came = performance.now(); adding = false; been = null;
  if (mini) { mini = false; home = true; }
  ask('focusBar'); drawNow(); // it can follow a drag, whose button is only just let go
  $('#fname', pop)?.focus({ preventScroll: true }); if (f) $('#fname', pop)?.select();
}
/** The pictures of what a new folder will have in it. */
const peeks = (l) => l.map((x) => ({ c: tintOf(x), img: icons[x.icon]?.kind === 'solid' ? icons[x.icon].png : '' }));
/** Something carried is over a folder, in the bar, in the window of the room or beside a list that is dragged from: it is lit, and this is which. */
let lit = null;
function overFold(x, y, not, m = 0) {
  const b = [pinsNow(), pop.matches('.on:not(.lent)') && pop, S.mode === 'menu' && $('[data-list]', panel), $('#dock')].filter(Boolean).flatMap((e) => $$('[data-folder]', e)).find((e) => e.dataset.folder !== not && within(e.getBoundingClientRect(), x, y, m)) || null;
  if (b !== lit) { lit?.classList.remove('into'); lit = b; b?.classList.add('into'); }
  if (b) nameTip(b, `Put it in ${apart(folder_(b.dataset.folder)?.name || 'the folder')}`);
  return b?.dataset.folder || null;
}
/** Something carried rests on the room's button: its window opens, with the folders in it. */
let roomWait = 0;
function atRoom(x, y) {
  const b = $('[data-pop=room]', track);
  if (!b?.offsetParent || room === 'room' || !within(b.getBoundingClientRect(), x, y, 0)) { clearTimeout(roomWait); roomWait = 0; return; }
  roomWait ||= setTimeout(() => { roomWait = 0; room = 'room'; adding = false; been = null; drawNow(); pop.classList.remove('lent'); pop.dataset.new = 1; }, 450);
}
/** The window stands solid as long as the pointer is in it, and makes way for the page once it has left. */
function lend(x, y) {
  if (!pop.classList.contains('on') || pop.classList.contains('lent')) return;
  const r = pop.getBoundingClientRect(), b = $('[data-pop=room]', track)?.getBoundingClientRect() || r;
  if (within(r, x, y, 8)) return void delete pop.dataset.new;
  if (!pop.dataset.new || !within({ left: Math.min(r.left, b.left), right: Math.max(r.right, b.right), top: Math.min(r.top, b.top), bottom: Math.max(r.bottom, b.bottom) }, x, y, 20)) { delete pop.dataset.new; pop.classList.add('lent'); }
}
/** What the thing carried would do at a place among saved sites: go into the folder there, make a folder with the site there, or stand between two. */
function spotIn(it, x, y) {
  const box = [pop.matches('.on:not(.lent)') && $('[data-list]', pop), S.mode === 'menu' && $('[data-list]', panel)].find((b) => b && within(b.getBoundingClientRect(), x, y, 12));
  if (!box) return null;
  const where = box.dataset.list, own = !!folder_(where), secret = S.rooms.find((o) => o.id === where)?.secret, T = $$('[data-url],[data-folder]', box);
  if (it.f && (own || secret)) return null;
  if (!T.length) return { where, at: 0 };
  const far = (e) => { const r = e.getBoundingClientRect(); return Math.abs(x - r.left - r.width / 2) + 3 * Math.max(0, Math.abs(y - r.top - r.height / 2) - r.height / 2); }, el = T.reduce((a, e) => (far(e) < far(a) ? e : a)), r = el.getBoundingClientRect(), d = (x - r.left - r.width / 2) / r.width, i = T.indexOf(el);
  if (it.f ? el.dataset.folder === it.f.id : it.where === where && el.dataset.url === it.x.url) return { none: true };
  if (Math.abs(d) < 0.27 && within(r, x, y, 0) && !it.f) { if (el.dataset.folder) return { into: el.dataset.folder, el }; if (!own && !secret && !same({ url: el.dataset.url }, it.x)) return { make: el.dataset.url, where, at: i, el }; }
  return { where, at: i + (d > 0 ? 1 : 0), el, side: d > 0 ? 'after' : 'before' };
}
/** Puts a page or site into a folder: a saved one moves there. */
const putIn = (id, it) => (folder_(it.where) ? ask('folderMove', it.where, id, { site: it.x }) : ask('folderPut', id, it.id ? { page: it.id } : it.where ? { site: it.x, from: it.where } : { url: it.x.url, name: nameOf(it.x) }));
/** The button at the end of the saved sites. */
function addMenu(b) {
  const r = b.getBoundingClientRect(), after = () => { room = null; openPop('room'); };
  openCtx(bare([['newp', 'Site', () => openPop('room', true)], ['folder', 'Folder', () => openMake(null, { after: S.mode === 'menu' ? null : after })]]), r.left + r.width / 2, r.top + r.height / 2);
}
function editRoom(o) { hush(); used(); shutAll(); ed = o ? { ...o } : { id: '', name: '', icon: 'star', color: RC[(S.rooms.length * 3 + 4) % 9], sites: [] }; sure = mixing = false; tool = 'room'; drawn = ''; drawBar(); }
function use(t) {
  hush(); used(); room = null; sel = '';
  if (t === 'note') return notesOn();
  notesOff();
  if (t === 'night') { ask('night'); return drawBar(); }
  if (!page() && ['read', 'find', 'zoom'].includes(t)) { drawBar(); return say('Open a page first'); }
  if (t === 'read') { drawBar(); return ask('read').then((ok) => { if (ok) giveBack(); else say('There is no article to read on this page'); }); }
  picking = false;
  tool = tool === t && !quick ? null : t; quick = false;
  float = null;
  drawBar();
}
function setMini(v) { home = mini && !v; mini = v; shutAll(); if (v && S.mode === 'menu') { S.mode = 'rail'; ask('set', 'mode', 'rail'); } drawBar(); }
/* A bar opened from the circle goes back to it once the pointer has left and something else is in use. One that was never shrunk stays. */
let home = false, going = 0;
function goHome(ms) {
  clearTimeout(going);
  if (!home && S.rest !== 'circle') return;
  going = setTimeout(() => {
    if (mini) { home = false; return; }
    if (solid || busy || room || tool || notes || sel || picking || drag || linkDrag || ctxOn()) return goHome(1200);
    hush(); setMini(true); giveBack();
  }, ms);
}
const isPinned = (x) => S.pins.some((o) => same(o, x));
/** `from` is the room it is dragged out of: a site is either pinned or saved there, so it moves. */
function pin(x, i, from) { const moved = !!from || isPinned(x); ask('keep', 'pins', x, i, from); say(moved ? 'Moved' : 'Pinned in every room'); }
const step = (d) => { ask('zoom', d).then((v) => v && setTimeout(() => page() && say(`Text size ${Math.round(S.zoom * 100)}%`), 60)); };

/* every shortcut, whether it was pressed in a page or on the bar */
function act(k) {
  const n = /^room-(\d)$/.exec(k);
  if (n) { const o = S.rooms[n[1] - 1]; if (o) { enter(o.id); say(o.name); } return; }
  if (k === 'up') return landed();
  if (k === 'seek') return seek();
  if (k === 'find') { if (!page()) return say('Open a page first'); if (tool === 'find') { $('#findin')?.focus(); return $('#findin')?.select(); } const t = sel.split('\n')[0].trim().slice(0, 80); closeCtx(); use('find'); if (t) { $('#findin').value = t; find(); } return; } // words that are selected are looked for at once, one line of them, as a page is searched line by line
  if (k === 'close') { if (page()) ask('close', page().id); return; }
  if (k === 'reopen') return ask('reopen');
  if (k === 'clip') { if (S.full) return; if (!page() || !S.open) return say('Open a page first'); if (room_().panes.every((id) => S.live[id]?.err)) return say(BARE); const again = quick; unsnap(); hush(); shutAll(); if (!again) { tool = 'clip'; quick = true; say('Draw a box around anything', 0); } return drawBar(); } // pressed again, it is put away
  if (k === 'bigger' || k === 'smaller' || k === 'normal') return page() && step(k === 'normal' ? 0 : k === 'bigger' ? 0.1 : -0.1);
  if (k === 'esc') { if (heldId) return closeRing(false); if (mover) return mover.end(true); if (ctxOn()) return leaveCtx(); if (room === 'make' && notes) { room = null; folds.shut(); return drawBar(); } if (tool === 'go') return openShelf() ? shutShelf() : unseek(); const b = keyed && (room || tool) && document.hasFocus() && $(keyed, track); keyed = ''; dismiss(); return b?.isConnected ? b.focus({ preventScroll: true }) : giveBack(); }
  if (['back', 'forward', 'reload', 'reload-hard', 'print', 'full'].includes(k)) return ask(k);
}

/* ---------- clicks ---------- */
ttl.addEventListener('click', (e) => { if (e.target.closest('#stay')) { staying = true; drawBar(); $('[aria-pressed=true]', panel)?.focus({ preventScroll: true }); } });
$('#bk').addEventListener('click', () => { if (picking || staying) { picking = staying = false; return drawBar(); } tool = null; drawBar(); });
let keyed = ''; // the button in the bar that opened something by a key: the keys go into what it opened, and Escape brings them back to it
track.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || carried) return;
  const d = b.dataset;
  keyed = e.detail ? '' : d.pop ? `[data-pop=${d.pop}]` : d.t ? `[data-t=${d.t}]` : d.folder ? `[data-folder="${d.folder}"]` : '';
  if (d.pop) { openPop(d.pop); return void (keyed && room && ($('.now', pop) || $('button', pop))?.focus({ preventScroll: true })); }
  if (d.folder) return void openFolder(d.folder).then(() => { if (keyed && room) ($('.app,.it,textarea', pop))?.focus({ preventScroll: true }); });
  if (d.url) return visit(d.url);
  if (d.t) return use(d.t);
});
bar.addEventListener('pointermove', (e) => {
  if (!lies) return;
  if (lies.x === undefined) lies = { x: e.screenX, y: e.screenY };
  if (Math.hypot(e.screenX - lies.x, e.screenY - lies.y) > 3) { lies = null; for (const e of $$('.deck,.own', panel)) e.classList.remove('still'); }
});
let lens = 0;
bar.addEventListener('pointermove', (e) => {
  if (lens || !bar.classList.contains('rail') || drag) return;
  lens = requestAnimationFrame(() => {
    lens = 0;
    const b = bar.getBoundingClientRect();
    bar.style.setProperty('--lx', `${e.clientX - b.left}px`); bar.style.setProperty('--ly', `${e.clientY - b.top}px`);
    bar.classList.add('lit');
  });
});
bar.addEventListener('pointerleave', () => { cancelAnimationFrame(lens); lens = 0; bar.classList.remove('lit'); });
track.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
/* along the top and bottom the wheel goes through the icons sideways, away from the circle first, as it does down the sides */
track.addEventListener('wheel', (e) => { unname(); if (bar.dataset.o !== 'h' || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); track.scrollLeft += e.deltaY * (bar.dataset.rev === '1' ? -1 : 1); }, { passive: false });
let hx = -1, hy = -1; // a redraw under a still pointer is not a hover
for (const k of ['pointermove', 'pointerdown']) addEventListener(k, (e) => { hx = e.clientX; hy = e.clientY; }, true);
track.addEventListener('pointerover', (e) => {
  if ((e.clientX === hx && e.clientY === hy) || e.buttons) return;
  if (lookId) lookOff(120);
  const b = e.target.closest('.t');
  if (b && !room && !tool && b.closest('.rail')) { const r = b.getBoundingClientRect(); say(b.getAttribute('aria-label'), 0, r.left + 22, r.top + 3); }
});
track.addEventListener('pointerleave', () => { unname(); lookOff(220); });

panel.addEventListener('pointerover', (e) => {
  if ((e.clientX === hx && e.clientY === hy) || e.buttons || state() !== 'menu') return;
  const g = e.target.closest('.ops .pg'), b = e.target.closest('.t[data-url]');
  if (g) { untip(); const n = $('[data-show]', g); return lookAt(+n.dataset.show, n.getBoundingClientRect()); }
  if (lookId) lookOff(120);
  if (b) nameTip(b); else unname();
});
panel.addEventListener('wheel', () => { if (state() === 'menu') { unname(); lookOff(); } }, { passive: true }); // what it names moves away under the pointer
panel.addEventListener('pointerleave', () => { if (state() === 'menu') { unname(); lookOff(220); } });

pop.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || carried) return;
  const d = b.dataset;
  if ((room === 'folder' || room === 'make') && folds.click(b, e)) return;
  if (d.t) use(d.t);
  else if (d.back) { room = null; openPop('room'); }
  else if (d.folder) openFolder(d.folder, true);
  else if (d.url) visit(d.url, fromRoom());
  else if (d.enter) pickRoom(d.enter);
  else if (d.newroom) editRoom();
  else if (d.show) show(+d.show, fromRoom());
  else if (d.close) ask('close', +d.close);
  else if (d.add) { if (room === 'folder') { hush(); adding = true; err = ''; drawNow(); } else addMenu(b); }
  else if (d.cancel) { if (room === 'folder') backIn(); else dismiss(); }
  else if (d.savehere) { ask('keep', room === 'folder' ? inFold : S.cur, asSite(page())); saved(); }
});
/** From the form of a site to the folder it is for. */
function backIn() { adding = false; err = ''; drawNow(); }
function saved() { if (room === 'folder') { say(`Saved to ${apart(folder_(inFold).name)}`); return backIn(); } shutAll(); err = ''; drawBar(); say(`Saved to ${apart(room_().name)}`); }
pop.addEventListener('submit', async (e) => {
  if (e.target.id !== 'addsite') return;
  e.preventDefault();
  const nm = $('#sname').value.trim(), raw = $('#surl').value.trim();
  if (await ask('saveTyped', room === 'folder' ? inFold : S.cur, nm, raw)) return saved();
  err = 'That address does not look right. Try something like uni.edu.';
  popped = ''; pop.drawn_ = null;
  drawPop(false);
  $('#sname').value = nm; $('#surl').value = raw; $('#surl').focus();
});

const redo = () => { drawn = ''; drawBar(); };
panel.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || carried) return;
  const d = b.dataset;
  if (d.enter) enter(d.enter);
  else if (d.newroom) editRoom();
  else if (d.addsite) addMenu(b);
  else if (d.answer !== undefined) { shutAll(); hush(); copy(d.answer); drawBar(); ask('leave'); coach?.saw('answer'); }
  else if (d.flip) ask(d.flip);
  else if (d.set) { const [k, v] = d.set.split(':'); S[k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v; if (d.set === 'rest:stay') mini = home = false; ask('pref', k, S[k]); listAgain(); }
  else if (d.pref) { const i = d.pref.indexOf(':'); openSettings().then(() => desk?.show?.(d.pref.slice(0, i), d.pref.slice(i + 1))); }
  else if (d.mnote) { const [id, f, web] = d.mnote.split(' '); if (web) { shutAll(); hush(); ask('noteVisit', id); drawBar(); } else notesAt(f, id); }
  else if (d.mfile) { shutAll(); hush(); ask('openDown', d.mfile); drawBar(); }
  else if (d.mclip) { const id = d.mclip; shutAll(); hush(); drawBar(); ask('copyClip', id).then((ok) => { say(ok ? 'The clip is copied. Paste it anywhere' : 'That could not be copied'); ask('leave'); }); }
  else if (d.folder) { if (tool === 'go') openWithin(d.folder); else openFolder(d.folder); }
  else if (d.unshelf) shutShelf();
  else if (b.getAttribute('aria-disabled') === 'true') return;
  else if (d.ffile) { shutAll(); hush(); ask('folderFile', ...d.ffile.split(' ')); drawBar(); }
  else if (d.fnote) { const [f, id, web] = d.fnote.split(' '); if (web) { shutAll(); hush(); ask('noteVisit', id); drawBar(); } else notesAt(f, id); }
  else if (d.visit) visit(d.visit, false, !!d.been);
  else if (d.plain !== undefined) { shutAll(); hush(); ask('search', d.plain); drawBar(); }
  else if (d.web !== undefined) { shutAll(); hush(); ask('go', d.web); drawBar(); }
  else if (d.show) show(+d.show);
  else if (d.icon || d.col) { if (d.icon) ed.icon = d.icon; else if (d.col === 'clear') ed.clear = true; else { ed.color = d.col; ed.clear = false; } if (ed.id) ask('editRoom', ed.id, d.icon ? { icon: ed.icon } : ed.clear ? { clear: true } : { color: ed.color }); redo(); $(d.icon ? `[data-icon="${d.icon}"]` : `[data-col="${d.col}"]`, panel)?.focus({ preventScroll: true }); }
  else if (d.mix) { mixing = !mixing; if (mixing && ed.clear) recolour(ed.color); redo(); }
  else if (d.eye) new EyeDropper().open().then((x) => { recolour(x.sRGBHex); redo(); }, () => {});
  else if (d.roomdel) { if (!sure) { sure = e.timeStamp; redo(); $('[data-roomdel]', panel).focus({ preventScroll: true }); } else if (e.timeStamp - sure > 500) { // the second click of a double click is no answer
    ask('deleteRoom', ed.id); say(`${apart(ed.name)} deleted`); shutAll(); drawBar(); } }
  else if (d.roomdone) { if (!ed.name.trim()) { say('Give the room a name first'); return $('#rname').focus(); } if (ed.id) ask('editRoom', ed.id, { name: ed.name }); else ask('makeRoom', ed); shutAll(); S.mode = 'rail'; ask('set', 'mode', 'rail'); drawBar(); }
  else if (d.run === 'go') seek();
  else if (d.allsites) { allSites = true; listAgain(); $('#goin').focus({ preventScroll: true }); }
  else if (d.run) { if (d.run === 'pages') { tool = 'pages'; float = null; drawBar(); } else { tool = null; use(d.run); } }
  else if (d.close) ask('close', +d.close);
  else if (d.alone) ask('alone');
  else if (d.copy) copy(d.copy);
  else if (d.keepcols) { shutAll(); drawBar(); keepNote(ask('noteColours', palette), 'Those colours could not be kept'); }
  else if (d.pick) { picking = d.pick === '1'; redo(); }
  else if (d.clip) { shutAll(); ask('openClip', d.clip); drawBar(); }
  else if (d.unclip) ask('dropClip', d.unclip);
  else if (d.opendown) ask('openDown', d.opendown);
  else if (d.showdown) ask('showDown', d.showdown);
  else if (d.hold) ask('holdDown', d.hold);
  else if (d.againdown) ask('againDown', d.againdown);
  else if (d.dropdown) ask('dropDown', d.dropdown);
  else if (d.copyclip) copyClip(d.copyclip);
  else if (d.stay) { S.clipStay = +d.stay; staying = false; ask('clipStay', S.clipStay); drawBar(); say(`Clips stay for ${b.textContent.toLowerCase()}`); }
  else if (d.z) step(+d.z);
  else if (d.next) find(true);
  else if (d.url) visit(d.url);
});
panel.addEventListener('scroll', () => { if (tool === 'down' && downMost < downs.length && panel.scrollTop + panel.clientHeight > panel.scrollHeight - 300) { downMost += 60; drawBar(); } }, { passive: true });
panel.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'rname') { ed.name = t.value; if (ed.id && t.value.trim()) ask('editRoom', ed.id, { name: t.value }); }
  if (t.id === 'hue') { const [, sat, v] = shade; shade = [+t.value, sat, v]; mixed(); }
  if (t.id === 'rhex' && /^#?[0-9a-f]{6}$/i.test(t.value.trim())) { const c = `#${t.value.trim().replace('#', '').toLowerCase()}`; shade = hsv(c); recolour(c); }
  if (t.id === 'rsee') { ed.glass = 100 - t.value; $('#seen').textContent = `${t.value}%`; paintGlass(ed, 'rail', true); preview(); keepRoom({ glass: ed.glass }); }
  if (t.id === 'goin') { q = t.value; tardy = null; aimed = went = false; lay = spot_; cur = 0; chosen = ''; at_ = -1; turning = false; listAgain(); lookUp(); }
  if (t.id === 'findin') find();
});
panel.addEventListener('mousemove', (e) => { if (tool !== 'go') return; if (aimed && !e.target.closest('#golist')) lateOnes(); else if (went && e.target.closest('.li,.sc,.an,#golist .app')) aimed = true; }, { passive: true });
panel.addEventListener('mouseleave', () => { if (aimed) lateOnes(); });
panel.addEventListener('keydown', async (e) => {
  if (e.target.id === 'rname' && e.key === 'Enter') $('[data-roomdone]', panel).click();
  if (e.target.id === 'findin' && e.key === 'Enter') find(true, e.shiftKey); // Shift goes back
  if (tool !== 'go' || (e.target.id !== 'goin' && !/^Arrow/.test(e.key)) || e.isComposing) return;
  $('#goin').focus({ preventScroll: true });
  if (openShelf()) return shelfKey(e);
  if (/^Arrow/.test(e.key) && $('.deck', panel)) {
    e.preventDefault();
    const c = +bar.style.getPropertyValue('--cols'), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -c, ArrowDown: c }[e.key], to = at_ + d;
    return (at_ < 0 || Math.abs(d) === 1 || (to >= 0 && to < decked().length)) && turn(d);
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const it = goItems(), n = it.length || 1, to = it[(cur + (e.key === 'ArrowDown' ? 1 : -1) + n) % n]; chosen = to ? to.k + to.v : ''; put($('#golist'), goList()); $('#golist .sel')?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter') {
    const t = q.trim(), sum = t && solve(t);
    if (t && found.q !== t && !(sum?.sure && !sum.wait)) await lookUp();
    if (fetching && sum?.kind === 'money' && sum.sure) await Promise.race([fetching, new Promise((r) => setTimeout(r, 2500))]);
    if (tool !== 'go' || q.trim() !== t) return; // closed or changed meanwhile
    if (t) listAgain();
    const at = $('#golist .sel'); (at?.classList.contains('set') ? $('button', at) : at)?.click();
  }
});
/* mixing a colour: the pad is strength across and brightness down, and everything follows while the pointer moves */
let shade = [0, 0, 0], keeping = 0, kept = {};
const keepRoom = (o) => { if (!ed.id) return; kept = { ...kept, ...o }; const id = ed.id; keeping ||= setTimeout(() => { keeping = 0; ask('editRoom', id, kept); kept = {}; }, 120); };
function recolour(c) {
  ed.color = c; ed.clear = false;
  const box = $('.edit', panel);
  if (box) {
    box.style.cssText = rv(ed); const m = $('.top .rm', box); m.style.cssText = rv(ed); m.classList.remove('glass');
    const mix = $('.mix', box);
    if (mix) { mix.style.setProperty('--hue', shade[0]); Object.assign($('#pad i', box).style, { left: `${shade[1]}%`, top: `${100 - shade[2]}%` }); if (document.activeElement?.id !== 'hue') $('#hue').value = shade[0]; if (document.activeElement?.id !== 'rhex') $('#rhex').value = c; }
    const any = $('.cols .any', box); any.style.setProperty('--own', c); for (const b of $$('.cols button', box)) b.setAttribute('aria-pressed', b === any.parentElement || b.dataset.col === c);
  }
  paintGlass(ed, 'drill', true);
  keepRoom({ color: c });
}
const mixed = () => recolour(fromHsv(...shade));
/* while the glass is being set the panel itself thins out, so what is behind can be judged */
let thinning = 0;
function preview() { clearTimeout(thinning); thinning = setTimeout(() => { if (tool === 'room') paintGlass(ed, 'drill', true); }, 700); }
panel.addEventListener('pointerdown', (e) => {
  const pad = e.target.closest('#pad');
  if (!pad || e.button) return;
  const mv = (m) => { const c = pad.getBoundingClientRect(); shade = [shade[0], clamp((m.clientX - c.left) / c.width, 0, 1) * 100, 100 - clamp((m.clientY - c.top) / c.height, 0, 1) * 100]; mixed(); };
  shade = [+$('#hue').value, 0, 0]; pad.setPointerCapture(e.pointerId); pad.focus({ preventScroll: true }); mv(e);
  pad.addEventListener('pointermove', mv); pad.addEventListener('lostpointercapture', () => pad.removeEventListener('pointermove', mv), { once: true });
});
panel.addEventListener('focusin', (e) => { if (e.target.closest('.mix')) shade = [+$('#hue').value, parseFloat($('#pad i').style.left), 100 - parseFloat($('#pad i').style.top)]; });
panel.addEventListener('keydown', (e) => {
  const d = e.target.id === 'pad' && { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }[e.key];
  if (!d) return;
  e.preventDefault(); shade = [shade[0], clamp(shade[1] + d[0], 0, 100), clamp(shade[2] + d[1], 0, 100)]; mixed();
});
let foundOn = 0; // the page it was looked for on
function find(next, back) { const t = $('#findin')?.value || ''; foundOn = page()?.id; if (!t) { ask('findStop'); $('#fcount').textContent = 'Type a word'; return; } ask('find', t, next, back); }

/* ---------- the ring: hold the circle, move onto a page or a pinned site, let go ---------- */
let ringOn = false, spots = [], hit = null, rim = 0, mid = [0, 0];
/* places n things around a point, on as many rings as it takes, using only the angles that are on the screen */
function around(cx, cy, n, r, gap, grow, way, m = 32) { // `m` keeps them clear of the screen's edge, `way` keeps them on one side: the direction to open in
  const W = app.clientWidth, H = app.clientHeight, out = [];
  let far = r;
  for (; n > 0 && r < Math.hypot(W, H); r += grow) {
    const ok = [...Array(180)].map((_, i) => { const a = i * Math.PI / 90, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); return x >= m && x <= W - m && y >= m && y <= H - m && (way === undefined || Math.cos(a - way) > 0.42); });
    let from = 0, len = 0;
    if (ok.every(Boolean)) { from = 135; len = 180; } else for (let i = 0; i < 180; i++) if (ok[i] && !ok[(i + 179) % 180]) { let l = 0; while (ok[(i + l) % 180]) l++; if (l > len) { len = l; from = i; } }
    if (!len) continue;
    const full = len === 180, arc = (full ? 360 : (len - 1) * 2) * Math.PI / 180, need = 2 * Math.asin(Math.min(1, gap / 2 / r)), k = Math.min(n, Math.floor(arc / need + 1e-6) + (full ? 0 : 1));
    if (k < 1) continue;
    const d = k < 2 ? 0 : Math.min(need * 1.16, full ? arc / k : arc / (k - 1)), mid = full ? -Math.PI / 2 : from * Math.PI / 90 + arc / 2;
    const row = [...Array(k)].map((_, i) => { const a = mid + (i - (k - 1) / 2) * d; return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }; }), A = row[0], B = row[k - 1];
    if (!full && (Math.abs(A.y - B.y) > Math.abs(A.x - B.x) ? A.y > B.y : A.x > B.x)) row.reverse();
    out.push(...row); far = r; n -= k;
  }
  return { out, far };
}
/* A name needs room beside its icon, so pages stand in a curved column, outside the pinned sites and on the side with more space.
   What does not fit in one goes into another beside it, on the same rows and curve, and to the other side of the circle once the screen ends. */
const ROW = 46, COLUMN = 262, NAMED = 240; // NAMED: how far a page reaches from the middle of its icon, at most
function column(cx, cy, n, r) {
  const W = app.clientWidth, H = app.clientHeight, m = 32, most = Math.min(n, Math.max(1, Math.floor((H - 2 * m) / ROW) + 1)), top = clamp(cy - (most - 1) / 2 * ROW, m, H - m - (most - 1) * ROW), tall = Math.max(r, 1.2 * Math.max(cy - top, top + (most - 1) * ROW - cy)), out = [];
  const side = cx < W / 2 ? 1 : -1, fits = (way) => Math.max(0, Math.floor(((way > 0 ? W - cx : cx) - 8 - r - NAMED) / COLUMN) + 1), here = fits(side), there = fits(-side);
  for (let c = 0; out.length < n; c++) {
    const k = Math.min(n - out.length, most), over = c >= here && c < here + there, way = over ? -side : side, from = clamp(Math.round((cy - top) / ROW - (k - 1) / 2), 0, most - k);
    for (let i = from; i < from + k; i++) { const y = top + i * ROW, x = cx + way * (r * Math.sqrt(1 - ((y - cy) / tall) ** 2) + (over ? c - here : c) * COLUMN); out.push({ x: way > 0 ? Math.min(x, W - 8 - NAMED) : Math.max(x, 8 + NAMED), y, way }); }
  }
  return out;
}
let lent = false; // the open bar is only a circle while the ring shows
function openRing() {
  mover?.end();
  hush(); used(); hit = null; lent = !mini;
  if (lent) { shutAll(); mini = true; drawNow(); }
  ringOn = true; place();
  const [cx, cy] = mid = [R.x + R.w / 2, R.y + R.h / 2], L = pages(), more = Math.max(0, HALF * (big() - 1)), T = among('pins'), Q = around(cx, cy, T.length, 100 + more, 68, 72), P = column(cx, cy, L.length, T.length ? Q.far + 78 : 100 + more);
  spots = [...P.map((o, i) => ({ ...o, p: L[i], n: brief(L[i]) })), ...Q.out.map((o, i) => ({ ...o, s: T[i], n: T[i].name }))];
  ring.style.cssText = `--cx:${cx}px;--cy:${cy}px`;
  ring.innerHTML = `${T.length ? `<u style="left:${cx}px;top:${cy}px;width:${Q.far * 2 + 84}px;height:${Q.far * 2 + 84}px"></u>` : ''}${spots.map((o, i) => `<span class="${o.p ? `page ${o.way < 0 ? 'left' : ''} ${isShown(o.p) ? 'now' : ''}` : 'site'}" style="left:${o.x}px;top:${o.y}px;--i:${i}">${o.p ? face(o.p) : o.s.sites ? `<i class="pin fo">${foldIcon(o.s)}</i>` : face2(o.s)}<em dir="auto">${esc(o.n)}</em>${o.p && heard(o.p) ? SND : ''}</span>`).join('')}<b hidden></b>`;
  ring.className = 'on';
  $$('.page', ring).forEach((e, i) => { const o = spots[i], w = e.offsetWidth; o.l = o.way < 0 ? o.x + 21 - w : o.x - 21; o.r_ = o.l + w; });
}
function openRooms(b) {
  hush(); used(); shutAll(); drawNow(); // the rooms window goes first, or the ring would lie under it
  ringOn = true; hit = null;
  const c = b.getBoundingClientRect(), [cx, cy] = mid = [c.left + c.width / 2, c.top + c.height / 2], way = { left: 0, right: Math.PI, top: Math.PI / 2, bottom: -Math.PI / 2 }[S.dock.e];
  const P = around(cx, cy, S.rooms.length, Math.max(104, 31 * (Math.min(S.rooms.length, 7) - 1)), 66, 70, way);
  spots = P.out.map((o, i) => ({ ...o, r: S.rooms[i], n: S.rooms[i].name })); rim = P.far + 36;
  ring.style.cssText = `--cx:${cx}px;--cy:${cy}px`;
  ring.innerHTML = `${spots.map((o, i) => `<span class="${o.r.id === S.cur ? 'now' : ''}" style="left:${o.x}px;top:${o.y}px;--i:${i}">${chip(o.r)}${loud(o.r) ? SND : ''}</span>`).join('')}<b hidden></b>`;
  ring.className = 'on';
}
/* A page held in the strip above the window: what can be done with it, in this order. `film`: 'film' when there is one in it, 'small' while that is in the small window. */
let heldId = 0;
const muteRow = (p) => (live(p).sound || p.mute) && [p.mute ? 'sound' : 'mute', p.mute ? 'Unmute' : 'Mute', () => ask('mute', p.id)];
const smallRow = (p, film) => film && ['small', film === 'small' ? 'Back to the page' : 'Picture in picture', async () => { if (!(await ask('film', p.id))) say('This film can’t leave its page'); }];
const forPage = (p, film) => [muteRow(p), ['link', 'Copy link', () => copy(p.url, 'Link')], smallRow(p, film), noteRow(p)].filter(Boolean); // its right-click menu has them all too
function openPage(p, x, y, film) {
  hush(); used(); closeCtx(); shutAll(); drawNow();
  const L = forPage(p, film), at = (way) => around(x, y, L.length, 104, 60, 70, way);
  let P = at(Math.PI / 2); if (P.out.length < L.length) P = at(-Math.PI / 2); // at the foot of the screen they open upwards
  if (P.out.length < L.length) return;
  ringOn = true; hit = null; heldId = p.id; mid = [x, y]; rim = P.far + 36;
  spots = P.out.map((o, i) => ({ ...o, n: L[i][1], does: L[i][2] }));
  ring.style.cssText = `--cx:${x}px;--cy:${y}px`;
  ring.innerHTML = `${spots.map((o, i) => `<span style="left:${o.x}px;top:${o.y}px;--i:${i}"><i class="rm act" data-act="${esc(L[i][1])}">${ic(L[i][0])}</i></span>`).join('')}<b hidden></b>`;
  ring.className = 'on';
}
/* The right button held on a page: the round buttons of its menu, up, right, down and left of the pointer, always at the same place. Which way it went comes
   from the page (src/main/flick.js). Near the edge of the screen they all move in together; the way to go stays the same. */
let flicked = null;
function openFlick(d) {
  if (ringOn || desk || drawing || drag || linkDrag || mover) return;
  const p = d.phone || pages().find((o) => o.id === d.id);
  if (!p) return;
  hush(); used(); closeCtx(); shutOnly = false;
  const site = { url: d.link, name: d.linkName, icon: '' }, of = (l) => l.find((a) => a.row).row, [a, b, c, e] = d.link ? of(siteRows(site, noteLink(site))) : d.image ? of(pictureRows(d)) : of(d.phone ? CTX.phone({ phone: d.phone }) : pageTop(p));
  const L = d.image && !d.link ? [a, b, e, c] : [a, b, c, e], R_ = 80, x = clamp(d.x, R_ + 118, app.clientWidth - R_ - 118), y = clamp(d.y, R_ + 78, app.clientHeight - R_ - 78);
  ringOn = true; hit = null; spots = []; flicked = L;
  ring.style.cssText = `--cx:${x}px;--cy:${y}px`;
  ring.innerHTML = L.map(([i, t, , , no], k) => `<span class="fk ${['up', 'rt', 'dn', 'lf'][k]} ${no ? 'no' : ''}" style="left:${x + [0, R_, 0, -R_][k]}px;top:${y + [-R_, 0, R_, 0][k]}px;--i:${k}"><i class="rm act" data-act="${esc(t)}">${ic(i)}</i><em>${esc(t)}</em></span>`).join('');
  ring.className = 'on flick'; place();
}
const flickTo = (way) => { if (!flicked) return; const on = way >= 0 && !flicked[way][4]; ring.classList.toggle('to', on); $$('.fk', ring).forEach((e, i) => e.classList.toggle('hit', on && i === way)); };
function flickEnd(pick) { if (!flicked) return; const i = $$('.fk', ring).findIndex((e) => e.matches('.hit')), f = pick && flicked[i]?.[2]; closeRing(false); if (f) { coach?.saw('flick'); f(); } }
function aim(x, y) {
  const [cx, cy] = mid;
  let best = null, d = 46;
  if (Math.hypot(x - cx, y - cy) > 44) for (const o of spots) { const v = o.p ? 21 + Math.hypot(Math.max(o.l - x, 0, x - o.r_), Math.max(Math.abs(o.y - y) - 21, 0)) : Math.hypot(o.x - x, o.y - y); if (v < d) { d = v; best = o; } }
  if (best === hit) return;
  hit = best;
  $$(':scope>span', ring).forEach((e, i) => e.classList.toggle('hit', spots[i] === hit));
  const b = $(':scope>b', ring);
  b.hidden = !(hit?.r || hit?.does); // the name of a room, or of an icon, shows when it is reached; pages and sites have theirs beside them
  if (b.hidden) return;
  b.textContent = hit.n.length > 44 ? `${hit.n.slice(0, 43)}…` : hit.n; // outside the ring, so it never covers another icon
  const w = b.offsetWidth / 2, h = b.offsetHeight / 2, a = Math.atan2(hit.y - cy, hit.x - cx), far = rim + 12;
  b.style.left = `${clamp(cx + Math.cos(a) * (far + w), w + 8, app.clientWidth - w - 8)}px`; b.style.top = `${clamp(cy + Math.sin(a) * (far + h) - h, 8, app.clientHeight - 2 * h - 8)}px`;
}
function closeRing(pick) { const o = pick && hit; ringOn = false; flicked = null; heldId = 0; hit = null; spots = []; ring.className = ''; ring.innerHTML = ''; if (lent) { lent = mini = false; drawBar(); } place(); if (o?.p) show(o.p.id); else if (o?.r) { if (o.r.id !== S.cur || unseen()) enter(o.r.id); } else if (o?.does) o.does(); else if (o && o.s.sites) openFolder(o.s.id); else if (o) visit(o.s.url); }

track.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-pop=room]');
  if (!b || e.button) return;
  let at = e;
  carried = false;
  const hold = setTimeout(() => { carried = true; openRooms(b); aim(at.clientX, at.clientY); }, 260);
  const mv = (m) => { at = m; if (ringOn) aim(m.clientX, m.clientY); };
  const up = (u) => {
    clearTimeout(hold);
    for (const [k, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]) removeEventListener(k, f, true);
    if (ringOn) closeRing(u.type === 'pointerup');
    if (carried) setTimeout(() => { carried = false; }, 60); // also when the ring went before the button was let go
  };
  loose = () => up({ type: 'pointercancel' });
  b.setPointerCapture(e.pointerId);
  addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
});

/* the round handle: click to shrink, drag to move, hold when shrunk for the ring */
/* Shaking the circle lets go of every page in every room. Four quick turns back and forth, each a good hand's width, never happen by accident. */
const shaker = (x, y) => { const turns = []; let ax = [x, 0], ay = [y, 0]; return (X_, Y, t) => {
  for (const [a, v] of [[ax, X_], [ay, Y]]) {
    const way = Math.sign(v - a[0]);
    if (a[1] === 0) { if (Math.abs(v - a[0]) > 8) { a[1] = way; a[2] = a[0]; a[0] = v; } } else if (way === a[1]) a[0] = v; else if (Math.abs(v - a[0]) > 45) { turns.push(t); a[2] = a[0]; a[0] = v; a[1] = way; }
  }
  while (turns.length && t - turns[0] > 1100) turns.shift();
  return turns.length >= 4;
}; };
function spill(x, y) {
  const L = S.rooms.flatMap((r) => r.pages);
  if (!L.length) return say('No pages are open');
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) L.slice(0, 24).forEach((p, i) => {
    const e = document.createElement('div'), dx = (Math.random() - 0.5) * 420, up = 60 + Math.random() * 130, down = app.clientHeight - y + 80, turn = (Math.random() - 0.5) * 540;
    e.className = 'fall'; e.innerHTML = sheet(p); e.style.left = `${x}px`; e.style.top = `${y}px`;
    app.append(e);
    e.animate([{ translate: '-50% -50%', rotate: '0deg', scale: 0.6, easing: 'cubic-bezier(.2,.7,.5,1)' }, { offset: 0.3, translate: `calc(-50% + ${dx * 0.45}px) calc(-50% - ${up}px)`, rotate: `${turn * 0.35}deg`, scale: 1.25, easing: 'cubic-bezier(.5,0,.9,.6)' }, { translate: `calc(-50% + ${dx}px) ${down}px`, rotate: `${turn}deg`, scale: 1.1 }], { duration: 950, delay: i * 24, fill: 'backwards' }).finished.finally(() => e.remove());
  });
  ask('sweep');
}
let moved = false, carried = false;
/* A press can lose its end: the button is let go over another program, or the page it began in goes away. Whatever still hangs on the
   pointer then would keep the bar from being clicked, so the next press always starts clean. */
let loose = null; // how to end the press that is on
function clean() {
  const f = loose;
  if (spin) { spinOff(); drawBar(); }
  loose = null; f?.();
  lifted?.end(); lifted = null;
  linkOff(); pulling = ''; carried = spent = false;
  if (ringOn) closeRing(false);
}
/* Escape ends a drag while the button is still down. Letting go of it later is no click on what lies there. */
let spent = false;
const spend = () => { spent = true; addEventListener('pointerup', () => setTimeout(() => { spent = false; }, 60), { once: true, capture: true }); };
addEventListener('pointerdown', (e) => { clean(); if (!puck.contains(e.target)) clearTimeout(folding); }, true);
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { loose = null; }, true);
const near = (x, y) => { const W = app.clientWidth, H = app.clientHeight, a = [['left', x], ['right', W - x], ['top', y], ['bottom', H - y]].sort((m, n) => m[1] - n[1])[0][0]; return { e: a, p: clamp(a === 'left' || a === 'right' ? y / H : x / W, 0, 1) }; };
head.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  unsnap(true);
  moved = false;
  const sx = e.clientX, sy = e.clientY, wasMini = mini, id = e.pointerId, shake = shaker(sx, sy);
  let at = e, shook = false, idle = 0;
  const hold = /mini|rail/.test(state()) && setTimeout(() => { if (!moved) { moved = true; head.setPointerCapture(id); openRing(); aim(at.clientX, at.clientY); } }, wasMini ? 200 : 320);
  if (hold && wasMini) puck.classList.add('held');
  const mv = (m) => {
    if (m.buttons) idle = 0; else if (++idle > 1) return up({ type: 'pointercancel' }); // let go where nobody heard it
    at = m;
    if (ringOn) return aim(m.clientX, m.clientY);
    if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 6) return;
    if (!moved) { moved = true; head.setPointerCapture(id); clearTimeout(hold); puck.classList.remove('held'); hush(); used(); shutAll(); mini = true; drag = { x: m.clientX, y: m.clientY }; bar.classList.add('drag'); drawNow(); ghost.style.display = 'block'; }
    drag = { x: m.clientX, y: m.clientY };
    place();
    if (!shook && shake(m.clientX, m.clientY, m.timeStamp)) { shook = true; ghost.style.display = 'none'; spill(m.clientX, m.clientY); }
    if (shook) return;
    const d = near(drag.x, drag.y), [cx, cy] = spot(d), v = d.e === 'left' || d.e === 'right', c = v ? cy : cx, all = v ? app.clientHeight : app.clientWidth, rev = turned(d.e, c, all, 480), D = 60 * big(), L = wasMini ? D : Math.min(480, roomFor(c, all, rev)), from = rev ? c + D / 2 - L : c - D / 2;
    Object.assign(ghost.style, v ? { width: `${D}px`, height: `${L}px`, top: `${from}px`, left: `${cx - D / 2}px` } : { height: `${D}px`, width: `${L}px`, left: `${from}px`, top: `${cy - D / 2}px` });
  };
  const up = (u) => {
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    clearTimeout(hold); puck.classList.remove('held');
    if (moved) setTimeout(() => { moved = false; }, 50);
    if (ringOn) return closeRing(u.type === 'pointerup');
    if (!drag) return;
    ghost.style.display = 'none';
    const x = drag.x, y = drag.y, d = near(x, y);
    drag = null; mini = wasMini;
    bar.classList.remove('drag');
    if (!shook && u.type !== 'escape') { S.dock = { ...S.dock, ...d }; ask('dock', d.e, d.p, x, y); } // after a shake, or with Escape, it goes back to where it was
    drawBar();
  };
  loose = (why) => up({ type: why || 'pointercancel' });
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
/* One click opens the bar or shrinks it, at once. A second one right after it goes to the bar with names, or from there back to the
   icons, from wherever the glass has come to. Only the keyboard waits for that second click before it goes back to the page. */
const PAIR = 220;
let first = null, folding = 0; // how the bar was before the first click; the wait
const names = ({ st, back }) => { hush(); used(); shutAll(); home = st === 'mini' || back; mini = false; S.mode = st === 'menu' ? 'rail' : 'menu'; ask('set', 'mode', S.mode); drawBar(); };
puck.addEventListener('click', (e) => {
  if (moved) return;
  clearTimeout(folding);
  if (e.detail && first?.n && (e.detail === first.n + 1 || (e.detail === 1 && first.n === 3 && e.timeStamp - first.at < 500))) { names(first); first = null; return; } // the system counts quick clicks to three and begins again
  first = { st: state(), back: home, n: e.detail, at: e.timeStamp };
  hush(); used();
  if (mover) { mover.end(); return setMini(false); } // from moving in straight to the open bar
  setMini(!mini);
  if (mini && e.detail) folding = setTimeout(() => { if (mini && !drag && !ringOn) giveBack(); }, PAIR);
});
puck.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); return names({ st: state(), back: home }); } const d = !e.altKey && { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'top', ArrowDown: 'bottom' }[e.key]; if (d) { e.preventDefault(); S.dock = { ...S.dock, e: d, p: 0.5 }; ask('dock', d, 0.5); drawBar(); } });

/* ---------- dragging a page or site: onto the pins to keep it, onto the page to place it ---------- */
/* what a button stands for: an open page or a saved site */
function itemOf(b) {
  const d = b.dataset, p = d.show && pages().find((x) => x.id === +d.show);
  if (p) return { id: p.id, x: asSite(p), p };
  if (d.folder) { const f = folder_(d.folder); return f && { f, x: f, where: d.src }; }
  if (!d.url) return null;
  const list = d.src === 'pins' ? S.pins : (S.rooms.find((o) => o.id === d.src) || folder_(d.src))?.sites, x = list?.find((o) => o.url === d.url);
  return { x: x || { url: d.url, name: d.name || '', icon: '' }, where: x && d.src };
}
/* a press anywhere else puts the pop-out away */
addEventListener('pointerdown', (e) => { if (room && !pop.contains(e.target) && !ctx.contains(e.target) && !cards.contains(e.target) && !e.target.closest('[data-pop],[data-addsite],[data-folder]')) { room = null; folds?.shut(); adding = false; err = ''; late = true; } }, true);
const pinsNow = () => $$('.pz', bar).find((e) => e.offsetParent); // the strip or the one in the menu, whichever is showing
const within = (r, x, y, m) => x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m;
for (const box of [panel, pop, track, look]) box.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-show],[data-url],[data-folder]');
  if (!b || e.button || tool === 'go' || e.target.closest('[data-off]')) return;
  const it = itemOf(b);
  if (!it) return;
  const t = take(it, e.clientX, e.clientY);
  loose = () => t.end();
  b.setPointerCapture?.(e.pointerId);
});
/* Carries a page or site with the pointer. A page pulled out of the strip is carried by the steps handed back, and by nothing else, because that window has the pointer then. */
function take(it, sx, sy, strip = false) {
  carried = false;
  const { x } = it, label = apart(nameOf(it.p || x)), since = performance.now(); // a quick click that slipped a little is still a click
  let on = false, back = false, z = null, at = 0, zone = null, into_, to_ = null, line = null, rest_ = null;
  const lineAt = (el, side) => { if (line !== el || !el?.classList.contains(side)) { line?.classList.remove('before', 'after'); line = el || null; if (el) el.classList.add(side); } };
  /* The gap that opens in the bar pushes a folder on. Where it stood is still meant for it: the gap goes to its other side, and it is under the pointer again. */
  const stood = (x_, y_, not) => { const id = rest_?.find(([f, r]) => f !== not && within(r, x_, y_, -9))?.[0], e = id && $(`[data-folder="${id}"]`, zone); if (!e) return null; e.after($('.pslot', zone)); return overFold(x_, y_, not, -9); };
  const dress = (small) => { small ||= !it.p; carry.className = small ? 'face' : ''; carry.innerHTML = it.f ? `<i class="fo">${foldIcon(it.f)}</i>` : small ? face(x) : thumb(it.p); };
  const mv = (m, free) => {
    if (m.buttons === 0) return end(); // let go where nobody told the bar
    if (!on && Math.hypot(m.clientX - sx, m.clientY - sy) < 12) return;
    const X_ = m.clientX, Y = m.clientY;
    if (!on) { on = carried = true; hush(); dress(); carry.style.display = 'block'; if (mini) { back = true; mini = false; } bar.classList.add('lent'); zone = pinsNow(); if (!within(pop.getBoundingClientRect(), sx, sy, 0)) pop.classList.add('lent'); place(); }
    carry.style.left = `${X_}px`; carry.style.top = `${Y}px`;
    atRoom(X_, Y); lend(X_, Y);
    /* among saved sites and on folders */
    const own = folder_(it.where)?.id, had = to_, on_ = !it.f && (overFold(X_, Y, own, -9) || stood(X_, Y, own)), l = on_ ? { into: on_ } : spotIn(it, X_, Y);
    to_ = l;
    lineAt(l?.side && l.el, l?.side); if (had?.el !== l?.el || had?.make !== l?.make) { had?.el?.classList.remove('onto'); if (l?.make) l.el.classList.add('onto'); }
    if (l) {
      if (z === 'pin') zone.classList.remove('hot');
      noteBtn()?.classList.remove('want');
      z = 'fold'; drop.style.display = 'none'; dress(true); carry.style.scale = l.into || l.make ? 0.6 : 0.85;
      if (l.make) nameTip(l.el, 'Make a folder with both'); else if (!l.into) hush();
      return;
    }
    if (z === 'fold') { z = null; hush(); carry.style.scale = ''; dress(); }
    if (zone && within(zone.getBoundingClientRect(), X_, Y, 12)) {
      const way = getComputedStyle(zone).flexDirection, h = way.startsWith('row'), back_ = way.endsWith('reverse'), els = $$('.t', zone), sl = $('.pslot', zone);
      rest_ ||= $$('[data-folder]', zone).map((e) => [e.dataset.folder, e.getBoundingClientRect()]);
      at = els.findIndex((t) => { const c = t.getBoundingClientRect(); return back_ !== (h ? X_ < c.left + c.width / 2 : Y < c.top + c.height / 2); });
      if (at < 0) at = els.length;
      if (els[at] ? els[at].previousElementSibling !== sl : sl.nextElementSibling?.matches('.t')) zone.insertBefore(sl, els[at] || $('.nopin', zone));
      if (z !== 'pin') { z = 'pin'; zone.classList.add('hot'); drop.style.display = 'none'; dress(true); carry.style.scale = 0.72; }
      const c = zone.getBoundingClientRect();
      say((it.f ? it.f.pin !== undefined : it.where || isPinned(x)) ? 'Move it here' : 'Pin it here', 0, c.left + c.width / 2, c.top);
      return;
    }
    if (it.f) { if (z === 'pin') { zone.classList.remove('hot'); hush(); carry.style.scale = ''; } z = null; return; } // a folder is put in the bar or in a room
    const nb = noteBtn(), N = nb?.getBoundingClientRect(), into = !!N && within(N, X_, Y, 6);
    nb?.classList.toggle('want', into);
    if (into) { if (z === 'pin') zone.classList.remove('hot'); z = 'note'; drop.style.display = 'none'; dress(true); carry.style.scale = 0.72; say('Add it to Notes', 0, N.left + N.width / 2, N.top); return; }
    if (z === 'note') { z = null; hush(); carry.style.scale = ''; dress(); }
    if (z === 'pin') { zone.classList.remove('hot'); hush(); carry.style.scale = ''; dress(); }
    if (within(bar.getBoundingClientRect(), X_, Y, 0) || (pop.matches('.on:not(.lent)') && within(pop.getBoundingClientRect(), X_, Y, 8))) { z = null; drop.style.display = 'none'; return; }
    const a = area(), f = (X_ - a.x) / a.w, one = a.none || !beside().some((p) => p.id !== it.id);
    if (free && (free.win !== undefined || !free.on || one)) { // pulled out of the strip and off its window: another window's strip takes it in, any other place gives it a window, and nothing is drawn for either
      z = free.win !== undefined ? 'join' : free.on ? null : 'own'; into_ = free.win; drop.style.display = 'none';
      return;
    }
    z = one ? 2 : f < 0.36 ? 0 : f > 0.64 ? 1 : 2;
    const g = 10, hw = a.w / 2;
    drop.style.display = 'grid';
    Object.assign(drop.style, { top: `${a.y + g}px`, height: `${a.h - 2 * g}px`, left: `${a.x + g + (z === 1 ? hw : 0)}px`, width: `${(z === 2 ? a.w : hw) - 2 * g}px` });
    drop.firstElementChild.textContent = z === 2 ? (a.none ? `Open ${label}` : `Show only ${label}`) : `${label} on ${z ? 'the right' : 'the left'}`;
  };
  const end = () => {
    for (const [k, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', end], ['keydown', key]]) removeEventListener(k, f, true);
    carry.style.display = drop.style.display = 'none'; carry.style.scale = '';
    bar.classList.remove('lent'); pop.classList.remove('lent'); zone?.classList.remove('hot'); noteBtn()?.classList.remove('want'); lineAt(); to_?.el?.classList.remove('onto'); atRoom(-1, -1); overFold(-1, -1);
    if (on) { hush(); track.drawn_ = panel.drawn_ = null; if (back) mini = true; late = true; }
    setTimeout(() => { carried = false; }, 60);
    if (strip) { lifted = null; drawBar(); goHome(1200); }
  };
  const up = (u) => { const Z = on ? z : null, l = to_, slip = on && u?.timeStamp - since < 250 && Math.hypot(u.clientX - sx, u.clientY - sy) < 24; end(); if (slip) { carried = false; return; } if (Z === null) return; if (Z === 'fold') return landIn(it, l); if (Z === 'pin') return it.f ? (ask('folderKeep', it.f.id, 'pins', at), say(it.f.pin !== undefined ? 'Moved' : 'Pinned in every room')) : pin(x, at, it.where !== 'pins' && it.where); if (Z === 'note') return keepNote(it.id ? ask('notePage', it.id) : ask('noteLink', x.url, nameOf(x)), 'That page could not be kept'); shutAll(); if (Z === 'own') return ask('pull', it.id); if (Z === 'join') return ask('join', it.id, into_); ask('put', it.id || x.url, Z); };
  const key = (k) => { if (k.key === 'Escape' && on) { k.stopPropagation(); end(); spend(); } };
  if (!strip) { addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', end, true); addEventListener('keydown', key, true); }
  return { mv, up, end };
}
/** It was let go on a folder, on another site, or between two. */
function landIn(it, l) {
  if (l.none) return;
  if (l.into) return putIn(l.into, it);
  if (l.make) { const x = S.rooms.find((o) => o.id === l.where)?.sites.find((o) => o.url === l.make); return x && openMake(null, { what: [{ site: x, from: l.where }, { site: it.x, ...(it.where && { from: it.where }) }], in: l.where, at: l.at, peek: peeks([x, it.x]), says: '2 items', after: () => { room = null; if (S.mode === 'menu') drawBar(); else openPop('room'); } }); }
  if (it.f) return ask('folderKeep', it.f.id, l.where, l.at);
  if (it.id && folder_(l.where)) return ask('folderPut', l.where, { page: it.id });
  ask('keep', l.where, it.x, l.at, it.where !== l.where && it.where);
}
for (const box of [track, panel]) box.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.tl [data-t],.pt [data-run]');
  if (!b || e.button) return;
  const line = b.parentElement, sx = e.clientX, sy = e.clientY, row = () => [...line.children].filter((x) => !x.hidden);
  const mid = (x) => { const c = x.getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height / 2]; };
  let on = false;
  const next = b.nextSibling;
  carried = false;
  const mv = (m) => {
    if (m.buttons === 0) return end(); // let go where nobody told the bar
    if (!on && Math.hypot(m.clientX - sx, m.clientY - sy) < 8) return;
    if (!on) { on = carried = true; hush(); b.classList.add('held'); }
    b.style.translate = '';
    const L = row(), far = (x) => { const [p, q] = mid(x); return Math.hypot(p - m.clientX, q - m.clientY); }, to = L.reduce((a, x) => (far(x) < far(a) ? x : a), b);
    if (to !== b) line.insertBefore(b, L.indexOf(to) > L.indexOf(b) ? to.nextSibling : to);
    const [p, q] = mid(b);
    b.style.translate = `${m.clientX - p}px ${m.clientY - q}px`;
  };
  const key = (k) => { if (k.key === 'Escape' && on) { k.stopPropagation(); line.insertBefore(b, next); end(); spend(); } };
  const end = () => {
    for (const [k, f] of [['pointermove', mv], ['pointerup', end], ['pointercancel', end], ['keydown', key]]) removeEventListener(k, f, true);
    b.style.translate = ''; b.classList.remove('held');
    if (!on) return;
    S.tools = [...line.children].map((x) => x.dataset.t || x.dataset.run);
    ask('set', 'tools', S.tools);
    track.drawn_ = panel.drawn_ = null; late = true;
    setTimeout(() => { carried = false; }, 60);
  };
  loose = end;
  addEventListener('pointermove', mv, true); addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true); addEventListener('keydown', key, true);
});
app.addEventListener('click', (e) => { if (carried || spent) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
/* a link dragged out of a page: the page says when it starts and ends, and the pointer's place comes from the main process */
let linkDrag = null, linkTo = null;
function linkOver(x, y) {
  const z = pinsNow(), a = area(), f = (x - a.x) / a.w, inPage = !a.none && x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h;
  const n = noteBtn(), N = n?.getBoundingClientRect();
  atRoom(x, y);
  const into = overFold(x, y);
  if (into) { linkTo = { into }; bar.classList.remove('lent'); z?.classList.remove('hot'); n?.classList.remove('want'); drop.style.display = 'none'; return; }
  if (named) untip();
  linkTo = N && within(N, x, y, 14) ? 'note' : linkDrag && !linkDrag.url ? null : z && within(z.getBoundingClientRect(), x, y, 12) ? 'pin' : within(bar.getBoundingClientRect(), x, y, 6) ? 'open' : inPage && f < 0.14 ? 0 : inPage && f > 0.86 ? 1 : null;
  bar.classList.toggle('lent', linkTo === 'pin');
  z?.classList.toggle('hot', linkTo === 'pin'); n?.classList.toggle('want', linkTo === 'note');
  const side = linkTo === 0 || linkTo === 1;
  drop.style.display = side ? 'grid' : 'none';
  if (side) { Object.assign(drop.style, { top: `${a.y + 10}px`, height: `${a.h - 20}px`, left: `${a.x + 10 + (linkTo ? a.w / 2 : 0)}px`, width: `${a.w / 2 - 20}px` }); drop.firstElementChild.textContent = `Open the link on ${linkTo ? 'the right' : 'the left'}`; }
}
function linkOff() { if (!linkDrag) return; linkDrag = null; overFold(-1, -1); atRoom(-1, -1); unname(); bar.classList.remove('lent'); pinsNow()?.classList.remove('hot'); noteBtn()?.classList.remove('want'); drop.style.display = 'none'; }
function linkEnd(x, y, taken) {
  const d = linkDrag;
  if (!d) return;
  linkOver(x, y);
  const to = linkTo;
  linkOff();
  if (to?.into) return ask('folderPut', to.into, d.image ? { picture: d.image, id: d.id } : { url: d.url, name: d.name });
  if (to === 'note') return d.image ? keepNote(ask('notePicture', d.id, d.image), 'That picture could not be kept') : keepNote(ask('noteLink', d.url, d.name), 'That link could not be kept');
  if (to === null || (taken && typeof to === 'number')) return;
  if (to === 'pin') pin({ url: d.url, name: d.name }); else if (to === 'open') { ask('quiet', d.url); say('Opened in a new page'); } else ask('put', d.url, to);
}
/* a link dragged in from another program */
const linkIn = (e) => !linkDrag && !pulling && [...(e.dataTransfer?.types || [])].some((t) => t === 'text/uri-list' || t === 'text/plain');
const fileIn = (e) => !linkDrag && !pulling && e.dataTransfer?.types.includes('Files'); // a program's icon from the desktop: another browser to move in from
/* Files from the PC, and clips and downloads dragged out of their lists, go into the folder they are let go on. */
const lugged = (e) => (fileIn(e) || pulling ? overFold(e.clientX, e.clientY) : null);
const lugOff = () => { overFold(-1, -1); atRoom(-1, -1); unname(); };
app.addEventListener('dragover', (e) => { if (!fileIn(e) && !pulling) return; atRoom(e.clientX, e.clientY); if (!lugged(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }, true);
app.addEventListener('dragleave', (e) => { if (!e.relatedTarget) lugOff(); });
app.addEventListener('drop', (e) => {
  const id = lugged(e), pull = pulling;
  lugOff();
  if (!id) return;
  e.preventDefault(); e.stopPropagation();
  const l = pull ? [pull.startsWith('down ') ? { down: pull.slice(5) } : { clip: pull }] : [...e.dataTransfer.files].map((f) => ({ path: window.bar.pathOf(f) })).filter((x) => x.path).reverse();
  if (l.length) ask('folderPut', id, l);
}, true);
bar.addEventListener('dragover', (e) => { if (fileIn(e)) return e.preventDefault(); if (!linkIn(e)) return; e.preventDefault(); linkOver(e.clientX, e.clientY); });
const linkGone = () => { bar.classList.remove('lent'); pinsNow()?.classList.remove('hot'); noteBtn()?.classList.remove('want'); };
bar.addEventListener('dragleave', (e) => { if (!linkDrag && !bar.contains(e.relatedTarget)) linkGone(); });
bar.addEventListener('drop', (e) => {
  e.preventDefault();
  if (fileIn(e)) { const f = e.dataTransfer.files[0], at = window.bar.pathOf(f); return /^image\//.test(f?.type) ? keepNote(ask('noteFile', at, f.name), 'That picture could not be opened') : dropped(at); } // a picture is kept in Notes
  const url = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')).split('\n')[0].trim();
  if (linkDrag) return;
  if (!/^https?:\/\//.test(url)) return linkGone();
  linkDrag = { url, name: '' };
  linkEnd(e.clientX, e.clientY, false);
});

/* ---------- right-click: the menu fits whatever is under the pointer.
   Nothing in it repeats what a click, a drag or the bar already does; a tool is either pinned in the bar or listed here. ---------- */
let acts = [], ctxAt = [0, 0], shutOnly = false, blurred = 0; // shutOnly: this right-click closed a menu, so it opens none
const ctxOn = () => ctx.classList.contains('on');
function closeCtx() { sel = ''; if (!ctx.classList.contains('on')) return; ctx.className = ''; ctx.innerHTML = ''; acts = []; unname(); app.style.zIndex = ''; cardsOff(); }
/* Closed by a key the menu gives the keyboard back to what had it: a button reached with the keys, a field, or the page. */
let ctxOf = null;
const deepest = () => { let e = document.activeElement; while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement; return e; };
function leaveCtx() { const e = ctxOf; closeCtx(); if (e?.isConnected && e.offsetParent) e.focus({ preventScroll: true }); else giveBack(); }
/* What can be done with any site or page: four round buttons, always the same ones at the same place, and below them the rooms it can be saved in. */
const unpin = (x) => { const o = S.pins.find((y) => same(y, x)); ask('drop', 'pins', o.url); say(`${apart(o.name)} is unpinned`); };
const siteRows = (x, note, phone, what = { url: x.url, name: x.name }) => [{ row: [['link', 'Copy link', () => copy(x.url, 'Link')], ['note', 'Notes', note, 'Add to Notes'], isPinned(x) ? ['unpin', 'Unpin', () => unpin(x), 'Unpin from the bar'] : ['pin', 'Pin', () => pin(x), 'Pin to the bar'], phone || ['phone', 'Phone', () => ask('phoneSite', x.url), 'Open as phone']] },
  { to: S.rooms, x: { ...x, ...(room_().secret && { icon: '' }) } }, { fold: what, has: (f) => f.sites.some((o) => same(o, x)) || f.urls.includes(tidy(x.url)), out: { url: x.url } }];
/* Every menu has a line of folders. A tick says that it is in there, and pressing that one takes it out. */
const lately = () => [...S.folders].sort((a, b) => b.used - a.used);
const inOut = (a, f) => () => (a.has?.(f) ? ask('folderOut', f.id, a.out) : ask('folderPut', f.id, a.fold));
const newIn = (a) => openMake(null, { what: a.fold, says: '1 item', peek: a.out?.url ? peeks([{ url: a.out.url, icon: forNotes.iconOf(hostOf(a.out.url)) }]) : [{}] });
const foldList = (a) => [{ who: `<span>Put in a folder${room_().secret ? '<small>It stays there when you leave this room</small>' : ''}</span>` }, ...lately().map((f) => ['', f.name, a.go ? () => a.go(f.id) : inOut(a, f), { on: !!a.has?.(f), pic: `<i class="fo">${foldIcon(f)}</i>` }]), '-', ['plus', 'New folder', a.make || (() => newIn(a))]];
/* The same as buttons beside a clip: at its little picture and among the tools of the editor. */
const foldKeys = () => { const l = lately(); return `${l.slice(0, 3).map((f) => `<button data-into="${f.id}" aria-label="Keep it in ${esc(f.name)}"><i class="fo">${foldIcon(f)}</i></button>`).join('')}<button class="nf" data-into="" aria-label="${l.length > 3 ? 'More folders' : l.length ? 'New folder' : 'Keep it in a new folder'}">${ic('plus')}</button>`; };
/** What was pressed there. `go` gets the folder, `make` begins a new one. */
function foldKey(b, go, make) {
  if (b.dataset.into) return go(b.dataset.into);
  if (lately().length <= 3) return make();
  const r = b.getBoundingClientRect(); openCtx(bare(foldList({ go, make })), r.left, r.top);
}
/* One line to choose a folder in: the three used last, a tick on one that has it already, and the + for the others or a new one. `a` is { fold, has, out }, as for a `fold` line; `act` keeps what a button does and gives its number. */
const foldLine = (a, act, name = 'Save to') => {
  const l = lately(), more = l.length > 3, old = a.has && l.slice(3).find((f) => a.has(f)); // an older folder that has it takes the third place
  if (old) l.splice(2, 0, old);
  if (!l.length) return `<div class="to fd"><span>${name}</span><button class="mi" tabindex="-1" role="menuitem" data-a="${act(() => newIn(a))}">${ic('plus')}<span>New folder</span></button></div>`;
  return `<div class="to in"><span>${name}</span><div>${l.slice(0, 3).map((f) => { const has = !!a.has?.(f); return `<button role="menuitemcheckbox" aria-checked="${has}" tabindex="-1" class="${has ? 'has' : ''}" data-a="${act(inOut(a, f))}" aria-label="${has ? 'Remove from' : 'Put in'} ${esc(f.name)}"><i class="fo">${foldIcon(f)}</i>${has ? ic('tick') : ''}</button>`; }).join('')}<button role="menuitem" tabindex="-1" class="nf" data-a="${act(() => (more ? swap(foldList(a)) : newIn(a)))}" aria-label="${more ? 'More folders' : 'New folder'}">${ic('plus')}</button></div></div>`;
};
const swap = (items, i) => { openCtx(items, ...ctxAt, true); if (i >= 0) $$('button', ctx)[i]?.focus({ preventScroll: true }); };
/* the question before something is gone for good, in the menu's own place */
const askFirst = (items, x = ctxAt[0], y = ctxAt[1]) => { const t = performance.now(); ctxAt = [x, y]; swap(bare(items)); spare = t; };
const setTools = (l) => { S.tools = l; ask('set', 'tools', l); drawBar(); };
const again = (id, pin_) => { openCtx(CTX.tools(), ...ctxAt, true); $(`[data-row="${id}"]${pin_ ? '+.pb' : ''}`, ctx)?.focus({ preventScroll: true }); };
const running = (t) => tool === t || isOn(t);
async function toggle(t) {
  if (!page() && ['read', 'find', 'zoom'].includes(t)) { again(t); return say('Open a page first'); }
  if (t === 'night') { S.night = !S.night; ask('night'); return again(t); }
  if (t === 'read') { if (!(await ask('read'))) say('There is no article to read on this page'); else S.live[page().id].read = !S.live[page().id].read; return again(t); }
  if (t === 'note' && notes) { notesOff(true); drawBar(); return again(t); }
  if (tool === t) { tool = null; picking = false; float = null; drawBar(); return again(t); }
  tool = null; use(t); // the others open beside the bar, so the menu makes way
}
/* Another window with the page in it, or the page once more. The copy waits beside the first one. */
const moreOf = (p) => [['neww', 'Open in a new window', () => ask('apart', p.id)], ['pages', 'Duplicate', () => { ask('copyPage', p.id); say('The duplicate is waiting beside it'); }]];
/* Notes takes a picture, a page that is open, and a site or link that isn't. */
const noteOf = (p) => () => keepNote(ask('notePage', p.id), 'That page could not be added'), noteRow = (p) => ['note', 'Add to Notes', noteOf(p)], noteLink = (x) => () => keepNote(ask('noteLink', x.url, x.name), 'That link could not be added');
/* Every menu has the same order, so that a thing is always found at the same place: the name of what was clicked, its round buttons, the rooms, what opens it,
   what only this one has, and last what takes something away. A picture has its own buttons, and a way to the menu of the page it is on. */
const pageTop = (p, phone = ['phone', 'Phone', () => ask('phone', p.id), 'Open as phone']) => [{ who: `${sheet(p)}<span dir="auto">${esc(nameOf(p))}</span>` }, ...siteRows(asSite(p), noteOf(p), phone, { page: p.id })];
const pictureRows = (d) => [{ who: '<span>Picture</span>' }, { row: [['copy', 'Copy', () => { ask('picture', 'copy', d.image, d.at, d.phone?.id); say('Picture copied'); }, 'Copy picture', !!d.covered], ['note', 'Notes', () => keepNote(ask('notePicture', d.phone?.id || page().id, d.image), 'That picture could not be added'), 'Add to Notes'], ['clip', 'Clips', () => ask('clipPicture', d.image, d.phone?.id).then((c) => (c ? snap(c, c.box) : say('That picture could not be kept'))), 'Keep in Clips'], ['down', 'Download', () => ask('picture', 'save', d.image, d.at, d.phone?.id)]] }, { fold: { picture: d.image, id: d.phone?.id || page()?.id } }];
const pictured = (d, rest) => [...pictureRows(d), '-', ['sheet', 'This page', () => swap(rest({ ...d, image: '' })), { more: true }]];
const CTX = {
  /* on a page that is open as a phone */
  phone: (d) => { const p = d.phone; return d.image ? pictured(d, CTX.phone) : [...pageTop(p, ['big', 'Full page', () => ask('phoneBack', p.id)]), '-', ['reload', 'Reload', () => ask('phoneReload', p.id)]]; },
  page: (d = {}) => { const p = page(); return d.image ? pictured(d, CTX.page) : !p ? CTX.tools() : [...pageTop(p), '-', ['reload', 'Reload', () => ask('reload')], ...moreOf(p), '-', 'guarded' in d && ['shield', d.guarded ? 'Allow trackers here' : 'Block trackers here', () => { ask('trust'); say(d.guarded ? 'Trackers are let through here' : 'Trackers are blocked here'); }]]; },
  tools: () => [{ who: '<span>Tools<small>Press to use, pin to keep in the bar</small></span>', bar: true },
    ...Object.keys(TOOLS).map((t) => ({ tool: t, on: running(t), go: () => toggle(t), pinned: S.tools.includes(t), pin: () => { setTools(S.tools.includes(t) ? S.tools.filter((x) => x !== t) : [...S.tools, t]); again(t, true); } })),
    '-', { row: [['gear', 'Settings', openSettings], ['report', 'Report', () => report(aimed_), 'Report a bug or idea'], ['shut', 'Quit', () => ask('quit'), 'Quit Hummingbird Browser']] }],
  link: (d) => { const x = { url: d.link, name: d.linkName, icon: '' }; return [{ who: `${ic('link')}<span>${esc(d.linkName || hostOf(d.link))}${d.linkName ? `<small>${esc(hostOf(d.link))}</small>` : ''}</span>` }, ['newp', 'Open in a new page', () => { ask('quiet', d.link); say('Waiting at the top'); }], ...siteRows(x, noteLink(x)), ...(d.image ? ['-', ...pictureRows(d)] : [])]; },
  /* words that are selected. They go into Notes or a folder with their place on the page */
  words: (t) => [{ row: [['copy', 'Copy', () => { copy(t, 'Text'); ask('focusPage'); }], ['go', 'Search', () => seek(t.replace(/\s+/g, ' ').trim().slice(0, 200)), 'Search the web'], ['note', 'Notes', () => keepNote(ask('noteWords', t), 'Those words could not be kept'), 'Add to Notes'], ['lang', 'Translate', () => ask('translate', t).then((all) => all || say('Only the first part fits in one go', 4000)), 'Translate with Google']] }, '-', { into: { fold: { words: t } } }],
  field: (d, does = (what, word) => ask('edit', what, word, d.phone?.id)) => bare([...d.fix.map((w) => ['tick', w, () => does('fix', w)]), '-', { row: [['cut', 'Cut', () => does('cut'), 'Cut', !d.can.canCut], ['copy', 'Copy', () => does('copy'), 'Copy', !d.can.canCopy], ['paste', 'Paste', () => does('paste')], ['whole', 'Select all', () => does('selectAll')]] }]),
  open: (id, film) => { const p = pages().find((x) => x.id === id), c = room_().closed.at(-1); return [...pageTop(p), '-', ['reload', 'Reload', () => ask('phoneReload', p.id)], ...moreOf(p), '-', muteRow(p), smallRow(p, film), '-', c && ['undo', `Reopen ${(c.title || hostOf(c.url)).slice(0, 28)}`, () => ask('reopen')], pages().filter((q) => q.w === p.w).length > 1 && ['less', 'Close other pages', () => ask('closeOthers', id)]]; },
  /* a saved site, or one that search found */
  saved: (x, where) => [{ who: `${face(x)}<span dir="auto">${esc(nameOf(x))}</span>` }, ...siteRows(x, noteLink(x), null, { site: { url: x.url, name: x.name, icon: x.icon } }), '-', where && ['phone', 'Always open as phone', null, { id: 'phone', flip: { on: !!x.phone, title: 'Always open as phone', set: (on) => { ask('alwaysPhone', x.url, on); say(on ? `${apart(x.name)} now opens as a phone` : `${apart(x.name)} opens as a page again`); } } }], '-', folder_(where) && ['shut', `Remove from ${folder_(where).name}`, () => ask('folderOut', where, { url: x.url })]],
  room: (o, sure_) => [{ who: `${chip(o)}<span dir="auto">${esc(o.name)}</span>` }, ...(sure_ ? [['bin', 'Delete it and its pages', () => { ask('deleteRoom', o.id); say(`${apart(o.name)} deleted`); }], ['back', 'Keep it', () => {}]]
    : [['pen', 'Edit room', () => editRoom(o)], (o.secret || S.rooms.some((r) => !r.secret && r.id !== o.id)) && ['bin', 'Delete room', () => askFirst(CTX.room(o, true))]])],
  folder: (f) => [{ who: `<i class="fo">${foldIcon(f)}</i><span dir="auto">${esc(f.name)}</span>` },
    { row: [['pen', 'Edit', () => openMake(f, { peek: peeks(f.sites.slice(0, 3)).concat(f.p.map((c) => ({ c }))), says: plural(countOf(f), 'item') }), 'Name, sticker and colour'], ['plus', 'Add files', () => ask('folderPick', f.id)], f.pin !== undefined ? ['unpin', 'Unpin', () => ask('folderUnpin', f.id), 'Unpin from the bar'] : ['pin', 'Pin', () => { ask('folderKeep', f.id, 'pins'); say('Pinned in every room'); }, 'Pin to the bar']] },
    { to: S.rooms.filter((o) => !o.secret), f, x: {} }, '-', ['bin', 'Delete folder', () => ask('folderDel', f.id)]],
  /* a file in Downloads */
  down: (d) => [{ who: `<span dir="auto">${esc(plainName(d.name))}</span>` }, { fold: { down: d.id } }],
  tool: (t) => [{ who: `<span>${ALL[t]}</span>` }, ['unpin', 'Unpin', () => { setTools(S.tools.filter((x) => x !== t)); say(`${ALL[t]} is now under All tools`); }], ['tools', 'All tools', () => swap(CTX.tools()), { more: true }]],
  clip: (id) => [{ who: '<span>Clip</span>' }, { fold: { clip: id } }, '-', ['pen', 'Draw, write or blur', () => ask('clipThumb', id).then((thumb) => draw(id, thumb))], ['note', 'Add to Notes', () => clipNote(id)], ['down', 'Save to Downloads', () => ask('saveClip', id)]],
};
/* Reporting stands as a small button beside the name in every menu, so that what was right-clicked says which part it is about; among the tools it is one of the last three. */
const bare = (l) => Object.assign(l, { bare: true });
let aimed_ = null, posting = null;
/** The part of the browser at a place, in words, and what a picture of it has to show. */
function partAt(x, y) {
  const el = document.elementFromPoint(x, y), at = (q) => el?.closest?.(q), own = (part, boxes, tree) => ({ part, boxes, tree, x, y });
  if (at('#notes')) { const tree = $('#notes').shadowRoot, all = !!notes?.all; return own(all ? 'Notes, everything' : 'Notes', [tree.querySelector(all ? '#win' : '#col')], tree); }
  if (at('#kept')) return own('Notes', [$('#kept').shadowRoot.lastElementChild], $('#kept').shadowRoot);
  const near = (part) => own(part, [bar, pop, look, $('#tell'), $('#snap')].filter(Boolean)), t = at('[data-t],[data-run]')?.dataset;
  if (at('#pop')) return near(room === 'folder' ? 'A folder' : room === 'make' ? 'Making a folder' : room === 'more' ? 'More pinned tools' : 'Rooms');
  if (at('#look')) return near('Picture of a page');
  if (at('#snap,#snapnote,#snapfold,#snapshut')) return near('A new clip');
  if (at('#tell')) return near('The button beside the circle');
  if (at('#puck')) return near('The circle');
  if (t) return near(ALL[t.t || t.run]);
  if (at('[data-pop=room],.rooms')) return near('Rooms');
  if (at('[data-pop=more]')) return near('More pinned tools');
  if (tool && !quick && at('#bar')) return near(ALL[tool]);
  if (at('[data-folder]')) return near('Folders');
  if (at('[data-url]')) return near(at('[data-src=pins]') ? 'Pinned sites' : 'Saved sites');
  if (at('.ops')) return near('Open pages');
  if (el && el !== app && at('#app')) return near('The bar');
  const r = S.open && rectAt(x, y), p = r ? pages().find((o) => o.id === r.id) : page();
  return { part: r ? 'A page' : 'Open pages at the top', boxes: [], x, y, ...(p && { id: p.id, url: p.url }) };
}
async function poster() {
  await Promise.all(['report.css', 'report.js'].map(load));
  return posting ||= new window.Report({
    ask, esc, ic, X, say, get S() { return S; }, fit: place,
    done(here, kept) { if (here && drawing?.telling) drawing.close('sent'); else if (here && tool === 'post') { shutAll(); drawBar(); giveBack(); } say(kept ? 'Thank you. It is kept on this PC and goes out by itself soon' : 'Sent. Thank you', kept ? 6000 : 3500); },
  });
}
async function report(t) {
  await poster();
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); // the menu is gone from the screen by then
  await posting.take(t);
  if (desk) { desk.after = openReport; return desk.close(); }
  openReport();
}
function openReport() { hush(); used(); shutAll(); tool = 'post'; drawn = ''; drawBar(); }
/* The menu of selected words comes by itself, above them (`foot`: where they end) or below when there is no room, and leaves the keyboard with the page. By a right-click it is a menu like the others. */
function wordsMenu(d, x, y, foot) { openCtx(CTX.words(d.text), x, y, false, foot); sel = d.text; selOn = d.id; }
function openCtx(items, x, y, calm, foot) {
  unsnap(true);
  acts = [];
  const act_ = (f) => acts.push(f) - 1;
  ctxAt = [x, y];
  if (!ctxOn()) { const e = deepest(); ctxOf = e?.matches(':focus-visible') && e !== ctx ? e : null; }
  closeCtx(); hush(); used();
  if (!calm) aimed_ = partAt(x, y);
  if (!items.length) return;
  const told = !items.bare && items.find((a) => a?.who && !a.bar); // the name that has the button for reporting
  acts = [];
  items = items.filter(Boolean).filter((a, i, l) => a !== '-' || (i && l[i - 1] !== '-' && !l[i - 1].who && l.slice(i).some((b) => b !== '-'))); // a line only between two things
  ctx.innerHTML = items.map((a) => (a === '-' ? '<hr>' : a.who ? `<div class="who">${a.who}${a === told ? `<button class="rp" tabindex="-1" data-a="${act_(() => report(aimed_))}" role="menuitem" aria-label="Report a bug or idea">${ic('report')}</button>` : ''}</div>`
    : a.row ? `<div class="rw">${a.row.map(([i, t, f, long = t, off]) => `<button role="menuitem" tabindex="-1" data-a="${act_(f)}" aria-label="${long}" title="${long}" ${off ? 'disabled' : ''}>${ic(i)}<span>${t}</span></button>`).join('')}</div>`
    : a.to ? `<div class="to"><span>Save to</span><div>${a.to.map((o) => { const has = a.f ? a.f.in === o.id : o.sites.find((y) => same(y, a.x)), does = `${has ? 'Remove from' : 'Save to'} ${esc(o.name)}`; return `<button role="menuitem" tabindex="-1" class="${has ? 'has' : ''}" data-a="${act_(() => { if (a.f) return ask('folderKeep', a.f.id, has ? '' : o.id); if (has) return ask('takeOut', o.id, has.url); ask('keep', o.id, a.x); say(`Saved to ${apart(o.name)}`); })}" aria-label="${does}">${chip(o)}${has ? ic('tick') : ''}</button>`; }).join('')}</div></div>`
    : a.into ? foldLine(a.into, act_)
    : a.fold ? foldLine(a, act_, 'Folder')
    : a.tool ? `<div class="tr ${a.on ? 'lit' : ''}"><button class="mi" tabindex="-1" data-row="${a.tool}" data-a="${act_(a.go)}" role="menuitemcheckbox" aria-checked="${a.on}">${toolIcon(a.tool)}<span>${ALL[a.tool]}</span>${a.on ? '<small>On</small>' : ''}</button><button class="pb" tabindex="-1" data-a="${act_(a.pin)}" aria-pressed="${a.pinned}" aria-label="${a.pinned ? 'Unpin' : 'Pin'} ${ALL[a.tool]}" title="${a.pinned ? 'Unpin from the bar' : 'Pin to the bar'}">${ic('pin')}</button></div>`
    : a[3]?.flip ? `<div class="tr"><button class="mi fw" tabindex="-1" data-row="${a[3].id}" data-flip="${act_(a[3].flip.set)}" role="menuitemcheckbox" aria-checked="${a[3].flip.on}">${ic(a[0])}<span>${esc(a[1])}</span><u class="fl"><i></i></u></button></div>`
    : `<button class="mi" tabindex="-1" ${a[3]?.id ? `data-row="${a[3].id}"` : ''} data-a="${act_(a[2])}" ${a[3] && 'on' in a[3] ? `role="menuitemcheckbox" aria-checked="${!!a[3].on}"` : 'role="menuitem"'}>${a[3]?.pic || ic(a[0])}<span dir="auto">${esc(a[1])}</span>${a[3]?.on ? ic('tick').replace('"ic"', '"ic tk"') : a[3]?.more ? ic('chev').replace('"ic"', '"ic tk"') : ''}</button>`)).join('');
  ctx.className = calm ? 'on still' : foot ? 'on by' : 'on';
  const w = ctx.offsetWidth, h = ctx.offsetHeight, W = app.clientWidth, H = app.clientHeight, b = bar.getBoundingClientRect(), slim = !bar.classList.contains('wide') && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom && S.dock.e;
  /* beside the thin bar, never across its icons */
  const L = foot ? clamp(x - w / 2, 12, W - w - 12) : clamp(slim === 'left' ? b.right + 8 : slim === 'right' ? b.left - w - 8 : x + w + 14 > W ? x - w - 2 : x + 2, 12, W - w - 12), T = foot ? clamp(y - h - 14 < 12 ? foot + 14 : y - h - 14, 12, H - h - 12) : clamp(slim === 'top' ? b.bottom + 8 : slim === 'bottom' ? b.top - h - 8 : y + h + 14 > H ? y - h - 2 : y + 2, 12, H - h - 12);
  ctx.style.left = `${L}px`; ctx.style.top = `${T}px`; ctx.style.setProperty('--ox', `${x - L}px`); ctx.style.setProperty('--oy', `${y - T}px`);
  if (foot) ctxAt = [L - 2, T - 2]; // what it leads to opens in its place
  ctx.scrollTop = 0; cardsOff();
  if (!foot) ctx.focus({ preventScroll: true });
}
app.addEventListener('contextmenu', (e) => {
  const t = e.target;
  if (shutOnly) { shutOnly = false; return e.preventDefault(); }
  if (t.closest('#goin,#findin')) { // the bar's own boxes, with the same menu as a box on a page
    e.preventDefault();
    const some = t.selectionStart < t.selectionEnd;
    openCtx(CTX.field({ fix: [], can: { canCut: some, canCopy: some } }, (what) => { t.focus({ preventScroll: true }); ask('editHere', what); }), e.clientX, e.clientY);
    return;
  }
  if (t.closest('input,textarea')) return;
  e.preventDefault();
  if (ringOn || drag || carried || t.closest('#ctx')) return;
  ask('focusBar');
  const at = (i) => openCtx(i, e.clientX || R.x + 30, e.clientY || R.y + 30), get = (k) => t.closest(`[data-${k}]`)?.dataset[k];
  const id = +(get('show') || t.closest('.tile,.pg')?.querySelector('[data-show]')?.dataset.show || 0);
  if (id && pages().some((p) => p.id === id)) return ask('filmIn', id).then((is) => { if (pages().some((p) => p.id === id)) at(CTX.open(id, is)); });
  if (get('pull')) return at(CTX.clip(get('pull')));
  if (get('ref')) return at(folds.menu(get('ref')) || []);
  if (get('folder')) return folder_(get('folder')) && at(CTX.folder(folder_(get('folder'))));
  if (get('down')) { const d = downs.find((o) => o.id === get('down')); return d?.is === 'done' && !d.gone && at(CTX.down(d)); }
  const m = t.closest('[data-url]');
  if (m) { const i = itemOf(m); return at(CTX.saved(i.x, i.where)); }
  if (get('enter')) return at(CTX.room(S.rooms.find((o) => o.id === get('enter'))));
  if (t.closest('[data-pop=room]')) return at(CTX.room(room_()));
  if (get('t') && S.tools.includes(get('t'))) return at(CTX.tool(get('t')));
  if (get('run') && S.tools.includes(get('run'))) return at(CTX.tool(get('run')));
  if (t.closest('#bar')) at(CTX.tools());
});
ctx.addEventListener('mousedown', (e) => e.preventDefault());
/* The rooms and Report are pictures only, so they say their name at once, for the pointer and for the arrow keys. */
for (const k of ['mouseover', 'focusin']) ctx.addEventListener(k, (e) => { const b = e.target.closest('.to button,.rp'); if (b && (k === 'mouseover' || b.matches(':focus-visible'))) nameTip(b); else unname(); });
ctx.addEventListener('mouseleave', () => unname());
let spare = -1e4; // when the question in the menu came up: the second click of a double click is no answer to it
ctx.addEventListener('click', (e) => { const s = e.target.closest('[data-flip]'); if (s) { const on = s.ariaChecked !== 'true'; s.ariaChecked = on; return acts[+s.dataset.flip](on); } // the menu stays, so that the switch is seen
  const b = e.target.closest('[data-a]'); if (!b || performance.now() - spare < 500) return; const f = acts[+b.dataset.a]; closeCtx(); f(); setTimeout(giveBack, 0); });
ctx.addEventListener('keydown', (e) => {
  const B = [...$$('button:not(.rp):enabled', ctx), ...$$('.rp', ctx)], i = B.indexOf(document.activeElement), k = e.key, line = B[i]?.closest('.rw,.to:not(.fd)');
  e.stopPropagation();
  const j = k === 'ArrowDown' || k === 'ArrowRight' ? i + 1 : k === 'ArrowUp' || k === 'ArrowLeft' ? (i < 0 ? 0 : i) - 1 : k === 'Home' ? 0 : k === 'End' ? -1 : null;
  const past = (n, d) => { while (line && B[n] && line.contains(B[n])) n += d; return n; }; // up and down leave a row of buttons, left and right go along it
  if (j !== null) { e.preventDefault(); B.at((k === 'ArrowDown' ? past(j, 1) : k === 'ArrowUp' ? past(j, -1) : j) % B.length)?.focus(); } else if (k === 'Escape' || k === 'Tab') { e.preventDefault(); leaveCtx(); }
});
addEventListener('pointerdown', (e) => { shutOnly = e.button === 2 && ctxOn(); if (shutOnly || !ctx.contains(e.target)) closeCtx(); }, true);

/* ---------- the settings: drawn in this same window, which already lies over the desktop, and gone again when they close ---------- */
let desk = null, asked = 0;
const loads = {}, load = (src) => loads[src] ||= new Promise((done) => { const css = src.endsWith('.css'), e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = src; } else e.src = src; e.onload = e.onerror = done; document.head.append(e); });
const puckAt = () => { const r = puck.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, 46 * big()]; };
/* The settings' looks are taken off with them: some of their names are the bar's too, and it would change as well. */
const worn = (on) => { $('link[href="settings/settings.css"]').disabled = !on; };
/* What lies over the bar has no menu of its own: there is nothing in it that a click does not do. */
const deskMenu = () => {}, deskMenuOff = () => { closeCtx(); app.style.zIndex = ''; };
/** `at`: they stood open in the process before this one, and do again as if nothing had been. */
async function openSettings(at) {
  if (coach) await tryOff();
  if (desk) return;
  desk = { news() {} }; // so a second press while it loads does nothing
  shutAll(); drawBar(); if (!at) ask('focusBar');
  for (const f of ['settings.css', 'bird.js', 'cloth.js', 'settings.js']) await load(`settings/${f}`);
  worn(true);
  const about = await ask('about');
  desk = new window.Settings({
    menu: deskMenu, menuOn: ctxOn, leaving: deskMenuOff,
    about, ask, get S() { return S; }, home: puckAt, pic: (x) => pic(x) || `<u class="lt">${letter(x)}</u>`, name: nameOf, chip,
    /** Changes a setting here at once and keeps it a moment later, so a slider can be pulled freely. */
    set(k, v) { S[k] = v; if (k === 'size') place(); if (k === 'rest' && v === 'stay') { mini = home = false; drawBar(); } if (k !== 'size' && k !== 'text') return ask('pref', k, v); clearTimeout(asked); return new Promise((done) => { asked = setTimeout(() => ask('pref', k, v).then(done), 90); }); },
    opened: () => { app.classList.add('flown'); bar.inert = true; /* Tab stays in the settings */ if (!at) ask('focusBar'); }, // a second click in the menu may have given the page the keyboard
    closed: () => { const { after } = desk; desk = null; deskMenuOff(); bar.inert = false; worn(false); app.classList.remove('flown'); place(); ask('settled'); if (after) after(); else giveBack(); },
    /** Its window goes, and the other browsers of this PC come out. How many there are. */
    news(st) { desk.after = () => openNews(true); st.close(); },
    /** The same as the button beside the circle, which asks first when something would be lost. */
    update(st) { desk.after = () => (S.tell?.is === 'update' && tell.press ? tell.press() : ask('updateNow')); st.close(); },
    async move(st) { const l = await others(); if (l.length && st.on) { desk.after = () => moveIn(l); st.close(); } return l.length; },
  });
  await desk.open(at);
}
addEventListener('fresh', () => desk?.fresh?.()); // there is a new graphics process

/* ---------- what is new after an update: a screen that opens out of the circle (news/news.js) ---------- */
/** By itself after something big, or as one page with what was fixed (news/fixed.js); from the button beside the circle, or `again` from the settings: then the guide, without its intro. As '1.11' it is the guide of that version. */
async function openNews(again, to, intro, on) {
  if (desk) return;
  if (coach) await tryOff();
  desk = { news() {} };
  shutAll(); drawBar(); ask('focusBar');
  await Promise.all(['news/news.css', 'settings/bird.js', 'settings/cloth.js', 'news/scenes.js', 'news/news.js'].map(load));
  const what = await ask('news', again || false);
  if (what.fixed) await load('news/fixed.js');
  else if (!what.items.length && !what.more.length) { desk = null; return; }
  desk = new window[what.fixed ? 'Fixed' : 'News']({
    menu: deskMenu, menuOn: ctxOn,
    what, get S() { return S; }, home: puckAt, ic, to, intro, on, tried, canTry: (id) => TRIES.includes(id),
    opened: () => { app.classList.add('flown'); ask('newsShown'); }, told: () => ask('newsTold'),
    /** `act` is what a button in it asked for. */
    closed: async (act) => {
      const { after } = desk; deskMenuOff(); desk = null; app.classList.remove('flown'); ask('settled'); place();
      if (after) after(); else if (act?.startsWith('try:')) tryIt(...act.slice(4).split(':')); else if (act === 'old') openNews(what.old); else if (act === 'keys') { await openSettings(); desk?.show?.('keys'); } else if (act === 'move') { if (!moveIn(await others())) say('No other browser was found on this PC'); } else giveBack();
    },
  });
  await desk.open();
}
/* “Try it” on one of its cards: the window makes way, a page to practise on opens (main/practice.js), and a hint beside the mouse says what to do (news/coach.js). */
const TRIES = ['flick', 'scroll', 'phone', 'video', 'plus', 'files', 'hide', 'tags', 'folders', 'answers', 'text', 'keep', 'paste', 'rest'], tried = new Set();
let coach = null, saving = 0, wasMini = false; // saving: something is on its way to Notes
async function tryIt(kind, intro) {
  let did = false;
  if (coach) await tryOff();
  await Promise.all(['news/coach.css', 'news/coach.js'].map(load));
  wasMini = mini; if (kind === 'scroll') setMini(true); if (/^(hide|folders|keep|paste)$/.test(kind) && mini) setMini(false);
  if (!await ask('practice', kind)) { say('That can’t be tried just now'); return openNews(true, kind, intro); }
  if (desk || coach) return void ask('practiceEnd');
  const seekKey = keyFor('seek', S.keys);
  coach = new window.Coach({
    app, X, words: { seek: (seekKey || '').replace(/ /g, ' + ') }, near: () => near_, sees: () => ask('practiceSees'), tried: () => { tried.add(kind); did = true; },
    state: () => {
      const kept = document.getElementById('kept')?.shadowRoot, box = (r) => r?.width && { x: r.left, y: r.top, w: r.width, h: r.height };
      const mine = [pop, panel].flatMap((e) => $$('[data-url*="//practice.localhost"]', e)), site = (n) => box(mine.find((e) => e.offsetParent && e.dataset.url.endsWith(`/${n}`))?.getBoundingClientRect());
      if (snapped) clearTimeout(snapped.wait); // it stays as long as it takes
      const N = kind === 'paste' && notes && document.getElementById('notes')?.shadowRoot, at = (e) => box(e?.getBoundingClientRect()), span = N && notes.span();
      return { ...(kind === 'paste' && { noteKey: at(noteBtn()), sheet: span && { x: span[0], y: span[1], w: span[2] - span[0], h: span[3] - span[1] }, whole: !!notes?.all, ...(N && { allKey: at(N.querySelector('.more')), ...notes.stands('Practice') }) }), busy, sum: tool === 'go' && !!solve(q.trim())?.sure, one: site('one'), two: site('two'), carry: carry.style.display === 'block', pop: room && box(pop.getBoundingClientRect()), making: room === 'make', named: room === 'make' && $('#fname', pop)?.value.trim().length > 1, flick: !!flicked, held: !!heldId, tool, menu: ctxOn(), circle: box(puck.getBoundingClientRect()), open: [bar, ctxOn() && ctx, snapped?.b].filter(Boolean).map((e) => box(e.getBoundingClientRect())).filter(Boolean), panel: tool && box(panel.getBoundingClientRect()), snap: !!snapped, opening: !!drawing, draw: drawing?.box && { marks: drawing.marks, tool: window.Draw.tool }, saving: !!saving, kept: kept && { box: box(kept.querySelector('#saved')?.getBoundingClientRect()), tags: !!kept.querySelector('.tags button') } };
    },
    clip: () => { if (tool !== 'clip' && !busy) { shutAll(); tool = 'clip'; drawBar(); } },
    leave: async (back) => { await tryOff(); if (back) openNews(true, kind, intro, did); else giveBack(); }, // done: on to the next one
  }, kind);
  if (kind === 'answers' && !seekKey) seek(); // nothing to press: it is open already
  if (kind === 'paste' && !noteBtn()) notesOn();
  probe(...near_);
}
async function tryOff() { if (coach?.kind === 'paste' && (notes || noting)) notesOff(); if (coach) for (const o of $$('.card.back', cards)) { o.remove(); ask('answer', +o.dataset.id, -1); } /* nothing of a try is brought back */ coach?.end(); coach = null; if (drawing?.close) { drawing.close('leave'); for (let i = 0; i < 40 && drawing; i++) await new Promise((r) => setTimeout(r, 25)); } unsnap(); closeCtx(); if (mini !== wasMini) setMini(wasMini); else { shutAll(); drawBar(); } await ask('practiceEnd'); }
/* It opens by itself once: at a start that the person made, or else when they come to the bar. Never over something that is open, and never under a pressed button. */
let soon = 0;
function introduce(ms) {
  clearTimeout(soon);
  if (S?.opens) soon = setTimeout(() => { if (S.opens && !(S.open || S.full || S.mode === 'menu' || room || tool || notes || noting || desk || coach || sel || picking || drag || linkDrag || lifted || mover || drawing || snapped || ringOn || ctxOn() || cards.childElementCount)) openNews(); }, ms);
}
bar.addEventListener('pointerenter', () => introduce(450));
bar.addEventListener('pointerleave', () => clearTimeout(soon));
addEventListener('pointerdown', () => clearTimeout(soon), true);
const hint = () => say(`Press ${keyFor('seek', S.keys) || 'Ctrl K'} to search or open a site, in any app. Drag the circle to move the bar.`, 12000);

/* ---------- moving in from another browser: it floats around the circle (move.js) ---------- */
let mover = null;
/** The other browsers on this PC, each with its own icon. */
async function others() {
  if (!window.MoveIn) await Promise.all(['move.css', 'move.js'].map(load));
  const l = await ask('moveFind');
  for (const b of l) b.icon = b.face ? await paintIcon(b.face) : null;
  return l;
}
/** `first` for someone new; `drop` is the one whose own icon was let go on the circle. */
function moveIn(found, first, drop) {
  if (mover || desk || !(first ? found.some((b) => !b.none) : found.length)) return false; // nobody new is met with only empty ones
  hush(); shutAll();
  const wide = !mini; // the bar is only its circle meanwhile
  mini = true; drawBar(); ask('focusBar');
  mover = new window.MoveIn({
    app, bar, ask, chip, face, pic, big, around, get S() { return S; },
    mid: () => { const [x, y] = spot(S.dock); return [x, y, { left: 0, right: Math.PI, top: Math.PI / 2, bottom: -Math.PI / 2 }[S.dock.e]]; },
    enter(id) { if (id !== S.cur) { S.cur = id; ask('enter', id, false); drawBar(); } },
    done(came, asked, new_) {
      mover = null; if (wide) mini = false;
      if (!asked) return; // whatever comes next draws the bar
      drawBar();
      if (!came && new_) say('You can still bring your things in later: Settings, This PC', 6000);
      if (came) say('The first icon in the bar opens your rooms', 3500);
      if (new_) setTimeout(() => { if (!S.hinted && !mover && !desk) hint(); }, came ? 3700 : 6200);
      giveBack();
    },
  }, drop ? [] : found, first);
  if (drop) { mover.draw(); mover.eat(drop); } else mover.start();
  return true;
}
/** A program or a shortcut let go on the bar. */
async function dropped(path) {
  if (!path || desk || mover?.busy) return;
  const l = mover ? null : await others(), w = await ask('moveWhich', path);
  if (!w) return say('Drop another browser here to move in', 4000);
  if (mover) { const b = mover.left.find((x) => x.id === w.id); if (b) mover.eat(b, $(`#mv [data-b="${b.id}"]`)); return; }
  const b = l.find((x) => x.id === w.id);
  if (b && !b.none) moveIn(l, false, b); else say(b?.none === 'shut' ? `${w.name} can’t be read from here` : `There is nothing to bring from ${w.name}`, 4000);
}

/* ---------- drawing a box for a clip, and picking a colour ---------- */
function drawCover() {
  const on = !!page() && ((tool === 'clip' && !staying && !pulling) || picking), a = area();
  cover.classList.toggle('on', on); cover.classList.toggle('quick', on && quick);
  if (on) Object.assign(cover.style, { inset: `${a.y}px auto auto ${a.x}px`, width: `${a.w}px`, height: `${a.h}px` });
  if (!on || !picking) lensOff();
}
const BARE = 'There is nothing to clip here'; // a page that didn't open: its message is the browser's own, and under it all is white
let unbox = null; // ends the box that is being drawn, without a clip
const rectAt = (x, y) => S.rects.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

/* While a colour is picked, a circle goes along with the pointer: the dots of the page around it, enlarged, with the one that a click takes in
   the middle, its colour around them and its code below. `patch` is the piece of the page around the pointer, asked for again and again, so
   that a film or a moving picture is shown as it is now. */
const DOTS = 11, DOT = 11;
let target = null, patch = null, eyeing = false; // target: the page and the place under the pointer
const inNear = (x, y) => !!patch && x >= patch.x && x < patch.x + patch.w && y >= patch.y && y < patch.y + patch.h;
const dotOf = (x, y) => [Math.floor((x - patch.x) * patch.pw / patch.w), Math.floor((y - patch.y) * patch.ph / patch.h)];
const dotColour = (i, j) => { if (i < 0 || j < 0 || i >= patch.pw || j >= patch.ph) return ''; const n = (j * patch.pw + i) * 4; return `#${[2, 1, 0].map((k) => patch.px[n + k].toString(16).padStart(2, '0')).join('')}`; };
function lensTo(P, x, y) {
  if (patch && patch.id !== P.id) patch = null;
  target = { P, x, y };
  drawLens();
  if (!eyeing) eye();
}
function lensOff() { target = patch = null; lensBox.classList.remove('on'); cover.classList.remove('eyed'); }
async function eye() {
  eyeing = true;
  while (target) {
    const { P, x, y } = target, n = await ask('near', P.id, x, y).catch(() => null);
    if (target?.P.id === P.id) { patch = n && { ...n, id: P.id }; drawLens(); }
    if (target && target.x === x && target.y === y) await new Promise((r) => setTimeout(r, 90));
  }
  eyeing = false;
}
function drawLens() {
  const { x, y } = target, seen = inNear(x, y), W = app.clientWidth, H = app.clientHeight, half = lensBox.offsetWidth / 2;
  lensBox.classList.toggle('low', y + half + 48 > H);
  Object.assign(lensBox.style, { left: `${x}px`, top: `${y}px` });
  lensCode.style.left = `${clamp(half, 50 - x + half, W - 50 - x + half)}px`; // the code stays on the screen when the circle is half off it
  if (!patch) { lensBox.classList.remove('on'); cover.classList.remove('eyed'); }
  if (!seen) return; // the pointer was faster: the next piece is on its way
  const k = devicePixelRatio, side = Math.round(DOTS * DOT * k), c = lensDots.getContext('2d'), [i0, j0] = dotOf(x, y), mid = (DOTS - 1) / 2, at = (n) => Math.round(n * side / DOTS);
  if (lensDots.width !== side) lensDots.width = lensDots.height = side;
  c.clearRect(0, 0, side, side);
  for (let j = 0; j < DOTS; j++) for (let i = 0; i < DOTS; i++) { const v = dotColour(i0 + i - mid, j0 + j - mid); if (v) { c.fillStyle = v; c.fillRect(at(i), at(j), at(i + 1) - at(i), at(j + 1) - at(j)); } }
  const v = dotColour(i0, j0), a = at(mid), s = at(mid + 1) - a, w = Math.max(1, Math.round(k * 1.5));
  c.lineWidth = w;
  for (const [o, l] of [[w * 1.5, '#161616'], [w / 2, '#ffffff']]) { c.strokeStyle = l; c.strokeRect(a - o, a - o, s + o * 2, s + o * 2); }
  lensBox.style.setProperty('--c', v); lensCode.textContent = v;
  lensBox.classList.add('on'); cover.classList.add('eyed');
}
/* what the circle showed is what they get */
async function pickAt(P, x, y) {
  if (patch?.id !== P.id || !inNear(x, y)) { const n = await ask('near', P.id, x, y).catch(() => null); patch = n && { ...n, id: P.id }; }
  const c = inNear(x, y) ? dotColour(...dotOf(x, y)) : '';
  picking = false;
  if (c) await ask('pick', c);
  redo();
  say(c ? `${c} copied` : 'That colour could not be read');
}
cover.addEventListener('pointermove', (e) => { if (!picking) return; const P = rectAt(e.clientX, e.clientY); if (P) lensTo(P, e.clientX, e.clientY); else lensOff(); });
cover.addEventListener('pointerleave', lensOff);
cover.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const P = rectAt(e.clientX, e.clientY), a = area();
  if (!P) return;
  if (picking) return void pickAt(P, e.clientX, e.clientY);
  const x0 = e.clientX, y0 = e.clientY;
  let r = null;
  cover.setPointerCapture(e.pointerId);
  bar.style.visibility = 'hidden'; hush();
  const mv = (m) => { const x = clamp(m.clientX, P.x, P.x + P.w), y = clamp(m.clientY, P.y, P.y + P.h); r = { x: Math.min(x, x0), y: Math.min(y, y0), w: Math.abs(x - x0), h: Math.abs(y - y0) }; Object.assign(lasso.style, { display: 'block', left: `${r.x - a.x}px`, top: `${r.y - a.y}px`, width: `${r.w}px`, height: `${r.h}px` }); };
  const end = () => { unbox = null; cover.removeEventListener('pointermove', mv); lasso.style.display = 'none'; bar.style.visibility = ''; };
  unbox = () => { end(); drawCover(); }; // Escape, or something else opened
  const up = () => { if (!unbox) return; end(); if (!r || r.w < 24 || r.h < 24) return say('Drag a larger area'); if (S.live[P.id]?.err) { shutAll(); drawBar(); ask('focusPage'); return say(BARE); } shutAll(); hush(); drawBar(); ask('clip', P.id, r).then((c) => { if (c) snap(c, r); else say('That could not be clipped'); if (S.open) ask('focusPage'); }); };
  cover.addEventListener('pointermove', mv);
  cover.addEventListener('lostpointercapture', up, { once: true });
});

/* ---------- a new clip: its little picture flies to the circle and rests there a moment. A click opens it to draw on. ---------- */
const REST = 6000;
let snapped = null, drawing = null; // the little picture that shows, and the editor
const open_ = () => [room, tool, !!notes, picking, ['mini', 'rail'].includes(state()) || state()].join(); // what stands at the circle
/* beside the circle, on the side that faces the screen, clear of the dots */
function snapAt(shape) {
  const [cx, cy] = spot(S.dock), W = app.clientWidth, H = app.clientHeight, gap = mini ? 20 : 14, e = S.dock.e;
  let w = Math.min(168, 116 * shape), h = w / shape;
  if (h < 40) h = 40;
  if (w < 56) { w = 56; h = Math.min(116, w / shape); }
  const out = Math.max(0, (142 - w) / 2), off = Math.max(gap, out + 4); // its words are wider than a narrow picture
  const x = e === 'left' ? R.x + R.w + off : e === 'right' ? R.x - off - w : cx - w / 2, y = e === 'top' ? R.y + R.h + gap : e === 'bottom' ? R.y - gap - h - 34 : cy - h / 2;
  return { left: clamp(x, 12 + out, W - w - 12 - out), top: clamp(y, 12, H - h - 46), width: w, height: h };
}
function snap(c, r, shape = r ? r.w / r.h : 1.5) {
  unsnap();
  hush(); used();
  const b = document.createElement('button'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  b.id = 'snap'; b.setAttribute('aria-label', 'New clip. Open it to draw, write or blur');
  b.draggable = true; b.dataset.pull = c.id;
  b.innerHTML = `<span class="pc"><img src="${c.thumb}" alt="" draggable="false">${ic('pen')}</span><em></em>`;
  const state_ = c.ready ? 'Ready to paste' : 'Kept in Clips';
  $('em', b).textContent = state_;
  app.append(b);
  const img = $('img', b), pc = $('.pc', b), to = snapAt(Math.max(0.5, Math.min(3, shape)));
  Object.assign(b.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px` }); pc.style.height = `${to.height}px`;
  if (r && !calm) pc.animate([{ transform: `translate(${r.x - to.left}px,${r.y - to.top}px) scale(${r.w / to.width},${r.h / to.height})` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.4,.1,.2,1)' });
  $('em', b).animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: 650 });
  const n = document.createElement('button'), back = S.dock.e === 'right' || to.left + to.width + 266 > app.clientWidth; // the button for notes and the folders stand where there is room
  n.id = 'snapnote'; n.setAttribute('aria-label', 'Add to Notes'); n.innerHTML = ic('note');
  Object.assign(n.style, { left: `${back ? to.left - 54 : to.left + to.width + 10}px`, top: `${to.top + to.height / 2 - 22}px` });
  const g = document.createElement('div'); // and behind it, apart from it, the folders
  g.id = 'snapfold'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Keep it in a folder'); g.innerHTML = foldKeys();
  Object.assign(g.style, { [back ? 'right' : 'left']: `${back ? app.clientWidth - to.left + 64 : to.left + to.width + 64}px`, top: `${to.top + to.height / 2 - 26}px` });
  const x = document.createElement('button'); // on the far corner, clear of the one for notes
  x.id = 'snapshut'; x.setAttribute('aria-label', 'Throw this clip away'); x.innerHTML = X;
  Object.assign(x.style, { left: `${clamp((back ? to.left + to.width : to.left) - 17, 2, app.clientWidth - 36)}px`, top: `${Math.max(2, to.top - 17)}px` });
  x.addEventListener('click', () => { unsnap(); ask('dropClip', c.id); });
  app.append(n, g, x);
  const over = () => { if (snapped === me) unsnap(true); }; // one that is gone must not take the next one along
  const me = snapped = { id: c.id, b, n, g, x, beside: open_(), wait: 0, rest: (ms = REST) => { clearTimeout(me.wait); if (snapped === me && pulling !== c.id) me.wait = setTimeout(over, ms); } };
  me.rest();
  b.addEventListener('pointerenter', () => { clearTimeout(me.wait); $('em', b).textContent = 'Draw, write or blur'; });
  b.addEventListener('pointerleave', () => { $('em', b).textContent = state_; me.rest(2500); });
  for (const e of [n, g, x]) {
    e.addEventListener('pointerenter', () => clearTimeout(me.wait)); e.addEventListener('pointerleave', () => { unname(); me.rest(2500); });
    e.addEventListener('focusout', () => { unname(); me.rest(2500); });
    for (const k of ['pointerover', 'focusin']) e.addEventListener(k, (v) => { const o = v.target.closest('button'); if (o && (k === 'pointerover' || o.matches(':focus-visible'))) { clearTimeout(me.wait); nameTip(o); } });
  }
  g.addEventListener('click', (v) => { const o = v.target.closest('button'); if (o) foldKey(o, (id) => { clipIn(id, c.id, img, o); unsnap(); }, () => { unsnap(); newIn({ fold: { clip: c.id } }); }); });
  n.addEventListener('click', () => { clipNote(c.id, img); unsnap(); }); // the card of the note comes in the same place, and under it only the cross of this one was left to press
  b.addEventListener('focus', () => clearTimeout(me.wait)); b.addEventListener('blur', () => me.rest(2500));
  b.addEventListener('click', () => draw(c.id, img.src, img.getBoundingClientRect()));
}
/* it goes into the circle, or is just gone */
function unsnap(soft) {
  if (!snapped) return;
  const { b, n, g, x, wait } = snapped;
  snapped = null; if ([n, g, x].some((e) => e.matches(':hover'))) unname(); n.remove(); g.remove(); x.remove();
  clearTimeout(wait);
  if (!soft || matchMedia('(prefers-reduced-motion:reduce)').matches) return b.remove();
  b.style.pointerEvents = 'none';
  const c = b.getBoundingClientRect(), [cx, cy] = spot(S.dock);
  b.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${cx - c.left - c.width / 2}px,${cy - c.top - c.height / 2}px) scale(.1)`, opacity: 0.2 }], { duration: 300, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' }).finished.finally(() => b.remove());
}
async function copyClip(id) {
  if (!await ask('copyClip', id)) return say('That could not be copied');
  copied = id; drawBar();
  setTimeout(() => { if (copied === id) { copied = ''; drawBar(); } }, 1600);
}

/* ---------- a clip dragged into another program or a folder. The browser drags its file, because other browsers and the
   programs built like them take no file from a page. Taken there, it counts as pasted. ---------- */
app.addEventListener('dragstart', (e) => {
  e.preventDefault();
  const { pull: id, lug } = e.target.closest?.('[data-pull],[data-lug]')?.dataset || {};
  if (lug && !pulling) { pulling = `down ${lug}`; busy = false; hush(); drawCover(); docked(true); return void ask('pullDown', lug).catch(() => {}).then(() => { docked(false); pulling = ''; late = false; drawBar(); }); }
  if (!id || pulling) return;
  pulling = id; busy = false; clearTimeout(snapped?.wait); hush(); drawCover(); // the pointer must reach what lies under the bar
  docked(true); if (snapped) snapped.n.hidden = snapped.g.hidden = true; // the folders stand in the bar's list then
  ask('pullClip', id).catch(() => {}).then(() => { docked(false); pulling = ''; late = false; if (snapped) snapped.n.hidden = snapped.g.hidden = false; if (snapped?.id === id) snapped.rest(2500); drawBar(); });
});
/* While a clip or a download is dragged out of its list, the list hides the pinned folders: they stand beside it, those of the bar first. */
function docked(on) {
  $('#dock')?.remove();
  if (!on || !S.folders.length) return;
  const l = [...among('pins').filter((x) => x.sites), ...lately().filter((f) => f.pin === undefined)].slice(0, 6), e = document.createElement('div'), b = bar.getBoundingClientRect();
  e.id = 'dock'; e.innerHTML = l.map((x, i) => siteBtn(x, i, '')).join('');
  app.append(e);
  const right = b.right + 14 + e.offsetWidth < app.clientWidth;
  e.style.left = `${right ? b.right + 14 : b.left - 14 - e.offsetWidth}px`; e.style.top = `${clamp(b.top + (b.height - e.offsetHeight) / 2, 12, app.clientHeight - e.offsetHeight - 12)}px`;
}
async function draw(id, thumb_, from) {
  if (drawing || desk || mover) return;
  drawing = { id };
  unsnap(); shutAll(); hush(); drawBar(); ask('focusBar');
  if (!window.Draw) await Promise.all(['draw.css', 'named.js', 'seen.js', 'draw.js'].map(load));
  const c = await ask('editClip', id);
  let shape = 1.5;
  const e = c && new window.Draw({
    app, ic,
    folds: foldKeys, fold: foldKey, menu: ctxOn, name: (b) => (b ? nameTip(b, b.getAttribute('aria-label') + (b.dataset.key ? ` (${b.dataset.key})` : '')) : unname()),
    home: (v, how, id_) => { shape = v; if (how === 'note' || how === 'new') return forNotes.icon(); if (how === 'fold') return (inBar(id_) || forNotes.icon_()).getBoundingClientRect(); return snapAt(Math.max(0.5, Math.min(3, v))); },
    report: async (box, t) => { const p = await poster(); p.begin(t); await p.open(box); },
    spot: (what, ...a) => ask('spotClip', id, what, ...a),
    save: (marks, png, hidden, how) => ask('clipDone', id, marks, png, hidden, how),
    closed(now, how, id_) { drawing = null; bar.inert = false; if (how === 'copy' && !now?.ready) say('That could not be copied'); if (now && how === 'note') clipNote(id); else if (now && how === 'fold') clipIn(id_, id); else if (now && how === 'new') return void newIn({ fold: { clip: id } }); else if (now && !['save', 'leave', 'sent'].includes(how)) snap(now, null, shape); giveBack(); },
  }, c, from);
  if (e && await e.open()) { if (drawing) { drawing = e; bar.inert = true; /* Tab stays in the editor */ } return; }
  drawing = null; ask('clipDone', id, null);
  say('That clip could not be opened');
}

/* ---------- notes: a column beside the bar and everything in a window of its own (notes/), loaded when they are first used ---------- */
let notes = null, noting = false; // while they are open; while they are being fetched
const noteBtn = () => [$('[data-t=note]', track), $('[data-run=note]', panel)].find((b) => b?.offsetParent && !b.hidden);
const forNotes = {
  app, ask, ic, esc, chip, hostOf, menu: openCtx, sure: askFirst, faces: {},
  rooms: () => S.rooms, page, tint: () => S.tint, same: (a, b) => !!a.url && !!b.url && same(a, b), pathOf: (f) => window.bar.pathOf(f),
  folders: () => S.folders, foldIcon: (f) => foldIcon(f), plainName: (n) => plainName(n), over: (x, y) => overFold(x, y), visit: (url) => visit(url), make: (o) => openMake(null, o), into: '', again: () => { if (!notes) notesOn(); }, // into: the folder that what is being written goes into
  folderMenu: (id, x, y) => folder_(id) && openCtx(CTX.folder(folder_(id)), x, y), siteMenu: (url, id, x, y) => { const s = folder_(id)?.sites.find((o) => o.url === url); if (s) openCtx(CTX.saved(s, id), x, y); },
  face: (h) => face({ url: `https://${h}/`, name: h, icon: forNotes.faces[h] || '' }).replace(/^<i(?: class="pict")?/, '<i class="fv"'),
  iconOf: (h) => [...pages(), ...S.pins, ...S.rooms.flatMap((r) => r.sites)].find((x) => hostOf(x.url) === h && x.icon)?.icon || '',
  icon_: () => noteBtn() || (puck.offsetParent ? puck : bar), icon: () => forNotes.icon_().getBoundingClientRect(), // what they come out of
  bar: () => ({ R, side: S.dock.e, W: app.clientWidth, H: app.clientHeight }),
  bump: () => noteBtn()?.animate([{ scale: 1 }, { scale: 1.4 }, { scale: 0.9 }, { scale: 1 }], { duration: 500 }),
  trying: () => coach?.kind === 'paste' && !coach.done, // then what is pasted is a text of ours, and theirs stays where it is
  kept: (c) => window.Notes.kept(forNotes, c), close: (back) => { notesOff(back); drawBar(); }, changed: () => drawBar(), done: () => { if (!notes) { ask('notesShut'); giveBack(); } },
};
async function readyNotes() { if (!window.Notes) await Promise.all(['notes/look.js', 'notes/notes.js'].map(load)); forNotes.dir ??= await ask('noteDir'); }
/** The large window of Notes on one folder, and on a card in it. */
async function notesAt(folder, card) { if (notes) notesOff(); shutAll(); forNotes.at = { folder, card }; await notesOn(); }
async function notesOn() {
  if (notes) return forNotes.close(true);
  if (noting || desk || drawing) return;
  shutAll(); noting = true; drawBar(); ask('focusBar');
  await readyNotes();
  const n = await window.Notes.open(forNotes);
  if (!noting) return n.off(); // something else was opened meanwhile
  noting = false; notes = n; drawBar();
}
function notesOff(back) { noting = false; document.getElementById('kept')?.remove(); if (!notes) return; const n = notes; notes = null; aimed_ = ctxOf = null; /* what was right-clicked in it would keep all of it in memory */ n.off(); if (back && S.open && document.hasFocus()) ask('giveBack'); }
/* something was sent to Notes from outside them: it shows a moment beside the icon, where it can be given tags */
async function keepNote(card_, fail) {
  saving++;
  const [c] = await Promise.all([card_.catch(() => null), readyNotes()]);
  setTimeout(() => { saving--; }, 600); // its card shows by then
  if (!c) return say(fail);
  forNotes.bump();
  if (notes) { notesOff(); drawBar(); }
  forNotes.kept(c);
  giveBack(); // the card can have tags, but most go on with the page
}
/* a clip goes to Notes: its picture flies into the icon, and the clip itself stays what it was, waiting to be pasted */
function clipNote(id, from) {
  flyTo(from, forNotes.icon());
  return keepNote(ask('noteClip', id), 'That clip could not be saved');
}
/* and to a folder: into its icon in the bar, or where it stands no icon there, into the one that was pressed */
const inBar = (id) => $$(`[data-folder="${id}"]`, S.mode === 'menu' ? panel : track).find((e) => e.offsetParent);
async function clipIn(folder, id, from, to) {
  flyTo(from, (inBar(folder) || to)?.getBoundingClientRect());
  if (!await ask('folderPut', folder, { clip: id })) say('That clip could not be saved'); else giveBack();
}
function flyTo(from, n) {
  const r = from?.getBoundingClientRect();
  if (r && n && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const i = from.cloneNode();
    i.removeAttribute('id'); i.style.cssText = `position:absolute;z-index:23;pointer-events:none;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;object-fit:cover;border-radius:14px`;
    app.append(i);
    i.animate([{ transform: 'none' }, { transform: `translate(${n.left + n.width / 2 - r.left - r.width / 2}px,${n.top + n.height / 2 - r.top - r.height / 2}px) scale(.08)`, opacity: 0.5 }], { duration: 360, easing: 'cubic-bezier(.5,0,.8,.6)' }).finished.finally(() => i.remove());
  }
}

/* ---------- cards: a site asking for something, or news about a download ---------- */
function card({ id, text, buttons, stay, fields = [], front, site }) {
  const c = document.createElement('div'), p = document.createElement('p'), since = performance.now();
  c.className = 'card'; c.dataset.id = id; p.textContent = text; c.append(p);
  const lines = fields.map((f) => { const n = document.createElement('input'); n.type = f.secret ? 'password' : 'text'; n.value = f.value || ''; n.placeholder = f.label; n.setAttribute('aria-label', f.label); n.dir = 'auto'; n.autocomplete = 'off'; c.append(n); return n; });
  const done = (i) => { if (!c.isConnected) return; c.remove(); ask('answer', id, i, lines.map((n) => n.value)); place(); };
  if (lines.length) c.addEventListener('keydown', c.keys = (e) => { if (e.isComposing || !['Enter', 'Escape'].includes(e.key) || e.target.localName !== 'input') return; e.preventDefault(); e.stopPropagation(); done(e.key === 'Enter' ? 0 : 1); });
  if (buttons.length) { const row = document.createElement('div'); buttons.forEach((b, i) => { const n = document.createElement('button'); n.textContent = b; if (!i) n.className = 'hot'; n.addEventListener('click', () => { if (!site || performance.now() - since > 600) { done(i); giveBack(); } }); /* a page can have its question appear right under a double click */ row.append(n); }); c.append(row); }
  const back = buttons[0] === 'Undo'; // the way back after a shake keeps its time, whatever other news comes meanwhile
  c.classList.toggle('back', back);
  if (!stay) { for (const o of $$(back ? '.card:not(.stay)' : '.card:not(.stay,.back)', cards)) { o.remove(); ask('answer', +o.dataset.id, -1); } /* or what Undo would bring back is kept for good */ setTimeout(() => done(-1), buttons.length ? 9000 : 3500); } else c.classList.add('stay');
  cards.append(c);
  place();
  if (front && lines[0]) { lines[0].focus(); lines[0].select(); }
}

/* What lies under a card, the settings or the editor, takes every key for itself; those pressed in the card are the card's. */
addEventListener('keydown', (e) => { const c = (desk || drawing) && e.target.closest?.('.card'); if (c) { e.stopImmediatePropagation(); c.keys?.(e); } }, true);

/* ---------- only the bar and what it opens catch the pointer; everywhere else it falls through to the desktop.
   While the settings are on their way it doesn't, or the second half of a double click would land in the page ---------- */
let solid = false, pressed_ = { t: -1e4, x: 0, y: 0 }, near_ = [0, 0]; // near_: where the pointer is; pressed_: the last press. What was under it may have made way, and the second press of a double click would land in the program behind
function probe(x, y) {
  near_ = [x, y]; coach?.moved(x, y);
  if (lifted) return;
  watch(x, y);
  spot_ = [x, y]; lay ||= spot_; if (Math.hypot(x - lay[0], y - lay[1]) > 3) went = true;
  const t = busy || (desk && !desk.on) || (performance.now() - pressed_.t < 400 && Math.hypot(x - pressed_.x, y - pressed_.y) < 6) ? app.firstElementChild : document.elementFromPoint(x, y), on = !!t && t !== app && t !== document.body && t !== document.documentElement;
  if (on === solid) return;
  solid = on;
  window.bar.solid(on);
  if (on) clearTimeout(going); else goHome(document.hasFocus() ? 4000 : 700);
  if (!on && !busy) { unname(); if (lookId && !(spin && !spin.set)) lookOff(160); }
}
/** Search came up under a pointer that lies still, or went away there: a click is for what is seen at that place now. */
const feel = () => { if (spot_ && !busy) probe(...spot_); };
addEventListener('mousemove', (e) => probe(e.clientX, e.clientY), true);
addEventListener('pointerdown', (e) => { busy = true; pressed_ = { t: performance.now(), x: e.clientX, y: e.clientY }; setTimeout(() => probe(...near_), 420); }, true);
addEventListener('click', () => { busy = false; }, true);
addEventListener('click', (e) => { const on = e.composedPath(); if (e.detail && (on.includes(bar) || on.includes(pop)) && !on.includes(puck)) setTimeout(giveBack, 0); }); // with the mouse, when it left nothing open; someone who goes through the bar with Tab stays in it
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { setTimeout(() => { busy = false; if (late) { late = false; drawBar(); } probe(e.clientX, e.clientY); }, 0); }, true);

addEventListener('keydown', (e) => {
  if (ringOn && e.key === 'Escape') { e.preventDefault(); return closeRing(false); }
  if (drag && e.key === 'Escape') { e.preventDefault(); const f = loose; loose = null; f?.('escape'); spend(); return void (late = true); }
  if (drag || drawing) return;
  const does = (shift) => actionFor({ type: 'keyDown', key: e.key, code: e.code, control: e.ctrlKey, meta: e.metaKey, alt: e.altKey, shift, isAutoRepeat: e.repeat }, S.keys), k = does(e.shiftKey);
  const plain = tool === 'go' && e.shiftKey && chordOf({ key: e.key, code: e.code, control: e.ctrlKey, meta: e.metaKey, alt: e.altKey });
  if (plain && (plain === keyFor('seek', S.keys) || (!k && does(false) === 'seek')) && decked().length) { e.preventDefault(); if (e.repeat) return; turning = true; return turn(-1); } // with Shift it goes back, once for each press
  if (k) { e.preventDefault(); return act(k); }
  if (e.composedPath()[0].matches?.('input,textarea') || e.metaKey || e.ctrlKey || e.altKey) return; // also the line for a tag, which stands in a tree of its own
  if (tool === 'go') { if (e.key === 'Backspace' || (e.key.length === 1 && e.key !== ' ')) $('#goin')?.focus({ preventScroll: true }); return; } // after a click beside it or the Tab key, letters still go to the search box
  const n = /^[1-9]$/.test(e.key) ? e.key : !e.shiftKey && /^Digit([1-9])$/.exec(e.code)?.[1]; // Arabic keyboards may type ١ or ظ on these keys
  if (e.key === '/' || (e.code === 'Slash' && /[^\0-\x7f]/.test(e.key))) { e.preventDefault(); seek(); } else if (n && S.tools[n - 1]) { e.preventDefault(); use(S.tools[n - 1]); }
});
/* the keys that went through the open pages were let go: the chosen one opens */
function landed() { letAt = performance.now(); if (!turning) return; turning = false; $('.deck .sel', panel)?.click(); }
addEventListener('keyup', (e) => { if (tool !== 'go' || !/^(Control|Alt|Meta)$/.test(e.key)) return; if (turning) e.preventDefault(); landed(); });

/* ---------- the open pages in the strip above the window: their preview, their menu, and one that is pulled out ---------- */
let lifted = null, sought = -1e4; // sought: when a press outside put the search away
function fromStrip(what, id, x, y, more) {
  const p = pages().find((o) => o.id === id), at = { clientX: x, clientY: y };
  if (what === 'leave') return lookOff(more ? 0 : 220);
  if (what === 'hover') return p && !coach && !room && !tool && !sel && !ctxOn() && !ringOn && lookAt(id, { left: x, top: y }, true, more);
  if (what === 'hold') return p && openPage(p, x, y, more);
  if (what === 'over' || what === 'pick' || what === 'unhold') { if (!heldId) return; if (what !== 'unhold') aim(x, y); if (what !== 'over') closeRing(what === 'pick'); return; }
  if (what === 'menu') { if (shutOnly) { shutOnly = false; return; } return p && openCtx(CTX.open(id, more), x, y); }
  if (what === 'lift' && p) { lifted?.end(); if (mini) { mini = false; home = true; } drawBar(); const it = lifted = take({ id, x: asSite(p), p }, -99, -99, true); freshThumb(id).then(() => { const t = $('.th', carry); if (lifted === it && t) t.outerHTML = thumb(p); }); }
  if (!lifted) return;
  if (what === 'land') return lifted.end();
  lifted.mv(at, more);
  if (what === 'drop') lifted.up();
}


/* ---------- news from the main process ---------- */
const NEWS = {
  state: (s) => { S = s; if (picking && !page()) picking = false; if (!page() && /^(find|zoom)$/.test(tool)) tool = null; if (sel && !(S.open && room_().panes.includes(selOn)) && !S.floats?.includes(selOn)) closeCtx(); desk?.news(); spinNews(); if (tool === 'room' && ed?.id) { const r = S.rooms.find((o) => o.id === ed.id); if (!r) { tool = null; ed = null; } else ed.sites = r.sites; } drawBar(); if (room === 'folder' || shelf) foldSoon(); relook(); if (heldId && (S.full || !pages().some((p) => p.id === heldId))) closeRing(false); },
  'icon-raw': drawIcon,
  icon: (key, icon) => { icons[key] = icon; if (S) drawBar(); },
  pointer: (x, y) => { if (linkDrag) linkOver(x, y); else probe(x, y); },
  'link-drag': (d) => { shutAll(); if (mini) { mini = false; home = true; } drawBar(); linkDrag = d; },
  'link-drop': linkEnd, 'link-off': linkOff,
  tab: fromStrip,
  flick: (what, more) => { if (what === 'on') openFlick(more); else if (what === 'way') flickTo(more); else flickEnd(more); },
  key: act,
  /* Windows takes these keys before anything here sees them, so what else they mean is said here: new keys in the settings, saving a drawing */
  search: (outside) => { const c = keyFor('seek', S.keys); if (desk) desk.took?.(c); else if (drawing) { if (c === 'Ctrl S') drawing.close?.('save'); } else if (!mover && !drag) seek('', outside); },
  say: (t) => say(t, 2400),
  loads: (l) => { S.loads = l; drawLoads(); },
  downs: drawDowns,
  'card-gone': (id) => { $(`.card[data-id="${id}"]`, cards)?.remove(); place(); },
  scroll: (id, v) => { if (S.live[id]) S.live[id].scroll = v; if (id === page()?.id) puck.style.setProperty('--pr', v); if (sel) dismiss(); },
  select: (d) => { if (tool === 'clip' || picking) return; hush(); if (tool || room || notes || float) { shutAll(); drawBar(); } wordsMenu(d, d.x + d.w / 2, d.y, d.y + d.h); },
  menu: (d) => { dismiss(); if (shutOnly) { shutOnly = false; return giveBack(); } if (!d.field && !d.link && d.text) return wordsMenu(d, d.x, d.y); openCtx(d.strip ? CTX.field(d, (what) => ask('editStrip', what)) : CTX[d.field ? 'field' : d.link ? 'link' : d.phone ? 'phone' : 'page'](d), d.x, d.y); },
  found: ({ n, i }) => { const c = $('#fcount'); if (c) c.textContent = n ? `${i} of ${n}` : 'Not on this page'; },
  /* the plus behind the open pages. Pressed while search is open it closes it: the press has done that already */
  plus: () => { const was = performance.now() - sought < 1500; sought = -1e4; if (was) return ask('leave'); if (!desk && !drawing && !mover && !drag) seek(); },
  'page-down': (right) => { if (tool === 'go') sought = performance.now(); linkOff(); shutOnly = right && ((ctxOn() && !ctx.classList.contains('by')) || performance.now() - blurred < 400); closeCtx(); if (tool !== 'clip' && !picking) dismiss(); if (!solid) goHome(300); },
  'page-left': (id) => { if (linkDrag?.id === id) linkOff(); thumbs.delete(id); if (id === last()?.id) palettePage = 0; if (sel) dismiss(); },
  'page-gone': (id) => { if (linkDrag?.id === id) linkOff(); thumbs.delete(id); if (lookId === id) lookOff(); },
  blur: () => { if (tool === 'go') sought = performance.now(); busy = false; keyed = ''; if (notes?.all) { notesOff(); late = true; } drawing?.close?.(); if (late) { late = false; drawBar(); } if (!solid) goHome(300); if (ctxOn() && !ctx.classList.contains('by')) blurred = performance.now(); closeCtx(); if (ringOn) closeRing(false); if ((room === 'folder' || room === 'make') && performance.now() - came < 250) ask('focusBar'); else if (tool === 'go' || (room && (room === 'folder' || room === 'make' ? !within(pop.getBoundingClientRect(), ...near_, 0) : adding || !been))) dismiss(); }, // the rooms window under the pointer stays: closing a page in it hands the keyboard to the next one
  resting: () => ask('resting', stance()),
  'note-seen': (l) => notes?.seen(l),
  'update-at': (at) => desk?.coming?.(at),
  here: () => { mini = false; drawBar(); say('Here it is'); },
  card,
  'clip-gone': (id, pasted) => {
    for (const k of clipThumbs.keys()) if (k.startsWith(id)) clipThumbs.delete(k);
    if (snapped?.id !== id) return;
    if (!pasted) return unsnap();
    snapped.b.classList.add('gone'); $('em', snapped.b).textContent = 'Pasted'; snapped.rest(900);
  },
};
/* While nothing is open and nobody uses it, the bar may get a new process (main/anew.js). This is where it is and how it stands, which the new one takes over.
   The settings may be open, as long as nobody touches them. They darken the whole screen, so then it is all of it. */
function stance() {
  const at = desk?.rests?.();
  if ((desk ? !at : solid) || busy || late || room || tool || notes || noting || coach || sel || picking || drag || linkDrag || lifted || mover || drawing || snapped || ringOn || spin || ctxOn() || posting?.draft || S.full || !S.hinted || cards.childElementCount || tip.classList.contains('on') || $('#tell:is(.says,.busy)') || document.getAnimations().some((a) => a.playState === 'running' && !(at && a.effect.target.closest?.('#st')))) return null; // the numbers on the Memory page move every 2 seconds
  if (at) return { mini, home, met: tell?.met, desk: at, solid, x: 0, y: 0, w: innerWidth, h: innerHeight };
  const l = [bar, ...$$('i', dots), ...$$('#tell.on')].map((e) => e.getBoundingClientRect()).filter((r) => r.width), m = 44, x = Math.min(...l.map((r) => r.left)) - m, y = Math.min(...l.map((r) => r.top)) - m; // m: its shadow
  return { mini, home, met: tell?.met, x, y, w: Math.max(...l.map((r) => r.right)) + m - x, h: Math.max(...l.map((r) => r.bottom)) + m - y };
}
window.bar.on((name, ...a) => { if (S || name === 'state') NEWS[name]?.(...a); });

/** Tells that the bar is on screen again, once its pictures are there and two frames were drawn. */
async function shown() {
  while (S.tell && !tell?.b) await new Promise((r) => setTimeout(r, 20));
  await Promise.all([...[...document.images].map((i) => i.decode()), ...document.getAnimations().map((a) => a.finished)].map((p) => p.catch(() => {})));
  document.body.style.opacity = '';
  requestAnimationFrame(() => requestAnimationFrame(() => ask('drawn')));
}

ask('ready').then((s) => {
  icons = s.icons; S = s;
  if (s.as) { ({ mini, home } = born = s.as); solid = !!s.as.solid; document.body.style.opacity = 0; setTimeout(() => { document.body.style.opacity = ''; }, 2000); } // under its picture until all is there, and never for long
  drawBar();
  (async () => { for (const [k, i] of Object.entries(icons)) if (!i.kind) await drawIcon(k, [i.png]); })(); // kept from before icons were cut out
  const go = () => { place(); setTimeout(() => bar.classList.remove('still'), 60); if (s.as?.desk) openSettings(s.as.desk).then(shown); else if (s.as) shown(); };
  document.fonts.ready.then(go);
  new ResizeObserver(place).observe(inn);
  addEventListener('resize', () => { closeCtx(); held = null; drawBar(); if (mover && !mover.busy) mover.draw(); });
  if (!s.as && S.opens) ask('introduce').then((here) => { if (here) introduce(700); });
  if (s.as) { if (home) goHome(4000); } else if (!S.hinted) setTimeout(async () => { if (s.welcome && moveIn(await others(), true)) return; if (!S.hinted && !S.opens) hint(); }, 700);
});
}
