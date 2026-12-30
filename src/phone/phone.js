'use strict';
/* Around a page in its phone version: the line it is moved by, the edges it is resized by, and the message when the page didn't open. Where the
   window goes is worked out in src/main/phone.js, from where the pointer is. */
const at = window.phone, root = document.documentElement, box = document.body, $ = (s) => document.querySelector(s);
const state = (el, l) => { for (const [k, on] of Object.entries(l)) el.classList.toggle(k, !!on); };

at.onPaint((s) => {
  state(root, { night: s.night }); state(box, { full: s.full, on: s.on, load: s.load && !s.err });
  root.style.setProperty('--round', `${s.round}px`); root.style.setProperty('--line', `${s.line}px`);
  $('main').hidden = !s.err;
  if (s.err) { $('h1').textContent = s.err.title; $('p').textContent = s.err.text; $('small').textContent = s.err.code; }
});
$('main button').addEventListener('click', () => at.tell('retry'));

let held = false; // the button may also be let go where this window doesn't hear of it, so every step tells that it is still held
const drop = () => { if (!held) return; held = false; state(box, { held }); at.tell('drop'); };
for (const el of document.querySelectorAll('#line,[data-size]')) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    el.setPointerCapture(e.pointerId);
    held = true; state(box, { held: el.id === 'line' });
    if (el.dataset.size) at.tell('size', el.dataset.size); else at.tell('move');
  });
  el.addEventListener('pointermove', (e) => { if (held) { if (e.buttons & 1) at.tell('held'); else drop(); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, drop);
}
