'use strict';
/* “Try it” on a card of What's new: the person does it for real, and one hint beside the mouse says what the hand has to do. A ring shows where, an arrow in
   the hint which way that is while it is far. At the foot of the page a small bar leads back. Each step waits until it was really done; nothing runs out.
   `D` is what it needs of the bar (app.js); the pages it is tried on come from src/main/practice.js, and what is said here is all there is to learn. */
window.Coach = class {
  static q = (s) => { const e = document.querySelector(s), r = e?.getBoundingClientRect(); return r?.width ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; };
  /** Around all that `s` finds. */
  static all = (s) => { const l = [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width), x = Math.min(...l.map((r) => r.left)), y = Math.min(...l.map((r) => r.top)); return l.length ? { x, y, w: Math.max(...l.map((r) => r.right)) - x, h: Math.max(...l.map((r) => r.bottom)) - y } : null; };
  /* A step: what to do (`say`), with which button of the mouse (`b`), `at` what, `ok` when it is done, `off` when it has to begin again (with `why` as the hint then).
     `by`: the menu or window the thing is in; the hint stands beside that and never on it. `on`: the pointer belongs on the page. */
  static TRY = (({ q, all }) => ({
    flick: { end: 'It works on every page, link and picture', steps: [
      { say: 'Hold the right button here', b: 'right', on: true, away: 'Go to the page', ok: (s) => s.flick, again: (s) => s.menu && 'Hold it a little longer' },
      { say: 'Move up to “Copy link”, let go', b: 'right', down: true, at: () => q('#ring .fk.up .rm'), by: () => all('#ring .fk'), ok: (s) => s.saw.flick, off: (s) => !s.flick, why: 'Once more: hold, move up, let go' },
    ] },
    scroll: { end: 'Turn it the other way to go back', see: (s) => q('#look.on') || s.circle, steps: [
      { say: 'Go to the circle', at: (s) => s.circle, ok: (s) => s.onCircle },
      { say: 'Turn the wheel up', b: 'up', by: (s) => q('#look.on') || s.circle, ok: (s) => s.saw.spin, off: (s) => !s.onCircle },
    ] },
    phone: { end: 'Hold the line above it to move it', steps: [
      { say: 'Right-click here', b: 'right', on: true, away: 'Go to the page', ok: (s) => s.menu && q('#ctx [aria-label="Open as phone"]') },
      { say: 'Choose Phone', b: 'left', at: () => q('#ctx [aria-label="Open as phone"]'), by: () => q('#ctx'), ok: (s) => s.phone, off: (s) => !s.menu },
    ] },
    video: { end: 'It plays on while you do something else', steps: [
      { say: 'Hold the left button on this name', b: 'left', at: (s) => s.name, ok: (s) => s.held && q('#ring [data-act="Picture in picture"]') },
      { say: 'Move to this one, let go', b: 'left', down: true, at: () => q('#ring [data-act="Picture in picture"]'), by: () => all('#ring>span'), ok: (s) => s.film, off: (s) => !s.held, why: 'Once more: hold this name' },
    ] },
    plus: { end: 'Here is the address, to change or copy', steps: [
      { say: 'Press the +', b: 'left', at: (s) => s.plus, ok: (s) => s.tool === 'go' },
      { say: 'Here you search. Press Esc to close it', by: (s) => s.panel, ok: (s) => s.tool !== 'go' },
      { say: 'Double-click this name', b: 'left', at: (s) => s.name, ok: (s) => s.naming },
    ] },
    files: { end: 'The files you download will be here', see: (s) => s.panel, steps: [
      { say: 'Right-click the circle', b: 'right', at: (s) => s.circle, ok: (s) => s.menu && q('#ctx [data-row="down"]') },
      { say: 'Choose Downloads', b: 'left', at: () => q('#ctx [data-row="down"]'), by: () => q('#ctx'), ok: (s) => s.tool === 'down', off: (s) => !s.menu },
    ] },
    hide: { end: 'Turn the wheel down, and it takes less', steps: [
      { say: 'Press Clip', b: 'left', clip: true, at: () => q('#track [data-t="clip"]'), ok: (s) => s.tool === 'clip' || s.snap },
      { say: 'Hold, and draw a frame around the letter', b: 'left', on: true, clip: true, ok: (s) => s.snap || s.draw },
      { say: 'Press your clip', b: 'left', at: () => q('#snap .pc'), by: () => all('#snap,#snapnote'), ok: (s) => s.draw, off: (s) => !s.snap && !s.opening },
      { say: 'Press Blur, the drop below', b: 'left', at: () => q('#draw [data-tool="blur"]'), ok: (s) => s.draw?.tool === 'blur', off: (s) => !s.draw },
      { say: 'Point at the name, and turn the wheel up', b: 'up', by: () => q('#draw .board'), ok: (s) => s.draw?.up > 0 || s.draw?.marks.some((m) => m.t === 'blur'), off: (s) => !s.draw },
      { say: 'Now it takes more. Click to hide it', b: 'left', by: () => q('#draw .board'), ok: (s) => s.draw?.marks.some((m) => m.t === 'blur'), off: (s) => !s.draw },
    ] },
    tags: { end: 'Later, a word such as “boat” finds it in Notes', see: (s) => s.kept?.box, steps: [
      { say: 'Right-click the boat', b: 'right', on: true, ok: (s) => s.menu && q('#ctx [aria-label="Add to Notes"]') },
      { say: 'Choose Notes', b: 'left', at: () => q('#ctx [aria-label="Add to Notes"]'), by: () => q('#ctx'), ok: (s) => s.kept, off: (s) => !s.menu && !s.saving },
      { say: 'Wait: it finds the tags by itself', by: (s) => s.kept?.box, ok: (s) => s.kept?.tags, long: 12000, late: 'On a busy PC the tags come a little later' },
    ] },
    folders: { end: 'Sites, notes and files can all go in', see: (s) => s.pop, steps: [
      { say: 'Press this, the button of your room', b: 'left', at: () => q('#track [data-pop="room"]'), ok: (s) => s.one },
      { say: 'Hold “One”, and drop it on “Two”', b: 'left', at: (s) => (s.carry ? s.two : s.one), by: (s) => s.pop, ok: (s) => s.making, off: (s) => !s.one && !s.two, why: 'Once more: press this first' },
      { say: 'Type a name', at: () => q('#fname'), by: (s) => s.pop, ok: (s) => s.named, off: (s) => !s.making, why: 'Once more: press this first' },
      { say: 'Choose a sticker, then press this', b: 'left', at: () => q('#pop .mk .of>.b'), by: (s) => s.pop, ok: (s) => s.saw.folder, off: (s) => !s.making && !s.saw.folder, why: 'Once more: press this first' },
    ] },
    answers: { end: 'It knows 35$ and 43cm to mm as well', see: (s) => s.panel, steps: [
      { say: 'Press {seek}', ok: (s) => s.tool === 'go' },
      { say: 'Type 1+1', by: (s) => s.panel, ok: (s) => s.sum, off: (s) => s.tool !== 'go', why: 'Once more: press {seek}' },
      { say: 'Click Copy, or press Enter', by: (s) => s.panel, ok: (s) => s.saw.answer, off: (s) => s.tool !== 'go' && !s.saw.answer, why: 'Once more: press {seek}' },
    ] },
    text: { end: 'It works with the text of every page', steps: [
      { say: 'Hold the left button, and drag over the text', b: 'left', on: true, away: 'Go to the page', ok: (s) => s.menu && q('#ctx [aria-label="Translate with Google"]') },
      { say: 'Click this folder', b: 'left', at: () => q('#ctx [aria-label="Put in Practice"]'), by: () => q('#ctx'), ok: (s) => s.got, off: (s) => !s.menu && !s.got },
    ] },
    keep: { end: 'Now the clip is a note in that folder', steps: [
      { say: 'Press Clip', b: 'left', clip: true, at: () => q('#track [data-t="clip"]'), ok: (s) => s.tool === 'clip' || s.snap },
      { say: 'Hold, and draw a box around the boat', b: 'left', on: true, clip: true, ok: (s) => s.snap },
      { say: 'Click this folder', b: 'left', at: () => q('#snapfold [aria-label="Keep it in Practice"]'), by: () => all('#snap,#snapnote,#snapfold'), ok: (s) => s.got, off: (s) => !s.snap && !s.got },
    ] },
    paste: { end: 'Pictures, links and files work too', see: (s) => s.sheet, steps: [
      { say: 'Press Notes', b: 'left', at: (s) => s.noteKey, ok: (s) => s.sheet },
      { say: 'Press this, to see all notes', b: 'left', at: (s) => s.allKey, by: (s) => s.sheet, ok: (s) => s.whole, off: (s) => !s.sheet, why: 'Once more: press Notes' },
      { say: 'Click the folder “Practice”', b: 'left', at: (s) => s.practice, by: (s) => s.sheet, ok: (s) => s.inIt, off: (s) => !s.sheet, why: 'Once more: press Notes' },
      { say: 'Press Ctrl + V', by: (s) => s.sheet, ok: (s) => s.got, off: (s) => !s.sheet, why: 'Once more: press Notes' },
    ] },
    rest: { end: 'Soon its pages sleep, and the memory is free', steps: [
      { say: 'Press this, to minimise the window', b: 'left', at: (s) => s.mini, ok: (s) => s.shows === false },
    ] },
  }))(this);
  static MS = '<svg class="ms" viewBox="0 0 28 42" aria-hidden="true"><path class="l" d="M13 3.200A10.800 10.800 0 0 0 3.200 14v4.500H13z"/><path class="r" d="M15 3.200A10.800 10.800 0 0 1 24.800 14v4.500H15z"/><rect x="3" y="3" width="22" height="36" rx="11"/><path class="w" d="M14 10v6"/></svg>';
  static WAY = '<svg class="way" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';

  constructor(D, kind) {
    Object.assign(this, { D, kind, i: -1, s: {}, t: Coach.TRY[kind], saw_: {}, on: true });
    const box = this.box = Object.assign(document.createElement('div'), { id: 'coach' });
    box.innerHTML = `<i class="aim"></i><div class="hint" role="status"><span></span></div><div class="foot"><b><u></u><span>Try it</span></b><button class="back">Back to What’s new</button><button class="stop" aria-label="Stop trying" title="Stop trying">${D.X}</button></div>`;
    [this.aim, this.hint, this.foot] = box.children;
    this.foot.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.D.leave(b.matches('.back')); });
    D.app.append(box);
    this.at = D.near(); this.go(0); this.look();
  }
  end() { this.on = false; clearTimeout(this.next); this.box.remove(); }
  saw(what) { this.saw_[what] = true; this.soon(); }
  soon() { if (!this.busy) { clearTimeout(this.next); this.next = setTimeout(() => this.look(), 0); } }

  /** Step i; past the last one it is done. */
  go(i, why, last) {
    const { steps, end } = this.t, step = steps[i], L = steps.length; this.i = i; this.saw_ = {}; this.since = performance.now(); this.done = !step;
    this.foot.querySelector('u').innerHTML = steps.map((_, n) => `<i class="${n < i ? 'did' : n === i ? 'now' : ''}"></i>`).join('');
    this.foot.querySelector('b span').textContent = step ? `Step ${i + 1} of ${L}` : last || end;
    this.foot.classList.toggle('done', this.done); this.box.classList.toggle('done', this.done);
    if (step) return this.tell(why || step.say, step.b, step.down);
    this.D.tried(); this.tell('That’s it', 'ok'); this.aim.classList.remove('on');
    setTimeout(() => this.hint.classList.remove('on'), 1700);
  }
  tell(text, b = '', down) {
    text = text.replace('{seek}', this.D.words.seek || 'the keys of the search');
    if (this.said === text) return;
    this.said = text; this.hint.dataset.b = b; this.hint.classList.toggle('down', !!down);
    this.hint.innerHTML = `<span>${b === 'ok' ? '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>' : b ? Coach.MS : ''}${text}${Coach.WAY}</span>`;
    this.hint.firstChild.animate([{ opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1 }], { duration: 180, easing: 'cubic-bezier(.16,1,.3,1)' });
  }

  /** Looks how it stands, again and again. */
  async look() {
    this.busy = true;
    const m = await this.D.sees().catch(() => null);
    this.busy = false;
    if (!this.on) return;
    clearTimeout(this.next); this.next = setTimeout(() => this.look(), 110);
    const s = this.s = { ...m, ...this.D.state(), saw: this.saw_ }, step = this.t.steps[this.i], c = s.circle, [x, y] = this.at;
    s.onCircle = !!c && x > c.x - 8 && x < c.x + c.w + 8 && y > c.y - 8 && y < c.y + c.h + 8;
    if (s.page) this.page = s.page;
    if (step) {
      if (s.gone && !s.phone && !s.draw) return this.D.leave(true); // they closed the page it is tried on
      if (step.clip && !s.snap && !s.opening && !(step.at && step.at(s))) this.D.clip(); // where Clip is not in the bar, or was put away before anything was framed
      if (step.ok(s)) this.go(this.i + 1); else if (step.long && performance.now() - this.since > step.long) this.go(this.i + 1, '', step.late); /* a slow PC: they did their part */ else if (step.off?.(s)) { if (!this.lost) this.lost = performance.now(); else if (performance.now() - this.lost > 260) { this.lost = 0; this.go(0, step.why); } } else { this.lost = 0; const w = step.again?.(s); if (w) this.tell(w, step.b); else if (step.away) { if (this.out()) this.tell(step.away); else if (this.said === step.away) this.tell(step.say, step.b); } }
    }
    this.place();
  }
  /** The pointer belongs on the page and isn't there. */
  out() { const { s: { page: p, menu }, at: [x, y] } = this; return !!this.t.steps[this.i]?.on && !!p && !menu && !(x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h); }
  /** The pointer is at x, y. */
  moved(x, y) { this.at = [x, y]; this.place(); }
  place() {
    const { s, hint, aim, foot, at: [x, y] } = this, step = this.t.steps[this.i], W = innerWidth, H = innerHeight, w = hint.offsetWidth, h = hint.offsetHeight;
    const t = step?.at?.(s), by = step ? step.by?.(s) : this.t.see?.(s), to = t && [t.x + t.w / 2, t.y + t.h / 2], far = to && !by && Math.hypot(to[0] - x, to[1] - y) > 150, P = this.page;
    const out = this.out();
    let l = x + 24, r = y + 26;
    if (by) { const right = by.x + by.w + 24 + w < W - 8; l = right ? by.x + by.w + 24 : by.x - w - 24; r = (to ? to[1] : by.y + Math.min(by.h, 80) / 2) - h / 2; } else { if (l + w > W - 10) l = x - w - 18; if (r + h > H - 10) r = y - h - 16; }
    hint.style.transform = `translate(${Math.round(Math.max(8, Math.min(W - w - 8, l)))}px,${Math.round(Math.max(8, Math.min(H - h - 8, r)))}px)`;
    const aimAt = far ? to : out ? [s.page.x + s.page.w / 2, s.page.y + s.page.h / 2] : null, way = hint.querySelector('.way');
    way.classList.toggle('on', !!aimAt); if (aimAt) way.style.rotate = `${Math.atan2(aimAt[1] - y, aimAt[0] - x)}rad`;
    hint.classList.toggle('on', this.done ? hint.classList.contains('on') : !!(s.page || !step?.on || s.menu || s.flick) && !(step?.at && !t) && !(step?.clip && s.busy));
    aim.classList.toggle('on', !!t);
    if (t) { const g = 7, round = Math.min(t.h / 2 + g, t.w > t.h * 1.4 ? 18 : 60); Object.assign(aim.style, { left: `${t.x - g}px`, top: `${t.y - g}px`, width: `${t.w + 2 * g}px`, height: `${t.h + 2 * g}px`, borderRadius: `${round}px` }); }
    /* the way back: at the foot of the page, or wherever else it lies on nothing that is open. It stays where it is as long as that is free */
    const f = foot.offsetWidth, fh = foot.offsetHeight, m = s.draw ? null : P, mid = m ? m.x + m.w / 2 : W / 2, low = (m ? Math.min(H, m.y + m.h) : H) - fh - 26, high = Math.max(10, (m ? m.y : 0) + 14), inside = (v) => Math.max(12, Math.min(W - f - 12, v)), no = [...(s.above || []), ...(s.open || [])];
    const free = ([a, b]) => no.every((o) => a + f < o.x - 12 || a > o.x + o.w + 12 || b + fh < o.y - 12 || b > o.y + o.h + 12), spots = s.draw ? [[inside(mid - f / 2), 10]] : [[inside(mid - f / 2), low], ...no.flatMap((o) => [[inside(o.x - f - 24), low], [inside(o.x + o.w + 24), low]]).sort((a, b) => Math.abs(a[0] + f / 2 - mid) - Math.abs(b[0] + f / 2 - mid)), [inside(mid - f / 2), high]];
    const key = [s.draw ? 1 : 0, f, W, H, ...(m ? [m.x, m.y, m.w, m.h] : [])].join(); // what its place depends on, besides what is in the way
    if (key !== this.key || !free(this.seat)) { this.key = key; this.seat = spots.find(free) || spots[0]; }
    foot.style.transform = `translate(${Math.round(this.seat[0])}px,${Math.round(this.seat[1])}px)`;
  }
};
