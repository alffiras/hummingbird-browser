'use strict';
/* The window of a folder, beside the bar, and the one where a folder is made or changed. Both are drawn in the window the rooms have (#pop in app.js), which
   also places them; what goes into a folder and how it is kept is in src/main/folders.js. `D` is what they need of the bar. */
window.Folders = (D) => {
  const { ask, esc, ic, pop } = D, $ = (s, r = pop) => r.querySelector(s), $$ = (s, r = pop) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion:reduce)');

  /* ---------- a folder, open ---------- */
  let now = null, asked = 0, spots = new Map(), tall = 0; // now: what the main process said is in it; spots: where each note and file lies
  const thumbs = new Map(), OFF = (what) => `<span class="fx" role="button" data-off="1" title="Remove from the folder" aria-label="Remove ${esc(what)} from the folder">${ic('shut')}</span>`;
  const web = (c) => !!c.url && !['note', 'todo', 'quote', 'colour'].includes(c.k);
  const line = (t, n = 220) => (t ? `<p dir="auto">${esc(t.length > n ? `${t.slice(0, n)}…` : t)}</p>` : '');
  const called = (c) => c.t || (c.x || '').replace(/\s+/g, ' ').slice(0, 60) || c.items?.[0]?.[0] || c.site || 'Note';
  function card(c) {
    const pic = c.small ? `<img src="${esc(now.dir + c.small)}" alt="" draggable="false" loading="lazy" style="aspect-ratio:${c.w || 3}/${Math.min(c.h || 2, (c.w || 3) * 1.5)}">` : '', head = c.t ? `<b dir="auto">${esc(c.t)}</b>` : '';
    if (c.k === 'picture' || c.k === 'shot') return pic || line(called(c));
    if (c.k === 'colour') return `<span class="pal">${(c.cols || []).map((h) => `<i style="background:${esc(h)}"></i>`).join('')}</span>`;
    if (c.k === 'todo') return `<span class="tx">${head}${(c.items || []).slice(0, 4).map((i) => `<p class="${i[1] ? 'done' : ''}" dir="auto">${esc(i[0])}</p>`).join('')}${(c.items || []).length > 4 ? `<small>${c.items.length - 4} more</small>` : ''}</span>`;
    if (web(c)) return `${pic}<span class="tx">${c.k === 'words' ? line(c.x) : `<b dir="auto">${esc(called(c))}</b>`}<small>${esc(c.site || '')}</small></span>`;
    return `<span class="tx">${head}${line(c.x)}${c.by ? `<small dir="auto">${esc(c.by)}</small>` : ''}</span>`;
  }
  const says = (x) => (x.gone ? 'Moved or deleted' : x.dir ? 'Folder on this PC' : D.sized(x.size));
  function item({ ref, card: c, file: x }) {
    const style = spots.has(ref) ? ` style="transform:${spots.get(ref)}"` : '';
    if (c) return `<button class="it ${c.k}" data-ref="${ref}"${style} aria-label="${esc(called(c))}">${card(c)}${OFF(called(c))}</button>`;
    const n = D.plainName(x.name), dot = n.lastIndexOf('.'), kind = !x.dir && dot > 0 && n.length - dot < 6 ? n.slice(dot + 1).toUpperCase() : '', small = !x.gone && thumbs.get(x.id);
    return `<button class="it file${x.gone ? ' gone' : ''}" data-ref="${ref}"${style} aria-label="${esc(n)}"${x.gone ? ' aria-disabled="true"' : ''} title="${esc(n)}"><i class="kd ${small ? 'pic' : ''}">${small ? `<img src="${small}" alt="" draggable="false">` : kind ? `<b class="${kind.length > 3 ? 'long' : ''}">${esc(kind)}</b>` : ic(x.dir ? 'folder' : 'sheet')}</i><span><b dir="auto">${esc(n)}</b><small>${says(x)}</small></span>${OFF(n)}</button>`;
  }
  /** The window of folder `f`. `back`: the name of the room it was opened from. */
  function html(f, back) {
    const v = now?.id === f.id ? now : null, L = v?.items || [];
    return `<header class="fh">${back ? `<button class="bk" data-back="1" aria-label="Back to ${esc(back)}" title="Back to ${esc(back)}">${ic('back')}</button>` : ''}<i class="fo">${D.small(f)}</i><span><b dir="auto">${esc(f.name)}</b><small>${D.says(f)}</small></span></header>
<div class="wr"><textarea id="fnote" rows="1" dir="auto" placeholder="Write a note" aria-label="Write a note in ${esc(f.name)}"></textarea><button type="button" class="b hot" data-putnote="1" hidden>Keep</button></div>
<div class="apps" data-list="${f.id}" style="--n:4">${f.sites.map((x, i) => D.siteBtn(x, i, f.id, OFF(x.name))).join('')}<button class="app" style="--i:${f.sites.length}" data-add="1" aria-label="Add a site to ${esc(f.name)}"><i class="add">${ic('plus')}</i><span>Add</span></button></div>
<div class="flow" style="height:${tall}px">${L.map(item).join('')}</div>
${v && !L.length && !f.sites.length ? '<p class="nil">Add is for sites. Drag pictures, files and pages onto the folder, or right-click them and choose it there.</p>' : ''}
${v?.F.length ? `<p class="nil">Also adds notes with ${v.F.map((x) => `${x.not ? 'not ' : ''}${x.f === 'tag' ? '#' : ''}${esc(x.v)}`).join(', ')}</p>` : ''}
${L.length ? `<button class="mi" data-seeall="1">${ic('note')}<span class="nm">See all in Notes</span></button>` : ''}`;
  }
  /** The form of a site for folder `f`, in the same window. */
  const adding = (f, form) => `<header class="fh"><button class="bk" data-cancel="1" aria-label="Back to ${esc(f.name)}" title="Back to ${esc(f.name)}">${ic('back')}</button><i class="fo">${D.small(f)}</i><span><b dir="auto">${esc(f.name)}</b><small>Add a site</small></span></header>${form}`;
  /** Lays the notes and files in two columns, each into the shorter one, in their order. */
  function lay(order) {
    const box = $('.flow');
    if (!box) return;
    const els = new Map($$('.it', box).map((e) => [e.dataset.ref, e])), w = (box.clientWidth - 8) / 2, y = [0, 0], all = [...els.values()], H = all.map((e) => e.offsetHeight), high = new Map(all.map((e, i) => [e, H[i]]));
    for (const r of order || (now?.items || []).map((i) => i.ref)) {
      const e = els.get(r);
      if (!e) continue;
      const c = y[1] < y[0] - 1 ? 1 : 0, to = `translate(${c * (w + 8)}px,${y[c]}px)`;
      e.style.transform = to; spots.set(r, to); y[c] += high.get(e) + 8;
    }
    tall = Math.max(0, ...y); box.style.height = `${tall}px`;
  }
  /** After it was drawn: everything has its place, and what is not there yet is fetched. */
  function drawn(f) {
    lay(); grow();
    for (const { file: x } of now?.items || []) if (x?.seen && !x.gone && !thumbs.has(x.id)) { thumbs.set(x.id, ''); ask('folderThumb', f.id, x.id).then((src) => { if (src) { thumbs.set(x.id, src); D.draw(); } }); }
    for (const i of $$('.flow img')) if (!i.heard) { i.heard = true; i.addEventListener('error', () => lay()); }
  }
  const grow = () => { const t = $('#fnote'); if (!t) return; t.style.height = 'auto'; t.style.height = `${Math.min(180, t.scrollHeight)}px`; $('[data-putnote]').hidden = !t.value.trim(); };
  /** Asks what is in it now. */
  async function look(id) {
    const n = ++asked, v = await ask('folder', id);
    if (n !== asked) return;
    if (now?.id !== id) { spots = new Map(); tall = 0; }
    if (v && JSON.stringify(v) === JSON.stringify(now)) return;
    now = v; Object.assign(D.faces, v?.faces);
    D.draw();
  }
  async function keep() {
    const t = $('#fnote'), text = t?.value.trim(), f = D.folder();
    if (!text || !f) return;
    t.value = ''; grow();
    const { say: _, ...o } = (await D.guess(text)) || { k: 'note', x: text };
    if (o.k === 'page') await ask('folderPut', f.id, { url: o.url, name: o.t }, true); else await ask('folderPut', f.id, { note: o }, true);
    look(f.id); t.focus();
  }
  const entry = (ref) => now?.items.find((i) => i.ref === ref), whatIs = (i) => (i.card ? { cards: [i.card.id] } : { file: i.file.id });
  function open(i) {
    const f = D.folder();
    if (i.file) { if (!i.file.gone) ask('folderFile', f.id, i.file.id); return; }
    if (web(i.card)) return D.page(i.card.id);
    D.note(f.id, i.card.id);
  }

  /* a note or a file is carried to another place in the folder, or onto another folder */
  let moved = false;
  pop.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.flow .it'), f = D.folder();
    if (!el || e.button || !f || e.target.closest('[data-off]')) return;
    const sx = e.clientX, sy = e.clientY, i = entry(el.dataset.ref);
    let on = false, order = now.items.map((x) => x.ref), last = null, onto = null, roll = 0, at = e;
    moved = false;
    const { carry } = D, was = [...order];
    const step = () => { const r = pop.getBoundingClientRect(), d = at.clientX > r.left && at.clientX < r.right ? (at.clientY > r.bottom - 36 ? 9 : at.clientY < r.top + 36 ? -9 : 0) : 0; if (d) { pop.scrollTop += d; sort(); } roll = requestAnimationFrame(step); };
    const sort = () => {
      const over = $$('.flow .it').find((x) => { const m = /translate\(([\d.]+)px,\s*([\d.]+)px\)/.exec(x.style.transform), b = $('.flow').getBoundingClientRect(), [l, t] = [b.left + +m[1], b.top + +m[2]]; return at.clientX > l && at.clientX < l + x.offsetWidth && at.clientY > t && at.clientY < t + x.offsetHeight; }), r = over?.dataset.ref;
      if (r === last) return;
      last = r; // it has to leave a card before it changes places with that one again, or the two would swap back and forth under a still pointer
      if (!r || r === el.dataset.ref) return;
      const to = order.indexOf(r); order.splice(order.indexOf(el.dataset.ref), 1); order.splice(to, 0, el.dataset.ref); lay(order);
    };
    const mv = (m) => {
      if (m.buttons === 0) return end(true);
      at = m;
      if (!on) {
        if (Math.hypot(m.clientX - sx, m.clientY - sy) < 7) return;
        on = moved = true; D.lift(true); D.hush(); el.classList.add('held'); $('.flow').classList.add('moving');
        carry.className = 'paper'; carry.innerHTML = ''; const c = el.cloneNode(true); c.style.transform = ''; c.classList.remove('held'); carry.append(c); carry.style.width = `${el.offsetWidth}px`; carry.style.display = 'block'; roll = requestAnimationFrame(step);
      }
      carry.style.left = `${m.clientX}px`; carry.style.top = `${m.clientY}px`;
      const inside = D.inPop(m.clientX, m.clientY);
      onto = inside ? null : D.over(m.clientX, m.clientY, f.id);
      if (inside) sort(); else last = null;
    };
    const end = (no) => {
      for (const [k, g] of [['pointermove', mv], ['pointerup', up], ['pointercancel', cancel], ['keydown', key]]) removeEventListener(k, g, true);
      cancelAnimationFrame(roll);
      if (!on) return;
      carry.style.display = 'none'; carry.style.width = ''; carry.className = ''; carry.innerHTML = ''; el.classList.remove('held'); $('.flow')?.classList.remove('moving'); D.over(-1, -1); D.lift(false); D.hush();
      setTimeout(() => { moved = false; }, 60);
      if (no) return lay();
      if (onto) { lay(); return ask('folderMove', f.id, onto, whatIs(i)); }
      if (String(order) === String(was)) return lay();
      now.items.sort((a, b) => order.indexOf(a.ref) - order.indexOf(b.ref)); lay();
      ask('folderSort', f.id, { refs: order });
    };
    const up = () => end(false), cancel = () => end(true), key = (k) => { if (k.key === 'Escape' && on) { k.stopPropagation(); k.preventDefault(); end(true); D.spend(); } };
    D.loose(() => end(true));
    addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', cancel, true); addEventListener('keydown', key, true);
  });

  /* ---------- making one, or changing it ---------- */
  let mk = null, wait = 0;
  const COLOURS = Object.keys(Fold.COL), NAMES = { red: 'Red', blue: 'Blue', yellow: 'Yellow', green: 'Green', lilac: 'Lilac', orange: 'Orange' };
  /** Begins with folder `f`, or with a new one. `o`: what goes in at once and where it will stand; `peek` and `says` what is seen of it. */
  async function begin(f, o = {}) {
    mk = { id: f?.id || '', name: f?.name || '', c: f?.c || o.c || COLOURS[D.count() % 6], e: f?.e || '⭐', own: !!f, four: ['⭐', '📌', '💡', '❤️'], all: false, seek: '', list: [], most: 160, ...o };
    if (f) mk.four = await ask('emojiFits', f.name);
  }
  const btn = (e) => `<button type="button" data-em="${e}" aria-pressed="${mk.e === e}" aria-label="Sticker ${e}">${e}</button>`;
  function make() {
    const other = !mk.four.includes(mk.e);
    return `<form class="mk"><div class="pv">${Fold.big(mk, mk.peek, mk.says)}</div><div class="of"><input id="fname" type="text" dir="auto" maxlength="28" autocomplete="off" spellcheck="false" placeholder="Name" aria-label="Name of the folder" value="${esc(mk.name)}">
${mk.all ? `<label class="es">${ic('go')}<input id="eseek" type="text" dir="auto" autocomplete="off" spellcheck="false" placeholder="Search emojis" aria-label="Search emojis"></label><div class="alls" role="group" aria-label="All emojis">${mk.list.slice(0, mk.most).map(btn).join('') || '<p>No emoji for that</p>'}</div>`
    : `<div class="ems" role="group" aria-label="Sticker">${mk.four.map(btn).join('')}<button type="button" class="more" data-more="1" aria-pressed="${other}" aria-label="All emojis" title="All emojis">${other ? mk.e : ic('plus')}</button></div><hr><div class="fcs" role="group" aria-label="Colour">${COLOURS.map((c) => `<button type="button" data-fc="${c}" style="--c:${Fold.COL[c][0]}" aria-pressed="${mk.c === c}" aria-label="${NAMES[c]}" title="${NAMES[c]}"></button>`).join('')}</div>`}
<button class="b hot">${mk.all ? 'Back' : mk.id ? 'Done' : 'Create folder'}</button></div></form>`;
  }
  const fits = () => { clearTimeout(wait); wait = setTimeout(async () => { const m = mk; if (!m) return; const l = await ask('emojiFits', m.name); if (m !== mk) return; m.four = l; if (!m.own) m.e = l[0]; D.draw(); }, 90); };
  const seek = async () => { const m = mk, t = m.seek, l = await ask('emojiAll', t); if (m === mk && t === m.seek) { m.list = l; m.most = 160; D.draw(); const a = $('.alls'); if (a) a.scrollTop = 0; } };
  async function done() {
    const m = mk, { id, name, c, e } = m;
    if (m.all) { m.all = false; return D.draw(); }
    if (m.busy) return;
    m.busy = true;
    const at = id ? (await ask('folderEdit', id, { name: name.trim() || undefined, c, e }), id) : await ask('folderMake', { name, c, e, in: m.in, at: m.at, what: m.what, F: m.F });
    mk = null; m.done?.(at);
  }

  /* ---------- what is pressed and typed in either ---------- */
  /** Whether a press on button `b` was meant for these windows. */
  function click(b, e) {
    const d = b.dataset, f = D.folder(), site = b.closest('.app[data-url]');
    if (moved) return true;
    if (e.target.closest('[data-off]')) { const i = b.dataset.ref && entry(b.dataset.ref); ask('folderOut', f.id, i ? whatIs(i) : { url: site.dataset.url }); return true; }
    if (d.ref) { const i = entry(d.ref); if (i) open(i); return true; }
    if (d.putnote) { keep(); return true; }
    if (d.seeall) { D.note(f.id); return true; }
    if (!mk) return false;
    if (d.em) { mk.e = d.em; mk.own = true; mk.all = false; D.draw(); $('#fname')?.focus(); return true; }
    if (d.fc) { mk.c = d.fc; D.draw(); return true; }
    if (d.more) { mk.all = true; mk.seek = ''; mk.list = []; D.draw(); seek(); $('#eseek')?.focus(); return true; }
    return false;
  }
  pop.addEventListener('input', (e) => {
    if (e.target.id === 'fnote') grow();
    if (!mk) return;
    if (e.target.id === 'fname') { mk.name = e.target.value; D.draw(); fits(); }
    if (e.target.id === 'eseek') { mk.seek = e.target.value; seek(); }
  });
  pop.addEventListener('scroll', (e) => { if (mk?.all && e.target.className === 'alls' && mk.most < mk.list.length && e.target.scrollTop + e.target.clientHeight > e.target.scrollHeight - 200) { mk.most += 160; D.draw(); } }, { passive: true, capture: true });
  pop.addEventListener('keydown', (e) => {
    if (e.target.id === 'fnote' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); keep(); }
    if (e.target.id === 'eseek' && e.key === 'Enter') { e.preventDefault(); $('.alls [data-em]')?.click(); }
    if (e.key === 'Escape' && mk?.all) { e.preventDefault(); e.stopPropagation(); mk.all = false; D.draw(); $('#fname')?.focus(); }
  });
  pop.addEventListener('submit', (e) => { if (e.target.className === 'mk') { e.preventDefault(); done(); } });

  /** The menu of a note or file in the folder. */
  function menu(ref) {
    const i = entry(ref), f = D.folder();
    if (!i) return null;
    const what = whatIs(i), out = ['shut', `Remove from ${f.name}`, () => ask('folderOut', f.id, what)];
    if (i.file) return [{ who: `<span dir="auto">${esc(D.plainName(i.file.name))}</span>` }, !i.file.gone && ['folder', 'Show in its folder', () => ask('folderFile', f.id, i.file.id, true)], '-', out];
    return [{ who: `<span dir="auto">${esc(called(i.card))}</span>` }, { fold: what, has: (o) => o.id === f.id }, '-', web(i.card) && ['note', 'Show in Notes', () => D.note(f.id, i.card.id)], i.card.url && ['link', 'Copy link', () => D.copy(i.card.url)], '-', out];
  }

  return { html, adding, drawn, look, make, begin, click, menu, shut: () => { mk = null; }, get making() { return !!mk; }, still: () => calm.matches };
};
