'use strict';
/* Around a page in its phone version: the line it is moved by, the edges it is resized by, and the message when the page didn't open. Where the
   window goes is worked out in src/main/phone.js, from where the pointer is. */
const at = window.phone, root = document.documentElement, box = document.body, $ = (s) => document.querySelector(s);
const state = (el, l) => { for (const [k, on] of Object.entries(l)) el.classList.toggle(k, !!on); };

let beat = 0;
const pulse = () => { beat = requestAnimationFrame(pulse); at.tell('beat'); }; // while it moves: each step with a picture of the screen
at.onPaint((s) => {
  state(root, { night: s.night }); state(box, { on: s.on, err: s.err, light: s.light === 1, dark: s.light === 0 });
  if (!!s.beat !== !!beat) { if (beat) { cancelAnimationFrame(beat); beat = 0; } else pulse(); }
  $('main').hidden = !s.err;
  if (s.err) { $('h1').textContent = s.err.title; $('p').textContent = s.err.text; $('small').textContent = s.err.code; }
});
$('main button').addEventListener('click', () => at.tell('retry'));

for (const el of document.querySelectorAll('#line,[data-size]')) hold(el, () => (el.dataset.size ? ['size', el.dataset.size] : ['move']), (on) => state(box, { held: on && el.id === 'line' }));
