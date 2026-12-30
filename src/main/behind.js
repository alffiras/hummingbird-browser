'use strict';
const { screen } = require('electron');
const { piece, white } = require('./edge');

const PARTS = 36; // all around
const LIGHT = 140, SURE = 12; // how bright, of 255; a part that is close to it stays what it was, so that nothing flickers

/** How light the screen is around the bar's circle, for the dots there. Nothing else is kept of what is seen, and that only until the next look. */
class Behind {
  constructor() { this.piece = piece; this.was = []; }

  /** `x`, `y`: the middle of the circle in the bar's window, which stands at `o`; `r`: how far out the dots are. A row of 1 (light) and 0, from the
      top on and clockwise, or null where the screen can't be read. */
  around(o, x, y, r) {
    if (![x, y, r].every(Number.isFinite) || r > 200) return null;
    const mid = { x: Math.round(o.x + x), y: Math.round(o.y + y) }, d = screen.getDisplayNearestPoint(mid), { bounds: b, scaleFactor: k } = d;
    const at = (p) => (process.platform === 'win32' ? screen.dipToScreenPoint(p) : { x: Math.round(p.x * k), y: Math.round(p.y * k) });
    const c = at(mid), a = at(b), end = { x: a.x + Math.round(b.width * k), y: a.y + Math.round(b.height * k) }, far = Math.ceil((r + 12) * k), size = far * 2 + 1;
    const px = this.piece(c.x - far, c.y - far, size, size);
    if (!px) return null;
    /* just outside the dots, clear of their shadow; what would lie off the screen counts as the part beside it */
    const parts = Array.from({ length: PARTS }, (_, i) => {
      let sum = 0, n = 0;
      for (let turn = -4; turn <= 4; turn += 2) for (let out = 7; out <= 11; out++) {
        const w = (i * 360 / PARTS + turn) * Math.PI / 180, X = Math.round(Math.sin(w) * (r + out) * k), Y = Math.round(-Math.cos(w) * (r + out) * k);
        if (c.x + X < a.x || c.y + Y < a.y || c.x + X >= end.x || c.y + Y >= end.y) continue;
        const j = ((Y + far) * size + X + far) * 4; sum += px[j] * 0.11 + px[j + 1] * 0.59 + px[j + 2] * 0.3; n++;
      }
      return n > 8 ? sum / n : null;
    });
    px.fill(0); // it is used again for the next look, and until then nothing of the screen stays in it
    const near = (i) => { for (let n = 0; n <= PARTS / 2; n++) for (const j of [i + n, i - n + PARTS]) if (parts[j % PARTS] !== null) return parts[j % PARTS]; return 0; };
    const part = white(d, Math.max(...parts)) / 255;
    this.was = parts.map((_, i) => near(i) > (LIGHT + (this.was[i] ? -SURE : SURE)) * part);
    return this.was.map(Number).join('');
  }
}

module.exports = { Behind };
