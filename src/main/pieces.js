'use strict';
/* What lies inside a clip, read from the page itself at the moment it is clipped: every word and picture with its place.
   The editor uses it to blur a name, a text or a picture in one click. Runs in the page, in a world of its own. */
function pieces(box) { // `box` is in the page's own pixels, measured from the top left of what is on screen
  const MOST = 4000, words = [], pics = [], boxes = [], frames = [], owners = new Map(), t0 = performance.now();
  const R = box.x + box.w, B = box.y + box.h, late = () => words.length >= MOST || performance.now() - t0 > 700;
  const cut = (r, dx, dy) => { const x = Math.max(box.x, r.left + dx), y = Math.max(box.y, r.top + dy), w = Math.min(R, r.right + dx) - x, h = Math.min(B, r.bottom + dy) - y; return w > 1 && h > 1 ? [x - box.x, y - box.y, w, h].map((v) => Math.round(v * 10) / 10) : null; };
  const inline = (e) => getComputedStyle(e).display.startsWith('inline');
  const solid = (e) => { const s = getComputedStyle(e); return s.opacity > 0.9 && (/^(IMG|VIDEO|CANVAS)$/.test(e.tagName) || !/^(transparent|rgba\(.*, 0(\.\d+)?\))$/.test(s.backgroundColor) || s.backgroundImage !== 'none'); };
  const SPOTS = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]; // a button in the middle of a picture doesn't hide the picture
  /* whether something can be seen at a point: it is there, and nothing solid lies over it */
  const seen = (e, x, y) => {
    const root = e.getRootNode(), l = (root.elementsFromPoint ? root : document).elementsFromPoint(x, y), i = l.indexOf(e);
    return i < 0 ? !l.length || getComputedStyle(e).pointerEvents === 'none' : l.slice(0, i).every((o) => e.contains(o) || o.contains(e) || !solid(o));
  };
  /* the texts a word belongs to, smallest first: a name in bold is one, and so is the line it stands in */
  const owner = (e) => {
    if (owners.has(e)) return owners.get(e);
    const up = inline(e) && e.parentElement ? owner(e.parentElement) : [], own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    const l = own ? [owners.size + 1, ...up] : up;
    owners.set(e, l);
    return l;
  };
  const pic = (e, dx, dy) => { const r = cut(e.getBoundingClientRect(), dx, dy); if (r && r[2] >= 12 && r[3] >= 12 && SPOTS.some(([a, b]) => seen(e, r[0] + box.x - dx + r[2] * a, r[1] + box.y - dy + r[3] * b))) pics.push(r); };
  const text = (n, dx, dy) => {
    const e = n.parentElement, range = document.createRange();
    range.selectNodeContents(n);
    if (!cut(range.getBoundingClientRect(), dx, dy) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    for (const m of n.data.matchAll(/\S+/g)) {
      if (late()) return;
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      let first = true;
      for (const q of range.getClientRects()) { // a long word can go over two lines, and in Arabic a number and the comma after it are two pieces
        const r = cut(q, dx, dy);
        if (!r || !seen(e, q.left + q.width / 2, q.top + q.height / 2)) continue;
        words.push({ r, t: first ? m[0].slice(0, 200) : '', in: owner(e), ...(!first && { more: true }) });
        first = false;
      }
    }
  };
  const walk = (root, dx, dy) => {
    for (const e of root.childNodes) { // in the order it is read
      if (late()) return;
      if (e.nodeType === 3 && root.nodeType === 1 && e.data.trim()) text(e, dx, dy);
      if (e.nodeType !== 1) continue;
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD)$/.test(e.tagName)) continue;
      const s = getComputedStyle(e);
      if (s.display === 'none') continue;
      if (e.tagName === 'IFRAME') { let d = null; try { d = e.contentDocument; } catch {} if (d?.body) { const r = e.getBoundingClientRect(); if (cut(r, dx, dy)) walk(d, dx + r.left + e.clientLeft, dy + r.top + e.clientTop); } else { const r = cut(e.getBoundingClientRect(), dx, dy); if (r) frames.push(r); } continue; } // another site's page can't be read, so it is looked at like a picture
      const r = e.getBoundingClientRect(), out = !cut(r, dx, dy);
      if (out && s.overflow !== 'visible' && s.display !== 'contents') continue; // nothing of it can stick out into the box
      if (!out) {
        if (/^(IMG|VIDEO|CANVAS|svg|OBJECT|EMBED)$/.test(e.tagName)) { pic(e, dx, dy); continue; }
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) { if (e.value && !/^(checkbox|radio|range|color|hidden|file)$/.test(e.type) && seen(e, r.left + r.width / 2, r.top + r.height / 2)) words.push({ r: cut(r, dx, dy), t: e.type === 'password' ? '' : (e.tagName === 'SELECT' ? e.selectedOptions[0]?.text || '' : e.value).slice(0, 2000), in: [-words.length - 1] }); continue; }
        if (/url\(/.test(s.backgroundImage) && r.width * r.height < innerWidth * innerHeight * 0.7) pic(e, dx, dy);
        if (boxes.length < 1500 && !inline(e) && s.visibility === 'visible') { // the parts the page is built of, for a click beside the words and for taking more than one text
          const b = cut(r, dx, dy), drawn = solid(e) || parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none', p = boxes.at(-1);
          if (b[2] >= 12 && b[3] >= 12 && b[2] * b[3] < box.w * box.h * 0.9) { if (p && p.r.every((v, i) => Math.abs(v - b[i]) < 3)) p.drawn ||= drawn; else boxes.push({ r: b, drawn }); }
        }
      }
      if (e.shadowRoot) walk(e.shadowRoot, dx, dy);
      walk(e, dx, dy);
    }
  };
  walk(document, 0, 0);
  return { words, pics, boxes, frames, x: scrollX, y: scrollY, W: document.documentElement.clientWidth };
}
module.exports = { pieces };
