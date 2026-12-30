'use strict';
/* After an update that mends things and brings small ones: one page with the number of the update, what is new and what was fixed, in words. It comes out of the
   circle as the intro does (news.js), but nothing plays and nothing follows. What it says is FIXES in src/main/news.js. */
window.Fixed = class extends window.News {
  build() {
    const { what, S } = this.D, T = TINTS[S.tint], { box } = this;
    const list = (l) => `<ul>${l.map((t) => `<li>${t}</li>`).join('')}</ul>`, both = what.fresh.length > 0;
    box.classList.add('fixed'); box.classList.toggle('wide', both); this.wide = both ? 960 : 560;
    box.innerHTML = `<div class="dim"></div><div class="big" role="dialog" aria-modal="true" aria-labelledby="nw-v" tabindex="-1"><div class="sky">${window.News.sky(S.tint, true)}</div><button class="off" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
      <h1 id="nw-v">${what.version}</h1>${both ? `<div class="two"><section><h2>New</h2>${list(what.fresh)}</section><section><h2>Fixed</h2>${list(what.fixed)}</section></div>` : list(what.fixed)}</div>`;
    const { style } = box.querySelector('.big');
    for (const c of 'omd') style.setProperty(`--${c}`, T[c]);
    style.setProperty('--ink', inkOf(S.tint));
    this.steps = [{ id: 'fixed', time: Infinity }]; this.named_ = -1; this.auto = false;
  }
  place() {
    const W = this.wide, H = this.big.offsetHeight; // as high as its words
    this.k = Math.min(Math.max(1, Math.min(1.25, innerHeight / 1080)), (innerWidth - 40) / W, (innerHeight - 40) / H); this.ox = (innerWidth - W * this.k) / 2; this.oy = (innerHeight - H * this.k) / 2;
    Object.assign(this.big.style, { zoom: this.k, left: `${this.ox / this.k}px`, top: `${this.oy / this.k}px` });
    this.bird.fit();
  }
  /** It is all there at once, so whoever sees it has been told. */
  go(i) { if (this.at === i) return; this.at = i; this.D.told(); this.perch(); }
  perch() { this.bird.go(this.ox + 92 * this.k, this.oy + 84 * this.k, 96 * this.k); }
  wire() {
    const { signal } = this.end, { box } = this;
    addEventListener('pointermove', (e) => { this.pointer = [e.clientX, e.clientY]; }, { signal });
    addEventListener('resize', () => { if (this.on && !this.leaving) { this.place(); this.perch(); } }, { signal });
    addEventListener('keydown', (e) => {
      if (!this.on || this.leaving || this.D.menuOn()) return;
      e.stopPropagation(); // nothing here is for the bar
      if (e.key === 'Tab') { e.preventDefault(); this.off.focus(); } else if (e.key === 'Escape' || (e.key === 'Enter' && !e.repeat)) { e.preventDefault(); this.close(); }
    }, { signal, capture: true });
    addEventListener('keyup', (e) => { if (this.on && !this.leaving) e.stopImmediatePropagation(); }, { signal });
    box.addEventListener('contextmenu', (e) => { e.preventDefault(); if (this.on && !this.leaving && e.target.closest('.big')) this.D.menu(e.clientX, e.clientY); });
    box.addEventListener('click', (e) => { if (e.target.closest('.off') || !e.target.closest('.big')) this.close(); });
  }
};
