'use strict';
/* Runs beside every website. It tells the browser what was selected, how far the page is scrolled
   and which icons the site names. Nothing is handed to the site itself. */
const { ipcRenderer, webFrame } = require('electron');

if (self === top) { start(); look(); } // frames inside a page have nothing to tell
films();
pointed();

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

/* A right-click on a film tells the browser which one it is, also when the player's own buttons or an empty sheet lie over it. Many players put a menu
   of their own there; on a film the browser's comes instead, as only that one can save it. */
function pointed() {
  const locked = new WeakSet();
  addEventListener('encrypted', (e) => locked.add(e.target), true);
  const all = (root, l = []) => { for (const e of root.querySelectorAll('*')) { if (e.localName === 'video') l.push(e); if (e.shadowRoot) all(e.shadowRoot, l); } return l; };
  const large = (r) => r.width >= 60 && r.height >= 60, area = (r) => r.width * r.height, up = (e) => e.assignedSlot || e.parentElement || e.getRootNode().host;
  /** Does what was clicked belong to this film's player: the farthest element around it that is hardly larger? */
  const inside = (film, l) => { const most = area(film.getBoundingClientRect()) * 1.6; for (let e = film, n = 0; e && e !== document.body && n < 14; e = up(e), n++) { if (area(e.getBoundingClientRect()) > most) return false; if (l.includes(e)) return true; } return false; };
  addEventListener('contextmenu', (e) => {
    if (!e.isTrusted) return;
    const l = e.composedPath(), over = (v) => { const r = v.getBoundingClientRect(); return large(r) && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
    let film = l.find((n) => n.localName === 'video') || null;
    if (!film && !/^(input|textarea|select)$/.test(l[0]?.localName) && !l[0]?.isContentEditable) film = all(document).filter((v) => over(v) && v.checkVisibility() && inside(v, l)).sort((a, b) => !b.paused - !a.paused || area(b.getBoundingClientRect()) - area(a.getBoundingClientRect()))[0] || null;
    const src = film && (film.currentSrc || film.src || '');
    if (!film || film.srcObject || (!src && !film.mediaKeys)) return ipcRenderer.send('page:film', null); // a call or a camera is no film
    e.stopImmediatePropagation();
    const more = [...film.querySelectorAll('source')].filter((s) => s.src && (!s.type || film.canPlayType(s.type))).map((s) => ({ src: s.src, name: ['size', 'res', 'label', 'title', 'data-res', 'data-quality'].map((k) => s.getAttribute(k)).find(Boolean) || '' }));
    ipcRenderer.send('page:film', { src, more, long: film.duration === Infinity ? -1 : film.duration || 0, w: film.videoWidth, h: film.videoHeight, locked: !!film.mediaKeys || locked.has(film) });
  }, true);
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
  /** Is this element's own ground dark? null when one sees through it. */
  const paper = (el) => { const [r, g, b, a] = rgb(getComputedStyle(el).backgroundColor); return a > 0.9 ? r * 0.3 + g * 0.59 + b * 0.11 < 70 : null; };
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
  /* The engine turns small black drawings white at night, but takes those wider than 100 px for photos: a site's name beside its sign stayed black on
     black. So wide, flat drawings that are only black, on a ground that the engine darkens, are turned around here. */
  const luma = (c) => { const [x, y, z, a] = rgb(c); return a > 0.5 ? x * 0.3 + y * 0.59 + z * 0.11 : null; }, seen_ = new Map(); let styled = false;
  /** What lies under it is light and grey, so the engine makes it dark. */
  const onPaper = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none' || (e !== el && s.filter !== 'none')) return false; const [x, y, z, a] = rgb(s.backgroundColor); if (a > 0.5) return Math.min(x, y, z) > 190 && Math.max(x, y, z) - Math.min(x, y, z) < 24; } return true; };
  const blackLines = (svg) => {
    const l = [...svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line,text,use')].filter((e) => !e.closest('defs,clipPath,mask,symbol')); let n = 0;
    if (!l.length || l.length > 150 || svg.querySelector('image,foreignObject')) return false;
    for (const e of l) { const s = getComputedStyle(e); for (const k of ['fill', 'stroke']) { if (s[k] === 'none' || (k === 'stroke' && !parseFloat(s.strokeWidth))) continue; if (!/^(rgb|color)/.test(s[k]) || /currentcolor/i.test(String(e.computedStyleMap().get(k)))) return false; /* those the engine sees to */ const v = luma(s[k]); if (v === null) continue; if (v > 70) return false; n++; } }
    return n > 0;
  };
  /** The same for a picture: some of it black, the rest see-through. One from elsewhere can only be looked at if that place allows it. */
  const blackPicture = (src) => {
    if (!seen_.has(src)) seen_.set(src, new Promise((done) => {
      const i = new Image(); if (!/^(data|blob):/.test(src)) i.crossOrigin = 'anonymous';
      i.onload = () => { try { const c = new OffscreenCanvas(96, 32).getContext('2d', { willReadFrequently: true }); c.drawImage(i, 0, 0, 96, 32); const d = c.getImageData(0, 0, 96, 32).data; let ink = 0, none = 0; for (let k = 0; k < d.length; k += 4) { if (d[k + 3] < 30) none++; else if (d[k + 3] > 140) { if (d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11 > 70) return done(false); ink++; } } done(ink > 60 && none > 300); } catch { done(false); } };
      i.onerror = () => done(false); i.src = src;
    }));
    return seen_.get(src);
  };
  const drawings = async () => {
    if (said || !matchMedia('(prefers-color-scheme:dark)').matches) { for (const e of document.querySelectorAll('[data-black-drawing]')) e.removeAttribute('data-black-drawing'); return; }
    for (const e of [...document.querySelectorAll('svg,img')].slice(0, 600)) {
      const b = e.getBoundingClientRect(), svg = e.localName === 'svg';
      if (b.width <= 100 || b.width > 420 || b.height < 8 || b.height > 100 || b.bottom < 0 || b.top > innerHeight * 2 || e.hasAttribute('data-black-drawing') || (!svg && !e.complete) || e.parentElement?.closest('svg') || !onPaper(e)) continue;
      if (!(svg ? blackLines(e) : await blackPicture(e.currentSrc || e.src)) || said) continue;
      if (!styled) { styled = true; webFrame.insertCSS('@media screen and (prefers-color-scheme:dark){[data-black-drawing]{filter:invert(1)!important}}', { cssOrigin: 'user' }); }
      e.setAttribute('data-black-drawing', '');
    }
  };
  const tell = () => { const now = isDark(); if (now !== said) { said = now; ipcRenderer.send('page:dark', now); } drawings().catch(() => {}); };
  const again = (ms) => { clearTimeout(soon); soon = setTimeout(tell, ms); };
  addEventListener('DOMContentLoaded', () => {
    tell(); for (const ms of [300, 1000, 2500, 6000]) setTimeout(tell, ms); // many sites draw themselves only then
    const seen = new MutationObserver(() => again(100)); for (const el of [document.documentElement, document.body]) if (el) seen.observe(el, { attributes: true });
  });
  addEventListener('load', tell);
  addEventListener('pageshow', (e) => { if (e.persisted) { ipcRenderer.send('page:dark', said); tell(); } }); // back to a page that was kept
  addEventListener('click', () => again(600), true); // perhaps on the site's own switch
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { again(50); setTimeout(tell, 800); });
}

function start() {
  /* Sites like YouTube forbid scripts to write HTML. The browser's own questions (world 1207) would have to obey that too, unless they have rules of their own. */
  webFrame.setIsolatedWorldInfo(1207, { name: 'Hummingbird', securityOrigin: location.origin, csp: "script-src 'self'" });

  const typing = (el) => !!el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.localName));

  /* the reading view (tools.js) shows its words out of reach of the page's scripts, and of these; so there the menu goes by the pointer */
  const reader = () => document.getElementById('hummingbird-reader');
  let down = 0;
  addEventListener('mousedown', (e) => { down = e.clientY; }, true);

  addEventListener('mouseup', (e) => {
    if (!e.isTrusted || e.button) return;
    setTimeout(() => {
      const g = getSelection(), text = g ? g.toString().trim() : '';
      if (!text || !g.rangeCount || typing(document.activeElement)) return;
      const r = reader() ? new DOMRect(e.clientX - 1, Math.min(down, e.clientY) - 14, 2, Math.abs(e.clientY - down) + 28) : g.getRangeAt(0).getBoundingClientRect();
      if (r.width) ipcRenderer.send('page:select', { text: text.slice(0, 5000), x: r.x, y: r.y, w: r.width, h: r.height });
    }, 10);
  }, true);

  /* a link dragged out of the page can be let go on the bar or at one side of the window, a picture on Notes */
  addEventListener('dragstart', (e) => {
    if (!e.isTrusted) return;
    const l = e.composedPath(), a = l.find((n) => n.localName === 'a' && n.href), i = l.find((n) => n.localName === 'img') || (a?.querySelectorAll('img').length === 1 && a.querySelector('img')), image = i ? i.currentSrc || i.src : '';
    if (a || image) setTimeout(() => { if (!e.defaultPrevented) ipcRenderer.send('page:drag', { url: a ? a.href : '', name: ((a || i).textContent || i?.alt || '').trim().slice(0, 60), image: image.length < 8e6 ? image : '' }); }); // some pages do their own dragging
    /* a page that takes away what is being dragged never hears that the drag has ended; the pointer moving freely again tells it */
    const free = (m) => { if (m.buttons & 1) return; quit(); ipcRenderer.send('page:drop', 'lost'); }, quit = () => { removeEventListener('mousemove', free, true); removeEventListener('dragend', quit, true); };
    addEventListener('mousemove', free, true); addEventListener('dragend', quit, true);
  }, true);
  addEventListener('dragend', (e) => { if (e.isTrusted) ipcRenderer.send('page:drop', e.dataTransfer.dropEffect !== 'none'); }, true);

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
