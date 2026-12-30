'use strict';
/* What the blur knows of a clip beyond what the page told: lines of text inside pictures and videos, faces, and the outline of whatever is
   under the pointer. The main process finds them (src/main/spot.js); this asks at the right moment and keeps the answers. Everything here is in the
   page's own pixels, like the clip's words and pictures; `k` is how many of the clip's pixels make one of those. `ask(what, ...)` answers null when
   nothing can be told, `news` is called when something was found. */
window.Seen = class Seen {
  static LEAST = 80; // a smaller picture is one thing
  static AHEAD = 8; // so many pictures are looked at before the pointer gets there

  constructor(clip, k, ask, news) {
    Object.assign(this, { clip, k, ask, news, lines: [], faces: [], shape: null, wish: null, busy: false, over: false });
    const { w, h, words } = clip, [pics, frames] = [clip.pics, clip.frames || []].map((l) => l.filter((r) => !clip.ground?.includes(r))), bare = !clip.pics.length && !words.length;
    this.parts = [];
    for (const r of [...pics, ...frames, ...(bare ? [[0, 0, w, h]] : [])].sort((a, b) => b[2] * b[3] - a[2] * a[3])) if (Math.min(r[2], r[3]) >= Seen.LEAST && !this.parts.some((o) => Seen.same(o.r, r))) this.parts.push({ r, px: r.map((v) => v * k) });
  }
  static same(a, b, much = 0.9) { const i = Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1])); return i > much * Math.max(a[2] * a[3], b[2] * b[3]); }
  static has([x, y, w, h], p, m = 0) { return p[0] >= x - m && p[0] <= x + w + m && p[1] >= y - m && p[1] <= y + h + m; }
  static box(o) { const l = o.flat(), X = l.map((p) => p[0]), Y = l.map((p) => p[1]), x = Math.min(...X), y = Math.min(...Y); return [x, y, Math.max(...X) - x, Math.max(...Y) - y]; }
  /** Whether a point is inside an outline; its holes are not. */
  static inside(o, [x, y]) { let on = false; for (const q of o) for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [c, d] = q[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; }
  static area(o) { return Math.abs(o.reduce((s, q) => s + q.reduce((a, [x, y], i) => { const [u, v] = q[(i + 1) % q.length]; return a + x * v - u * y; }, 0) / 2, 0)); }
  /** An outline cut off at the edges of a box. */
  static trim(o, [x, y, w, h]) {
    const cut = (q, d, at, s) => q.flatMap((a, i) => { const b = q[(i + 1) % q.length], on = (a[d] - at) * s >= 0, off = (b[d] - at) * s < 0, f = (at - a[d]) / (b[d] - a[d]), m = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; return on ? (off ? [a, m] : [a]) : off ? [] : [m]; });
    return o.map((q) => cut(cut(cut(cut(q, 0, x, 1), 0, x + w, -1), 1, y, 1), 1, y + h, -1)).filter((q) => q.length > 2);
  }
  static path(o, z = 1) { return o.map((q) => `M${q.map(([x, y]) => `${Math.round(x * z * 10) / 10} ${Math.round(y * z * 10) / 10}`).join('L')}Z`).join(''); }
  /** An outline as the editor takes it; a level box is just a box. */
  thing(o, more) {
    const all = o.map((q) => q.map(([x, y]) => [x / this.k, y / this.k])), r = Seen.box(all), q = all[0], level = all.length === 1 && q.length === 4 && Math.abs(q[0][1] - q[1][1]) < 0.6 && Math.abs(q[0][0] - q[3][0]) < 0.6;
    return { rects: [r], ...(!level && { o: all }), area: level ? r[2] * r[3] : Seen.area(all), ...more };
  }

  /** Begins once the blur is in hand; whoever only draws never wakes the finder. */
  async start() {
    if (this.on || this.over) return;
    this.on = true;
    const pics = this.clip.pics.map((r) => r.map((v) => v * this.k)), { words } = this.clip;
    const told = (t) => { const [x, y, w, h] = t.rects[0]; let s = 0; for (const { r } of words) s += Math.max(0, Math.min(x + w, r[0] + r[2]) - Math.max(x, r[0])) * Math.max(0, Math.min(y + h, r[1] + r[3]) - Math.max(y, r[1])); return s > w * h * 0.3; }; // the page knows it better
    const lines = await this.ask('lines', pics);
    if (this.over) return;
    if (!lines) { this.over = true; return; }
    this.lines = lines.map((l) => ({ ...this.thing([l.o]), h: l.h / this.k, words: l.words.map((o) => this.thing([o])) })).filter((l) => !told(l));
    this.news();
    const faces = await this.ask('faces', pics);
    if (this.over) return;
    const frame = ([x, y, w, h]) => { const m = [x + w / 2, y + h / 2].map((v) => v / this.k), l = [...this.clip.pics, ...(this.clip.frames || [])].filter((r) => Seen.has(r, m)).sort((a, b) => a[2] * a[3] - b[2] * b[3]); return (l[0] || [0, 0, this.clip.w, this.clip.h]).map((v) => v * this.k); }; // the words under a picture are none of the face's
    this.faces = (faces || []).map((f) => ({ ...f, o: Seen.trim([f.o], frame(f.r)) })).filter((f) => f.o.length).map((f) => this.thing(f.o, { pic: true, face: true, sure: f.sure })).sort((a, b) => a.area - b.area);
    this.news(); this.go();
  }
  end() { clearTimeout(this.rest); this.over = true; this.wish = null; }

  /** The faces nobody has to doubt, for hiding all at once. */
  get plain() { return this.faces.filter((f) => f.sure >= 0.8); }
  at(l, p, m = 0) { return l.find((t) => (t.o ? Seen.inside(t.o, p) : Seen.has(t.rects[0], p, m))); }
  /** The lines that make one text with this one: right above and below, and as large. */
  text(l) {
    const out = [l];
    for (let i = 0; i < out.length; i++) { const [x, y, w, h] = out[i].rects[0]; for (const o of this.lines) { const [a, b, c, d] = o.rects[0]; if (!out.includes(o) && !o.o && Math.abs(o.h - l.h) < 0.3 * l.h && Math.max(b - y - h, y - b - d) < 0.7 * l.h && Math.min(x + w, a + c) - Math.max(x, a) > 0.4 * Math.min(w, c)) out.push(o); } }
    return out;
  }
  part(p) { return this.parts.findLast((o) => Seen.has(o.r, p) && !o.blank); }

  /** The things at a point, the likeliest first, as far as they are known yet. `z` is how large the clip is shown; `held`: the wheel chose one of them, and it stays while the pointer is on it. */
  things(p, z, held) {
    const part = this.part(p), s = this.shape;
    if (!part || !this.on || this.over) { this.wish = null; return []; }
    const near = s?.part === part && Math.hypot(p[0] - s.p[0], p[1] - s.p[1]) * z, on = s?.part === part && (near < 3 || (held && (held.o ? Seen.inside(held.o, p) : Seen.has(held.rects[0], p)))), main = s?.part === part && s.list[0];
    if (on) { this.wish = null; clearTimeout(this.rest); return s.list; }
    if (main && !main.wide && (main.o ? Seen.inside(main.o, p) : Seen.has(main.rects[0], p))) { // still on the same thing: it stays lit, and only when the pointer rests is it asked whether something smaller lies there
      if (!this.next || Math.hypot(p[0] - this.next[0], p[1] - this.next[1]) * z > 2) { this.next = p; clearTimeout(this.rest); this.rest = setTimeout(() => { this.next = null; if (this.over || this.shape !== s) return; this.wish = { p, part }; this.go(); }, 160); }
      this.wish = null; return s.list;
    }
    clearTimeout(this.rest); this.next = null;
    this.wish = { p, part }; this.go();
    return [];
  }
  /** What fills its box, such as a card or a window in a picture of a screen, is that box, with straight sides. */
  plainly(t) { const [, , w, h] = t.rects[0]; return t.o && t.area > w * h * 0.92 ? { ...t, o: undefined, area: w * h } : t; }
  /** A thing in a picture holds no texts or pictures of the page; what does is the page's own ground. */
  crowded(t) {
    const { words, pics } = this.clip, part = this.asked, [x, y, w, h] = t.rects[0], mid = ([a, b, c, d]) => [a + c / 2, b + d / 2], on = (r) => { const m = mid(r); return Seen.has([x, y, w, h], m) && (!t.o || Seen.inside(t.o, m)); };
    return words.filter((q) => on(q.r)).length > 3 || (t.o && this.lines.filter((q) => on(q.rects[0])).length > 5) || pics.some((r) => r !== part?.r && r[2] * r[3] < w * h * 0.8 && Math.min(r[2], r[3]) > 14 && on(r));
  }
  /** Whether an answer is about to come, so that what lit up before can stay until then. */
  get soon() { return !!this.wish?.part.ready || !!this.asking?.ready; }
  /** Waits for that answer, but never long. */
  settled() { return this.soon ? Promise.race([new Promise((r) => { (this.waits ||= []).push(r); }), new Promise((r) => setTimeout(r, 700))]) : null; }

  async go() {
    if (this.busy) return;
    this.busy = true;
    while (!this.over) {
      const next = this.wish?.part || this.parts.slice(0, Seen.AHEAD).find((o) => !o.ready && !o.blank);
      if (!next) break;
      if (!next.ready) { if (await this.ask('see', next.px)) next.ready = true; else next.blank = true; continue; }
      const { p, part } = this.wish;
      this.wish = null; this.asking = this.asked = part;
      const l = await this.ask('at', part.px, p.map((v) => v * this.k));
      this.asking = null;
      if (this.over) break;
      const list = (l || []).map((t) => this.plainly(this.thing(t.o, { pic: true, wide: t.wide, frame: part.r }))).filter((t) => !this.crowded(t)), was = this.shape, a = list[0], b = was?.part === part && was.list[0];
      this.shape = a && b && a.wide === b.wide && Seen.same(a.rects[0], b.rects[0], 0.78) && Math.abs(a.area / b.area - 1) < 0.25 ? { ...was, p } : { part, p, list }; // the same thing again keeps its outline, or it would tremble
      if (!this.wish) { for (const r of this.waits || []) r(); this.waits = null; }
      this.news();
    }
    this.busy = false;
  }
};
