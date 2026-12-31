'use strict';
/* Drawing on a clip: it comes out of the little picture at the circle and lies in the middle of the screen. Pen, arrow, box, text,
   and a blur that knows what is in the picture: one click on a name, a text, a face, a thing or a picture blurs all of it, and one more brings it
   back. What is inside pictures it is told by seen.js.
   Right above the tools stand the choices of the one in use; above the clip, the cross that leaves without keeping anything.
   Everything is kept as marks beside the untouched clip, so it can be changed again later. `D` is what it needs of the bar (app.js),
   `clip` is what the main process knows: src, words, pics, boxes, marks, and w and h, the clip's size in the page's own pixels. */
window.Draw = class Draw {
  static tool = 'pen';
  static colour = '#ff3b30';
  static TOOLS = { pen: ['Draw', 'D'], arrow: ['Arrow', 'A'], box: ['Shapes', 'B'], text: ['Text', 'T'], blur: ['Blur', 'U'] };
  static ICONS = {
    pen: '<path d="M4 17c2.500-7 5-11 7-10.500 2.500.7-2.500 9 .2 9.700 2.200.5 3.300-4.700 5.300-4.200 1.600.4.500 3.500 3.500 3.500"/>', arrow: '<path d="M5 19 19 5M9.500 5H19v9.500"/>', shut: '<path d="m6 6 12 12M18 6 6 18"/>', text: '<path d="M5.500 7.500V5h13v2.500M12 5v14M9.500 19h5"/>',
    blur: '<path d="M12 3.500c3.500 4 6 6.800 6 10a6 6 0 0 1-12 0c0-3.200 2.500-6 6-10Z"/><path d="M9 12h.01M12 12h.01M15 12h.01M9.500 15h.01M12 15h.01M14.500 15h.01M12 9h.01" stroke-width="2.300"/>',
    undo: '<path d="M8.500 5 4.500 9l4 4M5 9h9a5 5 0 0 1 0 10h-3"/>', redo: '<path d="m15.500 5 4 4-4 4M19 9h-9a5 5 0 0 0 0 10h3"/>',
  };
  /* the shapes, each in a box of 24; the tool's own icon is the one in use */
  static SHAPES = { rect: 'Square', round: 'Rounded', oval: 'Circle', tri: 'Triangle', diamond: 'Diamond', star: 'Star', bubble: 'Speech bubble' };
  /** What was chosen last, kept for the next clip. `k` and `v` are the kind of blur and its strength, from 0 to 100. */
  static look = { shape: 'rect', fill: false, edge: true, k: 'smooth', v: 50, ...(() => { try { return JSON.parse(localStorage.getItem('draw')); } catch { return null; } })() };
  static choose(o) { Object.assign(Draw.look, o); try { localStorage.setItem('draw', JSON.stringify(Draw.look)); } catch {} }
  static LOW = 76; // from the clip down to the tools, with the choices between them
  static COLOURS = { '#ff3b30': 'Red', '#ffcc00': 'Yellow', '#34c759': 'Green', '#0a84ff': 'Blue', '#ffffff': 'White', '#161616': 'Black' };

  constructor(D, clip, from) {
    Object.assign(this, { D, clip, from, marks: clip.marks || [], back: [], ahead: [], sel: -1, blurs: new WeakMap() });
    this.was = JSON.stringify(this.marks);
    const box = this.box = Object.assign(document.createElement('div'), { id: 'draw', tabIndex: -1 }), svg = Draw.svg;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Draw on the clip');
    box.innerHTML = `<div class="dim"></div><div class="board"><canvas></canvas><div class="hit"></div><div class="dots"></div><button class="bin" aria-label="Remove this" data-key="Del" hidden>${svg('shut')}</button></div><div class="low"><div class="with" role="group" aria-label="Choices of this tool"></div><div class="kit" role="toolbar" aria-label="Tools"><div>${Object.entries(Draw.TOOLS).map(([k, [n, key]]) => `<button data-tool="${k}" aria-label="${n}" data-key="${key}">${svg(k)}</button>`).join('')}</div><div class="hues" role="group" aria-label="Colour">${Object.entries(Draw.COLOURS).map(([c, n]) => `<button data-hue="${c}" aria-label="${n}"><u style="background:${c}"></u></button>`).join('')}</div><div><button data-do="undo" aria-label="Undo" data-key="Ctrl+Z">${svg('undo')}</button><button data-do="redo" aria-label="Redo" data-key="Ctrl+Y">${svg('redo')}</button></div><div class="fds" role="group" aria-label="Keep it in a folder">${D.folds()}</div><div class="end"><button class="ok" data-do="note">Add to Notes</button><button class="ok rd" data-do="save" aria-label="Download">${D.ic('down')}</button><button class="ok rd" data-do="copy" aria-label="Copy">${D.ic('copy')}</button></div></div><div class="post"></div></div><p class="say" role="status"></p><div class="top"><button data-do="tell" aria-label="Report">${D.ic('report')}</button><button data-do="leave" aria-label="Leave without keeping this">${svg('shut')}</button></div>`;
    [this.dim, this.board, this.low, this.word, this.top] = box.children;
    [this.canvas, this.hit, this.dots, this.bin] = this.board.children;
    [this.with, this.kit, this.post] = this.low.children;
    this.pen = this.canvas.getContext('2d');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.keys = (e) => this.key(e); this.fit_ = () => { this.fit(); this.paint(); };
    for (const l of [this.low, this.top]) l.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.press(b.dataset, b); });
    /* the name of what is under the pointer, one at a time and always above it */
    for (const l of [this.low, this.top, this.bin]) { for (const k of ['pointerover', 'focusin']) l.addEventListener(k, (e) => { const b = e.target.closest('button[aria-label]'); D.name(b && !b.disabled && (k === 'pointerover' || b.matches(':focus-visible')) ? b : null); }); for (const k of ['pointerleave', 'focusout']) l.addEventListener(k, () => D.name(null)); }
    for (const l of [this.with, this.kit.querySelector('.hues')]) l.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // a text being typed goes on
    this.with.addEventListener('input', (e) => this.dial({ v: +e.target.value }, true));
    this.with.addEventListener('change', (e) => this.dial({ v: +e.target.value }));
    this.board.addEventListener('wheel', (e) => { if (Draw.tool !== 'blur' || this.held) return; e.preventDefault(); this.more(e.deltaY < 0 ? 1 : -1, this.at(e)); }, { passive: false });
    this.bin.addEventListener('pointerdown', (e) => e.preventDefault()); this.bin.addEventListener('click', () => { D.name(null); this.drop(); });
    this.board.addEventListener('pointerdown', (e) => this.down(e));
    this.board.addEventListener('pointermove', (e) => { if (!this.held) this.over(e); });
    this.board.addEventListener('pointerleave', () => { this.here = null; this.show(null); });
    let pressed = [0, 0]; // where the press began: a stroke that starts beside the clip and ends beside it closes nothing
    this.dim.addEventListener('pointerdown', (e) => { pressed = [e.clientX, e.clientY]; });
    this.dim.addEventListener('click', (e) => { if (Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 5) return; const r = this.board.getBoundingClientRect(), m = 40; if (this.input) return this.typed(); if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + Draw.LOW) this.close(); }); // a slip just off the edge or beside the choices closes nothing
  }

  async open() {
    this.img = new Image();
    this.img.src = this.clip.src;
    try { await this.img.decode(); } catch { return false; }
    this.clip.w ||= this.img.naturalWidth; this.clip.h ||= this.img.naturalHeight;
    this.k = this.img.naturalWidth / this.clip.w; // picture pixels for each of the page's
    this.clip.ground = this.grounds(); this.groups = this.gather();
    this.D.app.append(this.box);
    addEventListener('keydown', this.keys, true); addEventListener('resize', this.fit_);
    this.seen = new Seen(this.clip, this.k, (...a) => (this.closing ? null : this.D.spot?.(...a)) ?? null, () => { if (this.closing) return; if (Draw.tool === 'blur') { this.options(); if (!this.held && this.here) this.show(this.find(this.here)); } });
    this.fit(); this.pick(Draw.tool); this.box.focus({ preventScroll: true });
    this.fly(this.from, false);
    return true;
  }

  /* ---------- the window ---------- */
  /** One pixel of the clip on one of the screen, so that nothing is stretched and soft. Only a very small clip is shown a whole number of
      times larger, and one that has no room is made smaller. The canvas has the pixels of the screen, so what is drawn is always sharp. */
  fit() {
    const W = this.box.clientWidth, H = this.box.clientHeight, D = devicePixelRatio, { img, clip: { w } } = this, [iw, ih] = [img.naturalWidth, img.naturalHeight], long = Math.max(iw, ih) / D;
    this.times = long < 160 ? Math.max(1, Math.min(4, Math.floor(200 / long))) : 1;
    const f = Math.min(this.times, (W - 120) * D / iw, (H - 270) * D / ih), cw = Math.max(1, Math.round(iw * f)), ch = Math.max(1, Math.round(ih * f)), [bw, bh] = [cw / D, ch / D], [x, y] = [(W - bw) / 2, (H - 100 - bh) / 2].map((v) => Math.round(v * D) / D);
    this.z = bw / w;
    if (this.canvas.width !== cw || this.canvas.height !== ch || !this.base) { this.canvas.width = cw; this.canvas.height = ch; this.base = this.sized(cw, ch); }
    Object.assign(this.board.style, { left: `${x}px`, top: `${y}px`, width: `${bw}px`, height: `${bh}px` });
    this.low.style.zoom = 1; this.low.style.zoom = Math.min(1, (W - 24) / (this.kit.offsetWidth || 1)); // on a small screen the tools are smaller, never cut off
    this.low.style.top = `${Math.min(y + bh + 16, this.telling ? H - this.low.offsetHeight - 12 : H) / this.low.style.zoom}px`;
    this.word.style.top = `${y + bh + Draw.LOW + 70}px`;
    this.top.style.top = `${y - 66}px`; this.top.style.width = `${bw}px`;
    this.frame();
    if (this.input) this.dress();
  }
  /** The clip itself in so many pixels. */
  sized(w, h) {
    if (w === this.img.naturalWidth && h === this.img.naturalHeight) return this.img;
    const c = new OffscreenCanvas(w, h), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(this.img, 0, 0, w, h);
    return c;
  }
  /** The finished picture: the clip as it was taken, each of its pixels untouched. A very small one that was drawn on is as large as it was in the editor, or the drawing would be only a few pixels. */
  picture() {
    const n = this.marks.some((m) => m.t !== 'blur') ? this.times : 1, c = Object.assign(document.createElement('canvas'), { width: this.img.naturalWidth * n, height: this.img.naturalHeight * n });
    this.render(c, this.sized(c.width, c.height), this.marks);
    return c.toDataURL('image/png');
  }
  /** The picture between its place at the circle and the middle. */
  fly(r, away) {
    const c = this.board.getBoundingClientRect(), calm = this.calm.matches, small = r && { transform: `translate(${r.left - c.left}px,${r.top - c.top}px) scale(${r.width / c.width},${r.height / c.height})` }, o = { duration: calm ? 1 : away ? 260 : 340, easing: 'cubic-bezier(.3,1,.4,1)', fill: away ? 'forwards' : 'backwards' }, way = away ? 'reverse' : 'normal';
    for (const e of [this.dim, this.low, this.word, this.top]) e.animate([{ opacity: 0 }, { opacity: 1 }], { ...o, direction: way });
    return this.board.animate(small ? [small, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }], { ...o, direction: way }).finished.catch(() => {});
  }
  /** What was drawn is kept, unless `how` is 'leave'. It is 'save' for a file as well, 'copy' to have it ready to paste, 'note' for a card in Notes too, 'fold' for one in the folder `id`, 'new' for one in a folder that is made now, 'sent' when it went out as a report, or nothing. */
  async close(how, id) {
    if (this.closing) return;
    this.closing = true; this.D.name(null);
    this.typed(); this.show(null); this.seen.end();
    if (how === 'leave') this.marks = JSON.parse(this.was);
    removeEventListener('keydown', this.keys, true); removeEventListener('resize', this.fit_);
    const now = JSON.stringify(this.marks), same = now === this.was;
    this.sel = -1; this.paint();
    const png = !same && this.marks.length ? this.picture() : '', L = this.marks.filter((m) => m.t === 'blur');
    const hidden = this.clip.words.flatMap(({ r }, i) => (L.some((m) => Draw.touches(m, r)) ? [this.head(i)] : [])); // touched at all counts, so no half-hidden word can be found by a search
    const saved = this.D.save(same ? null : this.marks, png, hidden, how);
    await this.fly(['save', 'leave', 'sent'].includes(how) ? null : this.D.home(this.clip.w / this.clip.h, how, id), true); // a saved one is in its folder, so it doesn't go to the circle
    this.box.remove();
    this.D.closed(await saved, how, id);
  }

  /* ---------- tools, colours and going back ---------- */
  press(d, b) {
    if (d.into !== undefined) return this.D.fold(b, (id) => this.close('fold', id), () => this.close('new'));
    if (d.tool) { this.typed(); this.pick(d.tool); }
    if (d.hue) this.hue(d.hue);
    if (d.shape || d.fill || d.edge) this.wish(d.shape ? { shape: d.shape } : d.fill ? { fill: d.fill === 'on' } : { edge: d.edge === 'on' });
    if (d.kind) this.dial({ k: d.kind });
    if (d.do === 'tell') this.tells();
    if (d.do === 'same') this.all();
    if (d.do === 'faces') this.change([...this.marks, ...this.shown_().map((f) => this.mark(f))]);
    if (d.do === 'undo') this.step(this.back, this.ahead);
    if (d.do === 'redo') this.step(this.ahead, this.back);
    if (['save', 'copy', 'note', 'leave'].includes(d.do)) this.close(d.do);
  }
  pick(t) {
    Draw.tool = t; this.sel = -1;
    this.board.dataset.tool = t; if (t === 'blur') this.seen.start();
    this.word.textContent = t === 'blur' ? 'Click to blur. Scroll to take more or less, or draw a box over anything.' : '';
    this.show(null); this.refresh();
  }
  /** The choices of the tool in use, right above the tools; their row stays when there are none, so the tools never move. A drawn thing that is chosen shows its own. */
  options() {
    const t = Draw.tool, m = this.marks[this.sel], L = Draw.look, two = (k, on, a, b, label) => `<span class="two" role="group" aria-label="${label}">${[a, b].map(([v, n, i]) => `<button data-${k}="${v}" aria-pressed="${v === on}">${i || ''}${n}</button>`).join('')}</span>`;
    const sw = (f) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="4" ${f ? 'fill="currentColor"' : ''}/></svg>`;
    let h = '';
    if (t === 'blur') {
      const s = this.same(), f = this.shown_().length;
      h = `${two('kind', L.k, ['smooth', 'Smooth'], ['pixel', 'Pixels'], 'Kind of blur')}<label class="how"><span>Strength</span><input type="range" min="0" max="100" value="${L.v}" aria-label="Strength of the blur" style="--v:${L.v}%"></label>${s ? `<button class="same" data-do="same">${s.text.replace(/[&<]/g, (c) => (c === '&' ? '&amp;' : '&lt;'))}</button>` : ''}${f ? `<button class="same" data-do="faces">Blur ${f === 1 ? 'the face' : `all ${f} faces`}</button>` : ''}`;
    }
    if (t === 'box') { const x = m?.t === 'box' && m !== this.fresh ? { shape: m.shape || 'rect', fill: !!m.fill } : L; h = `${Object.entries(Draw.SHAPES).map(([k, n]) => `<button data-shape="${k}" aria-label="${n}" aria-pressed="${k === x.shape}">${Draw.svg(k)}</button>`).join('')}<hr>${two('fill', x.fill ? 'on' : 'off', ['off', 'Line', sw(0)], ['on', 'Filled', sw(1)], 'Line or filled')}`; }
    if (t === 'text') { const on = this.input ? !this.text.bare : m?.t === 'text' ? !m.bare : L.edge; h = two('edge', on ? 'on' : 'off', ['on', 'Outline', '<b class="out">A</b>'], ['off', 'No outline', '<b>A</b>'], 'Outline around the text'); }
    const key = t === 'blur' ? h.replace(/value="\d+"|--v:\d+%/g, '') : h; // the slider itself already stands where it was put
    if (key !== this.opts) {
      const f = this.with.contains(document.activeElement) && document.activeElement, [at] = f ? Object.entries(f.dataset) : [];
      this.opts = key; this.with.innerHTML = h;
      if (f) (at ? this.with.querySelector(`[data-${at[0]}="${at[1]}"]`) || this.box : this.with.querySelector('input') || this.box).focus({ preventScroll: true });
    }
    this.with.hidden = !h;
  }
  /** Another shape, filled or not, or an outline for texts: for the next ones, and for the one that was clicked. A shape just drawn stays what it is, because the next one is meant. */
  wish(o) {
    Draw.choose(o);
    const m = this.marks[this.sel];
    if (this.input) { if ('edge' in o) { this.text.bare = !o.edge; this.dress(); } } else if (m?.t === 'box' && !('edge' in o)) { if (this.fresh === m) this.sel = -1; else this.change(this.marks.map((x) => (x === m ? { ...m, ...o } : x))); }
    else if (m?.t === 'text' && 'edge' in o) this.change(this.marks.map((x) => (x === m ? { ...m, bare: !o.edge } : x)));
    this.refresh();
  }
  /** The kind of blur or its strength, for all of them in this clip. While the slider moves (`going`) nothing is added to what can be undone. */
  dial(o, going) {
    Draw.choose(o);
    this.from_ ||= this.marks;
    this.marks = this.marks.map((m) => (m.t === 'blur' ? { ...m, k: Draw.look.k, v: Draw.look.v } : m));
    const range = this.with.querySelector('input');
    range?.style.setProperty('--v', `${Draw.look.v}%`);
    if (going) return this.paint();
    const was = this.from_; this.from_ = null;
    if (was.some((m) => m.t === 'blur')) { this.back.push(was); this.ahead = []; }
    this.refresh();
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
    this.kit.querySelector('[data-tool=box]').innerHTML = Draw.svg(Draw.look.shape);
    this.options(); this.frame();
    this.kit.querySelector('[data-do=undo]').disabled = !this.back.length; this.kit.querySelector('[data-do=redo]').disabled = !this.ahead.length;
    this.paint();
  }
  /** Marks are never changed in place, so every earlier state can simply be kept. */
  change(marks) { this.back.push(this.marks); this.ahead = []; this.marks = marks; this.refresh(); }
  step(from, to) { if (this.input) return this.typed(); if (!from.length) return; to.push(this.marks); this.marks = from.pop(); this.sel = -1; this.show(null); this.refresh(); }
  /** Dots to pull a thing by, and the cross that removes it. The cross is there once a thing was clicked, not while it is being made: for a text, only while it is open again. */
  frame() {
    const m = this.input ? (this.old || this.text.v) && this.text : this.held ? null : this.marks[this.sel], at = m && (m.t === 'text' ? this.old : m !== this.fresh) && this.beyond(m);
    this.bin.hidden = !at;
    if (at) Object.assign(this.bin.style, { left: `${at[0]}px`, top: `${at[1]}px` });
    this.dots.innerHTML = m && !this.input ? Draw.ends(m).map(([x, y]) => `<i style="left:${x * this.z}px;top:${y * this.z}px"></i>`).join('') : '';
  }
  /** Where the cross stands: just off the top right of a thing, or behind the tail of an arrow, and never under the cross above the clip. */
  beyond(m) {
    const { z } = this, side = ([x, y], dx, dy) => (y * z + dy < 4 ? [x * z + 26, Math.max(4, y * z)] : [x * z + dx, y * z + dy]);
    if (m.t === 'arrow') { const [x, y] = [m.a[0] - m.b[0], m.a[1] - m.b[1]], l = Math.hypot(x, y) || 1; return side(m.a, 26 * x / l, 26 * y / l); }
    const [x, y, w] = m.t === 'text' ? this.size(m.v ? m : { ...m, v: ' ' }) : m.t === 'pen' ? Draw.around(m.p) : m.r;
    return side([x + w + (this.input ? m.s : 0), y], 18, -18);
  }
  /** Takes away what is chosen, also a text while it is being typed. */
  drop() {
    const m = this.input ? this.old : this.marks[this.sel];
    if (this.input) this.untype();
    this.sel = -1;
    if (m) this.change(this.marks.filter((x) => x !== m)); else this.refresh();
    this.box.focus({ preventScroll: true });
  }
  /** The tools make room for a line to write in; Send takes the clip along just as it looks then. Drawing goes on meanwhile. */
  async tells() {
    if (this.telling) return;
    this.typed(); this.telling = true;
    await this.D.report(this.post, { part: 'A clip', shot: () => { this.typed(); return this.picture(); }, back: () => this.tools(), fit: () => { const t = this.post.querySelector('textarea'); this.box.classList.add('tells'); t.style.height = '0'; t.style.height = `${t.scrollHeight}px`; this.fit(); this.paint(); } });
  }
  tools() { this.telling = false; this.post.replaceChildren(); this.box.classList.remove('tells'); this.fit(); this.refresh(); this.top.querySelector('[data-do=tell]').focus({ preventScroll: true }); }
  key(e) {
    if (this.D.menu()) return; // the list of folders is open
    if (this.post.contains(e.target)) { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); return this.tools(); }
    e.stopImmediatePropagation();
    if (e.target.type === 'range' && /^(Arrow|Home|End|Page)/.test(e.key)) return;
    const own = e.key.toLowerCase(), k = /^[a-z]$/.test(own) ? own : /^Key([A-Z])$/.exec(e.code)?.[1].toLowerCase() || own, cmd = e.ctrlKey || e.metaKey; // while the keyboard types Arabic, letters go by their place
    if (cmd && ((k === 's' && !e.shiftKey) || (k === 'c' && !this.input))) { e.preventDefault(); return this.close(k === 's' ? 'save' : 'copy'); }
    if (this.input) { if (k === 'escape' || (k === 'enter' && cmd)) { e.preventDefault(); this.typed(); } return; }
    if (cmd && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); return this.step(this.ahead, this.back); }
    if (cmd && k === 'z') { e.preventDefault(); return this.step(this.back, this.ahead); }
    if (cmd || e.altKey) return;
    if (k === 'escape') { e.preventDefault(); return this.telling ? this.tools() : this.close(); }
    if ((k === 'delete' || k === 'backspace') && this.marks[this.sel]) { e.preventDefault(); return this.drop(); }
    const t = Object.keys(Draw.TOOLS).find((x) => Draw.TOOLS[x][1].toLowerCase() === k);
    if (t) { e.preventDefault(); this.pick(t); }
  }

  /* ---------- the pointer ---------- */
  at(e) { const r = this.board.getBoundingClientRect(); return [(e.clientX - r.left) / this.z, (e.clientY - r.top) / this.z]; }
  inside([x, y]) { return [Math.max(0, Math.min(this.clip.w, x)), Math.max(0, Math.min(this.clip.h, y))]; }
  over(e) {
    const p = this.at(e);
    if (Draw.tool === 'blur') { this.here = p; const hit = this.find(p); return this.seen.soon && (!hit || hit.image) ? undefined : this.show(hit); } // what is there comes in a moment; until then nothing flashes up
    const g = this.grab(p), i = g >= 0 && g === this.sel ? this.end(this.marks[g], p) : -1;
    this.board.classList.toggle('grab', g >= 0);
    this.board.style.cursor = i < 0 ? '' : this.marks[g].t === 'arrow' ? 'crosshair' : i % 2 ? 'nesw-resize' : 'nwse-resize';
  }
  down(e) {
    if (e.button || this.closing || e.target.closest('textarea,.size,.bin')) return;
    if (this.input) { this.typed(); if (Draw.tool === 'text') return e.preventDefault(); }
    e.preventDefault();
    this.box.focus({ preventScroll: true });
    const p0 = this.at(e), t = Draw.tool, s = 4 / this.z, c = Draw.colour, g = t === 'blur' ? -1 : this.grab(p0), old = this.marks, was = old[g];
    let mark = null, far = false;
    this.held = true;
    this.sel = g;
    if (was) { Draw.colour = was.c; this.fresh = null; this.refresh(); }
    this.board.setPointerCapture(e.pointerId);
    if (t === 'pen' && !was) mark = { t: 'pen', c, s, p: [p0] };
    const mv = (m) => {
      const p = this.at(m);
      far ||= Math.hypot(p[0] - p0[0], p[1] - p0[1]) * this.z > 5;
      if (mark?.t === 'pen') { for (const q of m.getCoalescedEvents?.() || [m]) mark.p.push(this.at(q)); if (mark.p.length < 3) mark.p.push(p); return this.paint(mark); }
      if (!far) return;
      if (was) { mark = this.move(was, p0, p, m.shiftKey); this.marks = old.map((x) => (x === was ? mark : x)); return this.paint(); }
      if (t === 'arrow') mark = { t, c, s: s * 1.2, a: p0, b: m.shiftKey ? this.straight(p0, p) : p };
      if (t === 'box') { const [w, h] = [p[0] - p0[0], p[1] - p0[1]], d = Math.max(Math.abs(w), Math.abs(h)); mark = { t, c, s, r: this.rect(p0, m.shiftKey ? [p0[0] + d * Math.sign(w || 1), p0[1] + d * Math.sign(h || 1)] : p), shape: Draw.look.shape, fill: Draw.look.fill }; }
      if (t === 'blur') return this.show({ rects: [this.rect(this.inside(p0), this.inside(p))], free: true });
      this.paint(mark);
    };
    const up = (u) => {
      this.board.removeEventListener('pointermove', mv); this.board.removeEventListener('lostpointercapture', up);
      this.held = false;
      const p = this.last || p0;
      if (was) { this.marks = old; if (far) this.change(old.map((x) => (x === was ? mark : x))); else if (was.t === 'text') this.type(was); else this.refresh(); return; }
      if (t === 'text') return this.type(null, p0);
      if (t === 'blur') { if (far) { const hit = this.cover(this.rect(this.inside(p0), this.inside(p))); if (hit) this.blur(hit); return this.show(null); } const go = () => { if (this.closing || Draw.tool !== 'blur') return; const hit = this.find(p0); if (hit) this.blur(hit); else this.tell('Nothing to blur right there. Draw a box over it instead.'); this.show(null); }; this.find(p0); const w = this.seen.settled(); return w ? w.then(go) : go(); }
      if (t === 'pen' && !far && (this.sel = this.grab(p0, true)) >= 0) { const m = old[this.sel]; this.fresh = null; Draw.colour = m.c; return m.t === 'text' ? this.type(m) : this.refresh(); } // a click on something drawn chooses it
      if (!mark || !(t === 'pen' || far)) return this.refresh();
      { if (t === 'pen') mark = { ...mark, p: this.thin(mark.p) }; this.change([...this.marks, mark]); this.sel = t === 'pen' ? -1 : this.marks.length - 1; this.fresh = mark; this.refresh(); }
    };
    this.last = null;
    this.board.addEventListener('pointermove', (this.track_ = (m) => { this.last = this.at(m); }), { signal: (this.stop = new AbortController()).signal });
    this.board.addEventListener('pointermove', mv);
    this.board.addEventListener('lostpointercapture', (u) => { this.stop.abort(); up(u); }, { once: true });
  }
  rect(a, b) { return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; }
  straight(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4)) * Math.PI / 4; return [a[0] + d * Math.cos(w), a[1] + d * Math.sin(w)]; }
  /** A line without the points nobody would miss. A dot is a very short line, because one without any length is not drawn. */
  thin(p) { const out = [p[0]]; for (const q of p) if (Math.hypot(q[0] - out.at(-1)[0], q[1] - out.at(-1)[1]) * this.z > 2.5) out.push(q); if (out.length < 2) out.push([p[0][0] + 0.1, p[0][1]]); return out.map((q) => q.map((v) => Math.round(v * 10) / 10)); }

  /* ---------- taking hold of something already drawn ---------- */
  grab(p, any) {
    const chosen = this.marks[this.sel];
    if (chosen && this.end(chosen, p) >= 0) return this.sel;
    const d = 9 / this.z, near = (a, b) => { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, f = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0; return Math.hypot(p[0] - a[0] - f * (b[0] - a[0]), p[1] - a[1] - f * (b[1] - a[1])) < d; };
    return this.marks.findLastIndex((m) => {
      if (Draw.tool === 'pen' && !any && m !== chosen) return false; // so one stroke can cross another
      if (m.t === 'arrow') return near(m.a, m.b);
      if (m.t === 'pen') return m.p.some((q, i) => i && near(m.p[i - 1], q));
      if (m.t === 'box') { const g = this.pen, path = Draw.path(m); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.lineWidth = 2 * d; const on = g.isPointInStroke(path, ...p) || (m.fill && g.isPointInPath(path, ...p)); g.restore(); return on; }
      if (m.t === 'text') { const [x, y, w, h] = this.size(m); return p[0] > x - d && p[0] < x + w + d && p[1] > y && p[1] < y + h; }
      return false;
    });
  }
  /** What a thing can be pulled by: the corners around it, or the two ends of an arrow. A text has a dot of its own while it is open. */
  static ends(m) { return m.t === 'arrow' ? [m.a, m.b] : m.t === 'box' ? Draw.corners(m.r) : m.t === 'pen' ? Draw.corners(Draw.around(m.p)) : []; }
  static around(p) { const X = p.map((q) => q[0]), Y = p.map((q) => q[1]), x = Math.min(...X), y = Math.min(...Y); return [x, y, Math.max(...X) - x, Math.max(...Y) - y]; }
  /** Which of those is at `p`. One just drawn holds on less far, so the next can start close by. */
  end(m, p) { const l = Draw.ends(m).map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) * this.z), n = Math.min(...l); return n < (m === this.fresh ? 10 : 14) ? l.indexOf(n) : -1; }
  /** An end of an arrow or a corner follows the pointer, with Shift in the same proportions; anywhere else the whole thing moves. */
  move(m, a, b, even) {
    const dx = b[0] - a[0], dy = b[1] - a[1], by = ([x, y]) => [x + dx, y + dy], i = this.end(m, a);
    if (m.t === 'text') return { ...m, x: m.x + dx, y: m.y + dy };
    if (m.t === 'arrow') return i === 1 ? { ...m, b } : i === 0 ? { ...m, a: b } : { ...m, a: by(m.a), b: by(m.b) };
    const R = m.t === 'pen' ? Draw.around(m.p) : m.r, [x, y, w, h] = R;
    if (i < 0) return m.t === 'pen' ? { ...m, p: m.p.map(by) } : { ...m, r: [x + dx, y + dy, w, h] };
    const c = Draw.corners(R), o = c[(i + 2) % 4], [fx, fy] = [0, 1].map((k) => (R[k + 2] ? (c[i][k] + b[k] - a[k] - o[k]) / (c[i][k] - o[k]) : 1)), f = Math.max(Math.abs(fx), Math.abs(fy)), [X, Y] = even ? [f * Math.sign(fx || 1), f * Math.sign(fy || 1)] : [fx, fy], to = (q) => [o[0] + (q[0] - o[0]) * X, o[1] + (q[1] - o[1]) * Y];
    return m.t === 'pen' ? { ...m, p: m.p.map(to) } : { ...m, r: this.rect(o, to(c[i])) };
  }

  /* ---------- text ---------- */
  type(m, p) {
    const s = m?.s || Math.max(22 / this.z, 12), box = this.input = document.createElement('textarea'), dot = this.dot = Object.assign(document.createElement('i'), { className: 'size', title: 'Drag to change the size' });
    this.text = m ? { ...m } : { t: 'text', c: Draw.colour, s, x: p[0], y: p[1] - s * 0.65, v: '', bare: !Draw.look.edge };
    this.old = m || null;
    box.value = this.text.v; box.dir = 'auto'; box.spellcheck = false; box.setAttribute('aria-label', 'Text on the clip');
    this.board.append(box, dot);
    box.addEventListener('input', () => this.dress());
    dot.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); dot.setPointerCapture(e.pointerId);
      const { x, y } = this.text, s0 = this.text.s, far = (q) => Math.max(8, Math.hypot(q[0] - x, q[1] - y)), d0 = far(this.at(e)), mv = (q) => { this.text.s = Math.max(8, Math.min(400, s0 * far(this.at(q)) / d0)); this.dress(); };
      dot.addEventListener('pointermove', mv); dot.addEventListener('lostpointercapture', () => { dot.removeEventListener('pointermove', mv); box.focus(); }, { once: true });
    });
    this.dress(); this.refresh();
    setTimeout(() => box.focus(), 0);
  }
  dress() {
    const { text: m, input: b, z } = this;
    m.v = b.value; m.c = Draw.colour;
    const [x, y, w, h] = this.size(m.v ? m : { ...m, v: ' ' });
    Object.assign(b.style, { left: `${x * z}px`, top: `${y * z}px`, width: `${(w + m.s) * z}px`, height: `${h * z + 2}px`, font: Draw.font(m.s * z), lineHeight: 1.25, color: m.c, '-webkit-text-stroke': '0' });
    b.style.setProperty('--edge', m.bare ? 'transparent' : Draw.edge(m.c));
    this.dot.style.left = `${(x + w + m.s) * z}px`; this.dot.style.top = `${(y + h) * z}px`;
    this.frame();
  }
  typed() {
    if (!this.input) return;
    const { text: m, old } = this;
    this.untype();
    m.v = m.v.replace(/\s+$/, '');
    if (m.v && (m.v !== old?.v || m.s !== old.s)) this.settle(m);
    if (JSON.stringify(m) !== JSON.stringify(old) && (m.v || old)) this.change(old ? (m.v ? this.marks.map((x) => (x === old ? m : x)) : this.marks.filter((x) => x !== old)) : [...this.marks, m]), this.sel = this.marks.indexOf(m), this.refresh();
    else this.refresh();
  }
  /** A text that was written over the edge of the clip comes inside, or the picture would show only a part of it. A line longer than the clip goes on in the next. */
  settle(m) {
    const { w: W, h: H } = this.clip, edge = m.s * 0.25, wide = (v) => this.size({ ...m, v })[2], most = W - 2 * edge;
    m.v = m.v.split('\n').flatMap((l) => {
      if (wide(l) <= most) return [l];
      const out = [];
      for (const word of l.split(' ')) if (out.length && wide(`${out.at(-1)} ${word}`) <= most) out[out.length - 1] += ` ${word}`; else out.push(word);
      return out;
    }).join('\n');
    const [x, y, w, h] = this.size(m);
    m.x = Math.max(Math.min(x, edge), Math.min(x, W - edge - w)); m.y = Math.max(Math.min(y, 0), Math.min(y, H - h));
  }
  untype() { this.input.remove(); this.dot.remove(); this.input = this.dot = this.old = null; }
  static font(px) { return `600 ${px}px Onest, "Segoe UI", system-ui, sans-serif`; }
  static edge(c) { return c === '#161616' ? '#ffffff' : c === '#ffffff' || c === '#ffcc00' ? 'rgb(0 0 0/.75)' : '#ffffff'; }
  size(m) { const g = this.pen; g.save(); g.font = Draw.font(m.s); const L = m.v.split('\n'), w = Math.max(...L.map((l) => g.measureText(l).width)); g.restore(); return [m.x, m.y, w, L.length * m.s * 1.25]; }

  /* ---------- the blur that knows what is there ---------- */
  /** Every text of the page with its lines, every picture, and the boxes the page is built of. Smaller ones come first, so a name inside a sentence is found before the sentence. */
  /** Pictures that are only the ground the page stands on, such as the glow behind a video: texts and pictures of the page lie all over them, and between those there is nothing to see. */
  grounds() {
    const { words, pics, frames = [], w, h } = this.clip, C = 8, W = Math.max(1, Math.floor(w / C)), H = Math.max(1, Math.floor(h / C)), mid = ([a, b, c, d]) => [a + c / 2, b + d / 2];
    const l = [...pics, ...frames].filter((r) => { const on = words.filter((q) => Draw.has(r, mid(q.r))), Y = on.map((q) => q.r[1]), others = pics.filter((q) => q !== r && q[2] * q[3] < r[2] * r[3] / 3 && Draw.has(r, mid(q))); return r[2] * r[3] > 20000 && ((on.length > 11 && Math.max(...Y) - Math.min(...Y) > r[3] * 0.3) || (on.length > 3 && others.length > 2)); });
    if (!l.length) return l;
    const c = new OffscreenCanvas(W * 4, H * 4), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(this.img, 0, 0, W * 4, H * 4);
    const d = g.getImageData(0, 0, W * 4, H * 4).data, taken = [...words.map((q) => q.r), ...pics.filter((r) => !l.includes(r))];
    return l.filter(([x, y, a, b]) => {
      let busy = 0, all = 0;
      for (let j = Math.ceil(y / C); j < Math.min(H, Math.floor((y + b) / C)); j++) for (let i = Math.ceil(x / C); i < Math.min(W, Math.floor((x + a) / C)); i++) {
        if (taken.some((r) => Draw.has(r, [(i + 0.5) * C, (j + 0.5) * C], C))) continue;
        let lo = 255, hi = 0;
        for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) { const q = d[((j * 4 + v) * W * 4 + i * 4 + u) * 4 + 1]; lo = Math.min(lo, q); hi = Math.max(hi, q); }
        all++; busy += hi - lo > 20;
      }
      return busy < all * 0.3;
    });
  }
  gather() {
    const by = new Map(), { words, pics, boxes = [] } = this.clip;
    words.forEach((w, i) => { for (const o of w.in) { if (!by.has(o)) by.set(o, []); by.get(o).push(i); } });
    const size = (L) => L.map((g) => ({ ...g, area: g.rects.reduce((a, r) => a + r[2] * r[3], 0) })).sort((a, b) => a.area - b.area);
    this.boxes = size(boxes.map(({ r, drawn }) => (drawn ? { rects: [r], pic: true, drawn } : this.tight(r))).filter(Boolean));
    return [...size([...by.values()].map((l) => ({ rects: Draw.fuse(this.lines(l.map((i) => words[i].r))), words: l }))), ...size(pics.filter((r) => !this.clip.ground.includes(r)).map((r) => ({ rects: [r], pic: true, image: true })))];
  }
  /** A part of the page that shows no edge of its own: as large as what stands in it. */
  tight(r) {
    const l = [...this.clip.words.map((q) => q.r), ...this.clip.pics.filter((q) => !this.clip.ground.includes(q))].filter(([x, y, w, h]) => Draw.has(r, [x + w / 2, y + h / 2]) && w * h < r[2] * r[3] * 1.1);
    if (l.length < 2) return null;
    const x = Math.max(0, Math.min(...l.map((q) => q[0])) - 4), y = Math.max(0, Math.min(...l.map((q) => q[1])) - 4), X = Math.min(this.clip.w, Math.max(...l.map((q) => q[0] + q[2])) + 4), Y = Math.min(this.clip.h, Math.max(...l.map((q) => q[1] + q[3])) + 4);
    return { rects: [[x, y, X - x, Y - y]], pic: true };
  }
  /** The lines of one text as one calm shape: nothing shows between them, and ends that nearly meet do. */
  static fuse(l) {
    if (l.length < 2) return l;
    const out = l.map((r) => [...r]), W = Math.max(...l.map((r) => r[2]));
    for (const e of [0, 1]) for (const r of out) { const h = r[3], to = e ? Math.max(...l.map((q) => q[0] + q[2])) : Math.min(...l.map((q) => q[0])); if (e) { if (to - r[0] - r[2] < Math.max(h, W * 0.12)) r[2] = to - r[0]; } else if (r[0] - to < h * 1.5) { r[2] += r[0] - to; r[0] = to; } }
    for (let i = 1; i < out.length; i++) { const a = out[i - 1], b = out[i], gap = b[1] - a[1] - a[3]; if (gap > 0 && gap < Math.min(a[3], b[3]) && Math.min(a[0] + a[2], b[0] + b[2]) > Math.max(a[0], b[0])) { a[3] += gap / 2; b[1] -= gap / 2; b[3] += gap / 2; } }
    return out;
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
  static svg(n) { return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${Draw.ICONS[n] || `<path d="${Draw.outline(n, 4, n === 'rect' || n === 'round' || n === 'bubble' ? 5.5 : 4, 16, n === 'rect' || n === 'round' ? 13 : 16, 1.5)}"/>`}</svg>`; }
  static corners([x, y, w, h]) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
  static path(m) { return new Path2D(Draw.outline(m.shape || 'rect', ...m.r, m.s * (m.shape ? 0.5 : 2))); }
  /** A shape that fills the box, as the text of a path. */
  static outline(shape, x, y, w, h, soft) {
    const L = (l) => `M${l.map(([a, b]) => `${x + a * w} ${y + b * h}`).join('L')}Z`, round = (h_, q) => { const r = Math.min(q, w / 2, h_ / 2), a = (X, Y) => `A${r} ${r} 0 0 1 ${X} ${Y}`; return [`M${x + r} ${y}H${x + w - r}${a(x + w, y + r)}V${y + h_ - r}${a(x + w - r, y + h_)}`, `H${x + r}${a(x, y + h_ - r)}V${y + r}${a(x + r, y)}Z`]; };
    if (shape === 'oval') return `M${x} ${y + h / 2}A${w / 2} ${h / 2} 0 1 1 ${x + w} ${y + h / 2}A${w / 2} ${h / 2} 0 1 1 ${x} ${y + h / 2}Z`;
    if (shape === 'tri') return L([[0.5, 0], [1, 1], [0, 1]]);
    if (shape === 'diamond') return L([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]);
    if (shape === 'star') { const l = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.42 : 1, a = -Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(a), r * Math.sin(a)]; }), t = Math.cos(Math.PI / 10), b = Math.cos(Math.PI / 5); return L(l.map(([a, c]) => [(a + t) / 2 / t, (c + 1) / (1 + b)])); }
    if (shape === 'bubble') { const h_ = h * 0.78, [a, b] = round(h_, Math.min(w, h) * 0.24); return `${a}H${x + w * 0.46}L${x + w * 0.24} ${y + h}L${x + w * 0.27} ${y + h_}${b}`; }
    return round(h, shape === 'round' ? Math.min(w, h) * 0.28 : soft).join('');
  }
  /** Arabic digits as the usual ones, so a number is a number either way. */
  static latin(t) { return t.replace(/[٠-٩۰-۹]/g, (d) => d.charCodeAt(0) & 15); }
  static has([x, y, w, h], p, m = 0) { return p[0] >= x - m && p[0] <= x + w + m && p[1] >= y - m && p[1] <= y + h + m; }
  /** A word can lie in several pieces: over two lines, or in Arabic a number and the comma after it. Only the first has its text, the others follow it with `more`. */
  head(i) { while (this.clip.words[i]?.more) i--; return i; }
  whole(l) { const out = []; for (const i of l) { out.push(i); for (let n = i + 1; this.clip.words[n]?.more; n++) out.push(n); } return out; }
  /** What is said in the words of each text (named.js), for every word of it: { l: the words, kind }. */
  said() {
    if (this.said_) return this.said_;
    const { words } = this.clip, out = this.said_ = [];
    for (let a = 0, b; a < words.length; a = b) {
      const l = [];
      for (b = a; b < words.length && (words[b].in[0] === words[a].in[0] || words[b].more); b++) if (!words[b].more) l.push(b);
      for (const { from, to, kind } of Named.find(l.map((n) => Draw.latin(words[n].t)))) { const o = { l: this.whole(l.slice(from, to + 1)), kind }; for (const n of o.l) out[n] = o; }
    }
    return out;
  }
  /** The words that say one thing with the word at `i`: an address, a number, or a name inside a longer text. That is usually the very thing to hide. */
  thing(i) { return this.said()[this.head(i)]?.l; }
  /** Everything a click at this point could mean, from small to large, and which of them it most likely does. */
  steps(p) {
    const { words } = this.clip, at = (g, m) => g.rects.some((r) => Draw.has(r, p, m)), i = words.findIndex((w) => Draw.has(w.r, p, 2)), of = (l) => ({ rects: Draw.fuse(this.lines(l.map((n) => words[n].r))), words: l }), out = [];
    const put = (g) => { const same = out.findIndex((o) => !o.o === !g.o && (!o.o || Math.abs(o.area / g.area - 1) < 0.1) && o.rects.length === g.rects.length && o.rects.every((r, n) => r.every((v, q) => Math.abs(v - g.rects[n][q]) < 4))); if (same >= 0) return same; out.push(g); return out.length - 1; };
    let first = -1;
    if (i >= 0) {
      put(of(this.whole([this.head(i)])));
      const own = this.thing(i);
      if (own) first = put(of(own));
      const text = this.groups.filter((g) => g.words?.includes(i)), whole = text.at(-1);
      if (whole?.rects.length > 1) { const line = whole.rects.find((r) => Draw.has(r, p, 2)); if (line) put({ rects: [line], words: whole.words.filter((n) => { const [x, y, w, h] = words[n].r; return Draw.has(line, [x + w / 2, y + h / 2]); }) }); }
      for (const g of text) { const n = put(g); if (first < 0) first = n; }
      const main = out[first]; out.sort((a, b) => size(a) - size(b)); first = out.indexOf(main); // a link or a name in a line is smaller than the line
    }
    const pic = this.groups.find((g) => g.image && at(g, 0));
    if (i < 0) { // no word of the page: a line of text in the picture, a face, or whatever else is there
      const S = this.seen, line = S.at(S.lines, p, 2), face = S.at(S.faces, p), now = this.hit_, things = S.things(p, this.z, this.up && (now?.o || now?.pic) && !now.image ? now : null), main = (g) => { const n = put(g); if (first < 0) first = n; };
      if (line) { const word = S.at(line.words, p), all = S.text(line); if (word) put(word); main(line); if (all.length > 1) put({ rects: all.map((l) => l.rects[0]), area: all.reduce((t, l) => t + l.area, 0) }); }
      if (face) main(face);
      for (const t of things) if (t.wide) put(t); else main(t);
      if (pic && !things.length && Math.min(...pic.rects[0].slice(2)) > 110) { const [x, y, w, h] = pic.rects[0]; for (const f of [0.22, 0.38, 0.62]) { const d = Math.min(w, h) * f; out.push({ rects: [[Math.max(x, Math.min(x + w - d, p[0] - d / 2)), Math.max(y, Math.min(y + h - d, p[1] - d / 2)), d, d]], pic: true, part: f }); } } // while nothing is known of it, a piece around the pointer
    }
    if (pic) { const n = put(pic); if (first < 0) first = n; }
    const near = this.boxes.filter((g) => at(g, 0)), room = this.clip.w * this.clip.h * 0.4;
    if (first < 0) { const next = this.beside(p); if (next && !near.some((o) => o.drawn && o.area < next.list[next.first].area)) return next; const g = near.find((o) => o.area < (o.drawn ? room : room / 2)) || this.look().find((o) => at(o, 3) && !this.holds(o)); if (g) first = put(g); }
    for (const g of near) put(g);
    const main = out[first], list = i < 0 ? out.sort((a, b) => size(a) - size(b)) : out;
    if (!list.length || first < 0) return this.beside(p);
    return { list, first: list.indexOf(main) };
    function size(g) { return g.area ?? g.rects.reduce((a, r) => a + r[2] * r[3], 0); }
  }
  /** Places with much contrast that are only the page's own texts once more. */
  holds(o) { return this.clip.words.some(({ r: [x, y, w, h] }) => Draw.has(o.rects[0], [x + w / 2, y + h / 2])); }
  /** Just beside something is meant for it. Between two words the wheel goes on as it does on them. */
  beside(p) {
    let best = null, d = 18 / this.z;
    for (const g of [...this.groups, ...this.seen.lines, ...this.seen.faces, ...this.look().filter((o) => !this.holds(o))]) for (const [x, y, w, h] of g.rects) { const o = Math.hypot(Math.max(x - p[0], 0, p[0] - x - w), Math.max(y - p[1], 0, p[1] - y - h)); if (o < d) { d = o; best = g; } }
    if (!best) return null;
    const w = (this.groups.includes(best) ? best.words || [] : []).map((n) => this.clip.words[n].r).map(([x, y, w, h]) => [Math.max(x, Math.min(x + w, p[0])), Math.max(y, Math.min(y + h, p[1]))]).sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]))[0], s = w && !(w[0] === p[0] && w[1] === p[1]) && this.steps(w), n = s ? s.list.findIndex((g) => g.rects.length === best.rects.length && g.rects.every((r, i) => r.every((v, q) => Math.abs(v - best.rects[i][q]) < 4))) : -1;
    return n < 0 ? { list: [best], first: 0 } : { list: s.list.map((g, i) => (i === n ? best : g)), first: n };
  }
  /** What a click at this point would blur, or bring back. The wheel moves it up and down the steps, as long as the pointer stays on the same thing. */
  find(p) {
    const on = this.marks.findLast((m) => m.t === 'blur' && (m.o ? Seen.inside(m.o, p) : m.r.some((r) => Draw.has(r, p))));
    if (on) return { rects: on.r, o: on.o, back: on };
    const s = this.steps(p);
    if (!s) return null;
    const g = s.list[s.first], key = g.rects[0].map(Math.round).join();
    if (key !== this.over_) { this.over_ = key; this.up = 0; }
    this.up = Math.max(-s.first, Math.min(s.list.length - 1 - s.first, this.up));
    return (this.hit_ = s.list[s.first + this.up]);
  }
  more(n, p) { const now = performance.now(); if (now - (this.turned || 0) < 70) return; this.turned = now; this.find(p); this.up += n; this.show(this.find(p)); }

  /* ---------- the same again, and what is private anywhere in the clip ---------- */
  hidden(r) { const p = [r[0] + r[2] / 2, r[1] + r[3] / 2]; return this.marks.some((m) => m.t === 'blur' && (m.o ? Seen.inside(m.o, p) : m.r.some((q) => Draw.has(q, p)))); }
  /** Whether a blur lies on any part of a box. */
  static touches(m, [x, y, w, h]) { return m.r.some((r) => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]) && (!m.o || m.o.some((q) => q.some((p) => Draw.has([x, y, w, h], p, 3))) || [0, 0.25, 0.5, 0.75, 1].some((a) => [0.1, 0.5, 0.9].some((b) => Seen.inside(m.o, [x + a * w, y + b * h])))); }
  /** The faces that still show. */
  shown_() { return this.seen.plain.filter((f) => !this.hidden(f.rects[0])); }
  /** After a word or a name was blurred, the other places where it stands; otherwise the addresses and numbers that still show. */
  same() {
    const { words } = this.clip, all = words.flatMap((w, i) => (w.more ? [] : [i])), plain = (i, as) => (as ? words[i].t : words[i].t.toLowerCase()).replace(/^[^\p{L}\p{N}@+]+|[^\p{L}\p{N}]+$/gu, ''), out = [];
    for (const { w } of this.marks.filter((m) => m.t === 'blur' && m.w).reverse()) {
      const l = w.filter((i) => !words[i].more);
      if (l.length > 8 || !l.some((i) => plain(i).length > 1)) continue;
      const t = l.map((i) => plain(i)).join(' ');
      for (let i = 0; i + l.length <= all.length; i++) { const run = all.slice(i, i + l.length), full = this.whole(run); if (run.map((n) => plain(n)).join(' ') === t && !full.some((n) => this.hidden(words[n].r))) { out.push(full); i += l.length - 1; } }
      if (out.length) return { list: out, text: `Blur “${l.map((i, n) => (n && n < l.length - 1 ? words[i].t : plain(i, true))).join(' ').slice(0, 22).trim()}” everywhere` };
    }
    const used = new Set();
    this.said().forEach(({ l, kind }, i) => { if (used.has(l) || this.whole([i]).every((n) => this.hidden(words[n].r))) return; used.add(l); const t = Draw.latin(l.map((n) => words[n].t).join('')); if (/^(address|iban|card|secret)$/.test(kind) || (/^(number|code)$/.test(kind) && /^\W*\d/.test(t) && t.replace(/\D/g, '').length > 6)) out.push(l); });
    return out.length ? { list: out, text: `Blur ${out.length === 1 ? 'the address or number' : `all ${out.length} addresses and numbers`}` } : null;
  }
  all() { const s = this.same(); if (s) this.change([...this.marks, ...s.list.map((l) => this.mark({ rects: this.lines(l.map((i) => this.clip.words[i].r)) }))]); }
  /** A box drawn by hand, stretched to the whole of every word it mostly covers. */
  cover(r) {
    let [x, y, X, Y] = [r[0], r[1], r[0] + r[2], r[1] + r[3]];
    const [a, b, A, B] = [x, y, X, Y], flat = r[3] < 10 / this.z;
    const more = this.seen.lines.flatMap((q) => (q.words.length ? q.words : [q])).map((q) => ({ r: q.rects[0], seen: true }));
    for (const { r: [l, t, w, h], seen } of [...this.clip.words, ...more]) {
      const ox = Math.min(A, l + w) - Math.max(a, l), oy = Math.min(B, t + h) - Math.max(b, t);
      if (oy < (flat ? 0 : h * 0.4) || (ox < w * 0.35 && (seen || ox < 10))) continue; // a flat stroke across a line means its words
      x = Math.min(x, l); y = Math.min(y, t); X = Math.max(X, l + w); Y = Math.max(Y, t + h);
    }
    return X - x < 4 || Y - y < 4 ? null : { rects: [[x, y, X - x, Y - y]], free: true };
  }
  blur(hit) {
    if (hit.back) return this.change(this.marks.filter((m) => m !== hit.back));
    this.up = 0;
    this.change([...this.marks, this.mark(hit)]);
  }
  /** `w` are the words in it, to find the same ones elsewhere. */
  mark(hit) {
    const grow = hit.o ? 3 : hit.free || hit.pic ? 0 : 2;
    return { t: 'blur', r: hit.rects.map(([x, y, w, h]) => [x - grow, y - grow, w + 2 * grow, h + 2 * grow]), big: !!hit.pic, k: Draw.look.k, v: Draw.look.v, ...(hit.o && hit.frame && { f: hit.frame }), ...(hit.o && { o: hit.o.map((q) => q.map((p) => p.map((v) => Math.round(v * 10) / 10))) }), ...(Array.isArray(hit.words) && typeof hit.words[0] === 'number' && { w: hit.words }) };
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
    const k = hit ? JSON.stringify([hit.rects, hit.o?.map((q) => q[0])]) + !!hit.back : '';
    if (k === this.shown) return;
    this.shown = k;
    this.board.classList.toggle('can', !!hit);
    this.hit.className = `hit ${hit?.back ? 'back' : ''} ${hit?.free ? 'free' : ''} ${hit?.o ? 'ring' : ''}`;
    this.hit.innerHTML = hit?.o ? `<svg><path d="${Seen.path(hit.o, this.z)}"/></svg>` : hit ? hit.rects.map(([x, y, w, h]) => `<i style="left:${x * this.z - 3}px;top:${y * this.z - 3}px;width:${w * this.z + 6}px;height:${h * this.z + 6}px"></i>`).join('') : '';
  }
  tell(t) { this.word.textContent = t; clearTimeout(this.quiet); this.quiet = setTimeout(() => { if (!this.closing) this.pick(Draw.tool); }, 2600); }

  /* ---------- painting ---------- */
  paint(more) { this.render(this.canvas, this.base, more ? [...this.marks, more] : this.marks); }
  /** `base` is the clip in the size of the canvas; what was drawn is laid over it in that same size, never stretched afterwards. */
  render(canvas, base, all) {
    const g = canvas.getContext('2d'), k = canvas.width / this.clip.w, f = k / this.k;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high';
    g.drawImage(base, 0, 0);
    g.setTransform(f, 0, 0, f, 0, 0);
    for (const m of all) if (m.t === 'blur') for (const { c, x, y } of this.soft(m)) g.drawImage(c, x, y);
    g.setTransform(k, 0, 0, k, 0, 0);
    g.lineCap = g.lineJoin = 'round';
    for (const m of all) {
      if (m === this.old) continue; // it is being typed
      g.strokeStyle = g.fillStyle = m.c; g.lineWidth = m.s;
      if (m.t === 'pen') { const p = m.p; g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(...p.at(-1)); g.stroke(); }
      if (m.t === 'box') { const path = Draw.path(m); if (m.fill) g.fill(path); g.stroke(path); }
      if (m.t === 'arrow') { const [a, b] = [m.a, m.b], d = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]), l = Math.min(m.s * 4.2, d * 0.6); g.beginPath(); g.moveTo(...a); g.lineTo(...b); for (const s of [-1, 1]) { g.moveTo(...b); g.lineTo(b[0] - l * Math.cos(w + s * 0.6), b[1] - l * Math.sin(w + s * 0.6)); } g.stroke(); }
      if (m.t === 'text') { g.font = Draw.font(m.s); g.textBaseline = 'alphabetic'; const [x, , w] = this.size(m); g.lineWidth = m.s * 0.16; g.strokeStyle = Draw.edge(m.c); m.v.split('\n').forEach((t, i) => { const right = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(t); g.direction = right ? 'rtl' : 'ltr'; g.textAlign = 'start'; const at = [right ? x + w : x, m.y + m.s * (0.95 + i * 1.25)]; if (!m.bare) g.strokeText(t, ...at); g.fillText(t, ...at); }); }
    }
  }
  /** Blurred for good: only a few rounded averages of the original are left, fewer than a text has letters, so it cannot be read back out of them. */
  soft(m) {
    if (this.blurs.has(m)) return this.blurs.get(m);
    const { k, img } = this, many = m.w && m.r.length > 1 && !m.o, X_ = many && Math.min(...m.r.map((r) => r[0])), Y_ = many && Math.min(...m.r.map((r) => r[1])), all = many ? [[X_, Y_, Math.max(...m.r.map((r) => r[0] + r[2])) - X_, Math.max(...m.r.map((r) => r[1] + r[3])) - Y_]] : m.r, out = all.flatMap(([x, y, w, h]) => { // the lines of a text are one shape
      const X = Math.max(0, Math.floor(x * k)), Y = Math.max(0, Math.floor(y * k)), W = Math.min(img.naturalWidth, Math.ceil((x + w) * k)) - X, H = Math.min(img.naturalHeight, Math.ceil((y + h) * k)) - Y;
      if (W < 1 || H < 1) return [];
      const line = Math.min(...this.clip.words.filter(({ r }) => r[0] < x + w && r[0] + r[2] > x && r[1] < y + h && r[1] + r[3] > y).map((q) => q.r[3]), 1e9), much = 4 ** (((m.v ?? 50) - 50) / 50), pixel = m.k === 'pixel', usual = Math.max(m.big ? Math.min(W, H) / 6 : 0, line < 1e9 ? line * k * 0.6 : m.big ? 0 : Math.min(H * 0.6, 26 * k), 8 * k), cell = Math.max(usual * much, line < 1e9 ? line * k * 0.4 : 0, 4 * k), cols = Math.max(1, Math.round(W / cell / (m.big || pixel ? 1 : 2))), rows = Math.max(1, Math.round(H / cell));
      const read = new OffscreenCanvas(W, H), r = read.getContext('2d', { willReadFrequently: true });
      r.drawImage(img, X, Y, W, H, 0, 0, W, H);
      let own = null; // for an outline: how much of each pixel is inside it, a little beyond its edge
      if (m.o) { own = new OffscreenCanvas(W, H); const q = own.getContext('2d', { willReadFrequently: true }), path = new Path2D(Seen.path(m.o)); q.setTransform(k, 0, 0, k, -X, -Y); q.lineJoin = 'round'; q.lineWidth = 6; if (m.f) { q.beginPath(); q.rect(...m.f); q.clip(); } q.fill(path, 'evenodd'); q.stroke(path); } // never beyond the picture it is in
      if (many) { own = new OffscreenCanvas(W, H); const q = own.getContext('2d', { willReadFrequently: true }); q.setTransform(k, 0, 0, k, -X, -Y); q.beginPath(); for (const r of m.r) q.roundRect(...r, Math.min(5, r[3] / 2)); q.fill(); for (let i = 1; i < m.r.length; i++) { const [a, b] = [m.r[i - 1], m.r[i]], l = Math.max(a[0], b[0]), t = Math.min(a[0] + a[2], b[0] + b[2]); if (b[1] - a[1] - a[3] < 5 && t > l) q.fillRect(l, a[1] + a[3] / 2, t - l, b[1] + b[3] / 2 - a[1] - a[3] / 2); } }
      const inner = own?.getContext('2d').getImageData(0, 0, W, H).data, d = r.getImageData(0, 0, W, H).data, few = new OffscreenCanvas(cols, rows), f = few.getContext('2d'), to = f.createImageData(cols, rows), sum = new Float64Array(cols * rows * 4);
      for (let j = 0, i = 0; j < H; j++) { const row = Math.min(rows - 1, j * rows / H | 0) * cols; for (let q = 0; q < W; q++, i += 4) { const o = (row + Math.min(cols - 1, q * cols / W | 0)) * 4; const n = inner ? inner[i + 3] / 255 + 1e-4 : 1; sum[o] += d[i] * n; sum[o + 1] += d[i + 1] * n; sum[o + 2] += d[i + 2] * n; sum[o + 3] += n; } } // what is beside an outline hardly counts
      for (let i = 0; i < sum.length; i += 4) { for (let q = 0; q < 3; q++) to.data[i + q] = Math.round(sum[i + q] / sum[i + 3] / 10) * 10; to.data[i + 3] = 255; }
      f.putImageData(to, 0, 0);
      const c = new OffscreenCanvas(W, H), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.imageSmoothingEnabled = !pixel;
      if (!own) { g.beginPath(); g.roundRect(0, 0, W, H, Math.min(5 * k, W / 2, H / 2)); g.clip(); }
      g.drawImage(few, 0, 0, W, H);
      if (own) { g.globalCompositeOperation = 'destination-in'; g.drawImage(own, 0, 0); }
      return [{ c, x: X, y: Y }];
    });
    this.blurs.set(m, out);
    return out;
  }
};
