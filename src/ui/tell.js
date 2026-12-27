'use strict';
/* The one button that stands beside the circle, only while there is something to say: a new version is ready, or, after it
   came, what is new in it. With the bar open with names it is inside, at the end of the first line. It says its word for a
   moment and then rests as a small round button, that says it again when it is pointed at. Loaded by app.js on first need. */
{
const ICON = {
  update: '<path d="M12 4v10.500M7.500 10.500 12 15l4.500-4.500M5.500 19.500h13"/>',
  news: '<rect x="4" y="8.500" width="16" height="4" rx="1.200"/><path d="M5.700 12.500V19a1 1 0 0 0 1 1h10.600a1 1 0 0 0 1-1v-6.500M12 8.500V20M12 8.500C10.800 5 9.300 3.800 7.900 4.400 6 5.200 7 8 12 8.500ZM12 8.500c1.200-3.500 2.700-4.700 4.100-4.100C18 5.200 17 8 12 8.500Z"/>',
};
const SAYS = { update: ['Update', (v) => `Version ${v} is ready. The browser closes for a moment and opens again`], news: ['What’s new', (v) => `What’s new in ${v}`] };
const REST = 10000, GAP = 20, SMALL = 36; // how long the word stays; clear of the dots; as in tell.css

window.Tell = class {
  /** `does` has what a press does, by what is said. */
  constructor(app, does) {
    this.does = does; this.what = '';
    const b = this.b = Object.assign(document.createElement('button'), { id: 'tell' });
    b.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"></svg><span><u></u></span>';
    b.addEventListener('click', () => this.press());
    app.append(b);
    addEventListener('focus', () => { if (!this.met) this.speak(); }); // it may have come while nobody was looking
  }

  /** `t` is { is: 'update' or 'news', version }, or nothing. */
  say(t) {
    const what = t ? `${t.is} ${t.version}` : '';
    if (what === this.what) return;
    this.what = what; this.is = t?.is; this.met = false; this.busy(false);
    if (!t) return;
    const [word, long] = SAYS[t.is];
    this.b.querySelector('svg').innerHTML = ICON[t.is]; this.b.querySelector('u').textContent = word;
    this.b.setAttribute('aria-label', word); this.b.title = long(t.version);
    this.speak();
  }
  speak() { this.met = document.hasFocus(); this.b.classList.add('says'); clearTimeout(this.rest); this.rest = setTimeout(() => this.b.classList.remove('says'), REST); }
  /** It was here before the bar got a new process, so it rests at once. `met`: its word was seen. */
  still(met) { this.met = !!met; clearTimeout(this.rest); const c = this.b.classList; c.add('now'); c.remove('says'); void this.b.offsetWidth; c.remove('now'); }
  busy(on) { this.b.classList.toggle('busy', on); this.b.disabled = on; clearTimeout(this.wait); if (on) this.b.querySelector('u').textContent = 'Updating'; else if (this.is) this.b.querySelector('u').textContent = SAYS[this.is][0]; }

  async press() {
    const { is } = this;
    if (is === 'update') { this.busy(true); this.wait = setTimeout(() => this.busy(false), 60000); } // the installer unpacks, then closes the browser
    if (await this.does[is]() === false) this.busy(false);
  }

  /** `at`: the middle of the circle, its half width, the side of the screen it is at, and, when the bar is open with names, that bar. */
  place(on, { x, y, r, side, K, inside, W }) {
    const s = this.b.style, on_ = on && !!this.what;
    if (on_ && this.b.matches('.on') && this.b.matches('.in') !== !!inside) this.b.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: 380 }); // it has another place now, and comes there once the bar has grown
    this.b.classList.toggle('on', on_); this.b.classList.toggle('in', !!inside);
    if (!on_) return;
    const across = side === 'top' || side === 'bottom', full = this.b.querySelector('u').scrollWidth + SMALL, half = full * K / 2;
    this.b.parentNode.style.setProperty('--told', `${full + 16}px`);
    s.scale = K === 1 ? '' : K; s.left = s.right = 'auto';
    let way = 'l'; // the edge that stays where it is when the word comes and goes
    if (inside) { way = inside.right ? 'l' : 'r'; if (way === 'r') s.right = `${W - inside.x - inside.w + 12 * K}px`; else s.left = `${inside.x + 12 * K}px`; }
    else if (!across) { way = side === 'right' ? 'r' : 'l'; if (way === 'r') s.right = `${W - x + r + GAP}px`; else s.left = `${x + r + GAP}px`; }
    else if (x < half + 12) s.left = `${x - SMALL * K / 2}px`;
    else if (x > W - half - 12) { way = 'r'; s.right = `${W - x - SMALL * K / 2}px`; }
    else { way = 'c'; s.left = `${x}px`; }
    this.b.dataset.way = way;
    s.top = `${inside || !across ? y : side === 'top' ? y + r + GAP + SMALL * K / 2 : y - r - GAP - SMALL * K / 2}px`;
  }
  /** How much of the space beside the circle it takes, for whatever else wants to stand there. */
  get takes() { return this.b.matches('.on:not(.in)') ? { w: this.b.getBoundingClientRect().width + 8, h: SMALL + 8 } : null; }
};
}
