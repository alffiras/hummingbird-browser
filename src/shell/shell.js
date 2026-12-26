'use strict';
/* Around the pages: a slim strip above each with its arrows and the window's buttons, messages for pages that failed, and the grip between two pages. */
const strip = document.getElementById('strip'), panes = document.getElementById('panes'), grip = document.getElementById('grip');
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const DRAW = { back: 'M14.500 5.500 8 12l6.500 6.500', forward: 'M9.500 5.500 16 12l-6.500 6.500', close: 'M7 7l10 10M17 7 7 17', small: 'M6 12.500h12', large: 'M6.500 6.500h11v11h-11z', less: 'M9 9V5.500h9.500V15H15M5.500 9H15v9.500H5.500z', shut: 'M6 6l12 12M18 6 6 18', swap: 'M4 8.500h15M15.500 5l3.500 3.500-3.500 3.500M20 15.500H5M8.500 12 5 15.500 8.500 19' };
const draw = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DRAW[n]}"/></svg>`;
function button(what, label, id = 0) {
  const b = make('button', what);
  b.innerHTML = draw(what); b.title = label; b.dataset.do = what; b.setAttribute('aria-label', label);
  b.addEventListener('click', () => window.shell.act(what, id));
  return b;
}
const own = make('div', 'own'), large = button('large', 'Maximise'), swap = button('swap', 'Swap the two pages');
own.append(button('small', 'Minimise'), large, button('shut', 'Close all pages in this room'));
strip.append(own, swap);

/* What stands above one page. It is kept from one drawing to the next, so a press is never lost halfway. */
const heads = new Map();
function headOf(id) {
  if (heads.has(id)) return heads.get(id);
  const el = make('div', 'name'), title = make('b'), back = button('back', 'Back', id), fwd = button('forward', 'Forward', id), tag = make('div', 'tag');
  el.dataset.id = id;
  tag.append(title, button('close', 'Close this page', id));
  el.append(back, fwd, tag);
  strip.prepend(el);
  const h = { el, title, back, fwd };
  heads.set(id, h);
  return h;
}

window.shell.onPaint((s) => {
  const root = document.documentElement, end = s.panes.at(-1);
  root.className = `${s.night ? 'night' : ''} ${s.full ? 'full' : ''} ${s.two ? 'two' : ''}`;
  root.style.setProperty('--round', `${s.round}px`);
  root.style.setProperty('--strip', `${s.strip}px`);
  if (end) { root.style.setProperty('--back', s.two ? (s.night ? '#2b2b2b' : '#d9d9d9') : end.tone); own.style.color = end.ink; }
  large.innerHTML = draw(s.max ? 'less' : 'large'); large.title = s.max ? 'Make it smaller' : 'Maximise'; large.setAttribute('aria-label', large.title);
  for (const [id, h] of heads) if (!s.panes.some((p) => p.id === id)) { h.el.remove(); heads.delete(id); }
  for (const p of s.panes) {
    const h = headOf(p.id);
    h.el.classList.toggle('end', p === end);
    Object.assign(h.el.style, { left: `${p.x}px`, width: `${p.width}px`, background: p.tone, color: p.ink });
    h.title.textContent = p.title || p.host;
    h.back.disabled = !p.back; h.fwd.disabled = !p.fwd;
  }
  if (s.two) swap.style.left = `${s.panes[0].x + s.panes[0].width + 4}px`;
  panes.replaceChildren(...s.panes.flatMap((p) => {
    const out = [];
    if (p.err) {
      const e = make('section', 'pane'), box = make('div'), b = make('button', '', 'Try again');
      Object.assign(e.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.width}px`, height: `${p.height}px` });
      b.addEventListener('click', () => window.shell.retry(p.id));
      box.append(make('h1', '', p.err.title), make('p', '', p.err.text), make('small', '', `${p.host}  ${p.err.code}`), b);
      e.addEventListener('pointerdown', () => window.shell.focus(p.id));
      e.append(box);
      out.push(e);
    }
    return out;
  }));
  const [a] = s.panes;
  grip.style.display = s.two && a ? 'block' : 'none';
  if (a) Object.assign(grip.style, { left: `${a.x + a.width}px`, top: `${s.strip}px`, height: `${a.height}px` });
});

grip.addEventListener('pointerdown', (e) => {
  grip.setPointerCapture(e.pointerId);
  grip.classList.add('on');
  let last = 50;
  const move = (m) => { last = m.clientX / innerWidth * 100; window.shell.ratio(Math.max(22, Math.min(78, last))); };
  const up = () => { grip.classList.remove('on'); grip.removeEventListener('pointermove', move); if (last < 12 || last > 88) window.shell.ratio(last); };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('lostpointercapture', up, { once: true });
});
