'use strict';
/* What is new, shown once after an update. The screen opens out of the circle and goes through the new things by itself, each played
   by its scene (scenes.js), while the bird flies along the line under them. The first click or key gives the lead to the person:
   from then on a scene repeats until they go on. `D` is what it needs of the bar (app.js); what there is to tell is in src/main/news.js. */
window.News = class {
  constructor(D, scenes = window.NewsScenes) {
    const { what } = D, box = this.box = Object.assign(document.createElement('div'), { id: 'nw' });
    this.D = D; this.scenes = scenes; this.end = new AbortController(); this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.auto = !this.calm;
    const n = what.items.length, some = n && what.more.length, long = what.items.reduce((t, x) => t + (scenes[x.id]?.time || 0), 0);
    this.steps = [...(n ? [{ id: 'hello', title: `What’s new in ${what.version}`, text: this.calm || n === 1 ? 'Go through it at your own pace.' : `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][n]} new things, in ${long < 45000 ? 'less than' : 'about'} a minute.`, time: 3300 }] : []), ...what.items.filter((x) => scenes[x.id]), ...(what.more.length ? [{ id: 'more', name: 'And more', title: some ? 'And a few smaller things' : `What’s new in ${what.version}`, text: 'You find this again in Settings, This PC.', time: 9000 }] : [])];
    this.many = what.more.length > 6; // then they stand in two columns, and the bird goes back to the line
    this.named = this.steps.filter((x) => x.name);
    box.innerHTML = `<div class="dim"></div><div class="big" role="dialog" aria-modal="true" aria-label="What’s new" tabindex="-1"><button class="off" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
      <div class="talk"><div aria-live="polite"><h1></h1><p></p></div><button class="on1"></button></div>
      <nav aria-label="New things">${this.named.map((x, i) => `<button data-i="${i}"><i></i><span>${x.name}</span></button>`).join('')}</nav></div>`;
    document.body.append(box);
    const $ = (q) => box.querySelector(q);
    this.big = $('.big'); this.off = $('.off'); this.talk = $('.talk>div'); this.next = $('.on1'); this.cells = [...box.querySelectorAll('nav button')];
    this.bird = new Bird.Live(box); this.bird.tint = D.S.tint; this.at = -1; this.done = 0; this.pointer = null;
    this.wire();
  }

  /* ---------- where it is, and how it comes and goes ---------- */
  place() {
    const { W, H } = News; // about half as wide and as high as the screen, never blown up on a large one
    this.k = Math.min(Math.max(1, Math.min(1.25, innerHeight / 2 / H)), (innerWidth - 40) / W, (innerHeight - 40) / H); this.ox = (innerWidth - W * this.k) / 2; this.oy = (innerHeight - H * this.k) / 2;
    Object.assign(this.big.style, { zoom: this.k, left: `${this.ox / this.k}px`, top: `${this.oy / this.k}px` });
    this.bird.fit();
  }
  /** From the circle in the bar to its place, or back. */
  grow(back) {
    const [x, y, size] = this.D.home(), dx = (x - innerWidth / 2) / this.k, dy = (y - innerHeight / 2) / this.k, small = { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(${size / News.W / this.k})`, borderRadius: '270px' }, full = { opacity: 1, transform: 'none', borderRadius: '32px' };
    if (this.calm) return this.big.animate(back ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'both' });
    return this.big.animate(back ? [full, small] : [small, { ...small, opacity: 1, offset: 0.12 }, full], { duration: back ? 240 : 560, easing: back ? 'cubic-bezier(.6,0,.9,.5)' : 'cubic-bezier(.2,.9,.2,1)', fill: 'both' });
  }
  async open() {
    await Bird.ready(this.D.S.tint);
    this.place(); this.on = true; this.box.classList.add('on');
    this.bird.jump(...this.D.home()); this.last = performance.now(); requestAnimationFrame((t) => this.frame(t));
    this.D.opened(); this.go(0); this.grow(); this.big.focus({ preventScroll: true });
  }
  close() {
    if (!this.on || this.leaving) return;
    this.leaving = performance.now(); this.hand?.stop(); this.box.classList.remove('on'); this.box.classList.add('bye'); this.big.inert = true;
    this.bird.busy++; this.bird.aim = 0; this.bird.go(...this.D.home(), 2); this.grow(true);
  }
  gone() { this.on = false; this.end.abort(); this.box.remove(); Bird.rest(); this.D.closed(); }

  /* ---------- going through ---------- */
  /** Step i. Its colour washes in from where the bird is; the old scene comes nearer and is gone, the new one takes its place. */
  go(i) {
    if (i === this.at || !this.steps[i] || this.leaving) return;
    const step = this.steps[i], first = this.at < 0, was = this.hand, scene = this.scenes[step.id], S = this.D.S, tint = scene?.tint || S.tint, named = this.named.indexOf(step);
    this.at = i; this.done = 0; was?.stop();
    const sky = document.createElement('div'), old = this.big.querySelectorAll('.sky'); sky.className = 'sky'; sky.innerHTML = News.sky(tint); // sheets lying on each other, as in the icon
    this.off.before(sky);
    for (const c of 'omd') this.big.style.setProperty(`--${c}`, TINTS[tint][c]);
    this.big.style.setProperty('--ink', inkOf(tint));
    const [bx, by] = this.spot(), clear = () => old.forEach((o) => o.remove());
    if (first) clear(); else sky.animate(this.calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ clipPath: `circle(0 at ${bx}px ${by}px)` }, { clipPath: `circle(1000px at ${bx}px ${by}px)` }], { duration: this.calm ? 160 : 620, easing: 'cubic-bezier(.4,0,.3,1)' }).finished.then(clear, () => {});
    const lay = document.createElement('div'); lay.className = 'lay'; lay.setAttribute('aria-hidden', String(!!scene)); // the words under it say the same
    this.off.before(lay);
    if (was) { const l = was.lay; l.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: this.calm ? 'none' : 'scale(1.07)' }], { duration: 170, easing: 'ease-in', fill: 'both' }).finished.then(() => l.remove(), () => l.remove()); }
    this.hand = new News.Hand(lay, { tint: S.tint, keys: this.D.what.keys, calm: this.calm });
    this.talk.replaceChildren(Object.assign(document.createElement('h1'), { textContent: step.title }), Object.assign(document.createElement('p'), { textContent: step.text }));
    if (!first && !this.calm) this.talk.animate([{ opacity: 0, transform: 'translateX(26px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 60, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    this.next.textContent = i === this.steps.length - 1 ? 'Done' : 'Next';
    this.cells.forEach((c, n) => { c.firstChild.style.width = n < named ? '100%' : '0'; if (n === named) c.setAttribute('aria-current', 'step'); else c.removeAttribute('aria-current'); });
    this.named_ = named; this.perch(true);
    if (!scene && step.id === 'more') lay.innerHTML = `<ul class="also${this.many ? ' two' : ''}">${this.D.what.more.map((x) => `<li><i>${x.icon === 'sound' ? '<svg class="ic" viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/></svg>' : this.D.ic(x.icon)}</i>${x.text}</li>`).join('')}</ul>`;
    if (!scene && !this.calm) [...lay.querySelectorAll('li')].forEach((e, n) => e.animate([{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 160 + n * 55, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
    if (scene) this.act(this.hand, scene, first);
  }
  async act(hand, scene, first) {
    if (!first && !this.calm) hand.lay.animate([{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 90, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    try {
      for (;;) {
        hand.lay.innerHTML = scene.html(hand); hand.start();
        await hand.wait(this.calm ? 0 : 420);
        await scene.play(hand);
        if (this.calm) return;
        do await hand.wait(500); while (this.auto); // while it goes on by itself, a scene is played once
        await hand.lay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished;
        hand.lay.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      }
    } catch (e) { if (e !== News.STOP) throw e; } // another step was chosen, or it is closed
  }
  /** The person takes the lead: nothing goes on by itself any more. */
  lead(i) { this.auto = false; if (i >= this.steps.length) return this.close(); this.go(Math.max(0, i)); }

  /* ---------- the bird ---------- */
  spot() { return this.named_ >= 0 ? [this.cell(this.named_).x + this.cell(this.named_).w * this.filled(), 478] : [450, 186]; }
  cell(n) { const c = this.cells[n]; return { x: 40 + c.offsetLeft, w: c.offsetWidth }; }
  filled() { return this.auto ? Math.min(1, this.done) : 1; }
  perch(jumped) {
    const { k, ox, oy } = this, id = this.steps[this.at].id;
    if (id === 'hello') return this.bird.go(ox + 450 * k, oy + 190 * k, 240 * k, 0.8);
    if (id === 'more' && !this.many) return this.bird.go(ox + 722 * k, oy + 194 * k, 220 * k, 0.8);
    const c = this.cell(this.named_), x = c.x + c.w * this.filled();
    this.bird.go(ox + Math.min(728, x) * k, oy + 477 * k, 42 * k, jumped ? 1.2 : this.bird.haste);
  }
  frame(t) {
    if (!this.on) return;
    const dt = Math.min(0.034, (t - this.last) / 1000), step = this.steps[this.at]; this.last = t;
    if (!this.leaving) {
      if (this.auto && document.hasFocus()) { // it waits while the person is in another app
        this.done += dt * 1000 / (this.scenes[step.id]?.time || step.time);
        if (this.done >= 1 && this.at < this.steps.length - 1) this.go(this.at + 1);
      }
      if (this.named_ >= 0) this.cells[this.named_].firstChild.style.width = `${this.filled() * 100}%`;
      this.perch();
    }
    this.bird.step(dt, this.leaving || this.bird.size < 80 * this.k ? null : this.pointer);
    if (this.leaving && ((this.bird.near && t - this.leaving > 260) || t - this.leaving > 1100)) return this.gone();
    requestAnimationFrame((q) => this.frame(q));
  }

  /* ---------- what the person does, and the rest of the bar ---------- */
  news() {}
  took() {} // its search shortcut was pressed: the scene shows that one, and search waits until this is closed
  wire() {
    const { signal } = this.end, { box } = this;
    addEventListener('pointermove', (e) => { this.pointer = [e.clientX, e.clientY]; }, { signal });
    addEventListener('resize', () => { if (this.on && !this.leaving) this.place(); }, { signal });
    addEventListener('keydown', (e) => {
      if (!this.on || this.leaving) return;
      e.stopPropagation(); // nothing here is for the bar
      const go = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (e.key === 'Escape') { e.preventDefault(); this.close(); } else if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) this.lead(this.at + 1); } else if (go) { e.preventDefault(); this.lead(Math.min(this.steps.length - 1, this.at + go)); }
      else if (e.key === 'Tab') { const L = [...box.querySelectorAll('button')], i = L.indexOf(document.activeElement); e.preventDefault(); L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus(); }
    }, { signal, capture: true });
    addEventListener('keyup', (e) => { if (this.on && !this.leaving) e.stopImmediatePropagation(); }, { signal });
    box.addEventListener('contextmenu', (e) => e.preventDefault());
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) { if (!e.target.closest('.big')) this.close(); return; }
      if (b.matches('.off')) this.close(); else if (b === this.next) this.lead(this.at + 1); else this.lead(this.steps.indexOf(this.named[b.dataset.i]));
    });
  }

  static W = 900;
  static H = 540;
  static sky(t) { const { o, m, d } = TINTS[t]; return `<svg viewBox="0 0 1180 740" preserveAspectRatio="none" aria-hidden="true"><path style="filter:none" fill="${o}" d="M0 0h1180v740H0z"/><path fill="${m}" d="M-40-60h1260v430c-120 120-300 60-470 96s-330 60-520-10C80 400-10 420-40 380z"/><path fill="${d}" d="M150-60h1000c40 120 60 240-60 330s-260 20-420 60-330 50-440-60S110 80 150-60z"/></svg>`; }
};
window.News.STOP = Symbol('stop');

/** Plays a scene: a pointer, small movements one after another, and all of it over at once when the scene is left. */
window.News.Hand = class {
  constructor(lay, more) { Object.assign(this, { lay, over: false, run: [] }, more); }
  $(q) { return this.lay.querySelector(q); }
  $$(q) { return [...this.lay.querySelectorAll(q)]; }
  /** The middle of something in the scene, on its own sheet, whatever the size it is shown at. */
  mid(e) { const r = e.getBoundingClientRect(), l = this.lay.getBoundingClientRect(), z = l.width / 1180; return [(r.x + r.width / 2 - l.x) / z, (r.y + r.height / 2 - l.y) / z]; }
  start() { this.run = []; this.shown = false; }
  stop() { this.over = true; for (const a of this.run) a.pause(); }
  check() { if (this.over || this.shown) throw window.News.STOP; }
  best() { if (this.calm) { this.shown = true; throw window.News.STOP; } }
  async wait(ms) { this.check(); if (!this.calm) await new Promise((r) => { setTimeout(r, ms); }); this.check(); }
  do(e, frames, duration, easing = 'ease-out', delay = 0) {
    this.check();
    const a = e.animate(frames, { duration: this.calm ? 0 : duration, delay: this.calm ? 0 : delay, easing, fill: 'both' }); this.run.push(a);
    const over = this.wait(duration + delay);
    over.catch(() => {}); // a movement nobody waits for ends quietly
    return over;
  }
  add(c, html, style) { const e = Object.assign(document.createElement('div'), { className: c, innerHTML: html }); e.style.cssText = style; this.lay.append(e); return e; }
  mouse(x, y) { this.cur = this.add('mouse', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#161616" stroke="#fff" stroke-width="1.600" stroke-linejoin="round" d="M4 2.500v16.200l4.300-3.900 2.800 6.400 3-1.300-2.800-6.300h5.900z"/></svg>', ''); this.x = x; this.y = y; this.cur.style.transform = `translate(${x}px,${y}px)`; if (this.calm) this.cur.style.opacity = 0; }
  /** The pointer goes there in a slight arc, as a hand does. */
  /** The places the pointer passes on its way to x, y: a slight arc. */
  way(x, y, straight) { const { x: a, y: b } = this, bend = straight ? 0 : Math.min(26, Math.hypot(x - a, y - b) * 0.07); return [0, 0.25, 0.5, 0.75, 1].map((q) => [a + (x - a) * q, b + (y - b) * q - Math.sin(q * Math.PI) * bend]); }
  to(x, y, ms, easing = 'cubic-bezier(.45,0,.2,1)') {
    const way = this.way(x, y, easing.includes('.3,1')); this.x = x; this.y = y;
    return this.do(this.cur, way.map(([l, t]) => ({ transform: `translate(${l}px,${t}px)` })), ms, easing);
  }
  press1() { return this.do(this.cur.firstChild, [{ transform: 'none' }, { transform: 'scale(.84)' }], 110); }
  up() { this.do(this.cur.firstChild, [{ transform: 'scale(.84)' }, { transform: 'none' }], 120); }
  async click() { const ring = this.add('hit', '', `left:${this.x}px;top:${this.y}px`); await this.press1(); this.do(ring, [{ opacity: 0.9, transform: 'scale(.3)' }, { opacity: 0, transform: 'scale(1.15)' }], 380); this.up(); }
  shake(ms) { const { x, y } = this; this.do(this.cur, [0, -46, 44, -46, 42, -30, 0].map((d) => ({ transform: `translate(${x + d}px,${y}px)` })), ms, 'ease-in-out'); }
  /** The keys of a shortcut go down one after another and come up again; then they make way. */
  async press(keys, slow) {
    const L = [...keys.children];
    if (!L.length) return;
    this.do(keys, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 260, 'cubic-bezier(.16,1,.3,1)'); await this.wait(slow ? 750 : 420);
    for (const k of L) { this.do(k, [{ transform: 'none' }, { transform: 'translateY(8px)', boxShadow: '0 1px 0 #d5cfda,0 8px 14px -6px rgb(30 5 20/.45)' }], 90); await this.wait(150); }
    await this.wait(170); this.do(keys, [{ opacity: 1 }, { opacity: 0 }], 200);
  }
  async type(e, text, per) { for (const c of this.calm ? [text] : text) { e.textContent += c; await this.wait(per * (c === ' ' ? 1.6 : 1)); } }
};
