'use strict';
/* The buttons beside a phone, the arc at a corner of it, or the tab that stays at the side of the screen while the phone is hidden there. */
const at = window.phone, box = document.body, nav = document.querySelector('nav'), side = document.querySelector('#side'), arc = document.querySelector('#arc');
const loud = document.querySelector('#loud'), dull = nav.querySelector('[data-do=mute]');
let heard = 1, pulls = false; // how loud the phone is, 0 when it is silent; and whether the line is held

function level(v) {
  heard = Math.max(0, Math.min(1, v));
  loud.style.setProperty('--at', `${heard * 100}%`); loud.ariaValueNow = Math.round(heard * 100);
  box.classList.toggle('mute', !heard); box.classList.toggle('low', heard < 0.5);
  const name = heard ? 'Mute' : 'Unmute'; if (dull.title !== name) dull.title = dull.ariaLabel = name;
}

at.onPaint((s) => {
  if (s.off) return box.classList.remove('on');
  nav.hidden = !s.pill; side.hidden = !s.tab; arc.hidden = !s.arc;
  if (s.arc) { arc.dataset.at = s.arc; box.classList.toggle('light', s.light === 1); box.classList.toggle('dark', s.light === 0); }
  if (s.pill) { nav.querySelector('[data-do=back]').disabled = !s.back; box.classList.toggle('more', s.more); if (!pulls) level(s.loud); }
  if (s.tab) { box.classList.toggle('left', s.tab === 'left'); side.title = s.name; side.ariaLabel = `Show ${s.name}`; }
  requestAnimationFrame(() => box.classList.add('on'));
});
nav.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) at.tell(b.dataset.do); });
/* the volume: the line is pressed anywhere or pulled along, and the wheel turns it over the button too */
const to = (v) => { level(v); at.tell('loud', heard); };
const pull = (e) => { const r = loud.getBoundingClientRect(); to((r.bottom - e.clientY) / r.height); }, drop = () => { if (pulls) { pulls = false; at.tell('tune', false); } };
loud.addEventListener('pointerdown', (e) => { if (e.button) return; loud.setPointerCapture(e.pointerId); pulls = true; at.tell('tune', true); pull(e); });
loud.addEventListener('pointermove', (e) => { if (pulls) { if (e.buttons & 1) pull(e); else drop(); } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) loud.addEventListener(n, drop);
for (const el of [loud, dull]) el.addEventListener('wheel', (e) => { if (e.deltaY && !pulls) to(Math.round(heard * 20 - Math.sign(e.deltaY)) / 20); }, { passive: true });
side.addEventListener('click', () => at.tell('open'));
hold(side, () => ['tab'], (on) => side.classList.toggle('held', on)); // it can be moved along the side, and to the other one
hold(arc, () => ['size', arc.dataset.at]);
