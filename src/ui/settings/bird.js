'use strict';
/* The hummingbird from the icon, in its own felt pieces, so it can look, flap, sleep and fly.
   Units are those of the icon: 0 to 100, y up. BOX is where each piece sits in a 720 px picture. */
const Bird = (() => {
  const BOX = { back1:  [440, 32, 600, 348], back2:  [420, 4, 520, 344], eye:  [476, 212, 528, 264], wing1:  [60, 252, 456, 396], wing2:  [96, 132, 460, 384], body:  [116, 156, 704, 676], wing3:  [196, 24, 464, 376] };
  let pics = {};
  const load = (n) => (pics[n] ||= Object.assign(new Image(), { src: `settings/bird/${n}.webp` }));
  /** Has the pieces of one colour ready, so the bird never appears in parts. */
  const ready = (tint) => Promise.all(PARTS.map(([n]) => load(piece(n, tint)).decode().catch(() => {})));
  const piece = (n, tint) => (n === 'body' || n === 'wing3' ? `red-${n}` : `${tint}-${n}`);
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* name, turning point, depth, how far it swings in flight and at rest */
  const PARTS = [['back1', 60, 50, -1.0, -46, 2.2], ['back2', 60, 50, -.7, -34, 1.6], ['body', 0, 0, 0, 0, 0], ['eye', 69.6, 66.8, .3, 0, 0], ['wing1', 66, 47, .5, 34, 2.6], ['wing2', 66, 47, .8, 44, 2.0], ['wing3', 66, 47, 1.1, 54, 1.5]];
  /** Draws it in a square of `px`, around its middle. b: look [x, y], flap 0..1, t seconds, shut 0..1 (eye), tint. */
  function draw(c, px, b) {
    const u = px / 100, k = px / 720, flap = b.flap;
    for (const [n, ox, oy, z, wide, soft] of PARTS) {
      const img = load(piece(n, b.tint)), [x0, y0, x1, y1] = BOX[n];
      if (!img.complete || !img.naturalWidth) continue;
      const X = ox * u, Y = (100 - oy) * u, w = b.t * 52, back = n.startsWith('back');
      const put = (turn, alpha) => {
        c.save(); c.globalAlpha = alpha;
        c.translate(b.look[0] * z * 2.1 * u, b.look[1] * z * 2.1 * u);
        if (n === 'eye') { c.translate(b.look[0] * .9 * u, b.look[1] * .9 * u); if (b.shut > 0) { c.translate(X, Y); c.scale(1, 1 - .92 * b.shut); c.translate(-X, -Y); } }
        if (turn) { c.translate(X, Y); c.rotate(turn * Math.PI / 180); c.translate(-X, -Y); }
        if (z > .3) { c.shadowColor = 'rgba(60,12,20,.2)'; c.shadowBlur = 1.5 * u; c.shadowOffsetY = .9 * u; c.shadowOffsetX = .5 * u; }
        c.drawImage(img, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k); c.restore();
      };
      if (!wide) { put(0, 1); continue; }
      const rest = Math.sin(b.t * 1.7 - z) * soft * (calm ? 0 : 1), at = (q) => lerp(rest, (back ? -1 : 1) * Math.abs(wide) * (.15 + .85 * Math.sin(w + q)) * (back ? .8 : 1), flap);
      if (flap > .25 && !calm) { for (const q of [-1.1, -.55, 0]) put(at(q), .34 + (q === 0 ? .3 : 0)); } else put(at(0), 1);
    }
    if (b.shut < .5) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc((70.6 + b.look[0] * 1.3) * u, (100 - 67.9 + b.look[1] * 1.3) * u, .75 * u, 0, 7); c.fill(); }
  }

  /** The living one: a canvas that goes wherever it is told, as a hummingbird would. */
  class Live {
    constructor(box, room = 380) {
      this.cv = Object.assign(document.createElement('canvas'), { className: 'bird' }); this.room = room; box.append(this.cv);
      this.x = this.y = 0; this.size = 40; this.vx = this.vy = this.vs = 0; this.to = { x: 0, y: 0, size: 40 };
      this.tint = 'red'; this.look = [0, 0]; this.face = 1; this.turn = 0; this.flap = 0; this.shut = 0; this.sleepy = false; this.eye = null; this.blinkAt = 2; this.t = 0; this.busy = 0; this.fit();
    }
    fit() { const d = Math.min(2, Math.max(1, devicePixelRatio)); if (this.d === d) return; this.d = d; this.cv.width = this.cv.height = this.room * 1.5 * d; this.cv.style.width = this.cv.style.height = `${this.room * 1.5}px`; }
    /** Where the tip of its beak is, from its middle, when it is `size` big. */
    beak(size, face = this.face) { return [face * .47 * size, -.265 * size]; }
    go(x, y, size, at = 1) { this.to = { x, y, size: size ?? this.to.size }; this.haste = at; }
    jump(x, y, size) { Object.assign(this, { x, y, size, vx: 0, vy: 0, vs: 0 }); this.go(x, y, size); }
    get near() { return Math.hypot(this.x - this.to.x, this.y - this.to.y) < 7 && Math.abs(this.size - this.to.size) < 6; }
    /** Flies there, drinks, and calls back. */
    async sip(x, y, size) {
      const mine = ++this.busy, face = x < this.x ? -1 : 1, [bx, by] = this.beak(size, face), old = { ...this.to };
      this.aim = face; this.go(x - bx, y - by, size, 1.5);
      const end = performance.now() + 1500;
      while (!this.near && performance.now() < end && mine === this.busy) await new Promise(requestAnimationFrame);
      if (mine !== this.busy) return null;
      await new Promise((r) => setTimeout(r, 170));
      return () => { if (mine === this.busy) { this.aim = 0; this.go(old.x, old.y, old.size, 1); } };
    }
    /** Once around, for the fun of it. */
    async loop(rx, ry, cx, cy) {
      const mine = ++this.busy, old = { ...this.to }, s = performance.now(), T = 1500;
      while (mine === this.busy) {
        const q = (performance.now() - s) / T; if (q >= 1) break;
        const e = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2, a = -Math.PI / 2 + e * Math.PI * 2, w = Math.sin(Math.PI * q) ** .5;
        this.aim = Math.cos(a + Math.PI / 2) < 0 ? -1 : 1;
        this.go(cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w, old.size * (1 - .55 * w), 2.4);
        await new Promise(requestAnimationFrame);
      }
      if (mine === this.busy) { this.aim = 0; this.go(old.x, old.y, old.size); }
    }
    step(dt, pointer) {
      dt = Math.min(dt, .034); this.t += dt;
      const K = 62 * (this.haste || 1), D = 13.2 * Math.sqrt(this.haste || 1), px = pointer && pointer[0] - this.x, py = pointer && pointer[1] - this.y, far = pointer ? Math.hypot(px, py) : 1e9;
      const pull = pointer && !this.aim && this.to.size > 200 ? Math.max(0, 1 - far / 520) * 26 : 0; // it leans towards what is near it
      const tx = this.to.x + (pull ? px / (far || 1) * pull : 0), ty = this.to.y + (pull ? py / (far || 1) * pull : 0);
      for (const [p, v, t] of [['x', 'vx', tx], ['y', 'vy', ty], ['size', 'vs', this.to.size]]) { this[v] += (K * (t - this[p]) - D * this[v]) * dt; this[p] += this[v] * dt; }
      const speed = Math.hypot(this.vx, this.vy), ease = 1 - Math.exp(-dt * 9);
      this.flap = lerp(this.flap, calm ? 0 : clamp((speed - 26) / 130, this.excited ? .8 : 0, 1), ease);
      const want = this.aim || (speed > 160 ? Math.sign(this.vx) : pointer && Math.abs(px) > this.size * .12 ? Math.sign(px) : Math.sign(this.face) || 1);
      this.face = lerp(this.face, want, 1 - Math.exp(-dt * 13));
      const dir = pointer && far > this.size * .2 && !this.sleepy ? clamp((Math.atan2(py, Math.abs(px)) + .26) * .62, -.5, .55) : 0;
      this.turn = lerp(this.turn, clamp(dir * (this.flap > .5 ? .3 : 1) + clamp(Math.abs(this.vx) / 2600, 0, .3), -.55, .6), 1 - Math.exp(-dt * 7));
      const l = pointer ? [clamp(px * Math.sign(this.face) / 260, -1, 1), clamp(py / 260, -1, 1)] : [0, 0];
      this.look = this.look.map((v, i) => lerp(v, l[i], ease));
      if (this.t > this.blinkAt) this.blinkAt = this.t + 2 + Math.random() * 4;
      const wink = clamp(1 - Math.abs(this.blinkAt - this.t - .1) / .1, 0, 1);
      this.shut = this.sleepy ? lerp(this.shut, 1, ease) : wink > 0 ? wink : lerp(this.shut, 0, ease);
      this.paint();
    }
    paint() {
      const { cv, d, room } = this, W = room * 1.5, c = cv.getContext('2d'), s = Math.min(this.size, room), bob = calm ? 0 : Math.sin(this.t * 2.1) * s * .012 * (1 + this.flap * 2);
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, W);
      c.translate(W / 2, W / 2 + bob); c.scale((Math.abs(this.face) < .08 ? .08 : this.face) * 1, 1); c.rotate(this.turn); c.translate(-s / 2, -s / 2);
      draw(c, s, this);
      cv.style.transform = `translate(${this.x - W / 2}px,${this.y - W / 2}px)`;
    }
  }
  return { draw, Live, ready, clamp, lerp, rest: () => { pics = {}; } };
})();
