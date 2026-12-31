'use strict';
/* Runs beside every website. It tells the browser what was selected, how far the page is scrolled
   and which icons the site names. Nothing is handed to the site itself. */
const { ipcRenderer, webFrame } = require('electron');

const eased = ease();
if (self === top) { start(); look(); } // frames inside a page have nothing to tell
films();
flick();
called();

/* The right button held still, or moved away while it is down: the browser opens its four buttons there (src/main/flick.js). A site that uses that button
   itself keeps it: where it draws on a canvas, as maps and games do, where it takes the press or the pointer for itself, and where it has a menu of its own.
   That last one is only sure once the button is up, so nothing is done before. */
function flick() {
  const HOLD = 260, FAR = 24, own = new WeakSet(), say = (what, more) => ipcRenderer.send('page:flick', what, more);
  let on = null;
  const off = () => { if (!on) return; clearTimeout(on.t); clearTimeout(on.last); if (on.shown) say('off'); on = null; };
  const area = (el) => { const r = el.getBoundingClientRect(); return r.width * r.height; };
  const show = () => {
    if (!on || on.shown || on.up) return;
    clearTimeout(on.t);
    const { x, y, sx, sy, path, by } = on, box = path[0];
    if (document.pointerLockElement || document.getElementById('hummingbird-reader') || box?.isContentEditable || /^(input|textarea|select|embed|object|iframe)$/.test(box?.localName) || String(getSelection() || '').trim()) return void (on = null); // words that are marked, and boxes, have a menu of their own kind
    if (document.elementsFromPoint(x, y).some((el) => el.localName === 'canvas' && area(el) > 40000)) return void (on = null);
    if (path.some((el) => el.hasPointerCapture?.(by))) return void (on = null);
    const a = path.find((n) => /^(a|area)$/i.test(n.localName) && n.href), img = box?.localName === 'img' ? box.currentSrc || box.src : '';
    on.shown = true;
    say('on', { x, y, sx, sy, main: self === top, url: a ? String(a.href.baseVal ?? a.href) : '', name: (a?.textContent || '').trim().slice(0, 60), image: img.length < 8e6 ? img : '' });
  };
  const end = () => { if (!on) return; if (on.shown) say('end'); on = null; };
  addEventListener('pointerdown', (e) => {
    off();
    if (!e.isTrusted || e.pointerType !== 'mouse' || e.button !== 2 || e.buttons !== 2) return;
    const path = e.composedPath(), me = on = { x: e.clientX, y: e.clientY, sx: e.screenX, sy: e.screenY, by: e.pointerId, path, way: -1 };
    if (own.has(path[0])) return void (on = null);
    me.t = setTimeout(show, HOLD);
    setTimeout(() => { if (e.defaultPrevented && on === me) off(); });
  }, true);
  addEventListener('mousedown', (e) => { const me = on; if (me && e.isTrusted) setTimeout(() => { if (on === me && (e.button !== 2 || e.defaultPrevented)) off(); }); }, true);
  addEventListener('gotpointercapture', off, true);
  const moved = (e) => {
    if (!on || !e.isTrusted || on.up) return;
    if (!(e.buttons & 2)) { // let go
      if (!on.shown) return off();
      on.up = true; if (on.asked) return end();
      on.last = setTimeout(end, 90); return; // Windows asks for the menu now, and the site can answer that it has one
    }
    if (e.buttons !== 2) return off();
    const dx = e.screenX - on.sx, dy = e.screenY - on.sy, far = Math.hypot(dx, dy);
    if (!on.shown) { if (far < FAR) return; show(); if (!on) return; }
    const way = far < FAR ? -1 : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
    if (way !== on.way) say('way', on.way = way);
  };
  for (const k of ['pointermove', 'pointerup']) addEventListener(k, moved, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && on?.shown) off(); }, true);
  for (const k of ['pointercancel', 'pagehide']) addEventListener(k, off, true);
  addEventListener('blur', (e) => { if (e.target === self && !on?.up) off(); });
  addEventListener('contextmenu', (e) => {
    if (!e.isTrusted) return;
    const me = on, el = e.composedPath()[0]; if (me) me.asked = true;
    setTimeout(() => { if (e.defaultPrevented) { own.add(el); if (me && on === me) off(); } else if (me && on === me && me.up) { clearTimeout(me.last); end(); } });
  }, true);
}

/* A picture is being downloaded, and its file has only a number for a name (src/main/called.js). What does the page say about it? Everything that could be its name is
   told, the best first: its own words, those of what it stands in, and the page's own title when it is what the page is about. */
function called() {
  let last = null;
  addEventListener('pointerdown', (e) => { if (e.isTrusted) last = { el: new WeakRef(e.composedPath()[0]), t: Date.now() }; }, true);
  const area = (i) => { const r = i.getBoundingClientRect(); return r.width * r.height; }, srcs = (i) => [i.currentSrc, i.src, ...(i.srcset || '').split(/,\s+/).map((x) => x.trim().split(/\s/)[0]), i.dataset.src, i.closest('a')?.href].filter(Boolean);
  const full = (u) => { try { return new URL(u, document.baseURI).href; } catch { return ''; } }, up = (e) => e.parentElement || e.getRootNode().host;
  /** The picture with this address, or with this name in another size; else the largest one near what was pressed last. */
  const find = (url, name, pressed) => {
    const all = [...document.images].sort((a, b) => area(b) - area(a)), base = name.length > 7 ? name : /([^/?#]{8,})\.\w{3,4}(?:[?#]|$)/.exec(url.slice(0, 4000))?.[1];
    const same = all.find((i) => srcs(i).some((u) => u === url || full(u) === url)) || (base && all.find((i) => srcs(i).some((u) => u.length < 4000 && u.includes(base))));
    if (same || !pressed || !last || Date.now() - last.t > 15000) return same;
    for (let e = last.el.deref(); e; e = up(e)) {
      const l = (e.localName === 'img' ? [e] : [...e.querySelectorAll('img')]).map((i) => [i, area(i)]).filter((x) => x[1] > 14000).sort((a, b) => b[1] - a[1]);
      if (l.length) return (l.length < 2 || l[0][1] > l[1][1] * 1.8) && (e.localName !== 'body' || l[0][1] > innerWidth * innerHeight * 0.2) ? l[0][0] : null; // a menu can lie outside of everything: then only the one large picture is meant
    }
  };
  ipcRenderer.on('page:called', (e, n, url, name, pressed) => {
    let out = [];
    try {
      const i = find(url, name, pressed), text = (x) => (x?.innerText || x?.textContent || '').trim().slice(0, 300), a = i?.closest('a,button,[role=button]'), by = (i?.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((x) => text(document.getElementById(x))).join(' ');
      if (i) {
        out = [i.alt, i.getAttribute('aria-label'), by, i.title, text(i.closest('figure')?.querySelector('figcaption')), a?.getAttribute('aria-label'), a?.title, text(a)];
        const card = i.closest('article,li,figure,[role=listitem],[role=article]'); if (card && card.querySelectorAll('img').length < 4) out.push(text(card.querySelector('h1,h2,h3,h4,[role=heading]')));
        if (self === top && !/^image\//.test(document.contentType) && area(i) > innerWidth * innerHeight * 0.12 && ![...document.images].some((o) => o !== i && area(o) > area(i) * 0.6)) { const h = document.querySelectorAll('h1'); out.push(h.length === 1 ? text(h[0]) : ''); }
      }
    } catch {}
    ipcRenderer.send('page:called', n, out.map((x) => String(x || '').slice(0, 2000)).filter(Boolean));
  });
}

/* At night the engine darkens whatever is light and leaves drawings alone. Over a film that turned the lines for the sound and the
   time black beside their white icons, so what lies on a film keeps its own colours: the player is said to be dark already. */
function films() {
  const players = new WeakMap(), area = (r) => r.width * r.height;
  let told = false;
  const ground = (el) => (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]).map(Number), dark = (el) => { const [r, g, b, a = 1] = ground(el); return a > 0.9 && Math.max(r, g, b) < 60; }, clear = (el) => ground(el)[3] < 0.1;
  const find = ({ target: film }) => {
    if (film.localName !== 'video') return;
    const f = film.getBoundingClientRect();
    if (f.width < 60 || f.height < 60) return;
    /* the player is the farthest element that is no larger than the film, or stands around it as its black edges; anything larger can have words beside the film */
    let player = null, only = true;
    /* On a wide screen the film stands in the middle, and what is around it can be see-through, as with YouTube, which lets the film's light shine there. That is
       the player still, as long as it is larger to one side only and all else in it lies over it and not beside it. */
    const lies = (e) => { const r = e.getBoundingClientRect(); return !r.width || !r.height || e.contains(film) || /^(absolute|fixed)$/.test(getComputedStyle(e).position); };
    for (let el = film.parentElement, n = 0; el && el !== document.body && n < 9; el = el.parentElement, n++) {
      const r = el.getBoundingClientRect();
      only = only && (clear(el) || dark(el)) && [...el.childNodes].every((e) => (e.nodeType === 1 ? lies(e) : e.nodeType !== 3 || !e.data.trim()));
      if ((only && area(r) <= area(f) * 4 && (r.width <= f.width * 1.05 || r.height <= f.height * 1.05)) || (r.width <= f.width * 1.05 && r.height <= f.height * 1.05) || (area(r) <= area(f) * 4 && dark(el))) player = el;
    }
    const was = players.get(film);
    if (was === player) return;
    was?.removeAttribute('data-film-player');
    if (!player) return void players.delete(film);
    if (!told) { told = true; webFrame.insertCSS('@media(prefers-color-scheme:dark){[data-film-player]{color-scheme:dark!important}}', { cssOrigin: 'user' }); }
    players.set(film, player); player.setAttribute('data-film-player', '');
  };
  for (const e of ['loadedmetadata', 'playing', 'resize']) addEventListener(e, find, true);
}

/* At night the engine turns light grounds dark and dark words light, each by itself, and can't be told how. Between the two it goes wrong: a yellow or grey button is
   not light enough for it, so it stays and its black words turn white on it; what is black and no word stays black on black, such as the three lines of a menu; the
   white lines of a dark strip turn black. Other tools that darken look at what lies on what. So does this: it marks what the engine gets wrong, and only at night.
     keep   this part stays as the site made it (the engine leaves alone what says "only light"): buttons in a strong colour, words on a photo, white lines on a dark strip
     on     inside such a part, a white card is darkened after all
     g…     a ground gets this colour instead */
function ease() {
  const night = matchMedia('(prefers-color-scheme:dark)'), rules = new Set(), queue = new Set(), roots = new WeakSet(), MARKS = ['data-night', 'data-night-before', 'data-night-after'];
  const ON = 190, WORDS = 150, LIGHT = 205; // what the engine takes for a light ground (LIGHT) and for dark words (WORDS); a ground is one to look at from 105 on
  let off = false, busy = 0, seen = null, near = null, count = 0, late = 0;
  const say = (l) => webFrame.insertCSS(`@media screen and (prefers-color-scheme:dark){${l}}`, { cssOrigin: 'user' });
  const rule = (name, css) => { if (!rules.has(name)) { if (rules.size > 400) return null; /* a page that never stops changing colours */ rules.add(name); say(MARKS.map((m, i) => `[${m}="${name}"]${['', '::before', '::after'][i]}{${css}}`).join('')); } return name; };
  const nums = (c) => { const m = c.match(/^rgba?\(([^)]+)\)$/); if (!m) return other(c); const [r, g, b, a = 1] = m[1].match(/[\d.]+/g).map(Number); return [r, g, b, a]; };
  let pot = null; const odd = new Map();
  /** A colour written another way, such as oklch(), is painted to see it. */
  const other = (c) => { if (odd.has(c)) return odd.get(c); pot = pot || new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }); pot.clearRect(0, 0, 1, 1); pot.fillStyle = '#000'; pot.fillStyle = c; pot.fillRect(0, 0, 1, 1); const [r, g, b, a] = pot.getImageData(0, 0, 1, 1).data, v = [r, g, b, a / 255]; if (odd.size > 500) odd.clear(); odd.set(c, v); return v; };
  const luma = ([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114;
  const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n; if (!d) return [0, 0, l]; return [60 * (x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4), d / (1 - Math.abs(2 * l - 1)), l]; };
  const put = (h, s, l, a = 1) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%${a < 1 ? ` / ${Math.round(a * 100) / 100}` : ''})`;
  /** The same colour as a dark ground, and as something light lying on a dark one. */
  const deep = (c) => { const [h, s, l] = hsl(c); return put(h, s * 0.6, 0.15 + (1 - l) * 0.26, c[3]); }, pale = (c) => { const [h, s, l] = hsl(c); return put(h, s * 0.8, Math.max(0.62, 0.95 - l * 0.6), c[3]); };
  const strong = (c) => { const [, s, l] = hsl(c); return s > 0.55 && l > 0.3 && l <= 0.7 && luma(c) < 235; };
  const colour = (css, how) => { const [r, g, b, a] = css.map((v) => Math.round(v * 100) / 100), n = `g${how}${r}-${g}-${b}-${a}`; return [n, (x) => rule(n, x)]; };
  const paints = (s) => { const c = nums(s.backgroundColor); return c[3] >= 0.5 ? c : null; }, photo = (s) => /url\(/.test(s.backgroundImage), stops = (s) => (s.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(nums);

  /** What lies under an element at night: 'dark', 'lit' (as by day), or 'turned' (light by day, made dark by the engine). */
  const under = (el) => {
    for (let e = el.parentElement || el.getRootNode().host; e; e = e.parentElement || e.getRootNode().host) {
      const m = e.getAttribute('data-night'); if (m === 'keep') return 'lit'; if (m && m !== 'on') return 'turned';
      const s = getComputedStyle(e), c = paints(s); if (s.backgroundImage !== 'none') { const l = stops(s); return photo(s) || !l.length ? (c && luma(c) > LIGHT && !/cover/.test(s.backgroundSize) ? 'turned' : 'lit') : l.every((x) => luma(x) > ON) ? 'turned' : 'lit'; }
      if (c) return luma(c) > LIGHT ? 'turned' : 'dark';
    }
    return 'turned';
  };
  /** The words that lie right on this ground: are there dark ones, and any at all? A drawing counts as dark. */
  const words = (el) => {
    let any = false, n = 0; const w = document.createTreeWalker(el, 5);
    while (w.nextNode() && n < 60) {
      const t = w.currentNode; n++;
      if (t.nodeType === 1) { if (/^(svg|img)$/i.test(t.localName)) { const c = nums(getComputedStyle(t).color); any = true; if (t.localName === 'img' || luma(c) < WORDS) return { any, dark: true }; } continue; }
      if (!t.data.trim() || /^(style|script|noscript|option|template)$/.test(t.parentElement.localName)) continue;
      let e = t.parentElement, own = false; for (let q = e; q && q !== el; q = q.parentElement) if (paints(getComputedStyle(q))) { own = true; break; }
      if (own) continue; any = true; if (luma(nums(getComputedStyle(e).color)) < WORDS) return { any, dark: true };
    }
    if (/^(input|textarea|select)$/.test(el.localName)) return { any: true, dark: luma(nums(getComputedStyle(el).color)) < WORDS };
    return { any, dark: false };
  };
  /** Something painted that says nothing in words: a line, a dot, a knob, a drawing cut out of a colour. */
  const mark = (s, w, h, inner, back) => {
    const c = nums(s.backgroundColor), y = luma(c), cut = (s.maskImage || 'none') !== 'none'; if (c[3] < 0.3 || (!cut && (Math.min(w, h) > 30 || Math.max(w, h) > 420)) || h > 160 || w > 700 || (inner && !cut)) return null;
    if (back !== 'turned') return y > LIGHT || cut ? keep() : null;
    if (y < 105) { const [n, set] = colour(c, 'p'); set(`background-color:${pale(c)}!important;color-scheme:only light!important`); return n; }
    if (y <= LIGHT && !cut && Math.min(w, h) <= 3 && !strong(c)) { const [n, set] = colour(c, 'd'); set(`background-color:${deep(c)}!important`); return n; }
    return null;
  };
  const keep = () => rule('keep', 'color-scheme:only light!important'), on = () => rule('on', 'color-scheme:light!important');

  /** What this element needs: its own mark and those of what stands before and after it. */
  const judge = (el, s = getComputedStyle(el)) => {
    if (s.display === 'none' || s.display === 'contents') return [];
    if (/dark/.test(s.colorScheme)) return [];
    const c = nums(s.backgroundColor), image = s.backgroundImage !== 'none', kept = /only/.test(s.colorScheme), { offsetWidth: w = 0, offsetHeight: h = 0 } = el, out = [null, null, null];
    if (!w || !h) return []; // not to be seen now; looked at again when it is shown
    const area = w * h, small = h <= 90 && area < 90000, solid = c[3] >= 0.5, y = luma(c);
    if (kept) return el.parentElement?.closest('[data-night]')?.getAttribute('data-night') === 'keep' && solid && y > LIGHT && area > 4000 && el.childNodes.length && !small ? [on()] : [];
    const before = w <= 480 && h <= 100 ? ['::before', '::after'].map((p) => [p, getComputedStyle(el, p)]).filter(([, q]) => q.content !== 'none' && q.content !== 'normal' && q.display !== 'none') : [];
    if (image && photo(s) && !/^(html|body)$/.test(el.localName) && w >= 300 && h >= 100 && !/^linear-gradient\(rgba?\(2[0-5]\d, 2[0-5]\d, 2[0-5]\d/.test(s.backgroundImage) && (/cover|100%/.test(s.backgroundSize) || (s.backgroundRepeat === 'no-repeat' && !(solid && y > LIGHT)))) { if (words(el).dark) out[0] = keep(); }
    else if (image && !photo(s)) {
      const l = stops(s).filter((x) => x[3] > 0.5), ys = l.map(luma);
      if (l.length && ys.some((v) => v > 105 && v <= LIGHT) && (ys.some((v) => v > LIGHT) || words(el).dark)) {
        if (small && l.every((x) => strong(x) || luma(x) > ON) && l.some(strong)) out[0] = keep();
        else { const css = s.backgroundImage.replace(/rgba?\([^)]+\)/g, (x) => { const v = nums(x); return luma(v) > 105 ? deep(v) : x; }), n = `gi${css.replace(/[^\w.%-]+/g, '_')}`; if (n.length < 600) out[0] = rule(n, `background-image:${css}!important`); }
      }
    } else if (solid && !image) {
      const bare = !el.childNodes.length || (!el.firstElementChild && !el.textContent.trim());
      if ((s.maskImage || 'none') !== 'none' || (bare && !/^(input|textarea|select|button)$/.test(el.localName))) out[0] = mark(s, w, h, false, under(el));
      else if ((y > 105 && y <= LIGHT) || (y > LIGHT && y < 235 && strong(c) && small)) {
        if (words(el).dark) { if (small && strong(c)) out[0] = keep(); else if (y <= LIGHT) { const [n, set] = colour(c, 'd'); set(`background-color:${deep(c)}!important`); out[0] = n; } }
      } else if (y < 45 && small && h >= 18 && w < 480 && under(el) === 'turned' && words(el).any) { const [n, set] = colour(c, 'b'), [hue, sat] = hsl(c); set(`background-color:${put(hue, Math.min(sat, 0.5), 0.23, c[3])}!important`); out[0] = n; } // a black button on what is black now
    }
    before.forEach(([p, q]) => { const pw = parseFloat(q.width) || 0, ph = parseFloat(q.height) || 0; if (!pw || !ph || q.backgroundImage !== 'none' || (q.content !== '""' && (q.maskImage || 'none') === 'none')) return; const m = mark(q, pw, ph, false, solid && !bareLine(el, s) ? (out[0] === 'keep' ? 'lit' : y > LIGHT || out[0] ? 'turned' : y > 105 ? 'lit' : 'dark') : under(el)); if (m) out[p === '::before' ? 1 : 2] = m; });
    return out;
  };
  /** A thin line whose two sisters stand before and after it lies on what it lies on, not under them. */
  const bareLine = (el, s) => Math.min(el.offsetWidth, el.offsetHeight) <= 6 && s.backgroundImage === 'none';

  const put_ = (el, l) => MARKS.forEach((m, i) => { const v = l[i]; if (v) { if (el.getAttribute(m) !== v) el.setAttribute(m, v); } else if (el.hasAttribute(m)) el.removeAttribute(m); });
  const once = (el) => {
    const had = MARKS.some((m) => el.hasAttribute(m)); // its own colours again to look at it, and nothing of it may be seen fading
    if (had) { el.setAttribute('data-night-still', ''); put_(el, []); }
    const l = judge(el);
    if (!had && !l.some(Boolean)) return;
    el.setAttribute('data-night-still', ''); put_(el, l); getComputedStyle(el).backgroundColor; el.removeAttribute('data-night-still'); // eslint-disable-line no-unused-expressions
  };

  const active = () => night.matches && !off;
  const work = (idle) => {
    busy = 0; if (!active()) return queue.clear();
    const t = performance.now();
    for (const el of queue) { queue.delete(el); if (el.isConnected) { if (el.shadowRoot && !roots.has(el.shadowRoot)) watch(el.shadowRoot); once(el); } if (performance.now() - t > 7) break; }
    if (queue.size) next(); else if (idle) over();
  };
  const next = () => { if (!busy) busy = requestIdleCallback(work, { timeout: 200 }); };
  const all = (root) => { if (count > 60000) return; if (root.nodeType === 1 && !/^(script|style|link|meta|head|template|br|noscript)$/.test(root.localName)) { queue.add(root); count++; } for (const e of root.querySelectorAll?.('*') || []) if (!SKIP.test(e.localName)) { queue.add(e); count++; } next(); };
  /** Only what can change a colour or show something counts; a page may move things about all the time. */
  const changed = (el, name) => { const t = el.style, now = name === 'style' ? t && [t.display, t.visibility, t.background, t.backgroundColor, t.backgroundImage, t.color].join() : `${el.className?.baseVal ?? el.className}`, k = name === 'style' ? styles : classes, was = k.get(el); if (was === now && /^(class|style)$/.test(name)) return; k.set(el, now); again(el); if (/^(class|hidden|open)$/.test(name) || (was ?? '').split(',')[0] !== now?.split(',')[0]) { let n = 0; for (const e of el.querySelectorAll('*')) { if (n++ > 1500) break; if (!SKIP.test(e.localName)) queue.add(e); } } };
  const styles = new WeakMap(), classes = new WeakMap(), SKIP = /^(script|style|link|meta|head|title|template|br|noscript|option|source|path|g|use|circle|rect)$/;
  const again = (el) => { for (let e = el, n = 0; e?.nodeType === 1 && n < 4; e = e.parentElement, n++) queue.add(e); next(); };
  const watch = (root) => { roots.add(root); seen.observe(root, WATCH); all(root); };
  const WATCH = { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'bgcolor', 'disabled', 'hidden', 'open', 'aria-checked', 'aria-selected', 'aria-expanded'] };

  /** Dark words over a large photo that is an element of its own: they stay dark, as the photo stays light. */
  const laid = new Map(); let soon = 0;
  /** Do the words of this element stand on the photo, and not only touch it? */
  const lies = (e, i) => { const r = document.createRange(); r.selectNodeContents(e); const a = r.getBoundingClientRect(), b = i.getBoundingClientRect(), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 0 && h > 0 && w * h > a.width * a.height * 0.6; };
  /* A wall of photos, as Pinterest has, is set out once the sizes are known: for a moment the words under one photo lie over the next. They kept their black then, on
     black, for good. So whoever was found on a photo is looked at again whenever something has moved. */
  const still = () => {
    for (const [e, i] of laid) if (!e.isConnected || !i.isConnected || !lies(e, i)) { laid.delete(e); put_(e, []); queue.add(e); if (![...laid.values()].includes(i)) { put_(i, []); queue.add(i); } }
    if (queue.size) next();
  };
  const moved = () => { if (soon || !laid.size) return; soon = setTimeout(() => { soon = 0; still(); }, 250); clearTimeout(last); last = setTimeout(still, 1500); /* and once it has glided there */ };
  let last = 0;
  let ranAt = -1e9, later = 0; // it looks at many places of the page, so not more often than every 1.5 s
  const over = () => {
    if (later) return;
    const rest = ranAt + 1500 - performance.now();
    if (rest > 0) return void (later = setTimeout(() => { later = 0; if (active()) over(); }, rest));
    for (const i of [...document.images].slice(0, 200)) {
      const b = i.getBoundingClientRect(); if (b.width < 260 || b.height < 100 || b.bottom < 0 || b.top > innerHeight || !i.complete || !i.naturalWidth) continue;
      for (let n = 0; n < 24; n++) {
        const l = document.elementsFromPoint(b.left + b.width * ((n % 6) + 0.5) / 6, b.top + b.height * (Math.floor(n / 6) + 0.5) / 4), k = l.indexOf(i);
        for (const e of l.slice(0, Math.max(0, k))) { const s = getComputedStyle(e); if (paints(s) || s.backgroundImage !== 'none') break; if (!e.hasAttribute('data-night') && !/only|dark/.test(s.colorScheme) && [...e.childNodes].some((t) => t.nodeType === 3 && t.data.trim()) && luma(nums(s.color)) < WORDS) { if (!lies(e, i)) continue; laid.set(e, i); put_(e, [keep()]); put_(i, [keep()]); } }
      }
    }
    ranAt = performance.now();
  };

  const go = () => {
    if (!active() || !document.documentElement) return;
    const m = [...document.querySelectorAll('meta[name="color-scheme" i]')].at(-1)?.content || ''; if (/dark|only/i.test(m) || /dark|only/.test(getComputedStyle(document.documentElement).colorScheme)) return; // the engine leaves such a page alone
    if (!seen) {
      if (!near) say('[data-night-still],[data-night-still]::before,[data-night-still]::after{transition:none!important}');
      seen = new MutationObserver((l) => { for (const r of l) { if (r.type === 'attributes') changed(r.target, r.attributeName); else { for (const e of r.addedNodes) if (e.nodeType === 1) { all(e); if (/^(style|link)$/.test(e.localName)) { clearTimeout(late); late = setTimeout(go, 500); } } if (r.target.nodeType === 1) queue.add(r.target); } } next(); moved(); });
      seen.observe(document, WATCH);
      if (!near) { for (const w of ['scroll', 'resize', 'load']) addEventListener(w, moved, { capture: true, passive: true }); near = (e) => { if (!active()) return; const el = e.composedPath()[0]; for (const ms of [40, 380]) setTimeout(() => again(el), ms); }; for (const w of ['pointerover', 'pointerout', 'focusin', 'focusout']) addEventListener(w, near, { capture: true, passive: true }); }
    }
    /* a dark frame of another site inside a page, such as a player, stays as it is; for the page itself look() sees to that */
    if (self !== top) { const { documentElement: d, body } = document, g = paints(getComputedStyle(d)) || (body && paints(getComputedStyle(body))); if (g && luma(g) < 70 && body && luma(nums(getComputedStyle(body).color)) > WORDS) return put_(d, [keep()]); if (d.hasAttribute('data-night')) put_(d, []); }
    count = 0; all(document.documentElement);
  };
  const clean = () => { queue.clear(); laid.clear(); for (const e of document.querySelectorAll(MARKS.map((m) => `[${m}]`).join())) for (const m of MARKS) e.removeAttribute(m); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', go); else go();
  addEventListener('load', () => { go(); setTimeout(go, 1500); });
  night.addEventListener('change', () => { if (night.matches) go(); else { seen?.disconnect(); seen = null; clean(); } });
  return { off: (is) => { if (off === is) return; off = is; if (is) clean(); else go(); } };
}

/* A site can be dark by itself, by a setting of its own, without telling the engine. Darkened once more at night it lost its grey buttons, and its
   white ones turned black. So the browser is told when a page stands on something dark and most of what one sees of it is dark too; it is then left as it is. */
function look() {
  let said = false, soon = 0, pot = null;
  /** The colour as red, green, blue and how solid it is. One that is not written that way, such as oklch(), is painted to see it. */
  const rgb = (c) => {
    if (/^rgba?\(/.test(c)) { const [r, g, b, a = 1] = c.match(/[\d.]+/g).map(Number); return [r, g, b, a]; }
    pot = pot || new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }); pot.clearRect(0, 0, 1, 1); pot.fillStyle = c; pot.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pot.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255];
  };
  /** Is this element's own ground dark? null when one sees through it. One that ease() made dark for the night counts by the colour it had, which stands in its mark: taken for
      a dark site the page was given back its own colours, was no dark site then, was darkened once more, and flashed without end. */
  const paper = (el) => { const [r, g, b, a] = /^g[a-z]([\d.]+)-([\d.]+)-([\d.]+)-([\d.]+)$/.exec(el.getAttribute('data-night') || '')?.slice(1).map(Number) || rgb(getComputedStyle(el).backgroundColor); return a > 0.9 ? r * 0.3 + g * 0.59 + b * 0.11 < 70 : null; };
  const isDark = () => {
    const { documentElement: root, body } = document;
    if (!body || body.localName !== 'body') return false;
    const own = paper(root) ?? paper(body), base = own ?? false, high = root.scrollHeight * 0.9, wide = innerWidth * 0.9;
    let all = 0, dark = 0, under = base;
    for (let i = 0; i < 40; i++) {
      const stack = document.elementsFromPoint(innerWidth * (i % 8 + 0.5) / 8, innerHeight * (Math.floor(i / 8) + 0.5) / 5);
      const lies = stack.filter((e) => e !== root && e !== body && paper(e) !== null), film = stack.some((e) => /^(img|video|canvas|iframe|object|embed)$/.test(e.localName));
      if (film && !said) continue; // a picture or a film says nothing about the page
      if (!under) under = lies.some((e) => { const r = e.getBoundingClientRect(); return paper(e) && r.width >= wide && r.height >= high; });
      if (film) continue;
      all++; if (lies.length ? paper(lies[0]) : base) dark++;
    }
    if (said && all < 6) return under || own !== false; // a film that fills the window hides what was seen before
    return under && (all < 6 || dark / all >= (said ? 0.5 : 0.7));
  };
  /* The engine turns small black drawings white at night, but takes those wider than 100 px for photos, and never looks at one that is an element's ground: a site's name
     beside its sign stayed black on black. So wide, flat drawings with black in them, on a ground that the engine darkens, are turned around here; one that has colours too keeps those. */
  const luma = (c) => { const [x, y, z, a] = rgb(c); return a > 0.5 ? x * 0.3 + y * 0.59 + z * 0.11 : null; }, seen_ = new Map(); let styled = false;
  /** What lies under it is light and grey, so the engine makes it dark. */
  const onPaper = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (/only|dark/.test(s.colorScheme) || (e !== el && (s.backgroundImage !== 'none' || s.filter !== 'none'))) return false; const [x, y, z, a] = rgb(s.backgroundColor); if (a > 0.5) return e !== el && Math.min(x, y, z) > 190 && Math.max(x, y, z) - Math.min(x, y, z) < 24; } return true; };
  const blackLines = (svg) => {
    const l = [...svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line,text,use')].filter((e) => !e.closest('defs,clipPath,mask,symbol')); let n = 0, own = 0;
    if (!l.length || l.length > 150 || svg.querySelector('image,foreignObject')) return '';
    for (const e of l) { const s = getComputedStyle(e); for (const k of ['fill', 'stroke']) { if (s[k] === 'none' || (k === 'stroke' && !parseFloat(s.strokeWidth))) continue; if (!/^(rgb|color)/.test(s[k]) || /currentcolor/i.test(String(e.computedStyleMap().get(k)))) return ''; /* those the engine sees to */ const v = luma(s[k]); if (v === null) continue; if (v > 190) return ''; if (v > 70) own++; else n++; } }
    return !n ? '' : own ? 'colours' : 'black';
  };
  /** The same for a picture: some of it black, the rest see-through. One from elsewhere can only be looked at if that place allows it; if not, the browser hands it over. */
  const blackPicture = (src) => {
    const ink = (from, far) => new Promise((done) => {
      const i = new Image(); if (!/^(data|blob):/.test(from)) i.crossOrigin = 'anonymous';
      i.onload = () => { try {
        const c = new OffscreenCanvas(96, 32).getContext('2d', { willReadFrequently: true }); c.drawImage(i, 0, 0, 96, 32); const d = c.getImageData(0, 0, 96, 32).data, kinds = new Map(); let black = 0, light = 0, none = 0, all = 0;
        for (let k = 0; k < d.length; k += 4) { if (d[k + 3] < 30) none++; else if (d[k + 3] > 140) { const v = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; all++; if (v <= 70) black++; else if (v > 190) light++; const n = (d[k] >> 6) * 16 + (d[k + 1] >> 6) * 4 + (d[k + 2] >> 6), q = kinds.get(n) || [0, 0, 0, 0]; kinds.set(n, [q[0] + 1, q[1] + d[k], q[2] + d[k + 1], q[3] + d[k + 2]]); } }
        const large = [...kinds.values()].filter((n) => n[0] > all * 0.03); // a photo cut out has many colours
        done(none < 300 || black < 60 ? '' : black === all ? (large.some(([n, ...c]) => (Math.max(...c) - Math.min(...c)) / n > 40) ? '100-100' : 'black') : black > all * 0.25 && light < all * 0.05 && large.length <= 5 ? turned(large.map(([n, ...c]) => c.map((v) => v / n / 255))) : '');
      } catch { done(''); } };
      i.onerror = () => (far && /^https?:/.test(from) ? ipcRenderer.invoke('page:picture', from).then((u) => (u ? ink(u).then(done) : done('')), () => done('')) : done('')); i.src = from;
    });
    if (!seen_.has(src)) seen_.set(src, ink(src, true));
    return seen_.get(src);
  };
  /** Turned around with its colours kept: how much darker and how much harder it has to be made for them to come out nearest to what they were. A red would be pink otherwise. */
  const turned = (colours) => {
    let best = '', least = Infinity;
    for (let b = 50; b <= 100; b += 10) for (let k = 100; k <= 300; k += 25) {
      if (((b / 100 - 0.5) * k) / 100 + 0.5 < 0.78) continue; // black has to come out light
      let off = 0;
      for (const c of colours) {
        const x = c.map((v) => (1 - v) * b / 100), l = x[0] * 0.213 + x[1] * 0.715 + x[2] * 0.072, o = x.map((v) => Math.min(1, Math.max(0, (Math.min(1, Math.max(0, 2 * l - v)) - 0.5) * k / 100 + 0.5)));
        const dim = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; if (dim < 0.28) continue; const up = Math.max(0, 0.42 - dim), want = c.map((v) => Math.min(1, v + up)); // those too dark to be seen may be lighter
        off += o.reduce((a, v, i) => a + (v - want[i]) ** 2, 0) + (o[0] * 0.3 + o[1] * 0.59 + o[2] * 0.11 < 0.25 ? 1 : 0);
      }
      if (off < least) { least = off; best = `${b}-${k}`; }
    }
    return best;
  };
  const looks = new Set();
  const drawings = async () => {
    if (said || !matchMedia('(prefers-color-scheme:dark)').matches) { for (const e of document.querySelectorAll('[data-black-drawing]')) e.removeAttribute('data-black-drawing'); return; }
    const l = [...document.querySelectorAll('svg,img')].slice(0, 600); for (const e of [...document.querySelectorAll('header *,nav *,[class*=logo i],[class*=brand i],[id*=logo i],a,i,span')].slice(0, 1500)) if (!l.includes(e) && e.offsetWidth > 100 && !e.textContent.trim() && !e.firstElementChild && /^url\([^)]+\)$/.test(getComputedStyle(e).backgroundImage)) l.push(e);
    for (const e of l) {
      const b = e.getBoundingClientRect(), svg = e.localName === 'svg', img = e.localName === 'img';
      if (b.width <= 100 || b.width > 640 || b.height < 8 || b.height > 130 || b.bottom < 0 || b.top > innerHeight * 2 || e.hasAttribute('data-black-drawing') || (img && !e.complete) || e.parentElement?.closest('svg') || !onPaper(e)) continue;
      const kind = svg ? blackLines(e) : await blackPicture(img ? e.currentSrc || e.src : getComputedStyle(e).backgroundImage.slice(4, -1).replace(/^"|"$/g, '').replace(/\\(.)/g, '$1')); if (!kind || said) continue;
      if (!styled) { styled = true; webFrame.insertCSS('@media screen and (prefers-color-scheme:dark){[data-black-drawing]{filter:invert(1)!important;color-scheme:only light!important}[data-black-drawing=parts]{filter:none!important}[data-black-drawing=parts] [data-black-fill]{fill:#ececec!important}[data-black-drawing=parts] [data-black-stroke]{stroke:#ececec!important}}', { cssOrigin: 'user' }); }
      if (svg && kind === 'colours') { for (const x of e.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line,text,use')) { const q = getComputedStyle(x), v = q.fill === 'none' ? null : luma(q.fill), z = q.stroke === 'none' ? null : luma(q.stroke); if (v !== null && v <= 70) x.setAttribute('data-black-fill', ''); if (z !== null && z <= 70) x.setAttribute('data-black-stroke', ''); } e.setAttribute('data-black-drawing', 'parts'); continue; }
      if (kind !== 'black' && !looks.has(kind)) { looks.add(kind); const [b, k] = kind.split('-'); webFrame.insertCSS(`@media screen and (prefers-color-scheme:dark){[data-black-drawing="${kind}"]{filter:invert(1) brightness(${b}%) hue-rotate(180deg) contrast(${k}%)!important}}`, { cssOrigin: 'user' }); }
      e.setAttribute('data-black-drawing', kind);
    }
  };
  /* Whatever the reason, a page must never flash: one that changes its mind for the fourth time without a click stays as the site made it. */
  let turns = 0;
  const tell = () => { const now = isDark(); if (now !== said && (turns < 4 || !said)) { turns++; said = now; ipcRenderer.send('page:dark', now); eased.off(now); } drawings().catch(() => {}); };
  const again = (ms) => { clearTimeout(soon); soon = setTimeout(tell, ms); };
  addEventListener('DOMContentLoaded', () => {
    tell(); for (const ms of [300, 1000, 2500, 6000]) setTimeout(tell, ms); // many sites draw themselves only then
    const seen = new MutationObserver(() => again(100)); for (const el of [document.documentElement, document.body]) if (el) seen.observe(el, { attributes: true });
  });
  addEventListener('load', tell);
  addEventListener('pageshow', (e) => { if (e.persisted) { ipcRenderer.send('page:dark', said); tell(); } }); // back to a page that was kept
  addEventListener('click', (e) => { if (e.isTrusted) turns = 0; again(600); }, true); // perhaps on the site's own switch
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { turns = 0; again(50); setTimeout(tell, 800); });
}

function start() {
  /* Sites like YouTube forbid scripts to write HTML. The browser's own questions (world 1207) would have to obey that too, unless they have rules of their own. */
  webFrame.setIsolatedWorldInfo(1207, { name: 'Hummingbird', securityOrigin: location.origin, csp: "script-src 'self'" });

  const typing = (el) => !!el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.localName));

  /* the reading view (tools.js) shows its words out of reach of the page's scripts, and of these; so there the menu goes by the pointer */
  const reader = () => document.getElementById('hummingbird-reader');
  let down = 0;
  addEventListener('mousedown', (e) => { down = e.clientY; }, true);

  const marked = (e) => setTimeout(() => {
    const g = getSelection(), text = g ? g.toString().trim() : '';
    if (!text || !g.rangeCount || typing(document.activeElement)) return;
    const r = reader() ? new DOMRect(e.clientX - 1, Math.min(down, e.clientY) - 14, 2, Math.abs(e.clientY - down) + 28) : g.getRangeAt(0).getBoundingClientRect();
    if (r.width) ipcRenderer.send('page:select', { text: text.slice(0, 5000), x: r.x, y: r.y, w: r.width, h: r.height });
  }, 10);
  addEventListener('mouseup', (e) => { if (e.isTrusted && !e.button) marked(e); }, true);

  /* a link dragged out of the page can be let go on the bar or at one side of the window, a picture on Notes */
  addEventListener('dragstart', (e) => {
    if (!e.isTrusted) return;
    const l = e.composedPath(), a = l.find((n) => n.localName === 'a' && n.href), i = l.find((n) => n.localName === 'img') || (a?.querySelectorAll('img').length === 1 && a.querySelector('img')), image = i ? i.currentSrc || i.src : '';
    if (a || image) setTimeout(() => { if (!e.defaultPrevented) ipcRenderer.send('page:drag', { url: a ? a.href : '', name: ((a || i).textContent || i?.alt || '').trim().slice(0, 60), image: image.length < 8e6 ? image : '' }); }); // some pages do their own dragging
    /* a page that takes away what is being dragged never hears that the drag has ended; the pointer moving freely again tells it */
    const free = (m) => { if (m.buttons & 1) return; quit(); ipcRenderer.send('page:drop', 'lost'); }, quit = () => { removeEventListener('mousemove', free, true); removeEventListener('dragend', quit, true); };
    addEventListener('mousemove', free, true); addEventListener('dragend', quit, true);
  }, true);
  addEventListener('dragend', (e) => {
    if (!e.isTrusted) return;
    const none = e.dataTransfer.dropEffect === 'none';
    ipcRenderer.send('page:drop', !none);
    if (none && e.target.nodeType === 3) marked(e); // text that is still selected was gone over once more: the page takes that for a drag, and the menu belongs there again
  }, true);

  let waiting = false;
  addEventListener('scroll', (e) => {
    if (waiting || ![window, document, reader()].includes(e.target)) return;
    waiting = true;
    setTimeout(() => {
      waiting = false;
      const d = reader(), most = d ? d.scrollHeight - d.clientHeight : document.documentElement.scrollHeight - innerHeight;
      ipcRenderer.send('page:scroll', most > 0 ? Math.min(100, Math.round((d ? d.scrollTop : scrollY) / most * 100)) : 0);
    }, 120);
  }, { passive: true, capture: true });

  addEventListener('DOMContentLoaded', () => {
    if (!/^https?:$/.test(location.protocol)) return;
    const icons = [...document.querySelectorAll('link[rel~="icon" i],link[rel~="apple-touch-icon" i],link[rel="apple-touch-icon-precomposed" i]')].filter((l) => !l.media || matchMedia(l.media).matches).slice(0, 20)
      .map((l) => ({ href: l.href, size: Math.max(0, ...(l.getAttribute('sizes') || '').split(/\s+/).map((s) => parseInt(s, 10) || 0)) || (/apple/i.test(l.rel) ? 170 : 0), touch: /apple/i.test(l.rel) }));
    ipcRenderer.send('page:icons', icons.length ? icons : [{ href: `${location.origin}/favicon.ico`, size: 0 }]);
  });
}
