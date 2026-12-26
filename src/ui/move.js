'use strict';
/* Moving in from another browser, without a window: the browsers of this PC float beside the bar's circle. One that is dropped on
   the circle is taken in, and its bookmark folders come out as rooms around it. Someone new is met with this once; later it opens
   from Settings, This PC, or by dropping a browser's own icon on the circle. It never has to be put away: once things came and nobody
   touched them for a while, the rooms go back into the circle, which is where they live. `D` is what it needs of the bar (app.js). */
window.MoveIn = class {
  static REST = 10000; static ASK = 60000; // ms without a touch
  constructor(D, found, first) {
    Object.assign(this, { D, first, left: [...found], eaten: [], rooms: [], open: null, sites: 0, pages: 0, busy: false, over: false, stir: 0 });
    const box = this.box = Object.assign(document.createElement('div'), { id: 'mv', tabIndex: -1 });
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Moving in');
    box.innerHTML = '<div class="halo"></div><div class="word"><p role="status"></p><button data-undo="1" hidden>Undo</button><button class="end" aria-label="Close"><svg class="cut" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg><svg class="rest" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" pathLength="1"/></svg></button></div>';
    this.halo = box.firstChild; this.word = box.lastChild; this.line = this.word.firstChild; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.word.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { if (b.dataset.undo) this.undo(); else this.end(true); } });
    for (const k of ['pointermove', 'pointerdown', 'keydown', 'focusin']) box.addEventListener(k, () => { if (Date.now() - this.stir > 250) this.stay(); });
    D.app.append(box);
    if (first) D.ask('moveMet');
  }

  /* ---------- small helpers ---------- */
  play(e, frames, o) { return e.animate(frames, { fill: 'backwards', ...o, ...(this.calm.matches ? { duration: 1, delay: 0 } : {}) }).finished.catch(() => {}); }
  wait(ms) { return new Promise((r) => setTimeout(r, this.calm.matches ? 0 : ms)); }
  get reach() { return 44 + 30 * this.D.big(); } // how near the circle something has to be let go
  static count(n, w) { return `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`; }
  static esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /** Starts the time again after which it goes by itself: short once something came, long while it only asks. The ring around the cross shows it. */
  stay() {
    clearTimeout(this.soon); this.stir = Date.now();
    const came = this.eaten.length > 0, { REST, ASK } = MoveIn;
    this.box.classList.remove('going');
    if (this.over || this.busy) return;
    if (came) { void this.word.offsetWidth; this.box.style.setProperty('--rest', `${REST}ms`); this.box.classList.add('going'); }
    this.soon = setTimeout(() => {
      const at = this.box.querySelector(':focus-visible'); // someone who goes through it with the keyboard is not hurried
      if (this.busy || this.box.querySelector('.held') || (at && at !== this.box && document.hasFocus())) this.stay(); else this.end('rest');
    }, came ? REST : ASK);
  }

  /* ---------- what floats, and where ---------- */
  orb(kind, name, face, act) {
    const e = Object.assign(document.createElement('button'), { className: `orb ${kind}` });
    e.innerHTML = `${face}<span dir="auto">${MoveIn.esc(name)}</span>`;
    if (act) e.addEventListener('click', act);
    return e;
  }
  put(e, o) { const [cx, cy] = this.D.mid(), d = Math.hypot(cx - o.x, cy - o.y) || 1; e.at = o; e.style.setProperty('--lx', `${(cx - o.x) / d * 14}px`); e.style.setProperty('--ly', `${(cy - o.y) / d * 14}px`); e.style.left = `${o.x}px`; e.style.top = `${o.y}px`; if (!e.isConnected) this.box.append(e); }
  /** Rooms, or the sites of the open one, nearest to the circle; the browsers that are left stand behind them. */
  draw() {
    const { D } = this, [cx, cy, way] = D.mid(), near = 100 + 30 * D.big(), S = D.S;
    for (const e of this.box.querySelectorAll('.orb:not([data-b])')) e.remove();
    Object.assign(this.halo.style, { left: `${cx}px`, top: `${cy}px`, width: `${60 * D.big()}px`, height: `${60 * D.big()}px` });
    let far = near - 70, all = [];
    const fan = (list, r) => { const P = D.around(cx, cy, list.length, r, 88, 94, way, 46); list.forEach((e, i) => P.out[i] && this.put(e, P.out[i])); if (list.length) far = P.far; all.push(...list); };
    this.rooms = this.rooms.filter((id) => S.rooms.some((r) => r.id === id));
    const open = S.rooms.find((r) => r.id === this.open);
    if (open) {
      const back = this.orb('room now', open.name, D.chip(open), () => this.show(null)), most = 12, L = open.sites.length > most + 1 ? open.sites.slice(0, most) : open.sites;
      back.dataset.r = open.id; back.setAttribute('aria-label', `${open.name}, back to all rooms`);
      const sites = L.map((x) => Object.assign(this.orb('site', x.name, D.face(x), () => D.visit(x.url)), { site: x.url }));
      if (L.length < open.sites.length) sites.push(this.orb('site more', 'All sites', `<i>+${open.sites.length - L.length}</i>`, () => D.window()));
      fan([back], near); fan(sites, far + 100);
    } else fan(this.rooms.map((id) => { const r = S.rooms.find((x) => x.id === id), e = this.orb('room', r.name, D.chip(r), () => this.show(id)); e.dataset.r = id; return e; }), near);
    const wait = this.left.map((b) => this.box.querySelector(`[data-b="${b.id}"]`) || this.browser(b));
    for (const e of wait) e.classList.toggle('away', !!open);
    if (!open) fan(wait, this.rooms.length ? far + 104 : near + 34);
    this.place(all);
  }
  /** The line of text stands clear of everything, under it or, when there is no room, over it. */
  place(all = [...this.box.querySelectorAll('.orb:not(.away):not(.gone)')]) {
    const { app, big } = this.D, [cx, cy] = this.D.mid(), k = 30 * big(), W = app.clientWidth, H = app.clientHeight, w = this.word.offsetWidth, h = this.word.offsetHeight, P = [...all.map((e) => e.at)];
    const l = Math.min(cx - k, ...P.map((o) => o.x - 42)), r = Math.max(cx + k, ...P.map((o) => o.x + 42)), t = Math.min(cy - k, ...P.map((o) => o.y - 32)), b = Math.max(cy + k, ...P.map((o) => o.y + 46));
    const y = b + 16 + h < H - 10 ? b + 16 : t - 16 - h > 10 ? t - 16 - h : H - h - 12, beside = y < b && y + h > t;
    this.word.style.left = `${Math.max(12, Math.min(W - w - 12, beside ? (cx < W / 2 ? r + 16 : l - 16 - w) : (l + r) / 2 - w / 2))}px`; this.word.style.top = `${Math.max(12, y)}px`;
  }
  tell(text, small = '') {
    const e = MoveIn.esc;
    this.line.innerHTML = `${e(text)}${small ? `<small>${e(small)}</small>` : ''}`;
    this.word.querySelector('[data-undo]').hidden = !this.eaten.length || this.busy;
    this.place();
  }
  /** Pictures of sites arrive a moment after the sites. */
  news() {
    if (this.over || this.busy) return;
    const { D } = this, L = D.S.rooms.find((r) => r.id === this.open)?.sites;
    if (this.rooms.some((id) => !D.S.rooms.some((r) => r.id === id)) || (this.open && !L)) { this.open = null; return this.draw(); }
    for (const e of this.box.querySelectorAll('.site')) { const x = L?.find((s) => s.url === e.site), f = x && D.face(x); if (f && f !== e.drawn && !e.querySelector('img') && f.includes('<img')) { e.firstChild.outerHTML = f; e.drawn = f; } }
  }

  /* ---------- how it goes ---------- */
  start() {
    this.draw(); this.ready();
    this.out(this.box.querySelectorAll('[data-b]'), 60);
    this.play(this.word, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: 250 });
    this.box.focus({ preventScroll: true }); // Tab goes to the first of them
    this.stay();
  }
  ready() { this.box.classList.toggle('lean', !this.eaten.length); this.tell('Drop your old browser on the circle', 'Its bookmarks become rooms, and its history comes along'); }
  /** Things come out of the circle one after another, or go back into it. */
  out(list, step = 70, back) {
    const [cx, cy] = this.D.mid();
    return Promise.all([...list].map((e, i) => {
      const x = cx - e.at.x, y = cy - e.at.y, from = { opacity: 0, transform: `translate(${x}px,${y}px) scale(.15)` };
      if (back) return this.play(e, [{ transform: 'none' }, from], { duration: 300, delay: i * 40, easing: 'ease-in', fill: 'both' });
      this.play(e.lastChild, [{ opacity: 0 }, { opacity: 0, offset: 0.75 }, { opacity: 1 }], { duration: 680, delay: i * step });
      return this.play(e, [from, { opacity: 1, transform: `translate(${x * 0.45}px,${y * 0.45 - 34}px) scale(1.22) rotate(-12deg)`, offset: 0.5 }, { opacity: 1, transform: 'none' }], { duration: 600, delay: i * step, easing: 'cubic-bezier(.35,.1,.3,1.12)' });
    }));
  }
  show(id) {
    if (this.busy) return;
    const was = this.open;
    this.open = id;
    if (id) this.D.enter(id);
    this.draw();
    this.out(id ? this.box.querySelectorAll('.site') : [...this.box.querySelectorAll('.room')].filter((e) => e.dataset.r !== was), 25);
    this.box.querySelector(`[data-r="${id || was}"]`)?.focus({ preventScroll: true });
    this.stay();
  }

  /** The circle takes one in: `b` is a browser, `e` its icon when it was one of those floating here. */
  async eat(b, e) {
    if (this.busy || this.over) return;
    if (b.none) return this.nothing(b);
    const { D } = this, { bar } = D, { count } = MoveIn;
    this.busy = true; this.open = null; this.box.classList.remove('lean'); this.stay(); D.ask('focusBar');
    const slow = setTimeout(() => this.over || this.tell(`Looking through ${b.name}`), 700), taking = D.ask('moveTake', b.id).catch(() => null);
    if (e) {
      const r = e.firstChild.getBoundingClientRect(), [cx, cy] = D.mid(), x = cx - r.left - r.width / 2, y = cy - r.top - r.height / 2, now = e.style.transform || 'translate(0px,0px)';
      this.halo.classList.add('on'); e.classList.add('held');
      await this.play(e, [{ transform: now, opacity: 1 }, { transform: `translate(${x}px,${y}px) ${now} scale(.12)`, opacity: 0.5 }], { duration: Math.min(420, 150 + Math.hypot(x, y)), easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'both' });
      e.remove();
    }
    this.left = this.left.filter((x) => x !== b);
    this.halo.classList.remove('on'); bar.style.transform = '';
    const gulp = () => this.play(bar, [{ transform: 'scale(1.2)' }, { transform: 'scale(1.3,.74)', offset: 0.25 }, { transform: 'scale(.82,1.22)', offset: 0.5 }, { transform: 'scale(1.1,.93)', offset: 0.75 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
    let done = false;
    taking.then(() => { done = true; });
    do await gulp(); while (!done && !this.over && !this.calm.matches); // it chews for as long as it takes
    const got = await taking;
    clearTimeout(slow);
    if (this.over) return;
    const some = got && (got.sites || got.pages), had = this.box.querySelectorAll('.room').length;
    if (some) this.eaten.push({ b, ...got, had: [...this.rooms] });
    if (!got || got.held) this.left.push(b); // to be dropped again once it is closed
    if (some) { this.sites += got.sites; this.pages += got.pages; this.rooms.push(...got.rooms.filter((id) => !this.rooms.includes(id))); }
    this.busy = false;
    this.draw();
    const came = [...this.box.querySelectorAll('.room')], fresh = came.filter((x) => got?.rooms.includes(x.dataset.r)), returned = this.box.querySelector(`[data-b="${b.id}"]`);
    const history = this.pages ? ' and your history' : '', all = this.sites ? `${count(this.sites, 'saved site')}${history} came along` : 'Your history came along';
    if (some) this.tell(all, got.held ? `${b.name} is using its history. Close it, then drop it here again` : 'Sign in once to each site as you go');
    else if (got?.none) this.nothing(b);
    else this.tell(!got || got.held ? `${b.name} is using its files` : `You already have everything from ${b.name}`, !got || got.held ? 'Close it, then drop it here again' : '');
    if (returned) this.out([returned]);
    this.busy = true;
    await this.out(fresh, had ? 70 : 90);
    this.busy = false;
    if (this.over) return;
    this.word.querySelector('[data-undo]').hidden = !this.eaten.length;
    this.news();
    if (document.activeElement === document.body) this.box.focus({ preventScroll: true });
    this.stay();
  }

  /** It was found, but has nothing to bring: this says why, while its icon swings back. */
  nothing(b) {
    if (b.none === 'shut') this.tell(`${b.name} can’t be read from here`, 'Its bookmarks and history stay where they are');
    else this.tell(`${b.name} has nothing to bring`, 'It has no bookmarks and no history on this PC');
  }

  async undo() {
    const last = this.eaten.at(-1);
    if (this.busy || !last) return;
    this.open = null; this.draw(); this.busy = true;
    const gone = [...this.box.querySelectorAll('.room')].filter((e) => !last.had.includes(e.dataset.r));
    await Promise.all([this.out(gone, 0, true), this.D.ask('moveUndo')]);
    if (this.over) return;
    this.busy = false; this.eaten.pop(); this.sites -= last.sites; this.pages -= last.pages; this.rooms = last.had;
    if (!this.left.includes(last.b)) this.left.unshift(last.b);
    this.draw(); this.out(this.box.querySelectorAll(`[data-b="${last.b.id}"]`));
    if (this.eaten.length) this.tell(`${last.b.name} is taken back`, 'What came before it is still here'); else this.ready();
    this.stay();
  }

  /** `asked`: true when closed by the person, 'left' when they went to another window, 'rest' when its time was over; not set when they
      opened something else of the bar, which can't wait. Otherwise the rooms fly into the circle, so it is clear where they are now. */
  async end(asked) {
    if (this.over) { if (!asked) this.finish?.(); return; } // the rooms were still on their way
    this.over = true; clearTimeout(this.soon);
    const { D, box } = this, rooms = asked ? [...box.querySelectorAll('.room')] : [];
    box.inert = true; box.classList.remove('lean', 'going'); box.classList.add('home'); D.bar.style.transform = '';
    D.ask('moveRest');
    this.finish = () => { this.finish = null; if (rooms.length) box.remove(); else setTimeout(() => box.remove(), 220); D.done(this.rooms.length, asked, this.first); };
    if (rooms.length) {
      await this.out(rooms, 0, true);
      if (this.finish) await this.play(D.bar, [{ transform: 'none' }, { transform: 'scale(1.16,.9)' }, { transform: 'scale(.95,1.08)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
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
