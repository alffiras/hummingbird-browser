'use strict';
/* Cuts a text into the pieces the model knows, and gives their numbers. A piece is made by joining neighbours again and again, always
   the pair that stands first in the list. Letters without a piece are said byte by byte. */
const fs = require('fs');
const LONG = 64, BARE = 258; // the end, the filling and the 256 bytes come before the pieces

class Pieces {
  constructor(list, numbers) {
    this.row = new Map(fs.readFileSync(list, 'utf8').split('\n').map((p, i) => [p, i]));
    const b = this.b = fs.readFileSync(numbers), dv = new DataView(b.buffer, b.byteOffset); this.n = dv.getUint32(0, true); this.d = dv.getUint32(4, true); this.block = dv.getUint32(8, true); this.scale = dv.getFloat32(12, true);
    this.whole = new Float32Array(b.buffer.slice(b.byteOffset + 16, b.byteOffset + 16 + 8 * this.d)); // the end and the filling are in every text, so they are kept exactly
    this.by = 16 + 8 * this.d; this.at = this.by + this.n * (this.d / this.block) * 2;
  }
  /** The numbers of the pieces of a text. */
  cut(text) {
    const a = [...String(text).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 600).replace(/ /g, '▁')];
    for (;;) {
      let best = Infinity, at = -1;
      for (let i = 0; i + 1 < a.length; i++) { const r = this.row.get(a[i] + a[i + 1]); if (r < best) { best = r; at = i; } }
      if (at < 0) break;
      a.splice(at, 2, a[at] + a[at + 1]);
    }
    return a.flatMap((p) => { const r = this.row.get(p); return r === undefined ? [...Buffer.from(p.replace(/▁/g, ' '))].map((x) => 2 + x) : [BARE + r]; });
  }
  /** One text as the model wants it: 64 pieces of 768 numbers, the end after the last word and then nothing. */
  put(text, out, from) {
    const l = [...this.cut(text).slice(0, LONG - 1), 1], { b, d, block, scale, at, by, whole } = this, per = d / block;
    for (let i = 0; i < LONG; i++) {
      const r = l[i] || 0, o = from + i * d;
      if (r < 2) { out.set(whole.subarray(r * d, r * d + d), o); continue; }
      for (let k = 0; k < per; k++) {
        const s = b.readUInt16LE(by + (r * per + k) * 2), size = (s & 4095) * scale, zero = s >> 12;
        for (let j = 0; j < block; j += 2) { const v = b[at + (r * d + k * block + j) / 2]; out[o + k * block + j] = ((v & 15) - zero) * size; out[o + k * block + j + 1] = ((v >> 4) - zero) * size; }
      }
    }
  }
}
module.exports = { Pieces, LONG };
