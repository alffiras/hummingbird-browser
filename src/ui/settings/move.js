'use strict';
/* Moving in from another browser. It borrows the settings window (`st`): the browsers lie on its ring, what can come along is on its
   sheet, and the bird carries it over. Someone new is met with this once; later it opens from Settings, This PC. */
window.MoveIn = class {
  constructor(st, found, first) {
    Object.assign(this, { st, found, first, D: st.D, seen: null, did: null, after: null });
    st.guest = this;
    this.hello = first ? '<b>Welcome to Hummingbird</b><small>Pick the browser you used until now</small>' : '<b>Moving in</b><small>Pick the browser you are coming from</small>';
    const { esc, count } = MoveIn, face = (b) => (b.icon ? `<i class="from"><img class="${b.icon.kind}" src="${b.icon.png}" alt="" draggable="false"></i>` : `<i class="from lt" style="color:#3a2426">${esc(b.name[0])}</i>`);
    const tabs = found.map((b) => [b.id, b.who || b.name, `${b.marks ? `${count(b.marks, 'bookmark')} and your history` : 'Bookmarks and history'} from ${b.name}`, face(b)]);
    if (first) { tabs.push(['fresh', 'Start fresh', 'Nothing comes along', '<i class="from"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20v-8.500M12 13c0-4 2.500-6.500 7.500-6.500 0 4.500-2.500 7-7.500 6.500zM12 15.500C12 12 9.800 9.800 5 9.800c0 4 2.300 6.200 7 5.700z"/></svg></i>']); this.D.ask('moveMet'); }
    st.seats(tabs, 'Browsers');
    const nav = st.box.querySelector('nav');
    nav.querySelectorAll('button').forEach((b, i) => b.style.setProperty('--i', i + (first ? 6 : 0))); nav.classList.add('come');
  }
  static esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  static count(n, w) { return `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`; }
  get from() { return this.found.find((b) => b.id === this.st.tab); }

  /** Whether a click on the ring is not for the sheet. */
  passes(k) {
    if (this.busy) return true;
    if (k !== 'fresh') return false;
    this.st.close();
    return true;
  }

  async look(k) {
    const { st, D } = this, { leaf } = st, b = this.found.find((x) => x.id === k);
    if (this.did?.k === k) return;
    st.bird.excited = true;
    const slow = setTimeout(() => { if (st.tab === k) { leaf.innerHTML = `<p class="mv-wait" role="status">Looking through ${MoveIn.esc(b.name)}</p>`; leaf.classList.add('in'); } }, 350);
    const s = await D.ask('moveLook', k).catch(() => null) || { folders: [], pages: 0, held: true };
    clearTimeout(slow); st.bird.excited = false;
    if (st.tab !== k) return;
    this.seen = { ...s, past: s.pages > 0 };
  }

  leaf() { return this.did?.k === this.st.tab ? this.moved() : this.choose(); }

  /* ---------- what comes along ---------- */
  choose() {
    const { seen: s, D } = this, { esc, count } = MoveIn, { name } = this.from, clock = '<span class="rm past"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/></svg></span>';
    const history = s.held ? `<button class="mv-fold" data-again="1" aria-pressed="false">${clock}<u>History</u><em>try again</em></button>`
      : s.never ? `<button class="mv-fold" disabled aria-pressed="false">${clock}<u>History</u><em>you chose to keep none</em></button>` : s.pages ? `<button class="mv-fold" data-past="1" aria-pressed="${s.past}">${clock}<u>History</u><em>${count(s.pages, 'page')}</em></button>` : '';
    if (!s.folders.length && !history) return `<div class="mv-h"><b>Nothing to bring from ${esc(name)}</b><small>It has no bookmarks and no history that you don’t have here</small></div>`;
    return `<div class="mv-h"><b>What comes along from ${esc(name)}?</b><small>${s.folders.length ? 'Each bookmark folder you pick becomes a room' : 'There are no bookmarks in it'}</small></div>
      <div class="mv-folds" role="group" aria-label="What comes along">${history}${s.folders.map((f) => `<button class="mv-fold" data-fold="${f.i}" aria-pressed="${f.on}">${D.chip(f)}<u>${esc(f.name)}</u><em>${f.n}</em></button>`).join('')}</div>
      <div class="mv-go"><button class="hot" data-go="1" ${this.will() ? '' : 'disabled'}>${this.will() || 'Pick what comes along'}</button></div>
      <p class="tip">${s.held ? `${esc(name)} is using its files right now. Close it, then try again.` : `Sign-ins and passwords can’t come along, so sign in once to each site.<br>${esc(name)} keeps everything it has.`}</p>`;
  }
  will() {
    const { count } = MoveIn, n = this.seen.folders.filter((f) => f.on).length;
    return n && this.seen.past ? `Bring ${count(n, 'room')} and my history` : n ? `Bring ${count(n, 'room')}` : this.seen.past ? 'Bring my history' : '';
  }

  /* ---------- how it went ---------- */
  moved() {
    const { did } = this, { esc, count } = MoveIn, { rooms, sites, pages } = did, all = [sites && `${count(sites, 'site')} in ${count(rooms.filter((r) => r.n).length, 'room')}`, pages && `${count(pages, 'page')} for search to find`].filter(Boolean).join(', and ');
    return `<div class="mv-h" role="status"><b>${this.busy ? 'Moving in' : all ? 'You have moved in' : 'You already have it all'}</b><small>${all || `Everything you picked from ${esc(this.from.name)} was here before`}</small></div>
      <div class="mv-rooms ${rooms.length > 10 ? 'many' : ''}">${rooms.map((r) => `<button class="mv-room ${this.busy ? 'not' : ''}" data-room="${esc(r.id)}">${this.D.chip(r)}<u>${esc(r.name)}</u><em>${r.n ? count(r.n, 'site') : 'Nothing new'}</em></button>`).join('')}</div>
      <div class="mv-go"><button class="hot" data-done="1">Done</button>${all ? '<button class="do" data-undo="1">Undo</button>' : ''}</div>
      <p class="tip mv-end">Sign in once to each site as you go.${rooms.length ? ' Click a room to step in.' : ''}</p>`;
  }

  async go() {
    const { st, seen, D } = this, k = st.tab;
    this.busy = true; this.quick = false;
    const r = await D.ask('moveTake', k, seen.folders.filter((f) => f.on).map((f) => f.i), seen.past).catch(() => null);
    if (!r) { this.busy = false; return this.look(k).then(() => st.draw()); }
    this.did = { k, ...r };
    st.box.querySelector('[data-tab=fresh]')?.classList.add('over');
    st.draw(); st.leaf.classList.add('busy');
    await this.carry();
    this.busy = false;
    if (!st.on || st.leaving) return;
    st.leaf.classList.remove('busy');
    st.leaf.querySelector('.mv-h b').textContent = r.sites || r.pages ? 'You have moved in' : 'You already have it all';
    st.bird.loop(377 * st.k, 345 * st.k, st.ox, st.oy);
  }

  /** Escape, or a click on its nest, while the bird is carrying: the rest is there at once. */
  hurry() { this.quick = true; }

  /** The bird takes the rooms from the old browser's place on the ring to the sheet, one after another. */
  async carry() {
    const { st } = this, { bird, box, leaf } = st, spots = [...leaf.querySelectorAll('.mv-room')], at = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, gone = () => !st.on || st.leaving, wait = (ms) => new Promise((f) => setTimeout(f, ms));
    const nav = box.querySelector(`[data-tab=${st.tab}]`), load = Object.assign(document.createElement('div'), { className: 'mv-load' }), size = 84 * st.k;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { for (const s of spots) s.classList.remove('not'); return; }
    const hang = () => { if (gone()) return load.remove(); const [bx, by] = bird.beak(bird.size); load.style.transform = `translate(${bird.x + bx}px,${bird.y + by}px) scale(${st.k})`; if (load.isConnected) requestAnimationFrame(hang); };
    await bird.sip(...at(nav), size);
    nav.classList.add('sip'); setTimeout(() => nav.classList.remove('sip'), 500);
    for (const [i, s] of spots.entries()) {
      if (gone()) return;
      if (i < 5 && !this.quick) {
        load.innerHTML = s.querySelector('.rm').outerHTML; if (!load.isConnected) { box.append(load); hang(); }
        s.scrollIntoView({ block: 'nearest' });
        const r = s.querySelector('.rm').parentNode.getBoundingClientRect();
        await bird.sip(r.left + r.width / 2, r.top + 30 * st.k, size);
      } else { load.remove(); if (!this.quick) await wait(90); }
      s.classList.remove('not');
    }
    load.remove();
    if (gone()) return;
    if (!spots.length) await wait(250);
    bird.busy++; bird.aim = 0; st.perch();
    await wait(260);
  }

  async press(b) {
    const { st, seen, D } = this, d = b.dataset, tell = () => { const g = st.leaf.querySelector('[data-go]'), w = this.will(); g.disabled = !w; g.textContent = w || 'Pick what comes along'; };
    if (this.busy) return;
    if (d.fold) { const f = seen.folders[+d.fold]; f.on = !f.on; b.setAttribute('aria-pressed', f.on); return tell(); }
    if (d.past) { seen.past = !seen.past; b.setAttribute('aria-pressed', seen.past); return tell(); }
    if (d.again) { await this.look(st.tab); return st.draw(); }
    if (d.go) return this.go();
    if (d.undo) { await D.ask('moveUndo'); this.did = null; st.box.querySelector('[data-tab=fresh]')?.classList.remove('over'); await this.look(st.tab); this.seen.folders.forEach((f, i) => { f.on = seen.folders[i]?.on ?? f.on; }); this.seen.past &&= seen.past; return st.draw(); } // with the same choices as before
    if (d.room) this.after = () => D.enter(d.room);
    if (d.room || d.done) st.close();
  }

  /** The window has closed. */
  left() { this.D.ask('moveRest'); if (this.after) this.after(); else if (this.first) this.D.settle(!!this.did); }
};
