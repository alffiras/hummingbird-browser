'use strict';
/* What lies over the film in its small window: its buttons, the lines for the time and the volume, and the corners it is resized by. Where the window
   goes and what the film does is worked out in src/main/film.js. */
const at = window.phone, box = document.body, $ = (s) => document.querySelector(s), film = $('#film'), seek = $('#seek'), loud = $('#loud');
const state = (l) => { for (const [k, on] of Object.entries(l)) box.classList.toggle(k, !!on); };
const clock = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = (n) => String(n).padStart(2, '0'); return `${h ? `${h}:${two(m)}` : m}:${two(s % 60)}`; };

let beat = 0, now = {}, mine = null; // `mine`: the line that is being pulled, and how far
const pulse = () => { beat = requestAnimationFrame(pulse); at.tell('beat'); }; // while it moves: each step with a picture of the screen
const fill = (el, k) => el.style.setProperty('--at', `${Math.max(0, Math.min(1, k)) * 100}%`);
const label = (what, name) => { const b = $(`[data-do=${what}]`); if (b.title !== name) b.title = b.ariaLabel = name; };

function draw() {
  const s = now, k = mine?.el === seek ? mine.k : s.d ? s.t / s.d : 0, v = mine?.el === loud ? mine.k : s.mute ? 0 : s.loud / 100;
  fill(seek, k); fill(loud, v);
  state({ on: s.on || !!mine, held: s.held, paused: s.paused, mute: !v, low: v < 0.5, live: !s.d, narrow: s.wide < 330, light: s.light === 1, dark: s.light === 0 });
  $('.time').textContent = s.d ? `${clock(Math.round(k * s.d))} / ${clock(s.d)}` : '';
  label('play', s.paused ? 'Play' : 'Pause'); label('mute', s.mute ? 'Unmute' : 'Mute');
}
at.onPaint((s) => {
  now = { loud: 100, ...s };
  if (!!s.beat !== !!beat) { if (beat) { cancelAnimationFrame(beat); beat = 0; } else pulse(); }
  for (const e of document.querySelectorAll('[data-size]')) { e.hidden = !s.ways.includes(e.dataset.size); e.classList.toggle('pulled', s.dir === e.dataset.size); }
  $('.site b').textContent = s.name; const i = $('.site img'); i.hidden = !s.icon; if (s.icon && i.src !== s.icon) i.src = s.icon;
  draw();
});

for (const b of document.querySelectorAll('[data-do]')) b.addEventListener('click', () => at.tell(b.dataset.do));
/* the lines: pressed anywhere, or pulled along */
for (const el of [seek, loud]) {
  const what = el.id, to = (e) => { const r = el.getBoundingClientRect(); mine = { el, k: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) }; at.tell(what, mine.k); draw(); };
  const drop = () => { if (mine?.el === el) { now[what === 'seek' ? 't' : 'loud'] = mine.k * (what === 'seek' ? now.d : 100); if (what === 'loud') now.mute = !mine.k; mine = null; draw(); } };
  el.addEventListener('pointerdown', (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); to(e); });
  el.addEventListener('pointermove', (e) => { if (mine?.el === el) { if (e.buttons & 1) to(e); else drop(); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, drop);
}
/* anywhere else it is moved, at its corners and edges resized */
hold($('#grip'), () => ['move']);
for (const e of document.querySelectorAll('[data-size]')) hold(e, () => ['size', e.dataset.size]);
