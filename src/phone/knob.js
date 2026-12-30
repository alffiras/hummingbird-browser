'use strict';
/* The buttons beside a phone, or the tab that stays at the side of the screen while the phone is hidden there. */
const at = window.phone, box = document.body, nav = document.querySelector('nav'), side = document.querySelector('#side');

at.onPaint((s) => {
  if (s.off) return box.classList.remove('on');
  nav.hidden = !s.pill; side.hidden = !s.tab;
  if (s.pill) nav.querySelector('[data-do=back]').disabled = !s.back;
  if (s.tab) { box.classList.toggle('left', s.tab === 'left'); side.title = s.name; side.ariaLabel = `Show ${s.name}`; }
  requestAnimationFrame(() => box.classList.add('on'));
});
nav.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) at.tell(b.dataset.do); });
side.addEventListener('click', () => at.tell('open'));
