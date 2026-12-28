'use strict';
/* Runs beside every website. It tells the browser what was selected, how far the page is scrolled
   and which icons the site names. Nothing is handed to the site itself. */
const { ipcRenderer, webFrame } = require('electron');

if (self === top) start(); // frames inside a page have nothing to tell
films();

/* At night the engine darkens whatever is light and leaves drawings alone. Over a film that turned the lines for the sound and the
   time black beside their white icons, so what lies on a film keeps its own colours: the player is said to be dark already. */
function films() {
  const players = new WeakMap(), area = (r) => r.width * r.height;
  let told = false;
  const dark = (el) => { const [r, g, b, a = 1] = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]).map(Number); return a > 0.9 && Math.max(r, g, b) < 60; };
  const find = ({ target: film }) => {
    if (film.localName !== 'video') return;
    const f = film.getBoundingClientRect();
    if (f.width < 60 || f.height < 60) return;
    /* the player is the farthest element that is no larger than the film, or stands around it as its black edges; anything larger can have words beside the film */
    let player = null;
    for (let el = film.parentElement, n = 0; el && el !== document.body && n < 9; el = el.parentElement, n++) {
      const r = el.getBoundingClientRect();
      if ((r.width <= f.width * 1.05 && r.height <= f.height * 1.05) || (area(r) <= area(f) * 4 && dark(el))) player = el;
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
