'use strict';
/* Moving in from another browser, without a window: the browsers of this PC float beside the bar's circle. One that is dropped on
   the circle is taken in and the others go. Its bookmark folders come out as rooms around the circle, each with a few of its sites,
   and a moment later they go into the bar, whatever the mouse does. Someone new is met with this once; later it opens from Settings,
   This PC, or by dropping a browser's own icon on the circle. `D` is what it needs of the bar (app.js). */
window.MoveIn = class {
  static REST = 3200; static ASK = 60000; // ms: how long the rooms are shown, and how long it waits for a browser
  constructor(D, found, first) {
    Object.assign(this, { D, first, left: [...found], got: null, busy: false, over: false });
    const box = this.box = Object.assign(document.createElement('div'), { id: 'mv', tabIndex: -1 });
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Moving in');
    box.innerHTML = '<div class="halo"></div><div class="word"><p role="status"></p><button data-undo="1" hidden>Undo</button><button class="end" aria-label="Close"><svg class="cut" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div>';
    this.halo = box.firstChild; this.word = box.lastChild; this.line = this.word.firstChild; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.word.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { if (b.dataset.undo) this.undo(); else this.end(true); } });
    D.app.append(box);
    if (first) D.ask('moveMet');
  }

  /* ---------- small helpers ---------- */
  /** Plays it, and goes on when it is over; also when Windows stops drawing the bar in the middle of it. */
  play(e, frames, o) { const a = e.animate(frames, { fill: 'backwards', ...o, ...(this.calm.matches ? { duration: 1, delay: 0 } : {}) }), { duration, delay } = a.effect.getTiming(); return Promise.race([a.finished.catch(() => {}), new Promise((r) => setTimeout(r, duration + delay + 150))]); }
  get reach() { return 44 + 30 * this.D.big(); } // how near the circle something has to be let go
  static count(n, w) { return `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`; }
  static esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /** It goes by itself after this long. Nothing starts the time again but another step, only a browser in someone's hand is waited for. */
  leave(ms) {
    clearTimeout(this.soon);
    this.soon = setTimeout(() => { if (this.busy || this.box.querySelector('.held')) this.leave(1000); else this.end('rest'); }, ms);
  }

  /* ---------- what floats, and where ---------- */
  orb(kind, name, face, act) {
    const e = Object.assign(document.createElement('button'), { className: `orb ${kind}` });
    e.innerHTML = `${face}<span dir="auto">${MoveIn.esc(name)}</span>`;
    if (act) e.addEventListener('click', act);
    return e;
  }
  put(e, o) { const [cx, cy] = this.D.mid(), d = Math.hypot(cx - o.x, cy - o.y) || 1; e.at = o; e.style.setProperty('--lx', `${(cx - o.x) / d * 14}px`); e.style.setProperty('--ly', `${(cy - o.y) / d * 14}px`); e.style.left = `${o.x}px`; e.style.top = `${o.y}px`; if (!e.isConnected) this.box.append(e); }
  /** The browsers to choose from, or, once one was taken in, the rooms that came out of it. */
  draw() {
    const { D } = this, [cx, cy, way] = D.mid(), near = 100 + 30 * D.big(), { rooms } = D.S;
    for (const e of this.box.querySelectorAll('.room')) e.remove();
    Object.assign(this.halo.style, { left: `${cx}px`, top: `${cy}px`, width: `${60 * D.big()}px`, height: `${60 * D.big()}px` });
    const from = this.left.map((b) => this.box.querySelector(`[data-b="${b.id}"]`) || this.browser(b));
    for (const e of from) e.classList.toggle('away', !!this.got);
    const all = this.got ? this.got.rooms.flatMap((id) => { const o = rooms.find((x) => x.id === id); return o ? [this.room(o)] : []; }) : from;
    const P = D.around(cx, cy, all.length, this.got ? near : near + 34, this.got ? 102 : 88, 102, way, 46);
    all.forEach((e, i) => P.out[i] && this.put(e, P.out[i]));
    this.place(all);
  }
  /** A room with the first of its sites on its edge. A click steps into it. */
  room(o) {
    const e = this.orb('room', o.name, this.D.chip(o), () => { if (!this.busy) { this.D.enter(o.id); this.end(true); } }), few = document.createElement('b');
    e.dataset.r = o.id; e.setAttribute('aria-label', `${o.name}, ${MoveIn.count(o.sites.length, 'site')}`);
    few.innerHTML = this.few(o); few.setAttribute('aria-hidden', 'true'); e.lastChild.before(few);
    return e;
  }
  few(o) { const L = [...o.sites].sort((a, b) => !!this.D.pic(b) - !!this.D.pic(a)).slice(0, 3); return L.map((x) => this.D.face(x)).join('') + (o.sites.length > L.length ? `<u>+${Math.min(99, o.sites.length - L.length)}</u>` : ''); }
  /** The line of text stands clear of everything, under it or, when there is no room, over it. */
  place(all = [...this.box.querySelectorAll('.orb:not(.away)')]) {
    const { app, big } = this.D, [cx, cy] = this.D.mid(), k = 30 * big(), W = app.clientWidth, H = app.clientHeight, w = this.word.offsetWidth, h = this.word.offsetHeight, P = [...all.map((e) => e.at)];
    const l = Math.min(cx - k, ...P.map((o) => o.x - 42)), r = Math.max(cx + k, ...P.map((o) => o.x + 42)), t = Math.min(cy - k, ...P.map((o) => o.y - 32)), b = Math.max(cy + k, ...P.map((o) => o.y + 46));
    const y = b + 16 + h < H - 10 ? b + 16 : t - 16 - h > 10 ? t - 16 - h : H - h - 12, beside = y < b && y + h > t;
    this.word.style.left = `${Math.max(12, Math.min(W - w - 12, beside ? (cx < W / 2 ? r + 16 : l - 16 - w) : (l + r) / 2 - w / 2))}px`; this.word.style.top = `${Math.max(12, y)}px`;
  }
  tell(text, small = '') {
    const e = MoveIn.esc;
    this.line.innerHTML = `${e(text)}${small ? `<small>${e(small)}</small>` : ''}`;
    this.word.querySelector('[data-undo]').hidden = !this.got || this.busy;
    this.place();
  }
  /** Pictures of sites arrive a moment after the sites. */
  news() {
    if (this.over || !this.got) return;
    for (const e of this.box.querySelectorAll('.room')) { const o = this.D.S.rooms.find((x) => x.id === e.dataset.r), html = o && this.few(o); if (html && html !== e.drawn) { e.querySelector('b').innerHTML = html; e.drawn = html; } }
  }

  /* ---------- how it goes ---------- */
  start() {
    this.draw(); this.ready();
    this.out(this.box.querySelectorAll('[data-b]'), 60);
    this.play(this.word, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: 250 });
    this.box.focus({ preventScroll: true }); // Tab goes to the first of them
  }
  ready() { this.box.classList.add('lean'); this.leave(MoveIn.ASK); this.tell('Drop your old browser on the circle', 'Its bookmarks become rooms, and its history comes along'); }
  /** Things come out of the circle one after another, or go back into it. */
  out(list, step = 50, back) {
    const [cx, cy] = this.D.mid();
    return Promise.all([...list].map((e, i) => {
      const x = cx - e.at.x, y = cy - e.at.y, from = { opacity: 0, transform: `translate(${x}px,${y}px) scale(.15)` };
      if (back) return this.play(e, [{ transform: 'none' }, from], { duration: 280, delay: i * 25, easing: 'ease-in', fill: 'both' });
      this.play(e.lastChild, [{ opacity: 0 }, { opacity: 0, offset: 0.75 }, { opacity: 1 }], { duration: 520, delay: i * step });
      return this.play(e, [from, { opacity: 1, transform: `translate(${x * 0.45}px,${y * 0.45 - 34}px) scale(1.22) rotate(-12deg)`, offset: 0.5 }, { opacity: 1, transform: 'none' }], { duration: 460, delay: i * step, easing: 'cubic-bezier(.35,.1,.3,1.12)' });
    }));
  }
  /** The circle takes one in: `b` is a browser, `e` its icon when it was one of those floating here. The others are no longer needed. */
  async eat(b, e) {
    if (this.busy || this.over || this.got) return;
    if (b.none) return this.nothing(b);
    const { D } = this, { bar } = D, rest = [...this.box.querySelectorAll('[data-b]')].filter((x) => x !== e);
    this.busy = this.eating = true; clearTimeout(this.soon); this.box.classList.remove('lean'); D.ask('focusBar');
    for (const x of rest) x.classList.add('away');
    const slow = setTimeout(() => this.over || this.tell(`Looking through ${b.name}`), 700), taking = D.ask('moveTake', b.id).catch(() => null);
    if (e) {
      const r = e.firstChild.getBoundingClientRect(), [cx, cy] = D.mid(), x = cx - r.left - r.width / 2, y = cy - r.top - r.height / 2, now = e.style.transform || 'translate(0px,0px)';
      this.halo.classList.add('on'); e.classList.add('held');
      await this.play(e, [{ transform: now, opacity: 1 }, { transform: `translate(${x}px,${y}px) ${now} scale(.12)`, opacity: 0.5 }], { duration: Math.min(300, 120 + Math.hypot(x, y)), easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'both' });
      e.remove();
    }
    this.halo.classList.remove('on'); bar.style.transform = '';
    const gulp = () => this.play(bar, [{ transform: 'scale(1.2)' }, { transform: 'scale(1.3,.74)', offset: 0.25 }, { transform: 'scale(.82,1.22)', offset: 0.5 }, { transform: 'scale(1.1,.93)', offset: 0.75 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
    let done = false;
    taking.then(() => { done = true; });
    do await gulp(); while (!done && !this.over && !this.calm.matches); // it chews for as long as it takes
    const got = await taking;
    clearTimeout(slow); this.eating = false;
    if (this.over) return D.ask(this.no ? 'moveUndo' : 'moveRest'); // closed before anything was seen of it: then nothing comes along
    this.got = got && (got.sites || got.pages) ? { b, ...got } : null;
    this.busy = false;
    this.draw();
    if (!this.got) { // nothing came, so all of them are there again to choose from
      if (e) this.out(this.box.querySelectorAll(`[data-b="${b.id}"]`));
      if (got?.none) this.nothing(b); else if (!got || got.held) this.tell(`${b.name} is using its files`, 'Close it, then drop it here again'); else this.tell(`You already have everything from ${b.name}`);
      return this.leave(this.left.length ? MoveIn.ASK : MoveIn.REST * 1.6);
    }
    const { count } = MoveIn, { sites, pages, held } = got;
    this.tell(sites ? `${count(sites, 'saved site')}${pages ? ' and your history' : ''} came along` : 'Your history came along', held ? `${b.name} was open, so its history stayed behind` : 'Sign in once to each site as you go');
    this.news();
    await this.out(this.box.querySelectorAll('.room'));
    if (!this.over && this.got) this.leave(held ? MoveIn.REST * 1.6 : MoveIn.REST); // a little longer when there is something to read
  }

  /** It was found, but has nothing to bring: this says why, while its icon swings back. */
  nothing(b) {
    if (b.none === 'shut') this.tell(`${b.name} can’t be read from here`, 'Its bookmarks and history stay where they are');
    else this.tell(`${b.name} has nothing to bring`, 'It has no bookmarks and no history on this PC');
  }

  async undo() {
    if (this.busy || this.over || !this.got) return;
    this.busy = true; clearTimeout(this.soon);
    await Promise.all([this.out(this.box.querySelectorAll('.room'), 0, true), this.D.ask('moveUndo')]);
    if (this.over) return;
    this.busy = false; this.got = null;
    if (!this.left.length) return this.end(true); // it was dropped here from the desktop
    this.draw(); this.out(this.box.querySelectorAll('[data-b]')); this.ready();
  }

  /** `asked`: true when closed by the person, 'rest' when its time was over; not set when they opened something else of the bar, which
      can't wait. Otherwise the rooms fly into the circle, so it is clear where they are now. */
  async end(asked) {
    if (this.over) { if (!asked) this.finish?.(); return; } // the rooms were still on their way
    this.over = true; clearTimeout(this.soon);
    const { D, box } = this, rooms = asked ? [...box.querySelectorAll('.room')] : [];
    box.inert = true; box.classList.remove('lean'); box.classList.add('home'); D.bar.style.transform = '';
    this.no = asked === true; if (!this.eating) D.ask('moveRest');
    this.finish = () => { this.finish = null; if (rooms.length) box.remove(); else setTimeout(() => box.remove(), 220); D.done(this.got?.rooms.length || 0, asked, this.first); };
    if (rooms.length) {
      await this.out(rooms, 0, true);
      if (this.finish) await this.play(D.bar, [{ transform: 'none' }, { transform: 'scale(1.16,.9)' }, { transform: 'scale(.95,1.08)' }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
    }
    this.finish?.();
  }

  /* ---------- an icon that can be thrown at the circle ---------- */
  browser(b) {
    const { D } = this, name = b.who || b.name, face = b.icon ? `<i class="${b.icon.kind}"><img src="${b.icon.png}" alt="" draggable="false"></i>` : `<i class="lt">${MoveIn.esc(b.name[0])}</i>`, e = this.orb('from', name, face, (c) => { if (!c.detail) eat(); });
    e.dataset.b = b.id; e.classList.toggle('none', !!b.none); e.setAttribute('aria-label', `${b.who ? `${b.who}, ` : ''}${b.name}. Drag it onto the circle, or press Enter`);
    let sx = 0, sy = 0, tx = 0, ty = 0, x = 0, y = 0, vx = 0, vy = 0, held = false, far = false, raf = 0, last = 0;
    const gap = () => { const [cx, cy] = D.mid(); return [e.at.x + x - cx, e.at.y + y - cy]; }, stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const eat = () => { if (this.busy) return; stop(); held = false; this.eat(b, e); if (b.none) { lean(); raf = requestAnimationFrame(step); } };
    const lean = () => { // the circle comes a little towards it
      const [dx, dy] = gap(), d = Math.hypot(dx, dy) || 1, k = held ? Math.max(0, 1 - d / 190) : 0;
      this.halo.classList.toggle('on', held && d < this.reach); D.bar.style.transform = k ? `translate(${dx / d * 9 * k}px,${dy / d * 9 * k}px) scale(${1 + 0.2 * k})` : '';
    };
    const step = (t) => {
      const dt = Math.min(32, t - last || 16) / 16; last = t;
      if (held) { const nx = x + (tx - x) * Math.min(1, 0.55 * dt), ny = y + (ty - y) * Math.min(1, 0.55 * dt); vx = (nx - x) / dt; vy = (ny - y) / dt; x = nx; y = ny; } else { vx = (vx - x * 0.13 * dt) * 0.74 ** dt; vy = (vy - y * 0.13 * dt) * 0.74 ** dt; x += vx * dt; y += vy * dt; }
      e.style.transform = `translate(${x}px,${y}px) rotate(${Math.max(-22, Math.min(22, vx * 1.6))}deg) scale(${held ? 1.12 : 1})`; lean();
      if (!held && Math.abs(x) + Math.abs(y) + Math.abs(vx) + Math.abs(vy) < 0.4) { x = y = vx = vy = 0; e.style.transform = ''; e.classList.remove('held'); raf = 0; return; }
      raf = requestAnimationFrame(step);
    };
    e.addEventListener('pointerdown', (p) => { if (this.busy || p.button) return; stop(); e.setPointerCapture(p.pointerId); sx = p.clientX - x; sy = p.clientY - y; tx = x; ty = y; far = false; held = true; last = 0; this.box.classList.remove('lean'); e.classList.add('held'); raf = requestAnimationFrame(step); });
    e.addEventListener('pointermove', (p) => { if (!held) return; tx = p.clientX - sx; ty = p.clientY - sy; far ||= Math.hypot(tx, ty) > 6; });
    const up = (p) => { // let go at the circle, or only clicked: it goes in. Anywhere else it swings back
      if (!held) return;
      x = tx; y = ty; e.style.transform = `translate(${x}px,${y}px) scale(1.12)`;
      if (p.type === 'pointerup' && (!far || Math.hypot(...gap()) < this.reach)) return eat();
      held = false; lean(); if (!raf) raf = requestAnimationFrame(step);
    };
    e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    return e;
  }
};
