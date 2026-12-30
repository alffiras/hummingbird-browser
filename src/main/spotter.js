'use strict';
/* Finds what can be blurred inside a picture: lines of text in any script, faces, and the outline of whatever is at a point. Runs in a process
   of its own that is only there while a clip is open in the editor (spot.js starts and ends it). Nothing leaves the PC.
   Places are in pixels of the clip. The models are in src/spot (LICENSES.txt there); build/spot/make.py makes them. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const SIGHT = path.join(__dirname, '../sight'), SPOT = path.join(__dirname, '../spot');
globalThis.location ??= { origin: 'null', href: 'file:///' }; // else the runtime tries to fetch its own file as soon as it may use more than one thread
const ort = require('../sight/ort.wasm.min.js');
ort.env.wasm.numThreads = Math.max(1, Math.min(6, Math.ceil(os.availableParallelism() * 0.6)));
ort.env.wasm.wasmPaths = { mjs: pathToFileURL(path.join(SIGHT, 'ort-wasm-simd-threaded.mjs')).href };
ort.env.wasm.wasmBinary = fs.readFileSync(path.join(SIGHT, 'ort-wasm-simd-threaded.wasm'));

const SIDE = 1024, GRID = 256, KEEP = 24; // pictures whose numbers stay, 4 MB each
const between = (v, a, b) => Math.max(a, Math.min(b, v));

class Spotter {
  constructor() { this.models = {}; this.seen = new Map(); }
  model(n) { return (this.models[n] ??= ort.InferenceSession.create(fs.readFileSync(path.join(SPOT, `${n}.onnx`)), { executionProviders: ['wasm'] })); }
  async drop(n) { const m = this.models[n]; delete this.models[n]; await (await m)?.release(); }
  /** `px` is the clip, four bytes for a pixel: blue, green, red and one nobody needs. */
  open(px, w, h) { Object.assign(this, { px, w, h }); this.seen.clear(); }

  /** The part [x, y, w, h] of the clip as W by H numbers for each colour, `make(value, colour)`. Every pixel counts when it gets smaller; it is smooth when it gets larger. */
  scaled([x, y, w, h], W, H, make, { order = [2, 1, 0], room = [W, H], fill = 0 } = {}) {
    const { px, w: S } = this, [RW, RH] = room, out = new Float32Array(3 * RW * RH).fill(fill), side = (n, from, N) => { // which pixels make up each new one, and how much each counts
      const k = n / N, l = [];
      for (let i = 0; i < N; i++) {
        if (k > 1) { const a = i * k, b = Math.min(n, a + k), p = []; for (let q = Math.floor(a); q < b; q++) p.push([from + q, (Math.min(b, q + 1) - Math.max(a, q)) / (b - a)]); l.push(p); } else { const a = between((i + 0.5) * k - 0.5, 0, n - 1), q = Math.floor(a); l.push([[from + q, 1 - a + q], [from + Math.min(n - 1, q + 1), a - q]]); }
      }
      return l;
    }, X = side(w, x, W), Y = side(h, y, H), row = new Float32Array(3 * W), tmp = new Map();
    const line = (j) => { // one row of the clip, already as wide as it will be
      let r = tmp.get(j);
      if (r) return r;
      r = new Float32Array(3 * W);
      for (let i = 0; i < W; i++) for (const [q, f] of X[i]) { const o = (j * S + q) * 4; r[i * 3] += px[o + order[0]] * f; r[i * 3 + 1] += px[o + order[1]] * f; r[i * 3 + 2] += px[o + order[2]] * f; }
      tmp.set(j, r); if (tmp.size > 3) tmp.delete(tmp.keys().next().value);
      return r;
    };
    for (let j = 0; j < H; j++) { row.fill(0); for (const [q, f] of Y[j]) { const r = line(q); for (let i = 0; i < row.length; i++) row[i] += r[i] * f; } for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) out[c * RW * RH + j * RW + i] = make(row[i * 3 + c], c); }
    return out;
  }
  whole(r) { const x = between(Math.round(r[0]), 0, this.w - 1), y = between(Math.round(r[1]), 0, this.h - 1); return [x, y, between(Math.round(r[2]), 1, this.w - x), between(Math.round(r[3]), 1, this.h - y)]; }

  /* ---------- text ---------- */
  /** Every line of text as { o: its four corners, h: how high it is, words: the same for each word where there are clear gaps }. `pics` are looked at by themselves when the clip as a whole is too large to be seen in full. */
  async lines(pics = []) {
    const all = [0, 0, this.w, this.h], k = Math.min(1, Math.sqrt(1.7e6 / (this.w * this.h))), found = await this.text(all, k);
    if (k < 0.85) for (const r of pics.map((p) => this.whole(p)).filter((p) => p[2] > 60 && p[3] > 40).slice(0, 16)) {
      const own = await this.text(r, Math.min(1, Math.sqrt(1.2e6 / (r[2] * r[3])))), inside = (l) => { const [x, y] = middle(l.o); return x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3] && l.box[2] <= r[2] * 1.1; };
      if (own.length) for (let i = found.length; i--;) if (inside(found[i])) found.splice(i, 1);
      found.push(...own);
    }
    await this.drop('lines');
    return found.map((l) => ({ o: l.o.map(round), h: Math.round(l.h), words: this.words(l).map((o) => o.map(round)) }));
  }
  async text(r, k, sure = false) {
    const W = Math.max(32, Math.round(r[2] * k / 32) * 32), H = Math.max(32, Math.round(r[3] * k / 32) * 32), x = new ort.Tensor('float32', this.scaled(r, W, H, (v) => v / 127.5 - 1, { order: [0, 1, 2] }), [1, 3, H, W]);
    const m = await this.model('lines'), p = (await m.run({ [m.inputNames[0]]: x }))[m.outputNames[0]].data, fx = r[2] / W, fy = r[3] / H, out = [];
    for (const part of islands((i) => p[i] > 0.3, W, H)) {
      if (part.cells.length < 12) continue;
      let sum = 0;
      for (const i of part.cells) sum += p[i];
      if (sum / part.cells.length < 0.5) continue;
      const q = tight(edge(part, W).map(([a, b]) => [r[0] + a * fx, r[1] + b * fy]));
      if (Math.min(q.w, q.h) < 4) continue;
      const long = Math.max(q.w, q.h), high = Math.min(q.w, q.h), heart = sum / part.cells.length;
      if (!sure && long < high * 3.6 && (heart < 0.75 || (high * k > 40 && !await this.still(q)))) continue; // a cup or a wing can pass for one huge letter
      const d = q.w * q.h * 1.15 / (2 * (q.w + q.h)); // the model marks only the heart of a line
      out.push({ ...q, w: q.w + 2 * d, h: q.h + 2 * d });
    }
    return joined(out).map((q) => ({ ...q, o: corners(q), box: box(corners(q)) }));
  }
  /** Whether something large still reads as writing when it is made as small as writing mostly is. */
  async still(q) {
    const b = box(corners(q)), m = Math.min(q.w, q.h), r = this.whole([b[0] - m, b[1] - m, b[2] + 2 * m, b[3] + 2 * m]);
    for (const h of [22, 13]) if (!(await this.text(r, h / m, true)).some((l) => overlap(l.box, b) > 0.35)) return false;
    return true;
  }
  /** The words of a line, where the ground between them is plain enough to tell. */
  words(l) {
    const { px, w: S, h: T } = this, n = Math.round(l.w), m = Math.max(4, Math.round(l.h * 0.8)), c = Math.cos(l.a), s = Math.sin(l.a), busy = new Float32Array(n);
    if (n < l.h * 1.5 || l.h < 8) return [];
    for (let i = 0; i < n; i++) {
      let lo = 255, hi = 0;
      for (let j = 0; j < m; j++) { const u = i - n / 2, v = (j + 0.5) / m * l.h * 0.8 - l.h * 0.4, x = Math.round(l.x + u * c - v * s), y = Math.round(l.y + u * s + v * c); if (x < 0 || y < 0 || x >= S || y >= T) continue; const o = (y * S + x) * 4, g = px[o] * 0.11 + px[o + 1] * 0.59 + px[o + 2] * 0.3; lo = Math.min(lo, g); hi = Math.max(hi, g); }
      busy[i] = hi - lo;
    }
    const top = [...busy].sort((a, b) => a - b)[Math.floor(n * 0.8)], quiet = Math.max(14, top * 0.2), out = [], least = Math.max(3, l.h * 0.17);
    if (top < 40) return [];
    let from = -1, last = -1;
    const put = () => { if (last - from > l.h * 0.12) out.push([from, last]); };
    for (let i = 0; i < n; i++) if (busy[i] > quiet) { if (from < 0) from = i; else if (i - last > least) { put(); from = i; } last = i; }
    if (from >= 0) put();
    if (out.length < 2 || out.length > 40) return [];
    return out.map(([a, b]) => { const u = (a + b + 1 - n) / 2; return corners({ x: l.x + u * c, y: l.y + u * s, w: b - a + 1 + l.h * 0.16, h: l.h, a: l.a }); });
  }

  /* ---------- faces ---------- */
  /** Every face as { o: an oval around it, sure }. Small pictures are looked at enlarged, because a face in one has only a few pixels. */
  async faces(pics = []) {
    const all = [0, 0, this.w, this.h], long = Math.max(this.w, this.h), out = [];
    for (const k of new Set([Math.min(1, 700 / long), Math.min(1, 1500 / long)])) out.push(...await this.face(all, k));
    for (const p of pics.map((r) => this.whole(r)).filter((r) => Math.min(r[2], r[3]) >= 22).slice(0, 40)) out.push(...await this.face(p, between(260 / Math.min(p[2], p[3]), 0.1, 6), 0.75));
    await this.drop('faces');
    const l = [];
    for (const f of out.sort((a, b) => b.sure - a.sure)) if (l.every((o) => overlap(o.r, f.r) < 0.3 && within(f.r, o.r) < 0.7)) l.push(f);
    return l.map(({ r: [x, y, w, h], sure }) => ({ sure: Math.round(sure * 100) / 100, r: [x, y, w, h].map(tenth), o: oval(x + w / 2, y + h * 0.47, w * 0.62, h * 0.64).map(([a, b]) => round([between(a, 0, this.w), between(b, 0, this.h)])) }));
  }
  async face(r, k, least = 0.68) {
    const w = Math.max(1, Math.round(r[2] * k)), h = Math.max(1, Math.round(r[3] * k)), pad = Math.round(Math.max(w, h) * 0.12), up = (v) => Math.ceil(v / 32) * 32, W = up(w + pad), H = up(h + pad); // room at the right and below, for a face that is cut off there
    const x = new ort.Tensor('float32', this.scaled(r, w, h, (v) => v, { order: [0, 1, 2], room: [W, H], fill: 114 }), [1, 3, H, W]), m = await this.model('faces'), y = await m.run({ [m.inputNames[0]]: x }), out = [];
    for (const z of [8, 16, 32]) {
      const [c, o, b] = [`cls_${z}`, `obj_${z}`, `bbox_${z}`].map((n) => y[n].data), n = W / z;
      for (let i = 0; i < c.length; i++) { const sure = Math.sqrt(between(c[i], 0, 1) * between(o[i], 0, 1)); if (sure < least) continue; const fw = Math.exp(b[i * 4 + 2]) * z, fh = Math.exp(b[i * 4 + 3]) * z; out.push({ sure, r: [r[0] + ((i % n + b[i * 4]) * z - fw / 2) / k, r[1] + (((i / n | 0) + b[i * 4 + 1]) * z - fh / 2) / k, fw / k, fh / k] }); }
    }
    return out;
  }

  /* ---------- things ---------- */
  /** Looks at a part of the clip once; afterwards `at` answers quickly. */
  async see(r) {
    r = this.whole(r);
    const key = r.join();
    if (this.seen.has(key)) { const v = this.seen.get(key); this.seen.delete(key); this.seen.set(key, v); return v; }
    const f = SIDE / Math.max(r[2], r[3]), w = Math.max(1, Math.round(r[2] * f)), h = Math.max(1, Math.round(r[3] * f)), M = [123.675, 116.28, 103.53], D = [58.395, 57.12, 57.375];
    const x = new ort.Tensor('float32', this.scaled(r, w, h, (v, c) => (v - M[c]) / D[c], { room: [SIDE, SIDE] }), [1, 3, SIDE, SIDE]), v = (async () => ({ r, f, w, h, e: (await (await this.model('shape-see')).run({ x })).e }))();
    this.seen.set(key, v); if (this.seen.size > KEEP) this.seen.delete(this.seen.keys().next().value);
    v.catch(() => this.seen.delete(key));
    return v;
  }
  /** What is at a point, as outlines { o: polygons, area, sure }, the likeliest first. `area` is how much of the part it takes. */
  async at(r, p) {
    const { e, f, w, h, r: [X, Y] } = await this.see(r), pt = [(p[0] - X) * f, (p[1] - Y) * f], m = await this.model('shape-at');
    const y = await m.run({ e, p: new ort.Tensor('float32', [...pt, 0, 0], [1, 2, 2]), l: new ort.Tensor('float32', [1, -1], [1, 2]) });
    const W = Math.max(2, Math.round(w / 4)), H = Math.max(2, Math.round(h / 4)), out = [], here = Math.min(H - 1, pt[1] >> 2) * W + Math.min(W - 1, pt[0] >> 2);
    for (let n = 0; n < 4; n++) {
      const g = new Float32Array(W * H), from = n * GRID * GRID;
      let on = 0, hard = 0, soft = 0;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = g[j * W + i] = y.m.data[from + j * GRID + i]; on += v > 0; hard += v > 1; soft += v > -1; }
      const sure = Math.min(1, y.q.data[n]), firm = hard / Math.max(1, soft);
      if (on < 10 || sure < 0.6 || firm < 0.6) continue;
      calm(g, W, H);
      const kept = tidy(g, W, H, here), area = kept / (W * H), sides = [0, 0, 0, 0];
      for (let i = 0; i < W; i++) { sides[0] += g[i] > 0; sides[1] += g[(H - 1) * W + i] > 0; }
      for (let j = 0; j < H; j++) { sides[2] += g[j * W] > 0; sides[3] += g[j * W + W - 1] > 0; }
      const corner = g[0] > 0 || g[W - 1] > 0 || g[(H - 1) * W] > 0 || g[H * W - 1] > 0;
      const wide = area > 0.6 || (sides[0] > W / 2) + (sides[1] > W / 2) + (sides[2] > H / 2) + (sides[3] > H / 2) > 1 || (sides[0] > W / 4) + (sides[1] > W / 4) + (sides[2] > H / 4) + (sides[3] > H / 4) > 2 || (corner && sides[0] > W / 4 && Math.max(sides[2], sides[3]) > H / 4); // what lies behind everything, also a piece of it; somebody close by comes in from below
      if (area > 0.85) continue;
      out.push({ g, area, wide, sure: sure / 2 + firm / 2 + 0.07 * Math.log(area + 1e-5) - (wide ? 9 : 0) - (kept < on * 0.8 ? 0.1 : 0) });
    }
    out.sort((a, b) => b.sure - a.sure);
    const l = [];
    for (const c of out) if (l.every((o) => { let i = 0, u = 0; for (let n = 0; n < c.g.length; n++) { const a = c.g[n] > 0, b = o.g[n] > 0; i += a && b; u += a || b; } return i / u < 0.86; })) l.push(c);
    const R = this.whole(r), to = ([a, b]) => [between(X + a * 4 / f, R[0], R[0] + R[2]), between(Y + b * 4 / f, R[1], R[1] + R[3])];
    return l.map((c) => ({ o: rings(c.g, W, H).map((q) => thin(q.map(to), 0.35).map(round)).filter((q) => q.length > 2), area: c.area, wide: c.wide, sure: Math.round(c.sure * 1000) / 1000 })).filter((c) => c.o.length && this.edged(c.o, R) > 0.5);
  }
  /** How much of an outline runs along something that can be seen: the colours on its two sides differ. One through empty ground is no thing's edge. The sides of the part itself don't count. */
  edged(o, [X, Y, W, H]) {
    const { px, w, h } = this, far = between(Math.sqrt(W * H) / 90, 3, 9), dot = (x, y) => { const c = [0, 0, 0]; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) { const i = (between(Math.round(y + b), 0, h - 1) * w + between(Math.round(x + a), 0, w - 1)) * 4; for (let k = 0; k < 3; k++) c[k] += px[i + k] / 5; } return c; };
    let all = 0, good = 0;
    for (const q of o) for (let i = 0; i < q.length; i++) {
      const [a, b] = q[i], [c, d] = q[(i + 1) % q.length], l = Math.hypot(c - a, d - b);
      for (let t = Math.min(2, l / 2); t < l; t += 4) {
        const x = a + (c - a) * t / l, y = b + (d - b) * t / l, nx = (d - b) / l * far, ny = (a - c) / l * far;
        if (x < X + 3 || y < Y + 3 || x > X + W - 3 || y > Y + H - 3) continue;
        const u = dot(x + nx, y + ny), v = dot(x - nx, y - ny);
        all++; good += Math.max(...u.map((m, k) => Math.abs(m - v[k]))) > 10;
      }
    }
    return all ? good / all : 0;
  }
}

/* ---------- shapes ---------- */
const tenth = (v) => Math.round(v * 10) / 10, round = (p) => p.map(tenth), middle = (o) => [0, 1].map((k) => o.reduce((a, p) => a + p[k], 0) / o.length);
const box = (o) => { const X = o.map((p) => p[0]), Y = o.map((p) => p[1]), x = Math.min(...X), y = Math.min(...Y); return [x, y, Math.max(...X) - x, Math.max(...Y) - y]; };
const shared = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
const overlap = (a, b) => { const i = shared(a, b); return i / (a[2] * a[3] + b[2] * b[3] - i); }, within = (a, b) => shared(a, b) / (a[2] * a[3]);
const oval = (x, y, a, b) => Array.from({ length: 40 }, (_, i) => [x + a * Math.cos(i * Math.PI / 20), y + b * Math.sin(i * Math.PI / 20)]);
/** A line lying at an angle: its middle, width, height and angle, as four corners. */
const corners = ({ x, y, w, h, a }) => { const c = Math.cos(a), s = Math.sin(a); return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [x + (u * c - v * s) / 2, y + (u * s + v * c) / 2]); };

/** Cells that hang together, each group with its box. */
function* islands(on, W, H) {
  const done = new Uint8Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (done[s] || !on(s)) continue;
    const cells = [s];
    done[s] = 1;
    for (let n = 0; n < cells.length; n++) { const i = cells[n], x = i % W; for (let a = x ? -1 : 0; a <= (x < W - 1 ? 1 : 0); a++) for (const b of [-W, 0, W]) { const j = i + a + b; if (j >= 0 && j < W * H && !done[j] && on(j)) { done[j] = 1; cells.push(j); } } }
    yield { cells };
  }
}
/** Evens out an outline that trembles from cell to cell; something of only a few cells keeps its form. */
function calm(g, W, H) {
  let n = 0;
  for (const v of g) n += v > 0;
  const t = new Float32Array(g.length), at = (l, i, j) => between(l[between(j, 0, H - 1) * W + between(i, 0, W - 1)], -6, 6);
  for (let k = n > 2500 ? 3 : n > 400 ? 2 : n > 90 ? 1 : 0; k--;) {
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) t[j * W + i] = (at(g, i - 1, j) + 2 * at(g, i, j) + at(g, i + 1, j)) / 4;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) g[j * W + i] = (at(t, i, j - 1) + 2 * at(t, i, j) + at(t, i, j + 1)) / 4;
  }
}
/** The outermost corners of the cells, row by row. */
function edge({ cells }, W) {
  const rows = new Map();
  for (const i of cells) { const x = i % W, y = (i - x) / W, r = rows.get(y); if (!r) rows.set(y, [x, x]); else if (x < r[0]) r[0] = x; else if (x > r[1]) r[1] = x; }
  return [...rows].flatMap(([y, [a, b]]) => [[a, y], [a, y + 1], [b + 1, y], [b + 1, y + 1]]);
}
/** The tightest box around some points, at whatever angle. Nearly level is level, and so is something too short to tell. */
function tight(l) {
  l.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (pts) => { const o = []; for (const p of pts) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }, hull = [...half(l), ...half([...l].reverse())];
  const fit = (a) => { const c = Math.cos(a), s = Math.sin(a), U = hull.map(([x, y]) => x * c + y * s), V = hull.map(([x, y]) => y * c - x * s), u = [Math.min(...U), Math.max(...U)], v = [Math.min(...V), Math.max(...V)], m = [(u[0] + u[1]) / 2, (v[0] + v[1]) / 2]; return { a, w: u[1] - u[0], h: v[1] - v[0], x: m[0] * c - m[1] * s, y: m[0] * s + m[1] * c }; };
  const flat = fit(0);
  let best = flat;
  hull.forEach((p, i) => { const q = hull[(i + 1) % hull.length]; let a = Math.atan2(q[1] - p[1], q[0] - p[0]); a -= Math.round(a / (Math.PI / 2)) * Math.PI / 2; const f = fit(a); if (f.w * f.h < best.w * best.h) best = f; });
  return Math.abs(best.a) < 0.05 || best.w * best.h > flat.w * flat.h * 0.88 || Math.max(best.w, best.h) < 1.8 * Math.min(best.w, best.h) ? flat : best;
}
/** Large letters come out in pieces: those that go on in the same line are one. */
function joined(l) {
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < l.length && !again; i++) for (let j = i + 1; j < l.length && !again; j++) {
      const a = l[i].w > l[j].w ? l[i] : l[j], b = a === l[i] ? l[j] : l[i], c = Math.cos(a.a), s = Math.sin(a.a), dx = b.x - a.x, dy = b.y - a.y, u = Math.abs(dx * c + dy * s), v = Math.abs(dy * c - dx * s);
      const bit = Math.max(b.w, b.h) < a.h && v < 0.62 * a.h && u - (a.w + b.w) / 2 < 0.45 * a.h; // a dash, a dot, the hamza over an alef
      if (a.w < a.h || (!bit && (Math.min(a.h, b.h) < 0.62 * Math.max(a.h, b.h) || v > 0.25 * Math.max(a.h, b.h) || u - (a.w + b.w) / 2 > 0.35 * Math.min(a.h, b.h) || (b.w > 1.8 * b.h && Math.abs(a.a - b.a) > 0.09)))) continue;
      const pts = [...corners(a), ...corners(b)], U = pts.map(([x, y]) => x * c + y * s), V = pts.map(([x, y]) => y * c - x * s), u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V), m = [(u0 + u1) / 2, (v0 + v1) / 2];
      l[i] = { a: a.a, w: u1 - u0, h: v1 - v0, x: m[0] * c - m[1] * s, y: m[0] * s + m[1] * c }; l.splice(j, 1); again = true;
    }
  }
  return l;
}
/** Takes specks away and fills small holes. What is left holds the point `here`, or is large. Says how many cells are on. */
function tidy(g, W, H, here) {
  const parts = [...islands((i) => g[i] > 0, W, H)], most = Math.max(...parts.map((p) => p.cells.length));
  let n = 0;
  for (const { cells } of parts) if (cells.length > most * 0.12 || cells.includes(here)) n += cells.length; else for (const i of cells) g[i] = -0.5;
  for (const { cells } of [...islands((i) => g[i] <= 0, W, H)]) if (cells.length < n * 0.12 && cells.every((i) => i % W && i % W < W - 1 && i >= W && i < W * (H - 1))) { for (const i of cells) g[i] = 0.5; n += cells.length; }
  return n;
}
/** The lines where the numbers go through nothing, as closed rings with the inside on one side, so holes stay holes. In cells, finer than one. */
function rings(g, W, H) {
  const v = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : g[y * W + x]), out = [], next = new Map(), key = (x, y, d) => ((y + 1) * (W + 2) + x + 1) * 2 + d;
  const val = (x, y) => v(x, y) ?? -1e-3, put = (a, b) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); }; // outside is only just outside, so a thing that is cut off reaches the edge
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const a = val(x, y) > 0, b = val(x + 1, y) > 0, c = val(x + 1, y + 1) > 0, d = val(x, y + 1) > 0;
    if (a === b && b === c && c === d) continue;
    const T = key(x, y, 0), R = key(x + 1, y, 1), B = key(x, y + 1, 0), L = key(x, y, 1);
    if (a && c && !b && !d) { put(T, R); put(B, L); continue; } // the two that touch only at a corner
    if (b && d && !a && !c) { put(R, B); put(L, T); continue; }
    const from = a && !b ? T : b && !c ? R : c && !d ? B : L, to = !a && b ? T : !b && c ? R : !c && d ? B : L;
    put(from, to);
  }
  const spot = (k) => { const d = k % 2, n = (k - d) / 2, x = n % (W + 2) - 1, y = (n - x - 1) / (W + 2) - 1, a = val(x, y), b = d ? val(x, y + 1) : val(x + 1, y), f = a / (a - b); return d ? [x + 0.5, y + 0.5 + f] : [x + 0.5 + f, y + 0.5]; };
  while (next.size) {
    const start = next.keys().next().value, ring = [];
    for (let k = start; next.has(k);) { ring.push(spot(k)); const l = next.get(k), to = l.pop(); if (!l.length) next.delete(k); k = to; if (k === start) break; }
    if (ring.length > 5) out.push(ring);
  }
  return out;
}
/** A ring without the points nobody would miss. */
function thin(p, d) {
  const cut = (a, b) => { const [x, y] = p[a], dx = p[b][0] - x, dy = p[b][1] - y, l = Math.hypot(dx, dy); let most = 0, at = 0; for (let i = a + 1; i < b; i++) { const v = l > 1e-6 ? Math.abs(dy * (p[i][0] - x) - dx * (p[i][1] - y)) / l : Math.hypot(p[i][0] - x, p[i][1] - y); if (v > most) { most = v; at = i; } } return most > d ? [...cut(a, at), ...cut(at, b)] : [p[a]]; };
  const half = p.length >> 1;
  return p.length < 8 ? p : [...cut(0, half), ...cut(half, p.length - 1), p.at(-1)];
}

if (process.parentPort) {
  const S = new Spotter();
  let line = Promise.resolve();
  process.parentPort.on('message', ({ data: { id, what, args } }) => { // one after the other: each takes all the threads there are
    line = line.then(async () => { try { const v = await S[what](...args); process.parentPort.postMessage({ id, v: what === 'see' ? true : v }); } catch (e) { process.parentPort.postMessage({ id, wrong: String(e?.message || e) }); } });
  });
}
module.exports = { Spotter };
