'use strict';
/* Drawing on a clip: it comes out of the little picture at the circle and lies in the middle of the screen. Pen, arrow, box, text,
   and a blur that knows what is in the picture: one click on a text or a picture blurs all of it, and one more brings it back.
   Everything is kept as marks beside the untouched clip, so it can be changed again later. `D` is what it needs of the bar (app.js),
   `clip` is what the main process knows: src, words, pics, marks, and w and h, the clip's size in the page's own pixels. */
window.Draw = class Draw {
  static tool = 'pen';
  static colour = '#ff3b30';
  static TOOLS = { pen: ['Draw', 'D'], arrow: ['Arrow', 'A'], box: ['Box', 'B'], text: ['Text', 'T'], blur: ['Blur', 'U'] };
  static ICONS = {
    pen: '<path d="M4 17c2.500-7 5-11 7-10.500 2.500.7-2.500 9 .2 9.700 2.200.5 3.300-4.700 5.300-4.200 1.600.4.500 3.500 3.500 3.500"/>', arrow: '<path d="M5 19 19 5M9.500 5H19v9.500"/>', box: '<rect x="4" y="6" width="16" height="12" rx="2.500"/>', text: '<path d="M5.500 7.500V5h13v2.500M12 5v14M9.500 19h5"/>',
    blur: '<path d="M12 3.500c3.500 4 6 6.800 6 10a6 6 0 0 1-12 0c0-3.200 2.500-6 6-10Z"/><path d="M9 12h.01M12 12h.01M15 12h.01M9.500 15h.01M12 15h.01M14.500 15h.01M12 9h.01" stroke-width="2.300"/>',
    undo: '<path d="M8.500 5 4.500 9l4 4M5 9h9a5 5 0 0 1 0 10h-3"/>', redo: '<path d="m15.500 5 4 4-4 4M19 9h-9a5 5 0 0 0 0 10h3"/>',
  };
  static COLOURS = { '#ff3b30': 'Red', '#ffcc00': 'Yellow', '#34c759': 'Green', '#0a84ff': 'Blue', '#ffffff': 'White', '#161616': 'Black' };

  constructor(D, clip, from) {
    Object.assign(this, { D, clip, from, marks: clip.marks || [], back: [], ahead: [], sel: -1, blurs: new WeakMap() });
    this.was = JSON.stringify(this.marks);
    const box = this.box = Object.assign(document.createElement('div'), { id: 'draw', tabIndex: -1 }), svg = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${Draw.ICONS[n]}</svg>`;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Draw on the clip');
    box.innerHTML = `<div class="dim"></div><div class="board"><canvas></canvas><div class="hit"></div></div><div class="kit" role="toolbar" aria-label="Tools"><div>${Object.entries(Draw.TOOLS).map(([k, [n, key]]) => `<button data-tool="${k}" aria-label="${n}" title="${n} (${key})">${svg(k)}</button>`).join('')}</div><div class="hues" role="group" aria-label="Colour">${Object.entries(Draw.COLOURS).map(([c, n]) => `<button data-hue="${c}" aria-label="${n}" title="${n}"><u style="background:${c}"></u></button>`).join('')}</div><div><button data-do="undo" aria-label="Undo" title="Undo (Ctrl+Z)">${svg('undo')}</button><button data-do="redo" aria-label="Redo" title="Redo (Ctrl+Y)">${svg('redo')}</button></div><div class="end"><button class="ok" data-do="note" title="Keep it in Notes for good">Save to Notes</button><button class="ok" data-do="save" title="Keep it as a picture file (Ctrl+S)">Save</button><button class="ok" data-do="copy" title="Ready to paste (Ctrl+C)">Copy</button></div></div><p class="say" role="status"></p>`;
    [this.dim, this.board, this.kit, this.word] = box.children;
    [this.canvas, this.hit] = this.board.children;
    this.pen = this.canvas.getContext('2d');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.keys = (e) => this.key(e); this.fit_ = () => this.fit();
    this.kit.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.press(b.dataset); });
    this.board.addEventListener('pointerdown', (e) => this.down(e));
    this.board.addEventListener('pointermove', (e) => { if (!this.held) this.over(e); });
    this.board.addEventListener('pointerleave', () => this.show(null));
    this.dim.addEventListener('click', (e) => { const r = this.board.getBoundingClientRect(), m = 40; if (this.input) return this.typed(); if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) this.close(); }); // a slip just off the edge closes nothing
  }

  async open() {
    this.img = new Image();
    this.img.src = this.clip.src;
    try { await this.img.decode(); } catch { return false; }
    this.clip.w ||= this.img.naturalWidth; this.clip.h ||= this.img.naturalHeight;
    this.canvas.width = this.img.naturalWidth; this.canvas.height = this.img.naturalHeight;
    this.k = this.canvas.width / this.clip.w; // picture pixels for each of the page's
    this.groups = this.gather();
    this.D.app.append(this.box);
    addEventListener('keydown', this.keys, true); addEventListener('resize', this.fit_);
    this.fit(); this.pick(Draw.tool); this.box.focus({ preventScroll: true });
    this.fly(this.from, false);
    return true;
  }

  /* ---------- the window ---------- */
  fit() {
    const W = this.box.clientWidth, H = this.box.clientHeight, { w, h } = this.clip, z = this.z = Math.min((W - 120) / w, (H - 190) / h, Math.max(1, Math.min(2.5, 640 / w))), x = (W - w * z) / 2, y = (H - 90 - h * z) / 2;
    Object.assign(this.board.style, { left: `${x}px`, top: `${y}px`, width: `${w * z}px`, height: `${h * z}px` });
    this.kit.style.top = `${y + h * z + 22}px`;
    this.word.style.top = `${y + h * z + 92}px`;
    if (this.input) this.dress();
  }
  /** The picture between its place at the circle and the middle. */
  fly(r, away) {
    const c = this.board.getBoundingClientRect(), calm = this.calm.matches, small = r && { transform: `translate(${r.left - c.left}px,${r.top - c.top}px) scale(${r.width / c.width},${r.height / c.height})` }, o = { duration: calm ? 1 : away ? 260 : 340, easing: 'cubic-bezier(.3,1,.4,1)', fill: away ? 'forwards' : 'backwards' }, way = away ? 'reverse' : 'normal';
    for (const e of [this.dim, this.kit, this.word]) e.animate([{ opacity: 0 }, { opacity: 1 }], { ...o, direction: way });
    return this.board.animate(small ? [small, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }], { ...o, direction: way }).finished.catch(() => {});
  }
  /** What was drawn is always kept. `how` is 'save' for a file as well, 'copy' to have it ready to paste, 'note' for a card in Notes too, or nothing. */
  async close(how) {
    if (this.closing) return;
    this.closing = true;
    this.typed(); this.show(null);
    removeEventListener('keydown', this.keys, true); removeEventListener('resize', this.fit_);
    const now = JSON.stringify(this.marks), same = now === this.was;
    this.sel = -1; this.paint();
    const png = !same && this.marks.length ? this.canvas.toDataURL('image/png') : '', L = this.marks.filter((m) => m.t === 'blur').flatMap((m) => m.r);
    const hidden = this.clip.words.flatMap(({ r: [x, y, w, h] }, i) => (L.some((r) => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]) ? [i] : [])); // touched at all counts, so no half-hidden word can be found by a search
    const saved = this.D.save(same ? null : this.marks, png, hidden, how);
    await this.fly(how === 'save' ? null : this.D.home(this.clip.w / this.clip.h, how), true); // a saved one is in its folder, so it doesn't go to the circle
    this.box.remove();
    this.D.closed(await saved, how);
  }

  /* ---------- tools, colours and going back ---------- */
  press(d) {
    if (d.tool) { this.typed(); this.pick(d.tool); }
    if (d.hue) this.hue(d.hue);
    if (d.do === 'undo') this.step(this.back, this.ahead);
    if (d.do === 'redo') this.step(this.ahead, this.back);
    if (['save', 'copy', 'note'].includes(d.do)) this.close(d.do);
  }
  pick(t) {
    Draw.tool = t; this.sel = -1;
    this.board.dataset.tool = t;
    this.word.textContent = t === 'blur' ? 'Click a text or a picture to blur it, or draw a box over anything' : '';
    this.show(null); this.refresh();
  }
  hue(c) {
    Draw.colour = c;
    const m = this.marks[this.sel];
    if (this.input) this.dress(); else if (m?.c) this.change(this.marks.map((x) => (x === m ? { ...m, c } : x)));
    this.refresh();
  }
  refresh() {
    for (const b of this.kit.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === Draw.tool);
    for (const b of this.kit.querySelectorAll('[data-hue]')) b.setAttribute('aria-pressed', b.dataset.hue === Draw.colour);
    this.kit.classList.toggle('plain', Draw.tool === 'blur');
    this.kit.querySelector('[data-do=undo]').disabled = !this.back.length; this.kit.querySelector('[data-do=redo]').disabled = !this.ahead.length;
    this.paint();
  }
  /** Marks are never changed in place, so every earlier state can simply be kept. */
  change(marks) { this.back.push(this.marks); this.ahead = []; this.marks = marks; this.refresh(); }
  step(from, to) { if (this.input) return this.typed(); if (!from.length) return; to.push(this.marks); this.marks = from.pop(); this.sel = -1; this.show(null); this.refresh(); }
  key(e) {
    e.stopImmediatePropagation();
    const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
    if (cmd && (k === 's' || (k === 'c' && !this.input))) { e.preventDefault(); return this.close(k === 's' ? 'save' : 'copy'); }
    if (this.input) { if (k === 'escape' || (k === 'enter' && cmd)) { e.preventDefault(); this.typed(); } return; }
    if (cmd && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); return this.step(this.ahead, this.back); }
    if (cmd && k === 'z') { e.preventDefault(); return this.step(this.back, this.ahead); }
    if (cmd || e.altKey) return;
    if (k === 'escape') { e.preventDefault(); return this.close(); }
    if ((k === 'delete' || k === 'backspace') && this.marks[this.sel]) { e.preventDefault(); const m = this.marks[this.sel]; this.sel = -1; return this.change(this.marks.filter((x) => x !== m)); }
    const t = Object.keys(Draw.TOOLS).find((x) => Draw.TOOLS[x][1].toLowerCase() === k);
    if (t) { e.preventDefault(); this.pick(t); }
  }

  /* ---------- the pointer ---------- */
  at(e) { const r = this.board.getBoundingClientRect(); return [(e.clientX - r.left) / this.z, (e.clientY - r.top) / this.z]; }
  inside([x, y]) { return [Math.max(0, Math.min(this.clip.w, x)), Math.max(0, Math.min(this.clip.h, y))]; }
  over(e) {
    const p = this.at(e);
    if (Draw.tool === 'blur') return this.show(this.find(p));
    this.board.classList.toggle('grab', this.grab(p) >= 0);
  }
  down(e) {
    if (e.button || this.closing || e.target.closest('textarea,.size')) return;
    if (this.input) { this.typed(); if (Draw.tool === 'text') return e.preventDefault(); }
    e.preventDefault();
    this.box.focus({ preventScroll: true });
    const p0 = this.at(e), t = Draw.tool, s = 4 / this.z, c = Draw.colour, g = t === 'blur' ? -1 : this.grab(p0), old = this.marks, was = old[g];
    let mark = null, far = false;
    this.held = true;
    this.sel = g;
    if (was) { Draw.colour = was.c; this.refresh(); }
    this.board.setPointerCapture(e.pointerId);
    if (t === 'pen' && !was) mark = { t: 'pen', c, s, p: [p0] };
    const mv = (m) => {
      const p = this.at(m);
      far ||= Math.hypot(p[0] - p0[0], p[1] - p0[1]) * this.z > 5;
      if (mark?.t === 'pen') { for (const q of m.getCoalescedEvents?.() || [m]) mark.p.push(this.at(q)); if (mark.p.length < 3) mark.p.push(p); return this.paint(mark); }
      if (!far) return;
      if (was) { mark = this.move(was, p0, p); this.marks = old.map((x) => (x === was ? mark : x)); return this.paint(); }
      if (t === 'arrow') mark = { t, c, s: s * 1.2, a: p0, b: m.shiftKey ? this.straight(p0, p) : p };
      if (t === 'box') mark = { t, c, s, r: this.rect(p0, p) };
      if (t === 'blur') return this.show({ rects: [this.rect(this.inside(p0), this.inside(p))], free: true });
      this.paint(mark);
    };
    const up = (u) => {
      this.board.removeEventListener('pointermove', mv); this.board.removeEventListener('lostpointercapture', up);
      this.held = false;
      const p = this.last || p0;
      if (was) { this.marks = old; if (far) this.change(old.map((x) => (x === was ? mark : x))); else if (was.t === 'text') this.type(was); else this.paint(); return; }
      if (t === 'text') return this.type(null, p0);
      if (t === 'blur') { const hit = far ? this.cover(this.rect(this.inside(p0), this.inside(p))) : this.find(p0); if (hit) this.blur(hit); else if (!far) this.tell('Nothing to blur right there. Draw a box over it instead.'); return this.show(null); }
      if (mark && (t === 'pen' || far)) { if (t === 'pen') mark = { ...mark, p: this.thin(mark.p) }; this.change([...this.marks, mark]); this.sel = t === 'pen' ? -1 : this.marks.length - 1; }
    };
    this.last = null;
    this.board.addEventListener('pointermove', (this.track_ = (m) => { this.last = this.at(m); }), { signal: (this.stop = new AbortController()).signal });
    this.board.addEventListener('pointermove', mv);
    this.board.addEventListener('lostpointercapture', (u) => { this.stop.abort(); up(u); }, { once: true });
  }
  rect(a, b) { return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; }
  straight(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4)) * Math.PI / 4; return [a[0] + d * Math.cos(w), a[1] + d * Math.sin(w)]; }
  thin(p) { const out = [p[0]]; for (const q of p) if (Math.hypot(q[0] - out.at(-1)[0], q[1] - out.at(-1)[1]) * this.z > 2.5) out.push(q); if (out.length < 2) out.push(p.at(-1)); return out.map((q) => q.map((v) => Math.round(v * 10) / 10)); }

  /* ---------- taking hold of something already drawn ---------- */
  grab(p) {
    if (Draw.tool === 'pen') return -1; // so one stroke can cross another
    const d = 9 / this.z, near = (a, b) => { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, f = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0; return Math.hypot(p[0] - a[0] - f * (b[0] - a[0]), p[1] - a[1] - f * (b[1] - a[1])) < d; };
    return this.marks.findLastIndex((m) => {
      if (m.t === 'arrow') return near(m.a, m.b);
      if (m.t === 'pen') return m.p.some((q, i) => i && near(m.p[i - 1], q));
      if (m.t === 'box') { const [x, y, w, h] = m.r, c = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; return c.some((q, i) => near(q, c[(i + 1) % 4])); }
      if (m.t === 'text') { const [x, y, w, h] = this.size(m); return p[0] > x - d && p[0] < x + w + d && p[1] > y && p[1] < y + h; }
      return false;
    });
  }
  /** An end of an arrow or a corner of a box follows the pointer; anywhere else the whole thing moves. */
  move(m, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], by = ([x, y]) => [x + dx, y + dy], close = (q) => Math.hypot(q[0] - a[0], q[1] - a[1]) * this.z < 14;
    if (m.t === 'pen') return { ...m, p: m.p.map(by) };
    if (m.t === 'text') return { ...m, x: m.x + dx, y: m.y + dy };
    if (m.t === 'arrow') return close(m.b) ? { ...m, b } : close(m.a) ? { ...m, a: b } : { ...m, a: by(m.a), b: by(m.b) };
    const [x, y, w, h] = m.r, c = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], i = c.findIndex(close);
    return { ...m, r: i < 0 ? [x + dx, y + dy, w, h] : this.rect(c[(i + 2) % 4], b) };
  }

  /* ---------- text ---------- */
  type(m, p) {
    const s = m?.s || Math.max(22 / this.z, 12), box = this.input = document.createElement('textarea'), dot = this.dot = Object.assign(document.createElement('i'), { className: 'size', title: 'Drag to change the size' });
    this.text = m ? { ...m } : { t: 'text', c: Draw.colour, s, x: p[0], y: p[1] - s * 0.65, v: '' };
    this.old = m || null;
    box.value = this.text.v; box.dir = 'auto'; box.spellcheck = false; box.setAttribute('aria-label', 'Text on the clip');
    this.board.append(box, dot);
    box.addEventListener('input', () => this.dress());
    dot.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); dot.setPointerCapture(e.pointerId);
      const { x, y } = this.text, s0 = this.text.s, far = (q) => Math.max(8, Math.hypot(q[0] - x, q[1] - y)), d0 = far(this.at(e)), mv = (q) => { this.text.s = Math.max(8, Math.min(400, s0 * far(this.at(q)) / d0)); this.dress(); };
      dot.addEventListener('pointermove', mv); dot.addEventListener('lostpointercapture', () => { dot.removeEventListener('pointermove', mv); box.focus(); }, { once: true });
    });
    this.dress(); this.paint();
    setTimeout(() => box.focus(), 0);
  }
  dress() {
    const { text: m, input: b, z } = this;
    m.v = b.value; m.c = Draw.colour;
    const [x, y, w, h] = this.size(m.v ? m : { ...m, v: ' ' });
    Object.assign(b.style, { left: `${x * z}px`, top: `${y * z}px`, width: `${(w + m.s) * z}px`, height: `${h * z + 2}px`, font: Draw.font(m.s * z), lineHeight: 1.25, color: m.c, '-webkit-text-stroke': '0' });
    b.style.setProperty('--edge', Draw.edge(m.c));
    this.dot.style.left = `${(x + w + m.s) * z}px`; this.dot.style.top = `${(y + h) * z}px`;
  }
  typed() {
    if (!this.input) return;
    const { text: m, old } = this;
    this.input.remove(); this.dot.remove(); this.input = this.dot = null; this.old = null;
    m.v = m.v.replace(/\s+$/, '');
    if (JSON.stringify(m) !== JSON.stringify(old) && (m.v || old)) this.change(old ? (m.v ? this.marks.map((x) => (x === old ? m : x)) : this.marks.filter((x) => x !== old)) : [...this.marks, m]);
    else this.paint();
  }
  static font(px) { return `600 ${px}px Onest, "Segoe UI", system-ui, sans-serif`; }
  static edge(c) { return c === '#161616' ? '#ffffff' : c === '#ffffff' || c === '#ffcc00' ? 'rgb(0 0 0/.75)' : '#ffffff'; }
  size(m) { const g = this.pen; g.save(); g.font = Draw.font(m.s); const L = m.v.split('\n'), w = Math.max(...L.map((l) => g.measureText(l).width)); g.restore(); return [m.x, m.y, w, L.length * m.s * 1.25]; }

  /* ---------- the blur that knows what is there ---------- */
  /** Every text of the page with its lines, and every picture. Smaller ones come first, so a name inside a sentence is found before the sentence. */
  gather() {
    const by = new Map(), { words, pics } = this.clip;
    words.forEach((w, i) => { for (const o of w.in) { if (!by.has(o)) by.set(o, []); by.get(o).push(i); } });
    const texts = [...by.values()].map((l) => ({ rects: this.lines(l.map((i) => words[i].r)) }));
    const all = (L, pic) => L.map((g) => ({ ...g, pic, area: g.rects.reduce((a, r) => a + r[2] * r[3], 0) })).sort((a, b) => a.area - b.area);
    return [...all(texts, false), ...all(pics.map((r) => ({ rects: [r] })), true)];
  }
  /** Words joined into one strip for each line. */
  lines(rs) {
    const out = [];
    for (const r of [...rs].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
      const o = out.find((q) => Math.min(q[1] + q[3], r[1] + r[3]) - Math.max(q[1], r[1]) > 0.5 * Math.min(q[3], r[3]) && r[0] - q[0] - q[2] < 2.5 * r[3] && q[0] - r[0] - r[2] < 2.5 * r[3]);
      if (!o) { out.push([...r]); continue; }
      const x = Math.min(o[0], r[0]), y = Math.min(o[1], r[1]);
      [o[2], o[3]] = [Math.max(o[0] + o[2], r[0] + r[2]) - x, Math.max(o[1] + o[3], r[1] + r[3]) - y]; o[0] = x; o[1] = y;
    }
    return out;
  }
  static has([x, y, w, h], p, m = 0) { return p[0] >= x - m && p[0] <= x + w + m && p[1] >= y - m && p[1] <= y + h + m; }
  /** What a click at this point would blur, or bring back. */
  find(p) {
    const on = this.marks.findLast((m) => m.t === 'blur' && m.r.some((r) => Draw.has(r, p)));
    if (on) return { rects: on.r, back: on };
    const { words } = this.clip, i = words.findIndex((w) => Draw.has(w.r, p, 2));
    /* an address, a number or a name with @ is usually the very thing to hide, so inside a longer text it goes alone */
    const own = (w) => /@|^\+?[\d(][\d().,:/-]*\d/.test(w.t) && w.t.replace(/\D/g, '').length + (w.t.includes('@') ? 9 : 0) > 2;
    if (i >= 0 && own(words[i])) {
      const near = (a, b) => own(words[b]) && words[a].in[0] === words[b].in[0] && !words[a].t.includes('@') && !words[b].t.includes('@');
      let a = i, b = i;
      while (a > 0 && near(a, a - 1)) a--;
      while (b < words.length - 1 && near(b, b + 1)) b++;
      return { rects: this.lines(words.slice(a, b + 1).map((w) => w.r)) };
    }
    return this.groups.find((g) => g.rects.some((r) => Draw.has(r, p, g.pic ? 0 : 2))) || this.look().find((g) => Draw.has(g.rects[0], p, 3)) || null;
  }
  /** A box drawn by hand, stretched to the whole of every word it mostly covers. */
  cover(r) {
    let [x, y, X, Y] = [r[0], r[1], r[0] + r[2], r[1] + r[3]];
    const [a, b, A, B] = [x, y, X, Y], flat = r[3] < 10 / this.z;
    for (const { r: [l, t, w, h] } of this.clip.words) {
      const ox = Math.min(A, l + w) - Math.max(a, l), oy = Math.min(B, t + h) - Math.max(b, t);
      if (oy < (flat ? 0 : h * 0.4) || (ox < w * 0.35 && ox < 10)) continue; // a flat stroke across a line means its words
      x = Math.min(x, l); y = Math.min(y, t); X = Math.max(X, l + w); Y = Math.max(Y, t + h);
    }
    return X - x < 4 || Y - y < 4 ? null : { rects: [[x, y, X - x, Y - y]], free: true };
  }
  blur(hit) {
    if (hit.back) return this.change(this.marks.filter((m) => m !== hit.back));
    const grow = hit.free || hit.pic ? 0 : 2;
    this.change([...this.marks, { t: 'blur', r: hit.rects.map(([x, y, w, h]) => [x - grow, y - grow, w + 2 * grow, h + 2 * grow]), big: !!hit.pic }]);
  }
  /** What the page could not tell, such as words inside a drawing or a clip from before this editor, is looked for in the picture itself:
      places with much contrast, joined sideways into lines of text or whole pictures. */
  look() {
    if (this.seen_) return this.seen_;
    const w = Math.round(this.clip.w), h = Math.round(this.clip.h), C = 4, W = Math.ceil(w / C), H = Math.ceil(h / C), busy = new Uint8Array(W * H), out = [];
    const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(this.img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, L = (i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = (y * w + x) * 4, v = L(i); if (Math.abs(v - L(i + 4)) + Math.abs(v - L(i + w * 4)) > 44) busy[(y / C | 0) * W + (x / C | 0)] = 1; }
    for (let y = 0; y < H; y++) for (let x = 0, last = -99; x < W; x++) if (busy[y * W + x]) { if (x - last > 1 && x - last <= 4) busy.fill(1, y * W + last, y * W + x); last = x; } // the gap between two words
    for (let s = 0; s < W * H; s++) {
      if (busy[s] !== 1) continue;
      const todo = [s];
      let a = W, b = H, A = 0, B = 0, n = 0;
      busy[s] = 2;
      while (todo.length) {
        const i = todo.pop(), x = i % W, y = (i - x) / W;
        n++; a = Math.min(a, x); A = Math.max(A, x); b = Math.min(b, y); B = Math.max(B, y);
        for (const [j, ok] of [[i - 1, x], [i + 1, x < W - 1], [i - W, y], [i + W, y < H - 1]]) if (ok && busy[j] === 1) { busy[j] = 2; todo.push(j); }
      }
      const cw = A - a + 1, ch = B - b + 1;
      if (cw < 2 || ch < 2 || n / (cw * ch) < 0.22) continue; // specks, lines, and frames around other things
      out.push({ rects: [[a * C, b * C, Math.min(w, cw * C), Math.min(h, ch * C)]], pic: ch * C > 90, area: cw * ch });
    }
    return (this.seen_ = out.sort((x, y) => x.area - y.area));
  }
  /** Lights up what would be blurred. */
  show(hit) {
    const k = hit ? JSON.stringify(hit.rects) + !!hit.back : '';
    if (k === this.shown) return;
    this.shown = k;
    this.board.classList.toggle('can', !!hit);
    this.hit.className = `hit ${hit?.back ? 'back' : ''} ${hit?.free ? 'free' : ''}`;
    this.hit.innerHTML = hit ? hit.rects.map(([x, y, w, h]) => `<i style="left:${x * this.z - 3}px;top:${y * this.z - 3}px;width:${w * this.z + 6}px;height:${h * this.z + 6}px"></i>`).join('') : '';
  }
  tell(t) { this.word.textContent = t; clearTimeout(this.quiet); this.quiet = setTimeout(() => { if (!this.closing) this.pick(Draw.tool); }, 2600); }

  /* ---------- painting ---------- */
  paint(more) {
    const g = this.pen, { k } = this, all = more ? [...this.marks, more] : this.marks;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.img, 0, 0);
    for (const m of all) if (m.t === 'blur') for (const { c, x, y } of this.soft(m)) g.drawImage(c, x, y);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.lineCap = g.lineJoin = 'round';
    for (const m of all) {
      if (m === this.old) continue; // it is being typed
      g.strokeStyle = g.fillStyle = m.c; g.lineWidth = m.s;
      if (m.t === 'pen') { const p = m.p; g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(...p.at(-1)); g.stroke(); }
      if (m.t === 'box') { g.beginPath(); g.roundRect(...m.r, Math.min(m.s * 2, m.r[2] / 2, m.r[3] / 2)); g.stroke(); }
      if (m.t === 'arrow') { const [a, b] = [m.a, m.b], d = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]), l = Math.min(m.s * 4.2, d * 0.6); g.beginPath(); g.moveTo(...a); g.lineTo(...b); for (const s of [-1, 1]) { g.moveTo(...b); g.lineTo(b[0] - l * Math.cos(w + s * 0.6), b[1] - l * Math.sin(w + s * 0.6)); } g.stroke(); }
      if (m.t === 'text') { g.font = Draw.font(m.s); g.textBaseline = 'alphabetic'; const [x, , w] = this.size(m); g.lineWidth = m.s * 0.16; g.strokeStyle = Draw.edge(m.c); m.v.split('\n').forEach((t, i) => { const right = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(t); g.direction = right ? 'rtl' : 'ltr'; g.textAlign = 'start'; const at = [right ? x + w : x, m.y + m.s * (0.95 + i * 1.25)]; g.strokeText(t, ...at); g.fillText(t, ...at); }); }
    }
  }
  /** Blurred for good: only a few rounded averages of the original are left, fewer than a text has letters, so it cannot be read back out of them. */
  soft(m) {
    if (this.blurs.has(m)) return this.blurs.get(m);
    const { k, img } = this, out = m.r.flatMap(([x, y, w, h]) => {
      const X = Math.max(0, Math.floor(x * k)), Y = Math.max(0, Math.floor(y * k)), W = Math.min(img.naturalWidth, Math.ceil((x + w) * k)) - X, H = Math.min(img.naturalHeight, Math.ceil((y + h) * k)) - Y;
      if (W < 1 || H < 1) return [];
      const line = Math.min(...this.clip.words.filter(({ r }) => r[0] < x + w && r[0] + r[2] > x && r[1] < y + h && r[1] + r[3] > y).map((q) => q.r[3]), 1e9), cell = Math.max(m.big ? Math.min(W, H) / 6 : 0, line < 1e9 ? line * k * 0.6 : Math.min(H * 0.6, 26 * k), 8 * k), cols = Math.max(1, Math.round(W / cell / (m.big ? 1 : 2))), rows = Math.max(1, Math.round(H / cell));
      const read = new OffscreenCanvas(W, H), r = read.getContext('2d', { willReadFrequently: true });
      r.drawImage(img, X, Y, W, H, 0, 0, W, H);
      const d = r.getImageData(0, 0, W, H).data, few = new OffscreenCanvas(cols, rows), f = few.getContext('2d'), to = f.createImageData(cols, rows), sum = new Float64Array(cols * rows * 4);
      for (let j = 0, i = 0; j < H; j++) { const row = Math.min(rows - 1, j * rows / H | 0) * cols; for (let q = 0; q < W; q++, i += 4) { const o = (row + Math.min(cols - 1, q * cols / W | 0)) * 4; sum[o] += d[i]; sum[o + 1] += d[i + 1]; sum[o + 2] += d[i + 2]; sum[o + 3]++; } }
      for (let i = 0; i < sum.length; i += 4) { for (let q = 0; q < 3; q++) to.data[i + q] = Math.round(sum[i + q] / sum[i + 3] / 10) * 10; to.data[i + 3] = 255; }
      f.putImageData(to, 0, 0);
      const c = new OffscreenCanvas(W, H), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.beginPath(); g.roundRect(0, 0, W, H, Math.min(5 * k, W / 2, H / 2)); g.clip();
      g.drawImage(few, 0, 0, W, H);
      return [{ c, x: X, y: Y }];
    });
    this.blurs.set(m, out);
    return out;
  }
};
