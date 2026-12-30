'use strict';
/* What a folder looks like: a back with a tab, what is in it peeking out, and a front with an emoji stuck on it.
   Small it is an icon among the sites; large, with its name on it, it is in the window where it is made. */
window.Fold = (() => {
  /* front and back */
  const COL = { red: ['#ff6259', '#cf4038'], blue: ['#3f84ff', '#2459cc'], yellow: ['#ffcf24', '#d9a400'], green: ['#48cf8e', '#289b63'], lilac: ['#cdb4f0', '#a183d1'], orange: ['#ff9f1c', '#d67a00'] };
  const FONT = '"Segoe UI Emoji","Noto Color Emoji",sans-serif', N = 192, GLYPH = 138, EDGE = 10;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sheet = () => { const c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d', { willReadFrequently: true }); g.textAlign = 'center'; g.textBaseline = 'middle'; return [c, g]; };

  /** An emoji of Windows as a sticker: cut out with a white edge, and a small shadow. Painted once, then kept as a picture. */
  const made = new Map();
  function sticker(e) {
    if (made.has(e)) return made.get(e);
    const [a, g] = sheet(), draw = (size, x, y) => { g.clearRect(0, 0, N, N); g.font = `${size}px ${FONT}`; g.fillText(e, N / 2 + x, N / 2 + y); };
    const box = () => { const d = g.getImageData(0, 0, N, N).data; let l = N, t = N, r = -1, b = -1; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) { const p = i >> 2, x = p % N, y = (p - x) / N; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; } return [l, t, r - l + 1, b - t + 1]; };
    draw(110, 0, 0);
    const [, , w, h] = box();
    if (w <= 0) { made.set(e, ''); return ''; }
    const size = 110 * GLYPH / Math.max(w, h);
    draw(size, 0, 0); // every one is as large as the others, and in the middle
    const [l, t, W, H] = box();
    draw(size, N / 2 - l - W / 2, N / 2 - t - H / 2);
    const [white, k] = sheet(), [out, o] = sheet();
    for (let i = 0; i < 40; i++) k.drawImage(a, Math.cos(i * Math.PI / 20) * EDGE, Math.sin(i * Math.PI / 20) * EDGE);
    k.drawImage(a, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, N, N);
    for (let i = 0; i < 2; i++) k.globalCompositeOperation = 'source-over', k.drawImage(white, 0, 0); // a soft edge becomes a cut one
    o.shadowColor = 'rgb(0 0 0/.4)'; o.shadowBlur = 7; o.shadowOffsetY = 4; o.drawImage(white, 0, 0);
    o.shadowColor = 'transparent'; o.drawImage(a, 0, 0);
    const src = out.toDataURL('image/webp', 0.92);
    if (made.size > 300) made.delete(made.keys().next().value);
    made.set(e, src);
    return src;
  }
  const stuck = (e, x, y, s, turn) => { const src = sticker(e); return src ? `<image href="${src}" x="${x}" y="${y}" width="${s}" height="${s}" transform="rotate(${turn} ${x + s / 2} ${y + s / 2})"/>` : ''; };

  /** As an icon. `peek`: up to two colours of what is in it. */
  const small = (f, peek = []) => { const [a, b] = COL[f.c] || COL.red; return `<svg class="fold" viewBox="0 0 60 60" aria-hidden="true"><path d="M3 15a5 5 0 0 1 5-5h12c4 0 4 4 8 4h23a5 5 0 0 1 5 5v24H3z" fill="${b}"/>${peek.slice(0, 2).map((c, i) => `<rect x="${[10, 30][i]}" y="${[6, 4][i]}" width="18" height="26" rx="3" fill="${c}" stroke="rgb(0 0 0/.14)" stroke-width=".7" transform="rotate(${[-6, 7][i]} ${[19, 39][i]} 18)"/>`).join('')}<path d="M2 25a5 5 0 0 1 5-5h15c5 0 6-4 11-4h20a5 5 0 0 1 5 5v24a10 10 0 0 1-10 10H12A10 10 0 0 1 2 45z" fill="${a}" stroke="#fff" stroke-opacity=".5" stroke-width=".9"/>${stuck(f.e, 9, 11, 50, -6)}</svg>`; };

  /** Large, with its name on the front. `peek`: up to three things of what is in it, { c: colour, img: an icon }. */
  const big = (f, peek = [], says = 'No items') => {
    const [a, b] = COL[f.c] || COL.red, X = [24, 64, 108], Y = [8, 0, 12], T = [-7, 2, 8], name = f.name || 'New folder', size = Math.max(11.5, Math.min(26, 26 * 11 / Math.max(11, [...name].length)));
    return `<svg class="foldbig" viewBox="0 0 200 192" role="img" aria-label="${esc(name)}, ${esc(says)}"><path d="M10 44a12 12 0 0 1 12-12h44c10 0 11 12 21 12h91a12 12 0 0 1 12 12v80H10z" fill="${b}"/>${peek.slice(0, 3).map((p, i) => `<g transform="rotate(${T[i]} ${X[i] + 34} ${Y[i] + 45}) translate(${X[i]} ${Y[i]})"><path d="M7 0h45l16 16v67a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7z" fill="${p.c || '#fff'}" stroke="rgb(0 0 0/.12)"/><path d="M52 0v9a7 7 0 0 0 7 7h9z" fill="rgb(255 255 255/.55)"/>${p.img ? `<image href="${p.img}" x="14" y="16" width="34" height="34"/>` : ''}</g>`).join('')}<path d="M6 78a12 12 0 0 1 12-12h58c14 0 18-14 32-14h74a12 12 0 0 1 12 12v102a20 20 0 0 1-20 20H26A20 20 0 0 1 6 166z" fill="${a}" stroke="#fff" stroke-opacity=".45"/>${stuck(f.e, 93, 50, 98, -7)}<text x="20" y="157" font-size="${size.toFixed(1)}" font-weight="600" fill="#12171c" direction="ltr">${esc(name)}</text><text x="20" y="177" font-size="16.5" fill="#12171c" fill-opacity=".72">${esc(says)}</text></svg>`;
  };
  return { COL, sticker, small, big };
})();
