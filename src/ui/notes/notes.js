'use strict';
/* Notes. First a column beside the bar: a blank sheet and what was kept from the site on screen. From there Everything opens, in a
   window beside the bar as large as the person makes it: rooms and folders on the left, a line to search and filter with, the tags,
   and all the cards. It is drawn in a tree of its own
   (a shadow root), so its styles and the bar's leave each other alone, and it is taken away when it closes.
   The main process has the cards (src/main/notes.js); what is changed here is changed in both places. `D` is what it needs of the bar (app.js). */
/** A tag as it is kept: with or without its # when it is typed. It is always shown with one. */
const tagOf = (t) => t.replace(/^[\s#]+/, '').trim().toLowerCase();
const WHAT = { shot: 'Shot', words: 'Words', page: 'Page', picture: 'Picture', colour: 'Colours', video: 'Video', recipe: 'Recipe', book: 'Book', note: 'Note', quote: 'Quote', todo: 'List', thing: 'Thing to buy' };
window.Notes = {
  /** A tree of its own, with the styles in it. */
  async root(D, id, html) {
    const host = Object.assign(document.createElement('div'), { id, tabIndex: -1 }), root = host.attachShadow({ mode: 'open' }), css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'notes/notes.css' });
    root.append(css);
    root.append(document.createRange().createContextualFragment(html));
    root.lastElementChild.style.visibility = 'hidden';
    const ready = new Promise((done) => { css.onload = css.onerror = done; });
    D.app.append(host);
    await ready;
    root.lastElementChild.style.visibility = '';
    return [host, root];
  },

  /** Tells the browser the tags of a card, with those it had here before, as it may have got more by itself meanwhile. `told` is called when it has others than are shown. */
  async retag(D, c, told) {
    const n = c.turn = (c.turn || 0) + 1, had = c.had || c.tags;
    c.had = [...c.tags];
    const l = await D.ask('noteEdit', c.id, { tags: c.tags }, had);
    if (l && c.turn === n && JSON.stringify(l) !== JSON.stringify(c.tags)) { c.tags = l; c.had = [...l]; told(c); }
  },

  /** The tags of a card, each with a cross to take it off, and a line to add one. `pick` is for a click on the tag itself. */
  tags(box, c, D, changed, pick) {
    const { esc, ic } = D, add = Object.assign(document.createElement('input'), { className: 'addt', placeholder: 'Add a tag', maxLength: 28, dir: 'auto' });
    add.setAttribute('aria-label', 'Add a tag');
    const draw = () => { for (const e of box.querySelectorAll('.tag')) e.remove(); add.insertAdjacentHTML('beforebegin', c.tags.map((t) => `<span class="tag">${pick ? `<button class="pick" data-pick="${esc(t)}" title="Show all with this tag"><bdi>#${esc(t)}</bdi></button>` : `<b dir="auto">#${esc(t)}</b>`}<button class="x" data-off="${esc(t)}" title="Remove this tag" aria-label="Remove the tag ${esc(t)}">${ic('shut')}</button></span>`).join('')); };
    const set = () => { window.Notes.retag(D, c, () => { changed?.(); draw(); }); changed?.(); draw(); };
    c.had ||= [...c.tags];
    box.replaceChildren(add);
    box.onclick = (e) => { const x = e.target.closest('.x'), p = e.target.closest('.pick'); if (x) { c.tags = c.tags.filter((t) => t !== x.dataset.off); set(); } else if (p) pick(p.dataset.pick); };
    add.onkeydown = (e) => { const v = tagOf(add.value); if (e.key !== 'Enter' || !v) return; if (!c.tags.includes(v)) c.tags.push(v); add.value = ''; set(); };
    add.onblur = () => add.onkeydown({ key: 'Enter' }); // written, and then a click somewhere else
    draw();
    return draw;
  },

  /** What was just kept shows a moment beside the bar. Its tags come as soon as the browser has looked at it, and can be taken off right there. */
  async kept(D, c) {
    document.getElementById('kept')?.remove();
    if (c.site) D.faces[c.site] ||= D.iconOf(c.site);
    const L = window.NoteLook(D), room = D.rooms().find((r) => r.id === c.r), what = WHAT[c.k] || 'Card', waits = c.bare || (!c.again && c.k !== 'colour');
    const [host, root] = await this.root(D, 'kept', `<div id="saved" class="pill${waits ? ' looking' : ''}" role="status"><div class="top"><span class="th">${L.thumb(c)}</span><span>${c.again ? `${what} already in Notes, now at the front` : `${what} saved in ${D.esc(room ? room.name : 'Notes')}`}</span></div><p>${c.bare ? 'Looking at the page' : c.small ? 'Looking at the picture' : 'Reading it'}<i></i><i></i><i></i></p><div class="tags"></div></div>`);
    const box = root.querySelector('#saved'), fit = (v, most) => Math.max(12, Math.min(v, most - 12)), draw = this.tags(root.querySelector('.tags'), c, D);
    const seat = () => {
      const n = D.icon(), { W, H, side } = D.bar(), w = box.offsetWidth, h = box.offsetHeight;
      box.style.left = `${fit(side === 'left' ? n.right + 18 : side === 'right' ? n.left - w - 18 : n.left + n.width / 2 - w / 2, W - w)}px`;
      box.style.top = `${fit(side === 'top' ? n.bottom + 18 : side === 'bottom' ? n.top - h - 18 : n.top + n.height / 2 - h / 2, H - h)}px`;
    };
    const wait = () => { clearTimeout(host.wait); host.wait = setTimeout(() => (box.matches(':hover') || root.activeElement ? wait() : (host.remove(), D.done())), 6000); };
    seat();
    if (waits) {
      const seen = await Promise.race([D.ask('noteLook', c.id), new Promise((r) => setTimeout(r, 25000))]).catch(() => null);
      if (!host.isConnected) return;
      box.classList.remove('looking');
      if (seen) { Object.assign(c, seen); c.had = [...c.tags]; draw(); root.querySelector('.th').innerHTML = L.thumb(c); seat(); }
    }
    wait();
  },

  async open(D) {
    const { app, ask, ic, esc, chip } = D, [data, [host, root]] = await Promise.all([ask('notes'), this.root(D, 'notes', `<div id="in"><div id="win"><div id="veil"></div>
<div id="all"><nav id="side" aria-label="Your notes"></nav><div id="main"><div id="top"><div id="find"><input id="q" autocomplete="off" spellcheck="false" dir="auto" aria-label="Search your notes"><button id="look" aria-label="Look back at old notes" title="Look back at old notes"><img src="birds/${D.tint()}.png" alt="" draggable="false"></button><button id="end" aria-label="Close Notes" title="Close">${ic('shut')}</button><div id="ways" hidden></div></div><div id="facets" role="group" aria-label="Filters"></div><div id="often" role="group" aria-label="Tags"></div><button id="oftmore" hidden></button></div>
<div id="drop" hidden></div><div id="kin" hidden></div><div id="shelf"></div><div id="grid"></div><p id="none" hidden></p><p id="fine"></p></div></div>
<div id="picked" class="pill" hidden></div><div id="open" hidden></div><div id="back" hidden></div><span id="grip" title="Drag to make it larger or smaller"></span></div>
<div id="box" hidden></div><div id="col" hidden></div><div id="ren" class="pill" hidden></div><div id="say" class="pill" role="status" hidden></div></div>`)]);
    const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)], box = $('#in');
    D.dir = data.dir; D.faces = data.faces;
    const L = window.NoteLook(D), { KIND, HUE, TIME, FACET, cap, names, match, parse, same, nameOf, bg, web, paper, thumb, guess } = L;
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, byTime = (a, b) => b.at - a.at;
    for (const c of data.cards) c.had = [...(c.tags ||= [])];
    let C = data.cards.filter((c) => !c.gone), GONE = data.cards.filter((c) => c.gone).sort((a, b) => b.gone - a.gone), COLS = data.cols, draft = data.draft || '';
    /* place: where you stand (everything, a room, a folder, let go); f: the filters on top of it */
    const S = { place: { t: 'all' }, f: [], all: false, open: null, by: 'new', pick: new Set(), size: data.size?.[0] ? data.size : null, at: null };
    const get = (id) => C.find((c) => c.id === id), col_ = (id) => COLS.find((k) => k.id === id);
    const rooms = () => D.rooms().filter((r) => !r.secret), room_ = (c) => rooms().find((r) => r.id === c.r);
    const change = (c, ...keys) => { L.forget(c); if (keys.includes('tags')) window.Notes.retag(D, c, () => seen([{ id: c.id, tags: c.tags }])); else ask('noteEdit', c.id, Object.fromEntries(keys.map((k) => [k, c[k]]))); }, saveCols = () => ask('noteCols', COLS.map(({ order, ...k }) => k));
    /* cards go into a folder at the top, here at once and in the browser (main/folders.js); `from`: out of that one */
    const putIn = (id, cs, from, told) => { const k = col_(id), ids = cs.map((c) => c.id), refs = ids.map((i) => `n:${i}`), o = from && col_(from); k.not = k.not.filter((v) => !ids.includes(v)); k.ids.push(...ids.filter((i) => !k.ids.includes(i))); k.order = [...refs, ...(k.order || []).filter((r) => !refs.includes(r))]; if (o) { o.ids = o.ids.filter((i) => !ids.includes(i)); o.not.push(...ids); } return ask(o ? 'folderMove' : 'folderPut', ...(o ? [from, id, { cards: ids }] : [id, { cards: ids }, !told])); };
    const host_ = () => { const p = D.page(); return p ? D.hostOf(p.url) : ''; }, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

    /* ---------- the sheet to write on ---------- */
    const took = (c) => { C = C.filter((x) => x.id !== c.id); GONE = GONE.filter((x) => x.id !== c.id); c.had = [...(c.tags ||= [])]; C.push(c); L.unlearn(); if (c.site) D.faces[c.site] ??= D.page()?.icon || ''; return c; };
    async function keep(g) {
      const { say: _, ...o } = g, at = S.place;
      return here(took(await ask('noteKeep', o)), at);
    }
    /** What was just kept belongs where one stands in the large window: in that room, or in that folder. */
    async function here(c, { t, id }) {
      if (S.all && t === 'room' && c.r !== id) { c.r = id; change(c, 'r'); }
      if (S.all && t === 'col' && col_(id)) await putIn(id, [c]);
      return c;
    }
    const named = () => (S.place.t === 'room' ? rooms().find((r) => r.id === S.place.id)?.name : S.place.t === 'col' ? col_(S.place.id)?.t : '') || 'Notes';
    function sheet(site) {
      const e = document.createElement('div'), p = site && D.page(), had = p && C.some((c) => D.same(c, p) && !c.far && ['page', 'video', 'book', 'recipe', 'thing'].includes(c.k));
      e.className = 'sheet';
      e.innerHTML = `<textarea dir="auto" aria-label="Write a note" placeholder="${site ? `A note about ${esc(site)}` : 'Write something'}"></textarea><span class="what" aria-live="polite"></span><div><span class="fds" role="group" aria-label="Keep it in a folder"></span><button class="go"></button></div>`;
      const t = $('textarea', e), s = $('.what', e), b = $('.go', e), fds = $('.fds', e);
      /* The folder it goes into, chosen while writing: the three used last, and behind the + the others or a new one. In the large window of a folder it goes there anyway. */
      const many = () => (S.all ? 2 : 3); // the sheet is narrower there
      const into = () => (S.all && S.place.t === 'col' ? '' : col_(D.into) ? D.into : '');
      const choose = (id) => { D.into = into() === id ? '' : id; look(); t.focus({ preventScroll: true }); };
      const row = () => {
        const l = [...D.folders()].sort((x, y) => y.used - x.used), on = into(), at = l.findIndex((f) => f.id === on), n = many(), more = l.length > n;
        fds.hidden = S.all && S.place.t !== 'all' && S.place.t !== 'room';
        if (at >= n) l.splice(n - 1, 0, ...l.splice(at, 1));
        fds.innerHTML = `${l.slice(0, n).map((f) => `<button data-into="${f.id}" aria-pressed="${f.id === on}" aria-label="Keep it in ${esc(f.name)}" title="${esc(f.name)}">${D.foldIcon(f)}</button>`).join('')}<button class="nf" aria-label="${more ? 'More folders' : 'New folder'}" title="${more ? 'More folders' : 'New folder'}">${ic('plus')}</button>`;
      };
      const fresh_ = () => { const all = S.all; D.make({ after: async (id) => { D.into = id || ''; if (!all) return D.again(); await sync(); look(); t.focus({ preventScroll: true }); } }); };
      fds.onclick = (ev) => {
        const f = ev.target.closest('[data-into]'), l = [...D.folders()].sort((x, y) => y.used - x.used), r = ev.target.closest('.nf')?.getBoundingClientRect();
        if (f) return choose(f.dataset.into);
        if (!r) return;
        if (l.length <= many()) return fresh_();
        D.menu([{ who: '<span>Keep it in a folder</span>' }, ...l.map((x) => ['', x.name, () => choose(x.id), { on: x.id === into(), pic: `<i class="fo">${D.foldIcon(x)}</i>` }]), '-', ['plus', 'New folder', fresh_]], r.left, r.bottom + 6);
      };
      const look = () => { const g = guess(t.value); b.hidden = !g && (!p || (had && !into())); b.textContent = g ? 'Keep' : 'Save page'; row(); b.classList.toggle('calm', !g); s.textContent = g ? g.say : ''; if (S.all) place(); };
      const done = async () => {
        const g = guess(t.value);
        const to = into();
        if ((!g && (!p || (had && !to) || Date.now() - keep.at < 500)) || b.disabled) return; // pressed twice, the second one doesn't mean the page
        b.disabled = true; t.value = draft = ''; ask('noteDraft', '');
        const c = g ? await keep(site && !g.url ? { ...g, url: `https://${site}/` } : g) : await ask('notePage', p.id);
        if (g) keep.at = Date.now();
        if (c && to) await putIn(to, [c], '', true);
        b.disabled = false; look(); D.bump();
        if (!g && c) took(c);
        if (S.all) { S.f = []; q.value = ''; draw(); fresh(c); } else column(true);
        if (c && c.k !== 'colour') ask('noteLook', c.id).then((n) => n && seen([n]));
      };
      t.value = draft;
      t.oninput = () => { draft = t.value; ask('noteDraft', draft); look(); };
      t.onkeydown = (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); done(); } };
      b.onclick = done;
      look(); e.look = look;
      return e;
    }
    /** News at the bottom, with one thing to do about it. */
    function say(t, b, f) {
      const s = $('#say');
      clearTimeout(say.t); s.hidden = false; s.innerHTML = `<span></span>${b ? `<button>${b}</button>` : ''}`; $('span', s).textContent = t;
      if (b) $('button', s).onclick = () => { s.hidden = true; f(); };
      say.t = setTimeout(() => { s.hidden = true; }, b ? 6000 : 2600);
    }

    /* ---------- beside the bar: a line to search in all notes, a blank sheet, and what belongs to this site ---------- */
    const col = $('#col');
    let deck = null, near = [];
    function column(on) {
      const words = $('#cq')?.value || ''; // a card was opened or removed: what was searched for stays
      col.replaceChildren(); col.hidden = !on; stay(); deck = null;
      if (!on) return;
      const site = host_(), sh = sheet(site), find = document.createElement('div');
      near = site ? C.filter((c) => c.site === site).sort(byTime).slice(0, 8) : [];
      find.className = 'find';
      find.innerHTML = `${ic('seek')}<input id="cq" autocomplete="off" spellcheck="false" dir="auto" aria-label="Search all your notes" placeholder="Search notes"><button class="more"></button>`;
      deck = document.createElement('div'); deck.className = 'deck';
      col.append(find, sh, deck);
      const i = $('input', find);
      i.oninput = () => { sh.hidden = !!i.value.trim(); deal(); };
      i.onkeydown = (e) => { if (e.key === 'Enter') everything(i.value); else if (e.key === 'Escape' && i.value) { e.preventDefault(); e.stopPropagation(); i.value = ''; i.oninput(); } };
      $('.more', find).onclick = () => everything(i.value);
      i.value = words; sh.hidden = !!words.trim();
      seat(); deal(); seat(); frame();
      const n = D.icon();
      [...col.children].forEach((e, k) => { const r = e.getBoundingClientRect(); e.style.animationDelay = `${k * 35}ms`; e.style.setProperty('--dx', `${n.left - r.left}px`); e.style.setProperty('--dy', `${n.top - r.top}px`); });
      (words ? i : $('textarea', sh)).focus({ preventScroll: true });
    }
    /** The cards under the sheet: those of this site, or what the line above finds in all notes. */
    function deal() {
      if (!deck) return;
      const v = $('#cq').value, T = parse(v), all = T.length ? found(C, T) : [], l = T.length ? all.slice(0, 12) : near.filter((c) => C.includes(c)), m = $('.more', col);
      m.textContent = T.length ? `See all ${all.length}` : C.length ? `See all ${C.length}` : 'Open'; m.hidden = T.length > 0 && !all.length;
      const had = new Map($$('.card', deck).map((e) => [e.dataset.id, e]));
      deck.replaceChildren(...l.map((c, i) => { const e = had.get(c.id) || paper(c); $('.strip', e)?.remove(); e.append(strip(c, !i)); return e; }));
      if (T.length && !l.length) deck.innerHTML = '<p>Nothing like that in your notes</p>';
      stack(true);
      if (T.length) L.learn(T).then((is) => { if (is && deck && $('#cq').value === v) deal(); }).catch(() => {});
    }
    /* The cards lie on each other like cards in a wallet. Folded, each shows a strip that says what it is, the newest one a larger one; after a few only
       the edges of the others stick out. With the pointer on one of them they all open, to scroll through, and the one under it stays where it is.
       They fold again once the pointer moves off the cards. */
    const FIRST = 92, STRIP = 48, UNDER = 14, SEEN = 5;
    /** What a folded card shows. */
    const strip = (c, first) => { const e = document.createElement('div'); e.className = `strip${first ? ' first' : ''}`; e.innerHTML = `<span class="th">${thumb(c)}</span><span><b dir="auto">${esc(nameOf(c))}</b>${first ? `<small>${WHAT[c.k] || 'Card'}, ${L.ago(c).toLowerCase()}</small>` : ''}</span>`; return e; };
    function stack(still) {
      if (!deck) return;
      const l = $$('.card', deck), up = col.classList.contains('up'), one = l.length < 2, fan = one || deck.classList.contains('fan'), H = l.map((e) => e.offsetHeight), { H: high, R, side } = D.bar(), above = [...col.children].filter((e) => e !== deck).reduce((n, e) => n + e.offsetHeight + 14, 0);
      const room = (side === 'top' ? high - R.y - R.h : side === 'bottom' ? R.y : high) - above - 80 - FIRST, seen = Math.max(2, Math.min(SEEN, 1 + Math.floor(room / STRIP))), end = Math.min(seen, l.length) - 1;
      deck.classList.toggle('one', one);
      let at = 0, tall = 0;
      l.forEach((e, i) => {
        const h = Math.min(H[i], i ? STRIP + (up || i < end ? UNDER : 0) : FIRST + (up ? 0 : UNDER)), edge = Math.min(2, Math.max(0, i - end)) * 6;
        if (fan) at = up ? at + H[i] + (i ? 12 : 0) : i ? at + H[i - 1] + 12 : 0;
        else if (i <= end) at = up ? (i ? at + STRIP : h) : i ? (i > 1 ? at + STRIP : FIRST) : 0;
        const to = fan ? at : at + edge;
        tall = Math.max(tall, up ? to : to + (fan ? H[i] : h));
        e.classList.toggle('still', !!still); e.style.clipPath = fan ? 'inset(-24px -40px -44px -40px round 18px)' : `inset(0px 0px ${Math.max(0, H[i] - h)}px 0px round 18px)`;
        e.style.zIndex = i > end && !fan ? 9 - Math.min(8, i - end) : 10 + (up ? l.length - i : i); e.style.transform = `translateY(${up ? -to : to}px)`; e.at = to;
      });
      deck.style.height = l.length ? `${tall}px` : '';
    }
    /** `e` is the card that stays where it is while the others open. */
    function fold(shut, e) {
      if (!deck || deck.classList.contains('fan') !== shut) return;
      const was = e?.at, from = col.scrollTop;
      deck.classList.toggle('fan', !shut); stack();
      col.scrollTop = !shut && e ? from + (e.at - was) * (col.classList.contains('up') ? -1 : 1) : 0;
      const by = col.scrollTop - from;
      if (by && !calm) for (const c of col.children) c.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' }); // as .deck .card moves
    }
    const rest = () => { rest.t ||= setTimeout(() => { rest.t = 0; if (deck && !$('.card:focus-visible', deck)) fold(true); }, 220); }, stay = () => { clearTimeout(rest.t); rest.t = 0; };
    const lift = (e, wait = 0) => { clearTimeout(lift.t); if (e) lift.t = setTimeout(() => fold(false, $$('.card', deck || col).find((c) => c.dataset.id === e.dataset.id)), wait); };
    /* Only a pointer that moves goes off the cards: while they are scrolled something else may come under it. The gaps between them belong to them. */
    let spot = [0, 0];
    const goes = (e) => { if (e.clientX === spot[0] && e.clientY === spot[1]) return; spot = [e.clientX, e.clientY]; if (e.type === 'pointermove' && deck?.contains(e.target)) stay(); else rest(); };
    col.addEventListener('pointerover', (e) => { if (!deck?.classList.contains('fan')) lift(e.target.closest('.deck .card'), 120); }); // passed on the way to something else, they stay shut
    col.addEventListener('pointermove', goes);
    col.addEventListener('pointerleave', (e) => { clearTimeout(lift.t); goes(e); });
    col.addEventListener('focusin', (e) => { if (e.target.matches('.card:focus-visible')) { stay(); lift(e.target); } });
    /* the column stands where the bar leaves room for it */
    function seat() {
      const { R, side, W, H } = D.bar(), n = D.icon(), w = col.offsetWidth, st = col.style, fit = (v, a, b) => Math.max(a, Math.min(v, b));
      col.classList.toggle('up', side === 'bottom');
      if (side === 'left' || side === 'right') {
        st.left = `${side === 'left' ? R.x + R.w - 12 : R.x - w + 12}px`;
        const need = [...col.children].filter((e) => e !== deck).reduce((v, e) => v + e.offsetHeight + 14, 46) + Math.max(deck?.offsetHeight || 0, Math.min(460, $$('.card', col).reduce((v, e) => v + e.offsetHeight + 12, 0))), top = fit(n.top - 40, 0, Math.max(0, H - Math.max(need, 260))); // with room to scroll through the open cards
        st.top = `${top}px`; st.maxHeight = `${H - top}px`; st.bottom = '';
      } else {
        st.left = `${fit(n.left + n.width / 2 - w / 2, 8, W - w - 8)}px`; st.maxHeight = `${(side === 'top' ? H - R.y - R.h : R.y) - 4}px`;
        st.top = side === 'top' ? `${R.y + R.h + 4}px` : 'auto'; st.bottom = side === 'bottom' ? `${H - R.y + 4}px` : '';
      }
    }
    /* the window stands beside the bar too. The corner away from the bar makes it larger or smaller, and it stays that size. */
    const win = $('#win');
    function frame() {
      const { R, side, W, H } = D.bar(), m = 14, fit = (v, a, b) => Math.max(a, Math.min(v, b)), up = side === 'top' || side === 'bottom', bar = up ? R.h + (side === 'top' ? R.y : H - R.y - R.h) : R.w + (side === 'left' ? R.x : W - R.x - R.w);
      const most = [W - 2 * m - (up ? 0 : bar), H - 2 * m - (up ? bar : 0)], [w, h] = (S.size || [Math.min(1000, W * 0.62), Math.min(740, H * 0.8)]).map((v, i) => Math.round(fit(v, Math.min([600, 420][i], most[i]), most[i])));
      if (S.at?.side !== side) S.at = null;
      const x = side === 'left' ? bar + m : side === 'right' ? W - bar - m - w : fit(S.at?.x ?? R.x + R.w / 2 - w / 2, m, W - m - w), y = side === 'top' ? bar + m : side === 'bottom' ? H - bar - m - h : fit(S.at?.y ?? R.y + R.h / 2 - h / 2, m, H - m - h);
      S.at = { side, x, y }; win.dataset.side = side;
      Object.assign(win.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      const st = box.style, c = win.checkVisibility() ? { x, y, w, h } : (({ left, top, width, height }) => ({ x: left, y: top, w: width, h: height }))(col.getBoundingClientRect());
      st.setProperty('--mid', `${c.x + c.w / 2}px`); st.setProperty('--foot', `${Math.max(16, H - c.y - c.h + 18)}px`); // where news stands
    }
    $('#grip').onpointerdown = (e) => {
      const g = e.currentTarget, { side } = D.bar(), x = e.clientX, y = e.clientY, w = win.offsetWidth, h = win.offsetHeight;
      if (e.button) return;
      e.preventDefault(); g.setPointerCapture(e.pointerId);
      g.onpointermove = (v) => { S.size = [w + (v.clientX - x) * (side === 'right' ? -1 : 1), h + (v.clientY - y) * (side === 'bottom' ? -1 : 1)]; frame(); };
      g.onlostpointercapture = () => { g.onpointermove = g.onlostpointercapture = null; S.size = [win.offsetWidth, win.offsetHeight]; ask('noteSize', S.size); };
    };
    /** Out of the icon, or out of the card that was clicked. */
    function rise(n) { if (calm) return; const b = win.getBoundingClientRect(); win.animate([{ transform: `translate(${n.left - b.left}px,${n.top - b.top}px) scale(${Math.min(1, n.width / b.width)},${Math.min(1, n.height / b.height)})`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2,1,.3,1)' }); }

    /* ---------- everything ---------- */
    const grid = $('#grid'), page_ = $('#all'), els = new Map(), heads = new Map(), stood = new Map(), MORE = 90; // stood: the place of a card that is drawn anew, or it would come flying over the others when its picture or tags arrive
    const late = new Set(); // cards that got a picture or tags meanwhile
    let blank = null, most = MORE; // how many cards are drawn; more come while scrolling
    function everything(words = '') {
      S.all = true; column(false); q.value = words; sync();
      box.classList.add('all'); frame();
      blank = sheet(''); grid.append(blank);
      draw(); page_.scrollTop = 0;
      rise(D.icon());
      host.focus({ preventScroll: true });
      D.changed();
    }
    page_.addEventListener('scroll', () => { if (page_.scrollTop + page_.clientHeight * 2.5 > page_.scrollHeight && order.length > most) { most += MORE; draw(); } });
    const inCol = (c, k) => !k.not.includes(c.id) && (k.ids.includes(c.id) || (k.F.length > 0 && match(c, k.F)));
    const inPlace = (c) => (S.place.t === 'room' ? c.r === S.place.id : S.place.t === 'col' ? inCol(c, col_(S.place.id)) : true);
    const pool = () => (S.place.t === 'gone' ? GONE : C.filter(inPlace)), terms = () => [...S.f, ...parse(q.value)];
    /* the newest first; when words were typed, the cards that have them come before those that only look like them, the best of these first. Of a colour or a kind what is so comes before what only says so */
    const far = (c, w) => { for (const v of w) if (!L.sees(c).includes(v)) return 1 + (L.means.get(v)?.ids.get(c.id) ?? 500); return 0; };
    function found(l, t) { const w = t.filter((x) => x.f === 'text' && !x.not).map((x) => x.v), k = t.filter((x) => x.w && !x.not), only = (c) => k.filter((x) => !FACET[x.f].has(c, x.v)).length; return l.filter((c) => match(c, t)).sort((a, b) => (k.length ? only(a) - only(b) : 0) || (w.length ? far(a, w) - far(b, w) : 0) || byTime(a, b)); }
    /* a folder keeps the order its things were put in; what is new comes first (Folders.cards) */
    const kept = () => S.place.t === 'col' && S.by === 'new' && !terms().length;
    const inOrder = (l) => { const at = new Map((col_(S.place.id).order || []).map((r, i) => [r, i])), p = (c) => at.get(`n:${c.id}`) ?? -1; return [...l].sort((a, b) => p(a) - p(b) || byTime(a, b)); };
    const hits = () => { const t = terms(), l = pool(); return kept() ? inOrder(l) : S.place.t === 'gone' ? l.filter((c) => match(c, t)) : found(l, t); };
    function go(to) { S.place = to; kinOf = null; blank?.look(); S.pick.clear(); pull(''); most = MORE; draw(); page_.scrollTo({ top: 0 }); }

    /* the side: where cards live. A card let go on a line is put there. */
    let moved = false, drop_ = null; // drop_ ends what is being dragged, without a change
    function side() {
      const row = (t, id, i, name, n) => `<button class="row" data-go="${t}:${id}" ${t === 'all' ? '' : `data-drop="${t}:${id}"`} aria-current="${S.place.t === t && (S.place.id || '') === id}">${i}<span dir="auto">${esc(name)}</span><b>${n}</b></button>`;
      const dot = (c, i) => `<i style="background:${c}">${ic(i)}</i>`, n = {};
      for (const c of C) n[c.r] = (n[c.r] || 0) + 1;
      const { scrollTop: y, scrollLeft: x } = $('#side');
      $('#side').innerHTML = `${row('all', '', dot('#fff', 'all'), 'Everything', C.length)}<h3>Rooms</h3>${rooms().map((r) => row('room', r.id, chip(r), r.name, n[r.id] || 0)).join('')}
        <h3>Folders</h3>${COLS.map((k) => { const f = folder_(k.id); return row('col', k.id, f ? `<i class="fo">${D.foldIcon(f)}</i>` : dot(k.c, 'folder'), k.t, C.filter((c) => inCol(c, k)).length + (f ? f.sites.length + f.files.length : 0)); }).join('')}
        <button class="row" id="cnew" data-drop="new:"><i>${ic('plus')}</i><span>New folder</span></button>
        <h3></h3>${GONE.length || S.place.t === 'gone' ? row('gone', '', `<i>${ic('bin')}</i>`, 'Removed', GONE.length) : `<span class="row" data-drop="gone:"><i>${ic('bin')}</i><span>Remove</span></span>`}`;
      $('#side').scrollTo(x, y);
    }
    const folder_ = (id) => D.folders().find((f) => f.id === id);
    /* a folder is made in the bar's own window for it. One that starts from the filters that are on fills itself from then on */
    function make(cs = [], F = []) {
      const n = F.length ? hits().length : cs.length;
      D.make({ what: cs.length ? [{ cards: cs.map((c) => c.id) }] : [], F, says: n ? plural(n, 'item') : undefined, peek: (F.length ? hits() : cs).slice(0, 3).map((c) => ({ c: c.cols?.[0] || c.c?.[0] || '#ffffff' })), after: async (id) => {
        if (!S.all || !id) return;
        await sync(); S.f = []; q.value = '';
        if (col_(id)) { go({ t: 'col', id }); say(F.length ? `${col_(id).t} fills itself from now on` : cs.length ? `${col_(id).t} has ${plural(cs.length, 'card')}` : 'Drag cards onto it'); }
      } });
    }
    /** What the folders have now: they are changed from the bar as well. */
    let folds = '';
    async function sync() {
      if (!S.all) return;
      const l = await ask('folderCols'), now = JSON.stringify([l, D.folders()]);
      if (now === folds) return;
      folds = now; COLS = l; if (S.place.t === 'col') kinOf = null;
      if (S.all && !box.classList.contains('lifting')) draw();
    }
    /* the sites and files of the folder one stands in */
    let kinOf = null;
    function kin() {
      const e = $('#kin'), f = kept() && folder_(S.place.id), on = f && f.sites.length + f.files.length > 0;
      e.hidden = !on;
      if (!on) return;
      const gone = new Set((kinOf || []).filter((x) => x.gone).map((x) => x.id));
      e.innerHTML = [...f.sites.map((x) => `<button class="ks" data-ks="${esc(x.url)}">${D.face(D.hostOf(x.url))}<span dir="auto">${esc(x.name)}</span></button>`), ...f.files.map((x) => `<button class="ks${gone.has(x.id) ? ' off' : ''}" data-kf="${x.id}" ${gone.has(x.id) ? 'disabled title="Moved or deleted"' : ''}>${ic('sheet')}<span dir="auto">${esc(D.plainName(x.name))}</span></button>`)].join('');
      if (!kinOf && f.files.length) { kinOf = []; ask('folder', f.id).then((v) => { if (S.place.id === v?.id) { kinOf = v.items.map((i) => i.file).filter(Boolean); if (kinOf.some((x) => x.gone)) kin(); } }); }
    }
    $('#kin').onclick = (e) => { const { ks, kf } = e.target.closest('button')?.dataset || {}; if (ks) { D.close(); D.visit(ks); } else if (kf) ask('folderFile', S.place.id, kf); };
    $('#side').onclick = (e) => { const b = e.target.closest('[data-go]'); if (e.target.closest('#cnew')) return moved ? undefined : make(); if (b && !moved) { const [t, id] = b.dataset.go.split(':'); go({ t, id }); } };

    /* the filter line: what can be picked, with how many cards each would leave */
    const BY = { new: 'Newest', day: 'By day', kind: 'By kind', site: 'By site', room: 'By room', colour: 'By colour' };
    let pulled = '';
    function pull(k) { pulled = k; facets(); }
    function facets() {
      const line = $('#facets'), P = pool(), T = terms();
      line.innerHTML = `${Object.keys(FACET).filter((k) => k !== 'text').map((k) => `<button class="fc" data-f="${k}" aria-expanded="${pulled === k}">${ic(FACET[k].i)}${FACET[k].t}${ic('turn')}</button>`).join('')}<span id="count" aria-live="polite">${T.length ? `${P.filter((c) => match(c, T)).length} of ${P.length}` : ''}${T.filter((t) => L.means.get(t.v)?.meant).map((t) => `, for “${esc(L.means.get(t.v).meant)}”`).join('')}</span>${T.length && S.place.t !== 'gone' ? `<button class="fc hot" id="ckeep">${ic('folder')}Make a folder</button>` : ''}<span class="ends_"><button class="fc by" data-f="by" aria-expanded="${pulled === 'by'}">${BY[S.by]}${ic('turn')}</button>${hits().length ? `<button class="fc" id="rid" title="${S.place.t === 'gone' ? 'Delete all forever' : 'Remove all'}">${ic('bin')}<span>${S.place.t === 'gone' ? 'Delete all forever' : 'Remove all'}</span></button>` : ''}</span>`;
      const many = Object.create(null), on = new Set(T.filter((t) => t.f === 'tag' && !t.not).map((t) => t.v));
      for (const c of P) if (match(c, T, on.size ? '' : 'tag')) for (const t of c.tags) many[t] = (many[t] || 0) + 1;
      $('#often').innerHTML = [...on, ...Object.keys(many).filter((t) => !on.has(t)).sort((a, b) => many[b] - many[a] || a.localeCompare(b))].map((t) => `<button data-tag="${esc(t)}" aria-pressed="${on.has(t)}"><span dir="auto">#${esc(t)}</span>${on.has(t) ? ic('shut') : `<b>${many[t]}</b>`}</button>`).join('');
      const often = $('#often'), more = $('#oftmore'), n_ = often.childElementCount; // two lines of them, and all when asked for
      often.classList.toggle('whole', !!S.tags); more.hidden = !S.tags && often.scrollHeight <= often.clientHeight + 4; more.setAttribute('aria-expanded', !!S.tags); more.innerHTML = `${S.tags ? 'Fewer tags' : `All ${n_} tags`}${ic('turn')}`;
      const d = $('#drop'), y = d.scrollTop;
      d.hidden = !pulled;
      if (!pulled) return;
      if (pulled === 'by') d.innerHTML = Object.entries(BY).map(([k, t]) => `<button data-by="${k}" aria-pressed="${S.by === k}"><span>${t}</span></button>`).join('');
      else {
        const f = FACET[pulled], n = Object.create(null);
        for (const c of P) if (match(c, T, pulled)) for (const v of new Set(f.of(c))) n[v] = (n[v] || 0) + 1;
        for (const x of T) if (x.f === pulled && !x.not) n[x.v] ??= 0;
        const ks = pulled === 'day' ? Object.keys(TIME).filter((k) => n[k] != null) : Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
        d.innerHTML = ks.map((v) => `<button data-v="${esc(v)}" aria-pressed="${T.some((x) => x.f === pulled && x.v === v)}">${f.ic(v)}<span dir="auto">${esc(f.say(v))}</span><b>${n[v]}</b></button>`).join('') || '<p>Nothing to pick here</p>';
      }
      const a = $(`[data-f="${pulled}"]`, line).getBoundingClientRect(), m = $('#main').getBoundingClientRect();
      d.style.top = `${a.bottom - m.top + 8}px`; d.style.left = `${Math.max(0, Math.min(a.left - m.left, m.width - d.offsetWidth))}px`; d.scrollTop = y;
    }
    $('#facets').onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) return pull(pulled === b.dataset.f ? '' : b.dataset.f); if (e.target.closest('#ckeep')) make([], terms()); const r = e.target.closest('#rid'); if (r) rid(r.getBoundingClientRect()); };
    /** Everything that is shown goes: to the removed cards, and from there for good. With a search or a filter on that is only what it found. */
    function rid(r) {
      const l = hits(), n = plural(l.length, 'card'), gone = S.place.t === 'gone', them = l.length > 1 ? 'them' : 'it', found_ = terms().length ? 'Found in ' : '';
      const go_ = gone ? () => { GONE = GONE.filter((c) => !l.includes(c)); ask('noteEmpty', l.map((c) => c.id)); draw(); say(`${n} deleted forever`); } : () => { S.pick.clear(); letGo(...l); draw(); };
      pull('');
      D.sure([{ who: `<span dir="auto">${found_}${gone ? 'Removed' : S.place.t === 'all' ? 'Everything' : esc(named())}</span>` }, ['bin', gone ? `Delete ${n} forever` : `Remove ${n}`, go_], ['back', `Keep ${them}`, () => {}]], r.left, r.bottom + 6);
    }
    const withTag = (v) => { const x = { f: 'tag', v }, i = S.f.findIndex((y) => same(x, y)); if (i < 0) S.f.push(x); else S.f.splice(i, 1); most = MORE; draw(); };
    $('#often').onclick = (e) => { const b = e.target.closest('[data-tag]'); if (b) withTag(b.dataset.tag); };
    $('#oftmore').onclick = () => { S.tags = !S.tags; facets(); };
    $('#end').onclick = () => D.close(true);
    $('#drop').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.by) { S.by = b.dataset.by; pull(''); return draw(); }
      const x = { f: pulled, v: b.dataset.v }, i = S.f.findIndex((y) => same(x, y));
      if (i < 0) S.f.push(x); else S.f.splice(i, 1);
      most = MORE; draw();
    };

    function draw() {
      if (!S.all) return;
      if (!box.classList.contains('lifting')) { for (const id of late) redo({ id }); late.clear(); } // drawn anew at once, so that no card is gone for a moment, and none under the pointer that drags it
      if (S.place.t === 'col' && !col_(S.place.id)) S.place = { t: 'all' };
      box.classList.toggle('gone', S.place.t === 'gone');
      side();
      for (const e of $$('#find .f')) e.remove();
      S.f.forEach((x, i) => { const b = document.createElement('button'), f = FACET[x.f]; b.className = `f${x.not ? ' not' : ''}`; b.setAttribute('aria-label', `Remove ${x.not ? 'not ' : ''}${f.say(x.v)}`); b.innerHTML = `${f.ic(x.v)}<span dir="auto">${x.not ? 'not ' : ''}${esc(f.say(x.v))}</span>${ic('shut')}`; b.onclick = () => { S.f.splice(i, 1); draw(); }; q.before(b); });
      q.placeholder = S.f.length ? 'and…' : 'Search a word, a colour, a day';
      $('#look').hidden = !C.some((c) => L.days(c) > 14);
      const T = terms(), busy = T.length > 0, gone = S.place.t === 'gone', pins = busy || gone ? [] : pool().filter((c) => c.pin).sort(byTime);
      shelf(pins); kin();
      const h = hits().filter((c) => !pins.includes(c)), shown = groups(h).flatMap(([, l]) => l).slice(0, most), show = new Set(shown.map((c) => c.id));
      for (const [id, e] of els) if (!show.has(id) && (e.classList.contains('off') || !(get(id) || GONE.some((c) => c.id === id)))) { e.remove(); els.delete(id); }
      for (const c of shown) if (!els.has(c.id)) { const e = paper(c); e.style.transform = stood.get(c.id) || ''; stood.delete(c.id); els.set(c.id, e); grid.append(e); }
      for (const [id, e] of els) { e.classList.toggle('off', !show.has(id)); e.classList.toggle('picked', S.pick.has(id)); e.tabIndex = show.has(id) ? 0 : -1; }
      const words = T.filter((t) => t.f === 'text' && !t.not).map((t) => t.v);
      for (const c of shown) { // found by words that the card itself doesn't show
        const e = els.get(c.id), near = `${nameOf(c)} ${c.site || ''} ${c.tags.join(' ')}`.toLowerCase(), inPic = words.find((x) => c.words?.toLowerCase().includes(x) && !near.includes(x)), inText = !inPic && ['page', 'recipe', 'book', 'video', 'thing'].includes(c.k) && words.find((x) => c.x?.toLowerCase().includes(x) && !near.includes(x));
        let f = $('.found', e);
        if (!inPic && !inText) { f?.remove(); continue; }
        if (!f) { f = document.createElement('small'); f.className = 'found'; e.append(f); }
        f.textContent = `Found “${inPic || inText}” in the ${inText ? 'text' : c.k === 'shot' ? 'shot' : 'picture'}`;
      }
      blank.classList.toggle('off', busy || gone || !['new', 'day'].includes(S.by));
      const none = $('#none');
      none.hidden = h.length + pins.length > 0 || !$('#kin').hidden || (!busy && !gone && S.place.t === 'all');
      none.innerHTML = busy ? 'Nothing like that here<small>Take a filter off, or press Esc to see everything.</small>' : gone ? 'Nothing here<small>Cards you remove wait here for 30 days.</small>' : S.place.t === 'col' ? 'Nothing in here yet<small>Drag cards onto its name on the left, or paste with Ctrl+V.</small>' : 'Nothing here yet<small>Write something, or paste with Ctrl+V.</small>';
      $('#fine').textContent = gone && h.length ? 'Click a card to take it back. After 30 days they are gone for good.' : '';
      facets(); chosen(); place(h);
      const Q = q.value;
      L.learn([...T, ...COLS.flatMap((k) => k.F)]).then((is) => { if (is && S.all && q.value === Q) draw(); }).catch(() => {});
    }

    /* cards in columns, in groups when asked for */
    let order = [];
    const GROUP = {
      day: (c) => { const d = L.days(c), t = new Date(c.at); return d < 1 ? 'Today' : d < 7 ? 'This week' : d < 31 ? 'This month' : t.toLocaleDateString('en', { month: 'long', year: 'numeric' }); },
      kind: (c) => KIND[c.k][0], site: (c) => c.site || 'Written by you', room: (c) => room_(c)?.name || 'No room', colour: (c) => { const n = names(c).find((x) => HUE[x] && x !== 'white'); return n ? cap(n) : 'No colour'; },
    };
    const HUES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink', 'Brown', 'Black', 'No colour'];
    function groups(h) {
      const by = GROUP[S.place.t === 'gone' ? '' : S.by], G = new Map();
      for (const c of h) { const k = by ? by(c) : ''; if (G.has(k)) G.get(k).push(c); else G.set(k, [c]); }
      const l = [...G];
      if (by && S.by === 'colour') l.sort((a, b) => HUES.indexOf(a[0]) - HUES.indexOf(b[0])); else if (by && S.by !== 'day') l.sort((a, b) => b[1].length - a[1].length);
      return l.length ? l : [['', []]];
    }
    function place(h = order) {
      if (!blank) return;
      order = h;
      const W = grid.clientWidth, g = 18, n = Math.max(1, Math.floor((W + g) / (196 + g))), w = (W - g * (n - 1)) / n, G = groups(h).map(([k, l]) => [k, l.length, l.filter((c) => els.has(c.id) && !els.get(c.id).classList.contains('off'))]).filter(([, , l], i) => l.length || !i);
      for (const e of grid.children) if (!e.matches('h2')) e.style.width = `${w}px`;
      for (const [k, e] of heads) if (!G.some((x) => x[0] === k)) { e.remove(); heads.delete(k); }
      let top = 0;
      G.forEach(([k, all, l], i) => {
        if (k) {
          let e = heads.get(k);
          if (!e) { e = document.createElement('h2'); heads.set(k, e); grid.append(e); e.style.transition = 'none'; }
          e.innerHTML = `${esc(k)}<b>${all}</b>`; e.style.transform = `translate(0px,${top}px)`; top += 46;
        }
        const y = Array(n).fill(top), E = [...(i || blank.classList.contains('off') ? [] : [blank]), ...l.map((c) => els.get(c.id))], H = E.map((e) => e.offsetHeight);
        E.forEach((e, j) => { const m = y.indexOf(Math.min(...y)); e.style.transform = `translate(${m * (w + g)}px,${y[m]}px)`; y[m] += H[j] + g; });
        top = Math.max(...y) + (k ? 16 : 0);
      });
      grid.style.height = `${top}px`;
    }
    const sized = new ResizeObserver(() => { if (S.all) place(); });
    sized.observe(grid);
    function fresh(c) { const e = c && els.get(c.id); if (!e || calm) return; const to = e.style.transform; e.style.transition = 'none'; e.style.transform = `${to} scale(.6)`; e.style.opacity = 0; void e.offsetWidth; e.style.transition = ''; e.style.transform = to; e.style.opacity = ''; }
    const redo = (c) => { stood.set(c.id, els.get(c.id)?.style.transform || ''); els.get(c.id)?.remove(); els.delete(c.id); };
    function shelf(pins) {
      const s = $('#shelf');
      s.innerHTML = '';
      for (const c of pins) { const b = document.createElement('button'); b.className = 'mini'; b.dataset.id = c.id; b.innerHTML = `<span class="th">${thumb(c)}</span><span dir="auto">${esc(nameOf(c))}</span>`; s.append(b); }
      if (box.classList.contains('lifting')) { const p = document.createElement('span'); p.className = 'say'; p.textContent = 'Drop here to keep it on top'; s.append(p); }
    }

    /* several at once: Ctrl and click, or draw a box over them */
    function chosen() {
      const n = S.pick.size, p = $('#picked'), them = () => [...S.pick].map(get).filter(Boolean);
      p.hidden = !n;
      if (!n) return;
      p.innerHTML = `<span>${n} chosen</span><input class="addt" aria-label="Add a tag to them" placeholder="Add a tag" maxlength="28"><button>${ic('bin')}Remove</button>`;
      $('input', p).onkeydown = (e) => { const v = tagOf(e.target.value); if (e.key !== 'Enter' || !v) return; for (const c of them()) if (!c.tags.includes(v)) { c.tags.push(v); change(c, 'tags'); } say(`#${v} added to ${n}`); S.pick.clear(); draw(); };
      $('button', p).onclick = () => { const a = them(); S.pick.clear(); letGo(...a); draw(); };
    }

    /* the search */
    const q = $('#q'), wy = $('#ways');
    let at = -1;
    function ways(on) {
      const v = q.value.toLowerCase().trim().split(/\s+/).pop().replace(/^#/, '');
      wy.hidden = true;
      if (!on || !v || v.length < 2) return;
      const s = [], P = pool();
      for (const f of ['tag', 'site', 'kind', 'colour', 'day']) for (const x of new Set(P.flatMap(FACET[f].of))) if (FACET[f].say(x).toLowerCase().split(/[\s.#]/).some((w) => w.startsWith(v)) && !S.f.some((y) => y.f === f && y.v === x)) s.push([f, x, P.filter((c) => match(c, [...S.f, { f, v: x }])).length]);
      const l = s.filter((x) => x[2]).sort((a, b) => b[2] - a[2]).slice(0, 5);
      wy.hidden = !l.length; at = -1;
      wy.innerHTML = l.map(([f, x, n]) => `<button data-f="${f}" data-v="${esc(x)}">${FACET[f].ic(x)}<span dir="auto">${esc(FACET[f].say(x))}</span><small>${FACET[f].t}</small><b>${n}</b></button>`).join('');
    }
    const take = (b) => { S.f.push({ f: b.dataset.f, v: b.dataset.v }); q.value = q.value.trim().split(/\s+/).slice(0, -1).join(' '); ways(false); draw(); q.focus(); };
    q.oninput = () => { pulled = ''; most = MORE; draw(); ways(true); };
    q.onkeydown = (e) => {
      const l = $$('button', wy);
      if (!wy.hidden && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l.forEach((b, i) => b.classList.toggle('at', i === at)); } else if (e.key === 'Enter') {
        if (at >= 0 && !wy.hidden) take(l[at]);
        else if (q.value.trim()) { for (const { tag, ...o } of parse(q.value)) { const x = tag && C.some((c) => c.tags.includes(o.v)) ? { ...o, f: 'tag' } : o; if (!S.f.some((y) => same(x, y))) S.f.push(x); } q.value = ''; ways(false); draw(); }
      } else if (e.key === 'Backspace' && !q.value && S.f.length) { S.f.pop(); draw(); }
    };
    wy.onpointerdown = (e) => e.preventDefault();
    wy.onclick = (e) => { const b = e.target.closest('button'); if (b) take(b); };

    /* ---------- the pointer ---------- */
    root.addEventListener('pointerdown', (e) => { const t = e.target; if (!t.closest('#find')) ways(false); if (pulled && !t.closest('#facets,#drop')) pull(''); if (!t.closest('#ren')) $('#ren').hidden = true; });
    page_.addEventListener('click', (e) => { if (moved || e.target.closest('button,textarea,input,label,.sheet,#find,#drop,.row')) return; if (S.pick.size) { S.pick.clear(); draw(); } });
    /* a card is dragged up to keep it on top, or onto a room or folder to put it there. In a folder one card is dragged onto another to change their order. On empty ground a box chooses several. */
    page_.addEventListener('pointerdown', (e) => {
      moved = false;
      if (e.button) return;
      const el = e.target.closest('#grid .card,.mini'), x = e.clientX, y = e.clientY, listen = (mv, up) => { const off = () => { drop_ = null; for (const [k, f] of [['pointermove', mv], ['pointerup', end], ['pointercancel', end]]) removeEventListener(k, f, true); }, end = () => { off(); up(true); }; drop_ = () => { off(); up(false); }; for (const [k, f] of [['pointermove', mv], ['pointerup', end], ['pointercancel', end]]) addEventListener(k, f, true); };
      if (S.place.t === 'gone') return;
      if (!el) {
        if (e.target.closest('button,input,textarea,label,.sheet,#find,#drop,#side') || x > page_.getBoundingClientRect().left + page_.clientWidth) return;
        const b = $('#box'), before = new Set(e.ctrlKey ? S.pick : []);
        return listen((v) => {
          if (!moved && Math.hypot(v.clientX - x, v.clientY - y) < 8) return;
          moved = true;
          const r = { l: Math.min(x, v.clientX), t: Math.min(y, v.clientY), r: Math.max(x, v.clientX), b: Math.max(y, v.clientY) };
          b.hidden = false; b.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.r - r.l}px;height:${r.b - r.t}px`;
          for (const [id, c] of els) { if (c.classList.contains('off')) continue; const k = c.getBoundingClientRect(), on = before.has(id) || (k.left < r.r && k.right > r.l && k.top < r.b && k.bottom > r.t); c.classList.toggle('picked', on); if (on) S.pick.add(id); else S.pick.delete(id); }
        }, () => { b.hidden = true; chosen(); setTimeout(() => { moved = false; }); });
      }
      const c = get(el.dataset.id), pinned = el.matches('.mini'), sorts = !pinned && kept();
      let on = false, to = null, fo = null, by_ = null; // fo: a folder in the bar; by_: the card it goes before or behind
      listen((v) => {
        const dx = v.clientX - x, dy = v.clientY - y;
        if (!on) {
          if (Math.hypot(dx, dy) < 7) return;
          on = moved = true; el.classList.add('lift'); box.classList.add('lifting');
          if (S.pick.has(c.id) && S.pick.size > 1) el.dataset.n = S.pick.size;
          if (!pinned) shelf(terms().length ? [] : pool().filter((o) => o.pin).sort(byTime));
        }
        el.style.translate = `${dx}px ${dy}px`; el.style.rotate = `${Math.max(-5, Math.min(5, dx / 50))}deg`;
        const r = $('#shelf').getBoundingClientRect(), t = root.elementsFromPoint(v.clientX, v.clientY).map((n) => n.closest?.('[data-drop],#shelf')).find(Boolean);
        to = t || (v.clientY < r.bottom && v.clientX > r.left ? $('#shelf') : null);
        for (const n of $$('.over,.ahead,.behind')) n.classList.remove('over', 'ahead', 'behind');
        fo = D.over(v.clientX, v.clientY); if (fo) to = null;
        const n_ = sorts && !to && !fo && root.elementsFromPoint(v.clientX, v.clientY).map((n) => n.closest?.('#grid .card')).find((n) => n && n !== el), b_ = n_ && n_.getBoundingClientRect();
        by_ = n_ ? { id: n_.dataset.id, after: v.clientY > b_.top + b_.height / 2 } : null; if (n_) n_.classList.add(by_.after ? 'behind' : 'ahead');
        if (to && !(pinned && to.id === 'shelf')) to.classList.add('over');
        el.classList.toggle('small', !!to?.dataset.drop);
      }, (landed) => {
        if (!on) return;
        const f_ = fo, by = by_; D.over(-1, -1); for (const n of $$('.ahead,.behind')) n.classList.remove('ahead', 'behind');
        if (!landed) to = null;
        box.classList.remove('lifting'); el.classList.remove('lift', 'small'); delete el.dataset.n; el.style.translate = el.style.rotate = '';
        const cs = S.pick.has(c.id) ? [...S.pick].map(get).filter(Boolean) : [c];
        if (landed && f_) { S.pick.clear(); putIn(f_, cs, S.place.t === 'col' && f_ !== S.place.id ? S.place.id : ''); if (S.place.t !== 'col') say(`Put in ${col_(f_).t}`); } else if (landed && by) {
          const l = hits().map((o) => o.id), mine = cs.map((o) => o.id), rest = l.filter((i) => !mine.includes(i)); rest.splice(rest.indexOf(by.id) + (by.after ? 1 : 0), 0, ...l.filter((i) => mine.includes(i)));
          if (!mine.includes(by.id)) { col_(S.place.id).order = rest.map((i) => `n:${i}`); ask('folderSort', S.place.id, { refs: rest.map((i) => `n:${i}`) }); }
        } else if (to?.id === 'shelf') { if (!pinned) for (const o of cs) { o.pin = 1; change(o, 'pin'); } } else if (to?.dataset.drop) {
          const [t, id] = to.dataset.drop.split(':');
          S.pick.clear();
          if (t === 'room') { for (const o of cs) { o.r = id; change(o, 'r'); } say(`Moved to ${rooms().find((r) => r.id === id).name}`); }
          if (t === 'col') { putIn(id, cs); say(`Put in ${col_(id).t}`); }
          if (t === 'new') make(cs);
          if (t === 'gone') letGo(...cs);
        } else if (pinned && landed) { c.pin = 0; change(c, 'pin'); }
        draw(); setTimeout(() => { moved = false; });
      });
    });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('#grid .card,#col .card,.mini,.with button');
      if (!b || moved) return;
      const { id } = b.dataset, c = get(id);
      if (c && e.target.closest('.off_')) { S.pick.delete(id); letGo(c); return S.all ? draw() : column(true); }
      if (!c) { const g = GONE.find((x) => x.id === id); if (g) { takeBack(g); say('It is back'); } return; }
      if ((e.ctrlKey || e.metaKey) && b.closest('#grid')) { if (S.pick.has(id)) S.pick.delete(id); else S.pick.add(id); return draw(); }
      const k = e.target.closest('[data-tick]');
      if (k && c.items) { const i = c.items[k.dataset.tick]; i[1] = i[1] ? 0 : 1; change(c, 'items'); $('ul', b).outerHTML = L.items(c, 6); return; }
      if (web(c) && !b.closest('.with')) { D.close(); return ask('noteVisit', id); }
      openCard(c, b);
    });

    /* ---------- one card, opened ---------- */
    const op = $('#open');
    function openCard(c, from) {
      const first = !S.all && !box.classList.contains('one');
      S.open = c.id; ways(false); op.hidden = false; box.classList.add('one'); if (first) frame();
      const text = (t) => `<div class="read">${c.k === 'page' || c.k === 'recipe' ? `<h2 dir="auto">${esc(nameOf(c))}</h2>` : ''}${t.split(/\n\n+/).map((p) => `<p dir="auto">${esc(p)}</p>`).join('')}</div>`;
      const left = {
        note: () => `<textarea id="body" dir="auto" aria-label="Note">${esc(c.x || '')}</textarea>`, todo: () => '<ul></ul>', quote: () => `<div><p dir="auto">${esc(c.x)}</p>${c.by ? `<small>${esc(c.by)}</small>` : ''}</div>`, words: () => `<div class="read"><p dir="auto"><mark>${esc(c.x)}</mark></p></div>`,
        colour: () => `<div class="pal">${c.cols.map((h) => `<button data-hex="${h}" style="background:${h};color:${L.ink(h)}">${h}</button>`).join('')}</div>`,
      }[c.k] || (() => (c.x ? `${c.small && c.k !== 'page' ? L.art(c, true) : ''}${text(c.x)}` : c.small ? L.art(c, true) : `<div class="read"><h2 dir="auto">${esc(nameOf(c))}</h2><p>Only the address of this page was kept. Open it and save it again to keep its text too.</p></div>`));
      /* what goes with it: first what looks like it, then what shares its tags and colours */
      const score = (x) => x.tags.filter((t) => c.tags.includes(t)).length * 3 + names(x).filter((n) => names(c).includes(n) && !['white', 'grey', 'black'].includes(n)).length + (x.site && x.site === c.site ? 1 : 0);
      const near = (first = []) => [...new Set([...first.map(get).filter(Boolean), ...C.filter((x) => x !== c && score(x) > 1).sort((a, b) => score(b) - score(a))])].slice(0, 6).map((x) => `<button data-id="${x.id}" aria-label="${esc(nameOf(x))}">${x.small || x.cols ? `<span class="th">${thumb(x)}</span>` : `<span class="tx" style="${x.k === 'quote' ? `${bg(x)};color:#1c1613` : ''}"><i dir="auto">${esc(nameOf(x))}</i></span>`}</button>`).join('');
      const with_ = near();
      const where = [room_(c)?.name, ...COLS.filter((k) => inCol(c, k)).map((k) => k.t)].filter(Boolean).join(', '), cols = L.colsOf(c);
      op.innerHTML = `<div class="big" role="dialog" aria-modal="true" aria-label="${esc(nameOf(c))}" tabindex="-1"><button id="shut" aria-label="Close this card" title="Close">${ic('shut')}</button><div class="lft ${c.k}" style="${bg(c)}">${left()}</div><div class="rgt"><div>${['quote', 'words'].includes(c.k) ? `<h2 dir="auto">${esc(c.by || KIND[c.k][0])}</h2>` : `<input id="name" dir="auto" aria-label="Its name" placeholder="Give it a name" value="${esc(c.t || '')}">`}<p class="meta">${L.ago(c)}${c.site ? `, from ${esc(c.site)}` : ''}${c.min ? `, ${esc(c.min)}` : ''}${c.price ? `, ${esc(c.price)}` : ''}</p>${where ? `<p class="meta">In ${esc(where)}</p>` : ''}</div>
<div class="tags"></div>${cols.length && c.k !== 'colour' && c.k !== 'quote' ? `<div><h4>Colours, click to copy</h4><div class="dots">${cols.map((h) => `<button data-hex="${h}" aria-label="Copy ${h}" title="${h}" style="background:${h}"></button>`).join('')}</div></div>` : ''}
<textarea id="mine" dir="auto" aria-label="Your words" placeholder="Why did you keep this?">${esc(c.mine || '')}</textarea><div class="pair"${with_ ? '' : ' hidden'}><h4>Goes well with</h4><div class="with">${with_}</div></div><div class="ends">${web(c) ? `<button id="visit">${ic('web')}Open the page</button>` : ''}<button id="off">${ic('bin')}Remove</button></div></div></div>`;
      if (c.small) ask('noteNear', c.id).then((l) => { const w = l?.length && S.open === c.id && $('.with', op); if (w) { w.innerHTML = near(l); w.parentElement.hidden = false; } });
      const big = $('.big', op), touch = () => { op.touched = true; };
      op.tags = window.Notes.tags($('.tags', op), c, D, () => { L.forget(c); touch(); }, S.all && ((t) => { shut(); S.place = { t: 'all' }; S.f = [{ f: 'tag', v: t }]; q.value = ''; draw(); }));
      $('#shut').onclick = shut; $('#off').onclick = () => { shut(); letGo(c); if (S.all) draw(); else column(true); };
      if ($('#visit')) $('#visit').onclick = () => { D.close(); ask('noteVisit', c.id); };
      $('#mine').oninput = (e) => { c.mine = e.target.value; change(c, 'mine'); };
      if ($('#name')) $('#name').oninput = (e) => { c.t = e.target.value; change(c, 't'); touch(); };
      if ($('#body')) $('#body').oninput = (e) => { c.x = e.target.value; change(c, 'x'); touch(); };
      if (c.k === 'todo') list(c, touch);
      op.onclick = (e) => { const h = e.target.closest('[data-hex]'); if (h) { ask('copy', h.dataset.hex); return say(`${h.dataset.hex} copied`); } if (e.target === op) shut(); };
      if (from && first) rise(from.getBoundingClientRect());
      else if (from && !calm) { const a = from.getBoundingClientRect(), b = big.getBoundingClientRect(); big.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${Math.min(1, a.height / b.height)})`, transformOrigin: '0 0', opacity: 0.4 }, { transform: 'none', transformOrigin: '0 0', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.05,.3,1)' }); }
      ($('#body') || big).focus({ preventScroll: true });
    }
    function list(c, touch) {
      const u = $('.lft ul', op), half = $('#add')?.value || '', save = () => { change(c, 'items'); touch(); list(c, touch); };
      u.innerHTML = `${c.items.map((i, n) => `<li class="${i[1] ? 'done' : ''}"><button data-n="${n}" aria-pressed="${!!i[1]}"><span class="ck">${ic('tick')}</span><span dir="auto">${esc(i[0])}</span></button><button class="x" data-x="${n}" aria-label="Remove ${esc(i[0])}">${ic('shut')}</button></li>`).join('')}<li><input id="add" dir="auto" aria-label="Add a line" placeholder="Add a line"></li>`;
      $('#add').value = half;
      u.onclick = (e) => { const b = e.target.closest('[data-n]'), x = e.target.closest('[data-x]'); if (x) c.items.splice(+x.dataset.x, 1); else if (b) { const i = c.items[b.dataset.n]; i[1] = i[1] ? 0 : 1; } else return; save(); };
      $('#add').onkeydown = (e) => { const v = e.target.value.trim(); if (e.key !== 'Enter' || !v) return; c.items.push([v, 0]); e.target.value = ''; save(); $('#add').focus(); };
    }
    /** A line or a tag that was typed without Enter counts too when the card closes. */
    function whole() { for (const i of $$('#add,.tags .addt', op)) if (i.value.trim()) i.onkeydown({ key: 'Enter', target: i }); }
    function shut() {
      whole();
      const c = get(S.open);
      S.open = null; op.hidden = true; op.innerHTML = ''; box.classList.remove('one');
      if (op.touched && c) redo(c);
      op.touched = false;
      if (S.all) { draw(); host.focus({ preventScroll: true }); } else column(true);
    }

    /* ---------- letting go ---------- */
    function letGo(...cs) {
      C = C.filter((c) => !cs.includes(c)); for (const c of cs) c.gone = Date.now(); GONE.unshift(...cs);
      ask('noteGo', cs.map((c) => c.id));
      say(cs.length > 1 ? `${cs.length} cards removed` : 'Removed', 'Undo', () => takeBack(...cs));
    }
    /** Puts a tag back on the cards, the collections and the search it was taken off, each at its old place. What changed meanwhile stays. */
    function wayBack(tag) {
      const mine = (f) => f.f === 'tag' && f.v === tag, put = (l, i, v, is) => { if (!l.some(is)) l.splice(Math.min(i, l.length), 0, v); };
      const cs = C.filter((c) => c.tags.includes(tag)).map((c) => [c, c.tags.indexOf(tag)]), ks = COLS.filter((k) => k.F.some(mine)).map((k) => [k, k.F.findIndex(mine), k.F.find(mine)]), i = S.f.findIndex(mine), f = S.f[i];
      return () => {
        for (const [c, at] of cs) if (C.includes(c)) { put(c.tags, at, tag, (v) => v === tag); change(c, 'tags'); }
        for (const [k, at, x] of ks) if (COLS.includes(k)) put(k.F, at, x, mine);
        saveCols(); if (f) put(S.f, i, f, mine);
        if (S.all && !past) draw();
      };
    }
    function takeBack(...cs) { GONE = GONE.filter((c) => !cs.includes(c)); for (const c of cs) { delete c.gone; C.push(c); } ask('noteBack', cs.map((c) => c.id)); if (S.all && !past) draw(); else if (!S.all) column(true); }

    /* ---------- looking back at what was kept a while ago ---------- */
    const bk = $('#back');
    let past = null;
    $('#look').onclick = () => {
      const old = C.filter((c) => L.days(c) > 14).sort(() => Math.random() - 0.5).slice(0, 8);
      let n = 0;
      ways(false); bk.hidden = false;
      bk.innerHTML = '<h2 aria-live="polite"></h2><div id="pile"></div><div class="duo"><button data-way="-1">Remove</button><button data-way="1">Keep</button></div>';
      const pile = $('#pile');
      for (const c of [...old].reverse()) { const p = paper(c); p.tabIndex = -1; pile.append(p); }
      const title = () => { const c = old[n]; $('h2', bk).textContent = c ? `You kept this ${L.ago(c).toLowerCase()}` : 'That was all for today'; if (!c) $('.duo', bk).innerHTML = '<button data-way="0">Back to everything</button>'; };
      const end = () => { bk.hidden = true; bk.innerHTML = ''; past = null; draw(); };
      const step = (d) => { if (!d || n >= old.length) return end(); const c = old[n++], p = pile.lastElementChild; p.style.transform = `translate(${d * 120}vw,-40px) rotate(${d * 24}deg)`; p.style.opacity = 0; p.style.pointerEvents = 'none'; setTimeout(() => p.remove(), calm ? 0 : 260); if (d < 0) letGo(c); title(); };
      past = { step, end };
      $('.duo', bk).onclick = (e) => { const b = e.target.closest('[data-way]'); if (b) step(+b.dataset.way); };
      pile.onpointerdown = (e) => {
        const p = pile.lastElementChild, x = e.clientX;
        let dx = 0;
        if (e.button || !p?.contains(e.target)) return;
        p.style.transition = 'none'; p.setPointerCapture(e.pointerId);
        p.onpointermove = (v) => { dx = v.clientX - x; p.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; };
        p.onlostpointercapture = () => { p.onpointermove = p.onlostpointercapture = null; p.style.transition = ''; void p.offsetWidth; if (Math.abs(dx) > 90) step(Math.sign(dx)); else p.style.transform = ''; };
      };
      title();
    };

    /* ---------- right-click: only what has no other way ---------- */
    function rename(x, y, v, f) {
      const r = $('#ren');
      r.innerHTML = '<input dir="auto" aria-label="New name" maxlength="28">'; r.hidden = false;
      r.style.left = `${Math.min(x, box.clientWidth - r.offsetWidth - 10)}px`; r.style.top = `${Math.min(y, box.clientHeight - r.offsetHeight - 10)}px`;
      const i = r.firstChild;
      i.value = v; i.focus(); i.select();
      i.onkeydown = (e) => { const t = i.value.trim(); if (e.key === 'Escape') { e.stopPropagation(); r.hidden = true; } if (e.key === 'Enter' && t) { r.hidden = true; f(t); draw(); } };
    }
    function copy(c) {
      if (c.small && !['page', 'recipe', 'book', 'video', 'thing'].includes(c.k)) return ask('noteCopy', c.id).then((ok) => say(ok ? 'Copied, ready to paste' : 'That could not be copied'));
      ask('copy', ['page', 'recipe', 'book', 'video', 'thing'].includes(c.k) ? c.url : [c.t, c.x, ...(c.cols || []), ...(c.items || []).map((i) => i[0])].filter(Boolean).join('\n')); say('Copied');
    }
    root.addEventListener('contextmenu', (e) => {
      const t = e.target, el = t.closest('#grid .card,#col .card,.mini'), tag = pulled === 'tag' && t.closest('#drop [data-v]')?.dataset.v, kl = t.closest('[data-go^="col:"]'), [x, y] = [e.clientX, e.clientY];
      if (t.closest('input,textarea')) return;
      e.preventDefault(); e.stopPropagation();
      if (tag) {
        const all = (n) => { for (const c of C) if (c.tags.includes(tag)) { c.tags = [...new Set(c.tags.flatMap((v) => (v !== tag ? [v] : n ? [n] : [])))]; change(c, 'tags'); } for (const k of COLS) k.F = k.F.flatMap((f) => (f.f !== 'tag' || f.v !== tag ? [f] : n ? [{ ...f, v: n }] : [])); saveCols(); S.f = S.f.filter((f) => f.f !== 'tag' || f.v !== tag); };
        return D.menu([{ who: `<span dir="auto">#${esc(tag)}</span>` }, ['pen', 'Rename', () => rename(x, y, tag, (n) => { if (tagOf(n)) all(tagOf(n)); })], ['shut', 'Remove from all cards', () => { const back = wayBack(tag), n = C.filter((c) => c.tags.includes(tag)).length; all(); draw(); say(`\u2068#${tag}\u2069 removed from ${n} card${n === 1 ? '' : 's'}`, 'Undo', back); }]], x, y);
      }
      if (kl) return D.folderMenu(kl.dataset.go.slice(4), x, y);
      if (t.closest('#kin [data-ks]')) return D.siteMenu(t.closest('[data-ks]').dataset.ks, S.place.id, x, y);
      const c = el && get(el.dataset.id), k = S.all && S.place.t === 'col' && col_(S.place.id);
      if (!c) return;
      D.menu([{ who: `<span dir="auto">${esc(nameOf(c))}</span>` }, { fold: { cards: [c.id] }, has: (f) => col_(f.id) && inCol(c, col_(f.id)), out: { cards: [c.id] } }, '-', web(c) && ['tag', 'Details and tags', () => openCard(c, el)], ['copy', 'Copy', () => copy(c)], '-', k && ['shut', `Remove from ${k.t}`, () => ask('folderOut', k.id, { cards: [c.id] })]], x, y);
    });

    /* ---------- keys, and pictures that are pasted or dropped ---------- */
    const press = (e) => {
      const t = e.composedPath()[0], typing = t.matches?.('input,textarea'), plain = !e.ctrlKey && !e.metaKey && !e.altKey;
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        if (drop_ && moved) return drop_();
        if (past) past.end(); else if (S.open) shut(); else if (pulled) pull(''); else if (!wy.hidden) ways(false); else if (S.pick.size) { S.pick.clear(); draw(); } else if (S.all && terms().length) { S.f = []; q.value = ''; draw(); } else D.close(true);
        return;
      }
      if (S.all && !S.open && !past && e.code === 'KeyF' && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); e.stopPropagation(); q.focus(); return q.select(); }
      if (e.repeat && !typing && e.code === 'KeyV' && (e.ctrlKey || e.metaKey)) return e.preventDefault(); // held down it is one paste, not twenty
      if (!plain) return;
      e.stopPropagation(); // the bar has a tool on every number
      if (past) { if (e.key === 'ArrowLeft') past.step(-1); if (e.key === 'ArrowRight') past.step(1); return; }
      if (typing) return;
      if (S.open) { const h = S.all ? hits() : C.filter((c) => c.site === host_()).sort(byTime), i = h.findIndex((c) => c.id === S.open), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], c = d && i >= 0 && h[(i + d + h.length) % h.length]; if (c && c.id !== S.open) { shut(); openCard(c); } return; }
      const on = root.activeElement?.closest('.card');
      if (e.key === 'Delete' && on && !S.pick.size && get(on.dataset.id)) { letGo(get(on.dataset.id)); return S.all ? draw() : column(true); }
      if (S.all && e.key === 'Delete' && S.pick.size) { const a = [...S.pick].map(get).filter(Boolean); S.pick.clear(); letGo(...a); return draw(); }
      if (S.all && e.key.length === 1 && e.key !== ' ') q.focus();
    };
    const stray = (e) => { if (document.activeElement === document.body) press(e); }; // what had the keyboard was drawn anew
    host.addEventListener('keydown', press); addEventListener('keydown', stray, true);
    async function files(l) {
      const c = [], other = l.filter((f) => !/^image\//.test(f.type)).map((f) => ({ path: D.pathOf(f) })).filter((f) => f.path), into = S.all && S.place.t === 'col' && S.place.id;
      const put = into && other.length ? await ask('folderPut', into, other.reverse(), true) : false; // other files stay where they are, and stand in the folder
      if (S.all && S.place.t === 'gone') go({ t: 'all' });
      const at = S.place;
      for (const f of l) if (/^image\//.test(f.type)) {
        const where = D.pathOf(f), src = where || await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => done(''); r.readAsDataURL(f); });
        const n = src && await ask('noteFile', src, f.name); if (n) { c.push(await here(took(n), at)); if (S.all) ask('noteLook', n.id).then((m) => m && seen([m])); }
      }
      if (!c.length && !put) return say(!other.length ? 'That picture could not be opened' : into ? 'That file could not be put here' : 'Files are kept in folders. Open one first');
      if (S.all) shows(c, c.length + (put ? other.length : 0)); else D.kept(c[0]);
      if (other.length && !put) say(`${c.length > 1 ? `${c.length} pictures are` : 'The picture is'} saved. ${into ? `The other ${other.length > 1 ? 'files' : 'file'} could not be put here` : 'Other files are kept in folders: open one first'}`);
      D.bump();
    }
    /** New cards in the large window: at the top, whatever was searched for before. */
    function shows(c, n = 1) { S.f = []; q.value = ''; draw(); page_.scrollTo({ top: 0 }); c.forEach(fresh); say(n > 1 ? `${n} saved in ${named()}` : c[0]?.again ? `Already in ${named()}, now at the front` : `Saved in ${named()}`); }
    /** Text becomes what it would be when it is written on the sheet: a note, a list, a page, colours. */
    async function words(t, more) {
      const g = guess(t);
      if (!g) return;
      Object.assign(g, more);
      if (S.place.t === 'gone') go({ t: 'all' });
      const c = await keep(g);
      shows([c]); D.bump();
      if (c.k !== 'colour') ask('noteLook', c.id).then((n) => n && seen([n]));
    }
    /* A copied picture often brings its address as text, and copied cells of a table a picture of themselves: of those the text counts. */
    function pasted(e) {
      const l = [...e.clipboardData.files], t = e.clipboardData.getData('text/plain').trim(), typing = e.composedPath()[0].matches?.('input,textarea');
      if (typing ? t : S.open || past) return;
      if (S.all && D.trying()) { e.preventDefault(); return void words('The boat to the island leaves at noon', { url: 'http://practice.localhost:1/' }); }
      if (l.length && (!t || /^[a-z]+:\S+$/i.test(t) || l.some((f) => D.pathOf(f)))) { e.preventDefault(); files(l); } else if (t && S.all) { e.preventDefault(); words(t); }
    }
    const paste = (e) => { if (e.composedPath().includes(host) || document.activeElement === document.body) pasted(e); }; // after a click on a room nothing has the keyboard: its line was drawn anew
    addEventListener('paste', paste);
    host.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
    host.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); files([...e.dataTransfer.files]); } else if (!e.composedPath()[0].matches?.('input,textarea')) e.preventDefault(); });

    /** The browser has looked at pictures meanwhile: their tags, and the words in them. */
    function seen(l) {
      let any = false;
      const anew = new Set();
      for (const n of l) { const c = C.find((o) => o.id === n.id); if (!c) continue; any = true; Object.assign(c, n); c.had = [...c.tags]; L.forget(c); late.add(c.id); anew.add(c.id); if (S.open === c.id) op.tags?.(); }
      if (!any) return;
      if (deck) { $$('.card', deck).forEach((e, i) => { const c = anew.has(e.dataset.id) && get(e.dataset.id); if (!c) return; const n = paper(c); n.append(strip(c, !i)); e.replaceWith(n); }); stack(true); }
      L.unlearn(); clearTimeout(seen.t); seen.t = setTimeout(() => { if (S.all && !box.classList.contains('lifting')) draw(); }, 60);
    }

    const at_ = D.at; D.at = null;
    if (at_) { COLS = await ask('folderCols'); everything(); if (col_(at_.folder)) go({ t: 'col', id: at_.folder }); if (get(at_.card)) openCard(get(at_.card)); } else column(true);
    return {
      get all() { return S.all; }, seen,
      /** For “Try it”: where a folder is in the list on the left, and whether one stands in it. */
      stands(name) { const k = COLS.find((c) => c.t === name), r = k && $(`[data-go="col:${k.id}"]`)?.getBoundingClientRect(); return { inIt: !!k && S.place.t === 'col' && S.place.id === k.id, practice: r?.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null }; },
      /** The bar was drawn anew: it may have moved, or the page is another one. */
      news() { sync(); if (S.all || S.open) return frame(); const p = D.page(), k = `${p?.id} ${p?.url}`; if (this.at !== undefined && this.at !== k && !S.open && !root.activeElement?.value) column(true); else if (!$('.deck.fan') && !$('#cq')?.value) seat(); this.at = k; },
      span: () => { const r = (S.all ? win : col).getBoundingClientRect(), p = S.all ? 0 : 30; return [r.left + p, r.top, r.right - p, r.bottom]; }, // where it stands; the column has 30 px of nothing at its sides
      off() { if (!draft.trim()) D.into = ''; drop_?.(); whole(); removeEventListener('keydown', stray, true); removeEventListener('paste', paste); sized.disconnect(); clearTimeout(say.t); clearTimeout(seen.t); host.remove(); ask('notesShut'); },
    };
  },
};
