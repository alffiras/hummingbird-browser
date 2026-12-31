'use strict';
/* What is new after an update, in two parts. The intro opens out of the circle and goes through the big things by itself, each played by
   its scene (scenes.js), while the bird flies along the line under them. The first click or key gives the lead to the person: from then
   on a scene repeats until they go on. After it the window grows into the guide: a card for everything, to scroll through or to jump to.
   `D` is what it needs of the bar (app.js); what there is to tell is in src/main/news.js. */
window.News = class {
  constructor(D, scenes = window.NewsScenes) {
    this.D = D; this.scenes = scenes; this.box = Object.assign(document.createElement('div'), { id: 'nw' });
    this.end = new AbortController(); this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.auto = true;
    this.build(); document.body.append(this.box);
    this.big = this.box.querySelector('.big'); this.off = this.box.querySelector('.off');
    this.bird = new Bird.Live(this.box); this.bird.tint = D.S.tint; this.at = -1; this.done = 0; this.pointer = null;
    this.wire();
  }
  build() {
    const { D, box, scenes } = this, { what } = D;
    const { items, old } = what, shown = items.some((x) => x.intro) ? items.filter((x) => x.intro) : items, n = shown.length, words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'], cap = (t) => t[0].toUpperCase() + t.slice(1);
    /* the newest things first; what came earlier under the same name follows after a page of its own (`half`), and who knows that one chooses there */
    const early = shown.filter((x) => !x.first), two = early.length > 0 && early.length < n, now = two ? shown.filter((x) => x.first) : shown, m = now.length, many = cap(words[m] || String(m)), more_ = words[early.length], long = now.reduce((t, x) => t + scenes[x.id].time, 3600);
    this.knew = two && what.knew;
    const half = { id: 'half', name: `${early.length} more`, title: this.knew ? `The ${more_} from before` : `And ${more_} more`, text: this.knew ? 'You have seen these. Click one, play them all again, or go on to all details.' : 'About ten seconds each. Click one to go straight to it.' };
    this.steps = [...(n ? [{ id: 'hello', title: `What’s new in ${what.version}`, text: n === 1 ? 'Go through it at your own pace.' : `${many} ${two ? 'new ' : ''}${now.every((x) => this.D.canTry?.(x.id)) ? 'things to try' : 'big changes'}, in ${long < 45000 ? 'less than a minute' : long < 78000 ? 'about a minute' : long < 98000 ? 'a minute and a half' : 'about two minutes'}. Press Next to go at your own pace.`, time: 3600 }] : []), ...now, ...(two ? [half, ...early] : []), { id: 'guide', name: 'All details' }];
    this.named = this.steps.filter((x) => x.name); this.last_ = this.steps.length - 1; this.half = two ? m : -1; this.early = early.map((x) => ({ ...x, i: this.named.indexOf(x) }));
    /* the cards of the guide: the new things first, each with at most three lines (the rest behind “More”), then what no longer works as it did */
    const list = (l) => `<dl>${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`, lines = (l) => (l.length > 4 ? `${list(l.slice(0, 3))}<details><summary>More</summary>${list(l.slice(3))}</details>` : list(l));
    const more = (l) => l.map((x) => ({ name: x.name, in: x.in, html: `<h2>${D.ic(x.icon)}${x.name}${x.in ? `<em>New in ${x.in}</em>` : ''}</h2>${x.fixed ? `<ul>${x.fixed.map((t) => `<li>${t}</li>`).join('')}</ul>` : lines(x.lines)}` })), late = (x) => what.again && x.in; // what came after the big version stands first for who knows that one
    const newest = what.more.filter((x) => two && x.first && !x.fixed && !late(x)); // the small new things stand with the big ones
    const film = (x) => ({ name: x.name, scene: x.id, html: `<div class="film"><div class="lay" aria-hidden="true"></div><button class="stay_" aria-label="Pause the film"></button></div><h2>${x.title}${D.canTry?.(x.id) ? `<button class="try ${D.tried.has(x.id) ? 'did' : ''}" data-try="${x.id}">${D.tried.has(x.id) ? `${D.ic('tick')}Try again` : 'Try it'}</button>` : ''}</h2><p>${x.text}</p>${lines(x.lines)}${x.act ? `<button class="act" data-act="${x.act[0]}">${x.act[1]}</button>` : ''}` });
    this.parts = [...more(what.more.filter(late)), ...(two ? now : items).map(film), ...more(newest), ...(two ? early.map((x, i) => ({ ...film(x), over: i ? '' : 'From before' })) : []),
      ...(what.habits.length ? [{ name: 'What changed', html: `<h2>What works differently now</h2><table><thead><tr><th>Before</th><th>Now</th></tr></thead><tbody>${what.habits.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>` }] : []), ...more(what.more.filter((x) => !late(x) && !newest.includes(x))), ...(old ? [{ name: `From ${old}`, html: `<h2>What came with ${old}</h2><p>That guide is still here, with all its films. To open these pages later: Settings, This PC.</p><button class="act" data-act="old">Open the guide of ${old}</button>` }] : [])];
    box.innerHTML = `<div class="dim"></div><div class="big" role="dialog" aria-modal="true" aria-label="What’s new" tabindex="-1"><button class="off" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
      <div class="talk"><div aria-live="polite"><h1></h1><p></p></div><div class="go"><button class="act" hidden></button><div><button class="hold" aria-pressed="false" aria-label="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M7.500 5.500h2.500v13H7.500zM14 5.500h2.500v13H14z"/><path class="p" d="M8.500 5.500v13l10-6.500z"/></svg></button><button class="try" hidden></button><button class="on1">Next</button></div></div></div>
      <nav class="line" aria-label="New things">${two ? '<button class="b2" data-i="0" aria-label="Back to the newest things"><i style="width:100%"></i><span>Newest</span></button>' : ''}${this.named.map((x, i) => `<button data-i="${i}" class="${!two || i === this.named.length - 1 ? '' : i > m ? 'b2' : 'b1'}"><i></i><span>${x.name}</span></button>`).join('')}</nav>
      <div class="guide" inert><aside><h1>All that is new in ${what.version}</h1><nav aria-label="Parts of the guide">${this.parts.map((x, i) => `${x.over ? `<small>${x.over}</small>` : ''}<button data-part="${i}">${x.name}</button>`).join('')}</nav>${n ? '<button class="again">Play the intro</button>' : ''}<button class="end">Done</button></aside>
        <div class="roll" tabindex="0" role="region" aria-label="Everything new">${this.parts.map((x, i) => `<section data-n="${i}">${x.html}</section>`).join('')}</div></div></div>`;
    const $ = (q) => box.querySelector(q);
    this.talk = $('.talk>div'); this.next = $('.on1'); this.stay = $('.hold'); this.also = $('.go .act'); this.trial = $('.go .try'); this.line = $('.line'); this.cells = this.named.map((_, i) => box.querySelector(`.line button[data-i="${i}"]:not([aria-label])`)); this.guide = $('.guide'); this.roll = $('.roll'); this.spots = [...box.querySelectorAll('aside nav button')]; this.cards = [...box.querySelectorAll('section')]; this.part = 0;
  }

  /* ---------- where it is, and how it comes and goes ---------- */
  place() {
    const { W, H } = News; // about half as wide and as high as the screen, never blown up on a large one
    this.k = Math.min(Math.max(1, Math.min(1.25, innerHeight / 2 / H)), (innerWidth - 40) / W, (innerHeight - 40) / H); this.ox = (innerWidth - W * this.k) / 2; this.gh = Math.min(News.GUIDE, (innerHeight - 40) / this.k); this.box.classList.toggle('low', this.gh < 610); this.oy = (innerHeight - (this.tall ? this.gh : H) * this.k) / 2;
    Object.assign(this.big.style, { zoom: this.k, left: `${this.ox / this.k}px`, top: `${this.oy / this.k}px`, height: `${this.tall ? this.gh : H}px` });
    this.bird.fit();
  }
  /** From the circle in the bar to its place, or back. */
  grow(back) {
    const [x, y, size] = this.D.home(), dx = (x - innerWidth / 2) / this.k, dy = (y - innerHeight / 2) / this.k, small = { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(${size / this.constructor.W / this.k})`, borderRadius: '270px' }, full = { opacity: 1, transform: 'none', borderRadius: '32px' };
    if (this.calm) return this.big.animate(back ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'both' });
    return this.big.animate(back ? [full, small] : [small, { ...small, opacity: 1, offset: 0.12 }, full], { duration: back ? 240 : 560, easing: back ? 'cubic-bezier(.6,0,.9,.5)' : 'cubic-bezier(.2,.9,.2,1)', fill: 'both' });
  }
  async open() {
    await Bird.ready(this.D.S.tint);
    this.place(); this.on = true; this.box.classList.add('on'); this.had = this.D.S.open;
    this.bird.jump(...this.D.home()); this.last = performance.now(); requestAnimationFrame((t) => this.frame(t));
    this.D.opened(); const at = this.D.intro ? this.steps.findIndex((x) => x.id === this.D.to) : -1, back = at > 0 && this.D.on ? at + 1 : at; if (back > 0) this.auto = false; /* from “Try it” on a film of the intro: at the next film when it was done, else at the same one; the person has the lead */ this.go(back > 0 ? back : this.D.what.again ? this.last_ : 0); this.grow(); if (!this.tall) this.big.focus({ preventScroll: true });
  }
  close() {
    if (!this.on || this.leaving) return;
    this.leaving = performance.now(); this.hand?.stop(); this.film?.stop(); this.box.classList.remove('on'); this.box.classList.add('bye'); this.big.inert = true;
    this.bird.busy++; this.bird.aim = 0; this.bird.go(...this.D.home(), 2); this.grow(true);
  }
  gone() { this.on = false; this.end.abort(); this.box.remove(); Bird.rest(); this.D.closed(this.does); }

  /* ---------- going through ---------- */
  /** Step i. Its colour washes in from where the bird is; the old scene comes nearer and is gone, the new one takes its place. */
  go(i) {
    if (i === this.at || !this.steps[i] || this.leaving) return;
    const guide = i === this.last_;
    if (this.tall !== guide) this.turn(guide);
    const step = this.steps[i], first = this.at < 0, was = this.hand, scene = this.scenes[step.id], S = this.D.S, tint = scene?.tint || S.tint, named = this.named.indexOf(step);
    this.at = i; this.done = 0; this.held = false; was?.stop(); this.line.classList.toggle('two', this.half >= 0 && named > this.half && !guide);
    const sky = document.createElement('div'), old = this.big.querySelectorAll('.sky'); sky.className = 'sky'; sky.innerHTML = News.sky(tint, guide); // sheets lying on each other, as in the icon
    this.off.before(sky);
    for (const c of 'omd') this.big.style.setProperty(`--${c}`, TINTS[tint][c]);
    this.big.style.setProperty('--ink', inkOf(tint));
    const [bx, by] = this.spot(), clear = () => old.forEach((o) => o.remove());
    if (first) clear(); else sky.animate(this.calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ clipPath: `circle(0 at ${bx}px ${by}px)` }, { clipPath: `circle(1000px at ${bx}px ${by}px)` }], { duration: this.calm ? 160 : 620, easing: 'cubic-bezier(.4,0,.3,1)' }).finished.then(clear, () => {});
    if (was) { const l = was.lay; l.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: this.calm ? 'none' : 'scale(1.07)' }], { duration: 170, easing: 'ease-in', fill: 'both' }).finished.then(() => l.remove(), () => l.remove()); }
    this.hand = null; this.named_ = named; this.perch(true);
    if (guide) return;
    const lay = document.createElement('div'); lay.className = 'lay'; lay.setAttribute('aria-hidden', 'true'); // the words under it say the same
    this.off.before(lay);
    this.hand = new News.Hand(lay, { tint: S.tint, keys: this.D.what.keys, calm: false, early: this.early });
    this.pause(false); this.talk.replaceChildren(Object.assign(document.createElement('h1'), { textContent: step.title }), Object.assign(document.createElement('p'), { textContent: step.text }));
    this.also.hidden = !step.act; if (step.act) { this.also.textContent = step.act[1]; this.also.dataset.act = step.act[0]; }
    this.trial.hidden = !this.D.canTry?.(step.id); if (!this.trial.hidden) { const did = this.D.tried.has(step.id); this.trial.dataset.try = step.id; this.trial.classList.toggle('did', did); this.trial.textContent = did ? 'Try again' : 'Try it'; }
    const half = step.id === 'half'; if (half) { this.trial.hidden = false; this.trial.dataset.try = ''; this.trial.classList.toggle('did', !this.knew); this.trial.textContent = 'All details'; } this.next.textContent = half && this.knew ? 'Play them again' : 'Next';
    const h1 = this.talk.firstChild; if (h1.offsetHeight > 40) h1.style.fontSize = '24px'; // a long shortcut
    if (!first && !this.calm) this.talk.animate([{ opacity: 0, transform: 'translateX(26px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 60, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    this.cells.forEach((c, n) => { c.firstChild.style.width = n < named ? '100%' : '0'; if (n === named) c.setAttribute('aria-current', 'step'); else c.removeAttribute('aria-current'); });
    if (scene) this.act(this.hand, scene, first);
  }
  async act(hand, scene, first) {
    if (!first && !this.calm) hand.lay.animate([{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 90, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    try {
      for (;;) {
        this.played = false; hand.lay.innerHTML = scene.html(hand); hand.start();
        await hand.wait(420);
        await scene.play(hand);
        this.played = true;
        do await hand.wait(500); while (this.goes || scene.stays); // while it goes on by itself, a scene is played once
        await hand.lay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished;
        hand.lay.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      }
    } catch (e) { if (e !== News.STOP) throw e; } // another step was chosen, or it is closed
  }
  /** It goes on by itself, but waits while the person is in another app: the film is played again until they are back. */
  get goes() { return this.auto && !(this.knew && this.steps[this.at]?.id === 'half') && (document.hasFocus() || !this.met); }
  /** The film stands still, and goes on where it was. */
  pause(on) { this.held = on; this.stay.setAttribute('aria-pressed', on); this.stay.setAttribute('aria-label', on ? 'Play' : 'Pause'); this.stay.title = on ? 'Play' : 'Pause'; this.hand?.hold(on); this.stay.style.display = this.scenes[this.steps[this.at].id] ? '' : 'none'; }
  /** The person takes the lead: nothing goes on by itself any more. */
  lead(i) { this.auto = false; this.go(Math.max(0, Math.min(this.last_, i))); }

  /* ---------- the guide ---------- */
  /** The window grows into the guide, or back into the intro. Who sees the guide has been told. */
  turn(tall) {
    this.tall = tall; this.box.classList.toggle('tall', tall); this.place();
    const G = this.guide, T = [this.talk.parentNode, this.line];
    G.inert = !tall; for (const e of T) e.inert = tall;
    if (!tall) { this.film?.stop(); this.big.focus({ preventScroll: true }); return; }
    this.auto = false; this.D.told(); const at = this.D.to && !this.D.intro ? this.parts.findIndex((x) => x.scene === this.D.to) : -1, i = at < 0 ? 0 : Math.min(this.parts.length - 1, at + (this.D.on ? 1 : 0)); this.D.to = ''; this.roll.scrollTop = i ? this.cards[i].offsetTop - 28 : 0; this.mark(i); // back from “Try it”: at the next card when it was done, else at its own
    this.roll.focus({ preventScroll: true });
    if (this.pictured) return;
    this.pictured = true; this.parts.forEach((x, i) => { if (x.scene) setTimeout(() => { if (this.on && !this.leaving) this.still(i); }, 60 * i); }); this.watch(700); // one after another, so that the window grows smoothly
    if (!this.calm) this.cards.slice(0, 2).forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(36px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 180 + i * 70, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
  }
  /** The film of a card, standing still at the moment that says most. */
  still(i) {
    const card = this.cards[i], scene = this.scenes[this.parts[i].scene], lay = card.querySelector('.lay'), h = new News.Hand(lay, { tint: this.D.S.tint, keys: this.D.what.keys, calm: true }), T = TINTS[scene.tint];
    for (const c of 'omd') card.style.setProperty(`--${c}`, T[c]);
    card.style.setProperty('--ink', inkOf(scene.tint)); card.querySelector('.film').classList.remove('plays');
    if (!card.querySelector('.sky')) lay.insertAdjacentHTML('beforebegin', `<div class="sky">${News.sky(scene.tint)}</div>`);
    lay.innerHTML = scene.html(h); h.start(); scene.play(h).catch(() => {});
  }
  /** The film of the card that is being read plays by itself, again and again, as long as the person is here. */
  watch(ms = 260) {
    clearTimeout(this.soon);
    this.soon = setTimeout(() => {
      if (!this.on || this.leaving || !this.tall) return;
      const { scrollTop: t, clientHeight: h } = this.roll, seen = (e) => Math.min(t + h, e.offsetTop + 241) - Math.max(t, e.offsetTop); // how much of its film shows
      const i = this.cards.map((e, n) => [this.parts[n].scene ? seen(e) : 0, n]).reduce((a, x) => (x[0] > a[0] + 40 ? x : a), [120, -1])[1];
      if (i < 0) this.film?.stop(); else if (!this.quiet?.has(i)) this.play(i);
    }, ms);
  }
  /** A click on a film lets it rest, or go on. */
  rest(i) { this.quiet ||= new Set(); const f = this.film?.i === i && this.film; if (f) f.hold(!f.held); else { this.quiet.delete(i); this.play(i); } const b = this.cards[i].querySelector('.stay_'), on = !!f?.held; b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'Play the film' : 'Pause the film'); }
  async play(i) {
    if (this.film?.i === i) return;
    this.film?.stop();
    const card = this.cards[i], scene = this.scenes[this.parts[i].scene], lay = card.querySelector('.lay'), h = new News.Hand(lay, { tint: this.D.S.tint, keys: this.D.what.keys, calm: false }), { stop } = h;
    const back = () => { if (this.film !== h) return; this.film = null; if (!this.leaving) this.still(i); }; card.querySelector('.stay_').classList.remove('on');
    h.i = i; h.stop = () => { stop.call(h); back(); }; this.film = h; card.querySelector('.film').classList.add('plays');
    lay.innerHTML = scene.html(h); h.start();
    try {
      for (;;) {
        await h.wait(300); await scene.play(h); await h.wait(1400);
        while (!document.hasFocus()) await h.wait(700); // in another app nobody sees it
        await lay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished; h.check();
        lay.innerHTML = scene.html(h); h.start(); lay.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      }
    } catch (e) { if (e !== News.STOP) throw e; }
    back();
  }
  /** Which part is being read: its name is marked, and the bird sits beside it. */
  mark(i) { this.part = i; this.spots.forEach((e, n) => { if (n === i) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current'); }); const e = this.spots[i], n = e.parentNode, y = e.offsetTop - n.offsetTop; n.scrollTop = Math.max(y + e.offsetHeight - n.clientHeight, Math.min(y, n.scrollTop)); } // on a low screen the names scroll too
  read() {
    this.watch();
    if (this.sent != null) return;
    const { scrollTop: t, clientHeight: h, scrollHeight: all } = this.roll, i = t + h >= all - 2 && t > 0 ? this.cards.length - 1 : this.cards.findLastIndex((e) => e.offsetTop <= t + h * 0.35);
    if (i !== this.part) this.mark(Math.max(0, i));
  }
  jump(i) {
    this.sent = i; this.mark(i); clearTimeout(this.landed); this.landed = setTimeout(() => { this.sent = null; }, 1900);
    this.roll.scrollTo({ top: this.cards[i].offsetTop - 28, behavior: this.calm ? 'instant' : 'smooth' });
  }

  /* ---------- the bird ---------- */
  spot() { return this.tall ? [40, 200] : this.named_ >= 0 ? [this.cell(this.named_).x + this.cell(this.named_).w * this.filled(), 478] : [450, 186]; }
  cell(n) { const c = this.cells[n]; return { x: 40 + c.offsetLeft, w: c.offsetWidth }; }
  filled() { return this.auto ? Math.min(1, this.done) : 1; }
  perch(jumped) {
    const { k, ox, oy } = this, id = this.steps[this.at].id;
    if (id === 'hello') return this.bird.go(ox + 450 * k, oy + 190 * k, 240 * k, 0.8);
    if (id === 'guide') { const e = this.spots[this.part]; return this.bird.go(ox + 34 * k, oy + (e.offsetTop - e.parentNode.scrollTop + e.offsetHeight / 2 - 3) * k, 46 * k, 1.4); }
    const c = this.cell(this.named_), x = c.x + c.w * this.filled();
    this.bird.go(ox + Math.min(728, x) * k, oy + 477 * k, 42 * k, jumped ? 1.2 : this.bird.haste);
  }
  frame(t) {
    if (!this.on) return;
    const real = Math.min(1000, t - this.last), dt = Math.min(0.034, real / 1000), step = this.steps[this.at]; this.last = t;
    if (!this.leaving) {
      this.met ||= document.hasFocus();
      if (this.goes && !this.held) { // the real time and not a frame's, or on a slow computer it would stand still long after a film is over
        this.done += real / (this.scenes[step.id]?.time || step.time);
        if (this.done >= 1 && (this.played || !this.scenes[step.id])) this.go(this.at + 1);
      }
      if (this.named_ >= 0 && !this.tall) this.cells[this.named_].firstChild.style.width = `${this.filled() * 100}%`;
      this.perch();
    }
    this.bird.step(dt, this.leaving || this.bird.size < 80 * this.k ? null : this.pointer);
    if (this.leaving && ((this.bird.near && t - this.leaving > 260) || t - this.leaving > 1100)) return this.gone();
    requestAnimationFrame((q) => this.frame(q));
  }

  /* ---------- what the person does, and the rest of the bar ---------- */
  /** A page was opened, by a link in another app or a site that was asked for: it goes first. */
  news() { const { open } = this.D.S; if (open && !this.had) this.close(); this.had = open; }
  took() {} // its search shortcut was pressed: the scene shows that one, and search waits until this is closed
  wire() {
    const { signal } = this.end, { box } = this;
    addEventListener('pointermove', (e) => { this.pointer = [e.clientX, e.clientY]; }, { signal });
    addEventListener('resize', () => { if (this.on && !this.leaving) this.place(); }, { signal });
    addEventListener('keydown', (e) => {
      if (!this.on || this.leaving || this.D.menuOn()) return;
      e.stopPropagation(); // nothing here is for the bar
      const go = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (e.key === 'Escape') { e.preventDefault(); this.close(); } else if (this.tall && e.key !== 'Tab') return; // the guide scrolls as any page
      else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat && this.hand) this.pause(!this.held); }
      else if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) this.lead(this.at + 1); } else if (go) { e.preventDefault(); if (!e.repeat) this.lead(this.at + go); }
      else if (e.key === 'Tab') { const L = [...box.querySelectorAll('button,.roll')].filter((x) => !x.closest('[inert],.lay')), i = L.indexOf(document.activeElement); e.preventDefault(); L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus(); }
    }, { signal, capture: true });
    addEventListener('keyup', (e) => { if (this.on && !this.leaving) e.stopImmediatePropagation(); }, { signal });
    this.roll.addEventListener('scroll', () => this.read(), { passive: true });
    this.roll.addEventListener('wheel', () => { this.sent = null; }, { passive: true });
    box.addEventListener('contextmenu', (e) => { e.preventDefault(); if (this.on && !this.leaving && e.target.closest('.big')) this.D.menu(e.clientX, e.clientY); });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) { if (!e.target.closest('.big')) this.close(); return; }
      if (b.matches('.off,.end')) this.close(); else if (b === this.next) this.lead(this.at + 1); else if (b === this.stay) this.pause(!this.held); else if (b.dataset.act) { this.does = b.dataset.act; this.close(); } else if (b.dataset.part) { this.jump(+b.dataset.part); if (e.detail) this.roll.focus({ preventScroll: true }); } else if (b.matches('.stay_')) this.rest(+b.closest('section').dataset.n); else if (b.dataset.try === '') this.lead(this.last_); else if (b.dataset.try) { this.does = `try:${b.dataset.try}${this.tall ? '' : ':intro'}`; this.close(); }
      else if (b.matches('.again')) { this.auto = true; this.go(1); } else if (b.dataset.i) this.lead(this.steps.indexOf(this.named[b.dataset.i]));
    });
  }

  static W = 900;
  static H = 540;
  static GUIDE = 660;
  /** `calm`: one sheet at the edge, away from the names of the guide. */
  static sky(t, calm) { const { o, m, d } = TINTS[t]; return calm ? `<svg viewBox="0 0 1180 740" preserveAspectRatio="none" aria-hidden="true"><path style="filter:none" fill="${o}" d="M0 0h1180v740H0z"/><path fill="${m}" d="M420-60h820v860H640c-190-90-130-250-240-420S330 0 420-60z"/></svg>` : `<svg viewBox="0 0 1180 740" preserveAspectRatio="none" aria-hidden="true"><path style="filter:none" fill="${o}" d="M0 0h1180v740H0z"/><path fill="${m}" d="M-40-60h1260v430c-120 120-300 60-470 96s-330 60-520-10C80 400-10 420-40 380z"/><path fill="${d}" d="M150-60h1000c40 120 60 240-60 330s-260 20-420 60-330 50-440-60S110 80 150-60z"/></svg>`; }
};
window.News.STOP = Symbol('stop');

/** Plays a scene: a pointer, small movements one after another, and all of it over at once when the scene is left. */
window.News.Hand = class {
  constructor(lay, more) { Object.assign(this, { lay, over: false, run: [], waits: new Set() }, more); }
  $(q) { return this.lay.querySelector(q); }
  $$(q) { return [...this.lay.querySelectorAll(q)]; }
  /** The middle of something in the scene, on its own sheet, whatever the size it is shown at. */
  mid(e) { const r = e.getBoundingClientRect(), l = this.lay.getBoundingClientRect(), z = l.width / 1180; return [(r.x + r.width / 2 - l.x) / z, (r.y + r.height / 2 - l.y) / z]; }
  start() { this.run = []; this.shown = false; this.sub = null; }
  stop() { if (this.held) this.hold(false); this.over = true; for (const a of this.run) a.pause(); }
  check() { if (this.over || this.shown) throw window.News.STOP; }
  best() { if (this.calm) { this.shown = true; throw window.News.STOP; } }
  async wait(ms) {
    this.check();
    if (!this.calm) await new Promise((r) => { const t = { left: ms, go: () => { t.at = performance.now(); t.id = setTimeout(() => { this.waits.delete(t); r(); }, t.left); }, rest: () => { clearTimeout(t.id); t.left -= performance.now() - t.at; } }; this.waits.add(t); if (!this.held) t.go(); });
    this.check();
  }
  /** All of it stands still, or goes on where it was. */
  hold(on) {
    if (!!this.held === on) return;
    this.held = on;
    if (on) { this.slept = this.lay.getAnimations({ subtree: true }).filter((a) => a.playState === 'running'); for (const a of this.slept) a.pause(); } else for (const a of this.slept) a.play();
    for (const t of this.waits) if (on) t.rest(); else t.go();
  }
  /** What the hand does now, in words under the film, with the button of the mouse it takes: left, right, up or down (the wheel). `same`: the button stays down. */
  say(text, b = '', same = false) {
    this.check();
    const was = this.sub?.firstChild; this.sub ||= this.add('sub', '', ''); this.sub.classList.toggle('down', same);
    this.sub.innerHTML = `<span data-b="${b}"><svg class="ms" viewBox="0 0 ${/up|down/.test(b) ? 48 : 28} 42" aria-hidden="true"><path class="l" d="M13 3.200A10.800 10.800 0 0 0 3.200 14v4.500H13z"/><path class="r" d="M15 3.200A10.800 10.800 0 0 1 24.800 14v4.500H15z"/><rect x="3" y="3" width="22" height="36" rx="11"/><path class="w" d="M14 10v6"/><path class="a u" d="M38 30V13M31.500 19l6.500-6.500 6.500 6.500"/><path class="a v" d="M38 12v17M31.500 23l6.500 6.500 6.500-6.500"/></svg>${text}</span>`;
    if (!was || was.textContent !== text) this.do(this.sub.firstChild, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 200, 'cubic-bezier(.16,1,.3,1)');
  }
  /** The wheel turns one step. */
  spin() { const ring = this.add('hit', '', `left:${this.x}px;top:${this.y}px`); this.do(ring, [{ opacity: 0.8, transform: 'scale(.6)' }, { opacity: 0, transform: 'scale(1.3)' }], 420); }
  do(e, frames, duration, easing = 'ease-out', delay = 0) {
    this.check();
    const a = e.animate(frames, { duration: this.calm ? 0 : duration, delay: this.calm ? 0 : delay, easing, fill: 'both' }); this.run.push(a);
    const over = this.wait(duration + delay);
    over.catch(() => {}); // a movement nobody waits for ends quietly
    return over;
  }
  add(c, html, style) { const e = Object.assign(document.createElement('div'), { className: c, innerHTML: html }); e.style.cssText = style; this.lay.append(e); return e; }
  mouse(x, y) { this.cur = this.add('mouse', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#161616" stroke="#fff" stroke-width="1.600" stroke-linejoin="round" d="M4 2.500v16.200l4.300-3.900 2.800 6.400 3-1.300-2.800-6.300h5.900z"/></svg>', ''); this.x = x; this.y = y; this.cur.style.transform = `translate(${x}px,${y}px)`; if (this.calm) this.cur.style.opacity = 0; }
  /** The places the pointer passes on its way to x, y: a slight arc. */
  way(x, y, straight) { const { x: a, y: b } = this, bend = straight ? 0 : Math.min(26, Math.hypot(x - a, y - b) * 0.07); return [0, 0.25, 0.5, 0.75, 1].map((q) => [a + (x - a) * q, b + (y - b) * q - Math.sin(q * Math.PI) * bend]); }
  to(x, y, ms, easing = 'cubic-bezier(.45,0,.2,1)') {
    const way = this.way(x, y, easing.includes('.3,1')); this.x = x; this.y = y;
    return this.do(this.cur, way.map(([l, t]) => ({ transform: `translate(${l}px,${t}px)` })), ms, easing);
  }
  press1() { this.sub?.classList.add('down'); return this.do(this.cur.firstChild, [{ transform: 'none' }, { transform: 'scale(.84)' }], 110); }
  up() { this.sub?.classList.remove('down'); this.do(this.cur.firstChild, [{ transform: 'scale(.84)' }, { transform: 'none' }], 120); }
  /** `b`: it is this button now, whatever stands in the words. */
  async click(b) { if (b && this.sub) this.sub.firstChild.dataset.b = b; const ring = this.add('hit', '', `left:${this.x}px;top:${this.y}px`); await this.press1(); this.do(ring, [{ opacity: 0.9, transform: 'scale(.3)' }, { opacity: 0, transform: 'scale(1.15)' }], 380); this.up(); }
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
