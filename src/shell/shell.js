'use strict';
/* Around the pages: a slim strip above each with its arrows, the open pages and the window's buttons, messages for pages that failed, and the grip between two pages. */
const strip = document.getElementById('strip'), panes = document.getElementById('panes'), grip = document.getElementById('grip');
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const DRAW = { back: 'M14.500 5.500 8 12l6.500 6.500', forward: 'M9.500 5.500 16 12l-6.500 6.500', close: 'M7 7l10 10M17 7 7 17', plus: 'M12 6v12M6 12h12', small: 'M6 12.500h12', large: 'M6.500 6.500h11v11h-11z', less: 'M9 9V5.500h9.500V15H15M5.500 9H15v9.500H5.500z', shut: 'M6 6l12 12M18 6 6 18', open: 'M5.500 10.500h13v9.500h-13zM8.500 10.500V7.500a3.500 3.500 0 0 1 6.800-1.200', sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11', mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5', swap: 'M4 8.500h15M15.500 5l3.500 3.500-3.500 3.500M20 15.500H5M8.500 12 5 15.500 8.500 19' };
const draw = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DRAW[n]}"/></svg>`;
function button(what, label, id = 0) {
  const b = make('button', what);
  b.innerHTML = draw(what); b.title = label; b.dataset.do = what; b.setAttribute('aria-label', label);
  b.addEventListener('click', () => window.shell.act(what, typeof id === 'function' ? id() : id));
  return b;
}
const own = make('div', 'own'), large = button('large', 'Maximise'), swap = button('swap', 'Swap the two pages');
own.append(button('small', 'Minimise'), large, button('shut', 'Close all pages in this room'));
const shut = own.lastElementChild;
strip.append(own, swap);

/* What stands above one page: its arrows and, beside them, the open pages with a plus behind the last one, which opens the search. Two pages side by side have one each: the right page
   stands above itself, all others above the left one. */
const heads = [];
function headOf(i) {
  if (heads[i]) return heads[i];
  const el = make('div', 'name'), h = heads[i] = { el, row: make('div', 'row'), tabs: make('div', 'tabs'), plus: button('plus', 'Search or open a site'), id: 0 };
  h.back = button('back', 'Back', () => h.id); h.fwd = button('forward', 'Forward', () => h.id);
  h.tabs.setAttribute('role', 'tablist'); h.tabs.setAttribute('aria-label', 'Open pages');
  h.tabs.addEventListener('wheel', (e) => { h.tabs.scrollLeft += e.deltaY || e.deltaX; }, { passive: true });
  h.row.append(h.tabs, h.plus);
  el.append(h.back, h.fwd, h.row);
  strip.insertBefore(el, own);
  return h;
}

/* ---------- the open pages: one press shows a page ---------- */
const SLIM = 30, SHORT = 60, LONG = 190, OWN = 420, NAMED = 56, GAP = 2; // how wide a page may be: only its icon, a short name, a long name, the one on screen; with less than NAMED the name goes
const tabs = new Map(), pics = {}, gauge = document.createElement('canvas').getContext('2d');
let last = null, press = null;
const wide = (t) => { gauge.font = `600 12.5px Onest, "Segoe UI", sans-serif`; return Math.ceil(gauge.measureText(t).width); };
function tabOf(id) {
  if (tabs.has(id)) return tabs.get(id);
  const el = make('div', 'tab'), face = make('i'), name = make('b'), x = button('close', 'Close this page', id), note = make('u', 'note'), bare = make('u', 'bare'), t = { id, el, face, name, x, note, key: null };
  bare.innerHTML = draw('open');
  el.dataset.id = id; el.tabIndex = 0; el.setAttribute('role', 'tab'); name.dir = 'auto'; el.style.width = '0px';
  el.addEventListener('keydown', (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); window.shell.act('show', id); } });
  el.append(face, note, bare, name, x);
  tabs.set(id, t);
  return t;
}
function dress(t, p, s) {
  const on = s.panes.some((q) => q.id === t.id), pic = pics[p.icon], letter = p.letter, key = pic ? p.icon : `~${letter}`;
  t.el.classList.toggle('on', on); t.el.classList.toggle('now', t.id === s.now); t.el.classList.toggle('busy', p.load); t.el.classList.toggle('duo', p.duo); t.el.classList.toggle('sound', p.sound || p.mute); t.el.classList.toggle('open', p.open);
  t.el.setAttribute('aria-selected', t.id === s.now); t.el.setAttribute('aria-label', `${p.name}${p.open ? ', not secure' : ''}${p.mute ? ', muted' : p.sound ? ', playing sound' : ''}`);
  if (t.hush !== p.mute) { t.hush = p.mute; t.note.innerHTML = draw(p.mute ? 'mute' : 'sound'); }
  if (t.name.textContent !== p.name) { t.name.textContent = p.name; t.wide = 0; }
  t.wide ||= wide(p.name);
  t.need = Math.max(SHORT, 38 + t.wide + (on ? 18 : 0) + (p.sound || p.mute ? 18 : 0) + (p.open ? 18 : 0)); t.on = on;
  if (t.key === key) return;
  t.key = key;
  if (!pic) { t.face.className = ''; t.face.textContent = letter; return; }
  const img = make('img'); img.src = pic.png; img.alt = ''; img.draggable = false;
  t.face.className = pic.kind || ''; t.face.replaceChildren(img);
}
/** The page on screen has its whole name. The others share what is left: long names are shortened first, and at last only icons stay. */
function fit(h, L) {
  const own = L.filter((t) => t.on), rest = L.filter((t) => !t.on), room = h.row.clientWidth - (h.plus.offsetWidth && h.plus.offsetWidth + GAP), all = room - GAP * (L.length - 1);
  let left = all;
  for (const t of own) { t.w = t.box ? Math.min(all, Math.max(240, Math.min(560, all - rest.length * (SLIM + GAP)))) : Math.min(t.need, OWN, rest.length ? Math.max(160, all * 0.36) : Math.max(SLIM, all)); left -= t.w; }
  let most = LONG, n = rest.length, some = left;
  for (const w of rest.map((t) => Math.min(t.need, LONG)).sort((a, b) => a - b)) { if (w * n > some) { most = Math.max(SLIM, Math.floor(some / n)); break; } some -= w; n--; }
  for (const t of rest) t.w = Math.min(t.need, most);
  for (const t of L) { t.el.style.width = `${t.w}px`; t.el.classList.toggle('slim', t.w < NAMED); t.el.classList.toggle('cut', t.w < t.need); }
  const sum = L.reduce((a, t) => a + t.w + GAP, -GAP), [me] = own;
  h.tabs.classList.toggle('more', sum > room + 1);
  const from = me && L.slice(0, L.indexOf(me)).reduce((a, t) => a + t.w + GAP, 0), grown = h.seen === me?.id && me.w > h.span && from >= h.tabs.scrollLeft && from < h.tabs.scrollLeft + room; // its name came later and is longer
  if (me) h.span = me.w;
  if (!me || (h.seen === me.id && !grown)) return;
  h.seen = me.id;
  const bring = () => h.seen === me.id && h.tabs.scrollTo({ left: Math.max(0, Math.min(Math.max(h.tabs.scrollLeft, from + me.w + 24 - room), from - 24)), behavior: 'smooth' });
  bring(); setTimeout(bring, 230); // and again once the widths have settled, as it can only go as far as they reach
}
/** Puts every page in its place. Only what differs is touched, so names glide from one width to the next. */
function arrange(s) {
  const right = s.panes[1]?.id, here = new Set(s.tabs.map((p) => p.id));
  for (const [id, t] of tabs) if (!here.has(id)) { tabs.delete(id); if (last?.room !== s.room) t.el.remove(); else { t.el.classList.add('gone'); t.el.style.width = '0px'; setTimeout(() => t.el.remove(), 200); } }
  s.panes.forEach((p, i) => {
    const h = heads[i], L = s.tabs.filter((q) => (right === undefined || (q.id === right) === (i === 1))).map((q) => { const t = tabOf(q.id); dress(t, q, s); return t; });
    let at = h.tabs.firstElementChild;
    for (const t of L) {
      while (at?.classList.contains('gone')) at = at.nextElementSibling;
      if (at === t.el) at = at.nextElementSibling; else h.tabs.insertBefore(t.el, at);
    }
    void h.tabs.offsetWidth; // a new page grows from nothing
    fit(h, L);
  });
}
document.fonts.ready.then(() => { for (const t of tabs.values()) t.wide = 0; if (last) arrange(last); });

/* Resting on a page shows a picture of it, and the next one at once. */
let over = 0, resting = 0, warm = 0, quiet = null; // quiet: where a page was pressed. Its picture would lie over the page that was asked for, so none comes until the pointer has left its name
const rest = (now) => { clearTimeout(resting); if (warm > 0) { window.shell.tab('leave', over, 0, 0, now); warm = -performance.now(); } over = 0; };
strip.addEventListener('pointerover', (e) => {
  const el = e.target.closest('.tab'), id = el ? +el.dataset.id : 0;
  if (id === over || press || edits) return;
  if (quiet && (id === quiet.id || Math.hypot(e.clientX - quiet.x, e.clientY - quiet.y) < 4)) return; // or the names moved, and not the pointer
  quiet = null;
  const soon = warm > 0 || performance.now() + warm < 400;
  if (!id) return rest();
  clearTimeout(resting); over = id;
  resting = setTimeout(() => { warm = 1; const r = el.getBoundingClientRect(); window.shell.tab('hover', id, r.left + r.width / 2, r.bottom, el.classList.contains('slim')); }, soon ? 0 : 450);
});
strip.addEventListener('pointerleave', () => { if (!press) { quiet = null; rest(); } });

/* Dragged along the strip a page changes places; pulled out of it, the bar carries it on: to its pins and notes, to the strip of
   another window, or anywhere else, where it gets a window of its own. Whatever takes the pointer away ends it.
   Held still, a page gets a few round icons in a curve around the pointer, which the bar draws as it does the rooms. The pointer is moved onto one and let
   go there. Moved along the strip instead, or on past the icons, the page is dragged as ever. */
const HOLD = 320, PAST = 215, ALONG = 60; // ms; and how far from the press, any way and along the strip
const hold = () => { if (!press || press.way) return; press.way = 'hold'; window.shell.tab('hold', press.id, press.x, press.y); };
const strays = (e) => { const x = Math.abs(e.clientX - press.x), y = Math.abs(e.clientY - press.y); return Math.hypot(x, y) > PAST || (y < 14 && x > ALONG); };
const tell = (what, e) => window.shell.tab(what, press.id, e.clientX, e.clientY);
const inside = (e) => e.clientY > -10 && e.clientY < strip.clientHeight + 8 && e.clientX > -20 && e.clientX < innerWidth + 20;
function slide(e) {
  const { el } = press, box = el.parentElement, x = e.clientX - box.getBoundingClientRect().left + box.scrollLeft, mid = (n) => n.offsetLeft + n.offsetWidth / 2;
  const hop = (n, before) => { const a = n.offsetLeft; box.insertBefore(el, before); n.animate([{ translate: `${a - n.offsetLeft}px 0` }, { translate: '0 0' }], { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 160, easing: 'ease-out' }); };
  for (let n; (n = el.previousElementSibling) && x < mid(n);) hop(n, n);
  for (let n; (n = el.nextElementSibling) && x > mid(n);) hop(n, n.nextElementSibling);
  el.style.translate = `${Math.max(box.scrollLeft, Math.min(x - press.grab, box.scrollLeft + box.clientWidth - el.offsetWidth)) - el.offsetLeft}px 0`; // it stays among the others
}
function letGo() {
  clearTimeout(press.wait);
  const { el } = press, from = el.style.translate;
  el.classList.remove('held', 'away'); el.style.translate = '';
  if (from) el.animate([{ translate: from }, { translate: '0 0' }], { duration: 120, easing: 'ease-out' });
  press = null; rest();
}
strip.addEventListener('pointerdown', (e) => {
  window.shell.tab('down', 0, 0, 0, e.button === 2);
  const el = e.target.closest('.tab');
  if (edits) { if (e.target === edits.box) return rest(true); leave(); }
  rest(true);
  if (press) drop(); // the last one never ended
  if (!el) return;
  if (e.button === 1) e.preventDefault();
  if (e.button || e.target.closest('button')) return;
  press = { id: +el.dataset.id, el, x: e.clientX, y: e.clientY, grab: e.clientX - el.getBoundingClientRect().left, way: '' };
  press.wait = setTimeout(hold, HOLD);
  strip.setPointerCapture(e.pointerId);
});
strip.addEventListener('pointermove', (e) => {
  if (!press) return;
  if (!(e.buttons & 1)) return drop(); // let go where nobody told this window
  if (press.way === 'hold') { if (!strays(e)) return tell('over', e); tell('unhold', e); press.way = ''; }
  if (!press.way) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 7) return; clearTimeout(press.wait); press.way = 'slide'; press.el.classList.add('held'); }
  if (press.way === 'slide') { if (inside(e)) return slide(e); press.way = 'out'; press.el.style.translate = ''; press.el.classList.add('away'); arrange(last); tell('lift', e); }
  if (inside(e)) { tell('land', e); press.way = 'slide'; press.el.classList.remove('away'); return slide(e); }
  tell('move', e);
});
strip.addEventListener('pointerup', (e) => {
  if (!press) return;
  const { id, el, way } = press;
  if (way === 'out') tell('drop', e); else quiet = { id, x: e.clientX, y: e.clientY };
  if (way === 'hold') tell('pick', e);
  if (way === 'slide') window.shell.tab('sort', id, +el.nextElementSibling?.dataset.id || 0);
  letGo();
  if (way === 'hold') arrange(last); // what changed meanwhile
  if (!way) window.shell.act('show', id);
});
const drop = () => { if (!press) return; if (press.way === 'out') window.shell.tab('land', press.id, 0, 0); if (press.way === 'hold') window.shell.tab('unhold', press.id, 0, 0); letGo(); arrange(last); };
for (const k of ['pointercancel', 'lostpointercapture']) strip.addEventListener(k, drop);
addEventListener('keydown', (e) => { if (e.key === 'Escape') drop(); });
window.shell.onDrop(drop);
strip.addEventListener('auxclick', (e) => { const el = e.button === 1 && e.target.closest('.tab'); if (el) window.shell.act('close', +el.dataset.id); });
strip.addEventListener('contextmenu', (e) => { const el = e.target.closest('.tab'); if (edits && e.target === edits.box) return; e.preventDefault(); if (el) window.shell.tab('menu', +el.dataset.id, e.clientX, e.clientY); });

/* A double click on a page's name: its address stands there instead, to be changed. Enter goes there in the same page; Escape, or a press anywhere else, leaves it. */
let edits = null;
const unedit = () => { if (!edits) return; const t = edits; edits = null; t.el.classList.remove('edit'); t.box.remove(); t.box = null; if (last) arrange(last); };
const leave = () => { const { id } = edits; unedit(); window.shell.act('edited', id); };
strip.addEventListener('dblclick', (e) => { const at = document.elementFromPoint(e.clientX, e.clientY), el = at?.closest('.tab'); /* the strip has caught the pointer */ if (el && !edits && !at.closest('button')) window.shell.act('edit', +el.dataset.id); });
window.shell.onEdit((id, url) => {
  unedit();
  const t = tabs.get(id);
  if (!t) { if (id) window.shell.act('edited', id); return; }
  rest(true);
  const box = t.box = make('input'); edits = t;
  Object.assign(box, { type: 'text', value: url, spellcheck: false, autocomplete: 'off', dir: 'ltr' }); box.setAttribute('aria-label', 'Address');
  box.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return;
    e.preventDefault();
    if (e.key === 'Escape') return leave();
    const text = box.value; unedit(); window.shell.address(id, text);
  });
  t.el.classList.add('edit'); t.el.append(box);
  arrange(last); box.focus(); box.select();
});

window.shell.onPaint((s) => {
  const root = document.documentElement, end = s.panes.at(-1);
  root.className = `${s.night ? 'night' : ''} ${s.full ? 'full' : ''} ${s.two ? 'two' : ''} ${s.system ? 'sys' : ''}`;
  root.style.setProperty('--round', `${s.round}px`);
  root.style.setProperty('--strip', `${s.strip}px`);
  if (end) { root.style.setProperty('--back', s.two ? (s.night ? '#2b2b2b' : '#d9d9d9') : end.tone); own.style.color = end.ink; }
  large.innerHTML = draw(s.max ? 'less' : 'large'); large.title = s.max ? 'Make it smaller' : 'Maximise'; large.setAttribute('aria-label', large.title);
  shut.title = s.more ? 'Close this window and its pages' : 'Close all pages in this room'; shut.setAttribute('aria-label', shut.title);
  if (last?.room !== s.room) for (const k of Object.keys(pics)) delete pics[k];
  Object.assign(pics, s.pics);
  const calm = last?.room !== s.room || String(last.panes.map((p) => p.width)) !== String(s.panes.map((p) => p.width)); // another room, or the window changes size: nothing glides
  strip.classList.toggle('still', calm);
  if (calm) for (const h of heads) h.seen = 0;
  for (const h of heads.splice(s.panes.length)) h.el.remove();
  s.panes.forEach((p, i) => {
    const h = headOf(i);
    h.id = p.id; h.el.dataset.id = p.id;
    h.el.classList.toggle('end', p === end); h.el.classList.toggle('tight', s.two && p === end && p.width < 380);
    Object.assign(h.el.style, { left: `${p.x}px`, width: `${p.width}px`, background: p.tone, color: p.ink }); h.el.classList.toggle('pale', p.ink !== '#ffffff');
    h.back.disabled = !p.back; h.fwd.disabled = !p.fwd;
  });
  if (!press && !s.full) arrange(s);
  if (calm) void strip.offsetWidth;
  last = s;
  if (s.two) swap.style.left = `${s.panes[0].x + s.panes[0].width + 4}px`;
  const wrong = JSON.stringify(s.panes.map((p) => p.err && [p.id, p.x, p.y, p.width, p.height, p.host, p.err])); // drawn again only when it differs, so a press on Try again is never lost
  if (panes.drawn !== wrong) panes.replaceChildren(...s.panes.flatMap((p) => {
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
  panes.drawn = wrong;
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
