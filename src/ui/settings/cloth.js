'use strict';
/* The window is the icon opened up: stitched sheets of felt, one inside the other. */
const TINTS = {
  red: { name: 'Coral', o: '#ff9688', m: '#f7605e', d: '#cf3248' }, blue: { name: 'Sky', o: '#93c6ff', m: '#5596f7', d: '#2c5fc4' }, mint: { name: 'Mint', o: '#9ce3c3', m: '#4fbf98', d: '#1f8268' },
  honey: { name: 'Honey', o: '#ffdc80', m: '#ffb744', d: '#e58420' }, lavender: { name: 'Lavender', o: '#cdb4ff', m: '#9f7bf2', d: '#6a45c4' }, pink: { name: 'Blush', o: '#ffbfd3', m: '#fb87ab', d: '#d94f7f' },
};
const mix = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
const inkOf = (t) => mix(TINTS[t].d, '#14060a', .74);
const paperOf = (t, night) => (night ? mix(TINTS[t].d, '#12060a', .72) : '#fff8ee');
const Cloth = (() => {
  const W = 1040, H = 960, CX = W / 2, CY = H / 2, N = 2.75;
  const edge = (q, a, b, n = N) => (Math.abs(Math.cos(q) / a) ** n + Math.abs(Math.sin(q) / b) ** n) ** (-1 / n);
  const wave = (q, k) => 1 + k * (.014 * Math.cos(2 * q + .4) + .017 * Math.cos(3 * q + .5) + .009 * Math.cos(5 * q + 1.4));
  /** An outline; `bump` [angle, height, width] lifts it on one side, `n` is how square it is. */
  function shape(a, b, k = 1, inset = 0, bump = null, n = N) {
    const p = new Path2D();
    for (let i = 0; i <= 220; i++) {
      const q = i / 220 * Math.PI * 2, far = bump ? Math.atan2(Math.sin(q - bump[0]), Math.cos(q - bump[0])) : 0;
      const r = edge(q, a, b, n) * wave(q, k) - inset + (bump ? bump[1] * Math.exp(-((Math.abs(far) / bump[2]) ** 3.2)) : 0);
      p[i ? 'lineTo' : 'moveTo'](CX + Math.cos(q) * r, CY + Math.sin(q) * r);
    }
    p.closePath(); return p;
  }
  let felt, base = {};
  function texture() { // soft wool: short fibres in every direction, hardly there
    if (felt) return felt;
    const c = Object.assign(document.createElement('canvas'), { width: 340, height: 340 }), g = c.getContext('2d');
    for (let i = 0; i < 5200; i++) { const x = Math.random() * 340, y = Math.random() * 340, a = Math.random() * 6.3, l = 3 + Math.random() * 7; g.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(40,0,10,.055)'; g.lineWidth = .8; for (const [dx, dy] of [[0, 0], [x < 10 ? 340 : -340, 0], [0, y < 10 ? 340 : -340]]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l, x + dx + Math.cos(a + .7) * l * 1.5, y + dy + Math.sin(a + .7) * l * 1.5); g.stroke(); } }
    return (felt = c);
  }
  function sheet(c, path, col, { shade = .3, blur = 26, drop = 9, stitch, thread, wool = .6 } = {}) {
    c.save(); c.shadowColor = `rgba(50,5,15,${shade})`; c.shadowBlur = blur; c.shadowOffsetY = drop; c.fillStyle = col; c.fill(path); c.restore();
    c.save(); c.clip(path); c.globalAlpha *= wool; c.fillStyle = c.createPattern(texture(), 'repeat'); c.fillRect(0, 0, W, H); c.globalAlpha /= wool;
    c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.32)'; c.translate(1.5, 2); c.stroke(path); c.translate(-3, -4.5); c.strokeStyle = 'rgba(60,0,15,.12)'; c.stroke(path); c.restore();
    if (stitch) { c.save(); c.lineCap = 'round'; c.setLineDash([10, 8.500]); c.translate(0, 1.4); c.strokeStyle = 'rgba(70,0,20,.2)'; c.lineWidth = 3.2; c.stroke(stitch); c.translate(0, -1.4); c.strokeStyle = thread; c.lineWidth = 2.8; c.stroke(stitch); c.restore(); }
  }
  const OUT = [470, 428], MID = [354, 316], DEEP = [246, 220];
  /** The three coloured sheets, drawn once for each colour. */
  function ground(t, d) {
    if (base[t]?.d === d) return base[t].c;
    const c = Object.assign(document.createElement('canvas'), { width: W * d, height: H * d }), g = c.getContext('2d'), { o, m, d: deep } = TINTS[t]; g.scale(d, d);
    sheet(g, shape(...OUT), o, { shade: .34, blur: 22, drop: 8, stitch: shape(...OUT, 1, 11), thread: mix(o, '#ffffff', .8) });
    sheet(g, shape(...MID, 1.5), m, { stitch: shape(...MID, 1.5, 12), thread: mix(m, '#ffffff', .62) });
    sheet(g, shape(...DEEP, 2.6), deep, { stitch: shape(...DEEP, 2.6, 12), thread: mix(deep, '#ffffff', .55) });
    base[t] = { c, d }; return c;
  }
  /** The sheet the settings lie on. It is a little squarer and calmer than the icon's, so that rows find room in its corners. */
  const paper = ({ open: k, side, lift }) => shape(MID[0] * k, MID[1] * k, .7, 0, [side, lift * 98 * Math.min(1, k), .285], 3.1);
  /** v: tint, was (the colour it is leaving), wash 0..1 from [x, y], open 0..1 (the cream sheet), side (angle), lift (its bump). */
  function draw(cv, v) {
    const d = v.d, c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    if (v.wash >= 1) for (const t in base) if (t !== v.tint) delete base[t]; // 4 to 16 MB for each colour that was tried
    if (v.wash < 1) { c.drawImage(ground(v.was, d), 0, 0); c.save(); c.beginPath(); c.arc(v.from[0] * d, v.from[1] * d, v.wash * 1000 * d, 0, 7); c.clip(); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(ground(v.tint, d), 0, 0); c.restore(); } else c.drawImage(ground(v.tint, d), 0, 0);
    if (v.open > .01) { const k = v.open; c.setTransform(d, 0, 0, d, 0, 0); c.globalAlpha = Math.min(1, k * 4); sheet(c, paper(v), v.paper, { shade: .3, blur: 20, drop: 7, wool: .3 }); c.globalAlpha = 1; if (k > .4) nest(c, v, (k - .4) / .6); }
  }
  /** The icon's own two inner sheets, small, for the bird to rest on. */
  function nest(c, v, k) {
    const { m, d } = TINTS[v.wash < .3 ? v.was : v.tint]; c.save(); c.translate(CX, CY - 250); c.scale(k, k); c.translate(-CX, -CY);
    sheet(c, shape(70, 63, 2.6), m, { shade: .28, blur: 9, drop: 3 }); sheet(c, shape(50, 44, 3), d, { shade: .3, blur: 7, drop: 2 }); c.restore();
  }
  /** Middle of the ring between the outer sheet and the next one, `i` of `n`. */
  const seat = (i, n) => { const q = -Math.PI / 2 + i / n * Math.PI * 2, r = (edge(q, ...OUT) * wave(q, 1) + edge(q, ...MID) * wave(q, 1.5)) / 2 - 4; return { q, x: CX + Math.cos(q) * r, y: CY + Math.sin(q) * r }; };
  return { W, H, CX, CY, draw, paper, seat, rest: () => { base = {}; felt = null; } };
})();
