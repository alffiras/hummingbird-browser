'use strict';
/* The settings window. It opens from the circle in the bar and is taken apart again when it closes.
   `D` is the way to the rest of the bar: D.S what is set now, D.set changes one thing, D.ask reaches the main process. */
window.Settings = (() => {
  const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const G = {
    look: '<path d="M12 3.800c4.800 0 8.400 3.200 8.400 7.300 0 2.700-2 4.300-4.500 4.300h-1.500c-1.500 0-2 1.500-1.200 2.500.7 1 .1 2.300-1.200 2.300-4.700 0-8.400-3.600-8.400-8.200s3.700-8.200 8.400-8.200z"/><circle cx="8" cy="11" r=".6"/><circle cx="11" cy="7.800" r=".6"/><circle cx="15.300" cy="8.600" r=".6"/>',
    search: '<circle cx="10.800" cy="10.800" r="6.300"/><path d="m15.600 15.600 4.600 4.600"/>',
    privacy: '<path d="M12 3.500 19 6v5.500c0 4.300-2.900 7.400-7 9-4.100-1.600-7-4.700-7-9V6z"/><path d="m9 11.800 2.200 2.200 4-4.200"/>',
    memory: '<path d="M4 15.500a8 8 0 1 1 16 0"/><path d="m12 15.500 3.600-4.800"/><path d="M4 19.500h16"/>',
    files: '<path d="M3.800 7.500a2 2 0 0 1 2-2h3.700l2 2.300h6.700a2 2 0 0 1 2 2v6.700a2 2 0 0 1-2 2H5.800a2 2 0 0 1-2-2z"/><path d="M12 10.500v4.500M9.900 13 12 15.100 14.100 13"/>',
    keys: '<rect x="3" y="6.500" width="18" height="11" rx="3"/><path d="M7 10.500h.010M10.300 10.500h.010M13.700 10.500h.010M17 10.500h.010M8.500 14h7"/>',
    pc: '<rect x="3.500" y="4.500" width="17" height="11.500" rx="2.200"/><path d="M12 16v3.500M8.500 19.500h7"/>',
    x: '<path d="M7 7l10 10M17 7 7 17"/>', plus: '<path d="M12 6v12M6 12h12"/>',
  };
  const g = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${G[n]}</svg>`;
  const TABS = [['look', 'Look', 'Colour, size, night'], ['search', 'Search', 'Where it looks, and short words'], ['privacy', 'Privacy', 'What is stopped, kept and forgotten'], ['memory', 'Memory', 'What each page uses'], ['files', 'Downloads', 'Where files land'], ['keys', 'Keys', 'Your own shortcuts'], ['pc', 'This PC', 'Windows, updates, your setup']];
  const { FIND, PICK, ON } = Rows; // src/ui/rows.js: search finds them as well
  const HOW = 'Click a page to put it to sleep. Hold it to keep it awake always.', MOST = 40; // circles at once
  const NAMES = { google: 'Google', duck: 'DuckDuckGo', brave: 'Brave' };
  const KEYS = { seek: 'Search, in any app', find: 'Find on page', close: 'Close the page', reopen: 'Open the closed page again', clip: 'Clip a part of the page', bigger: 'Larger text', smaller: 'Smaller text' };
  const SLIDE = { size: { a: 44, z: 84, step: 2, w: (v) => v }, text: { a: 80, z: 150, step: 5, w: () => 46 } };
  const caps = (s) => s.split(' ').map((k) => `<i>${esc({ Left: '←', Right: '→', Up: '↑', Down: '↓', Plus: '+', Minus: '−' }[k] || k)}</i>`).join('');
  const line = (label, control, note = '', id = '') => `<div class="ln" data-row="${label}"><span>${label}${note || id ? `<small${id ? ` id="${id}"` : ''}>${note}</small>` : ''}</span>${control}</div>`;
  const petal = (t) => { const { o, m, d } = TINTS[t]; return `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="${m}" stroke="${mix(m, '#ffffff', 0.6)}" stroke-width="1.300" stroke-dasharray="3 2.600" stroke-linecap="round">${[0, 72, 144, 216, 288].map((a) => `<path stroke="none" d="M32 32C20 25 20 5 32 3c12 2 12 22 0 29z" transform="rotate(${a} 32 32)"/><path fill="none" d="M32 26C24.500 21 25 9.500 32 7.500c7 2 7.500 13.500 0 18.500" transform="rotate(${a} 32 32)"/>`).join('')}</g><circle stroke="none" cx="32" cy="32" r="7.500" fill="${d}"/><circle stroke="none" cx="32" cy="31" r="4.200" fill="${o}"/></svg>`; };

  /* Circles that lie together without touching, in a box w by h. `size` is how big each wants to be, `was` keeps each near its last place. */
  const BOX = [560, 140], LESS = 76; // lower when the times are below them
  const sizeOf = (p) => (p.nap || p.mb === null ? 34 : Math.min(BOX[1] / 2 - 2, 25 + Math.sqrt(p.mb) * 2.5));
  function pack(list, size, was) {
    const [w, h] = BOX;
    for (let k = 1; k > 0.1; k *= 0.93) {
      const c = list.map((p, i) => ({ id: p.id, r: k * size.get(p.id), ...(was.get(p.id) || { x: w / 2 + (i % 2 ? 1 : -1) * (i + 1) * 26, y: h / 2 + ((i * 37) % 60) - 30 }) }));
      for (let n = 0; n < 260; n++) {
        const pull = n < 200 ? 0.03 : 0;
        for (const a of c) { a.x += (w / 2 - a.x) * pull; a.y += (h / 2 - a.y) * pull * 1.6; }
        for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
          const a = c[i], b = c[j], dx = b.x - a.x || 0.1, dy = b.y - a.y || 0.1, d = Math.hypot(dx, dy), over = a.r + b.r + 6 - d;
          if (over > 0) { const q = over / d / 2; a.x -= dx * q; a.y -= dy * q; b.x += dx * q; b.y += dy * q; }
        }
        for (const a of c) { a.x = Bird.clamp(a.x, a.r, w - a.r); a.y = Bird.clamp(a.y, a.r, h - a.r); }
      }
      if (c.every((a, i) => c.every((b, j) => j <= i || Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 1))) return c;
    }
    return null;
  }

  class Settings {
    constructor(D) {
      this.D = D; this.about = D.about; this.end = new AbortController();
      const box = this.box = Object.assign(document.createElement('div'), { id: 'st' });
      box.innerHTML = `<div class="veil"></div><div class="bloom" role="dialog" aria-label="Settings" tabindex="-1"><canvas class="cloth"></canvas><nav aria-label="Subjects">${TABS.map(([k, l]) => `<button data-tab="${k}">${g(k)}<span>${l}</span></button>`).join('')}</nav><button class="nest" aria-label="Back to the middle"></button><div class="hello" role="status"></div><section class="leaf"></section></div>`;
      document.body.append(box);
      this.bloom = $('.bloom', box); this.cv = $('.cloth', box); this.leaf = $('.leaf', box); this.nest = $('.nest', box); this.hello = $('.hello', box);
      this.bird = new Bird.Live(box); this.bird.tint = D.S.tint;
      this.v = { tint: D.S.tint, was: D.S.tint, wash: 1, from: [Cloth.CX, Cloth.CY], open: 0, side: -Math.PI / 2, lift: 0, paper: '#fff8ee' };
      this.tab = ''; this.on = false; this.scale = 0.2; this.turnTo = -Math.PI / 2; this.want = 0; this.pointer = null; this.at = new Map(); this.sizes = new Map(); this.spots = [];
      this.adding = false; this.hearing = ''; this.clash = ''; this.query = ''; this.mem = null; this.news_ = null; this.over = 0; this.told = '';
      $$('nav button', box).forEach((b, i) => { const s = Cloth.seat(i, TABS.length); b.style.left = `${s.x}px`; b.style.top = `${s.y}px`; b.q = s.q; });
      this.stirred = performance.now(); this.wire(); this.heal();
    }
    get S() { return this.D.S; }
    /* ---------- where it is and how it opens ---------- */
    place() {
      this.k = Math.min(1, (innerHeight - 16) / (Cloth.H - 84), (innerWidth - 16) / (Cloth.W - 84)); this.ox = innerWidth / 2; this.oy = innerHeight / 2;
      Object.assign(this.bloom.style, { left: `${this.ox - Cloth.W / 2}px`, top: `${this.oy - Cloth.H / 2}px` });
      this.v.d = Math.min(2, Math.max(1, devicePixelRatio));
      if (this.cv.width !== Cloth.W * this.v.d) { this.cv.width = Cloth.W * this.v.d; this.cv.height = Cloth.H * this.v.d; }
      this.bird.fit();
    }
    perch() {
      this.bird.go(this.ox, this.oy + (this.tab ? -256 : -14) * this.k, (this.tab ? 122 : 366) * this.k);
      Object.assign(this.nest.style, this.tab ? { width: '120px', height: '104px', top: `${Cloth.CY - 306}px` } : { width: '340px', height: '320px', top: `${Cloth.CY - 174}px` });
    }
    async open(at) {
      await Bird.ready(this.S.tint);
      if (this.on) return;
      if (at) return this.stand(at);
      this.on = true; this.place(); this.dress(); this.box.classList.add('on'); this.scale = 0.06;
      this.bird.jump(...this.D.home()); this.home(true); this.bloom.focus({ preventScroll: true });
      this.last = this.born = performance.now(); requestAnimationFrame((t) => this.frame(t)); this.D.opened();
    }
    /** Where they stand, when nobody has touched them for a moment and nothing in them is on its way. Otherwise nothing. */
    rests() {
      if (!this.on || this.leaving || this.adding || this.hearing || this.query || this.want !== this.v.open || this.scale < 0.998 || Math.hypot(this.bird.vx, this.bird.vy, this.bird.vs) > 6 || performance.now() - this.stirred < 2500) return null;
      const { x, y, size, face, look, turn, t, blinkAt, shut } = this.bird;
      return { tab: this.tab, lined: !!this.lined, at: [...this.at], sizes: [...this.sizes], spots: this.spots, pointer: this.pointer, bird: { x, y, size, face, look, turn, t, blinkAt, shut } };
    }
    /** Open at once, as they stood in the bar's process before this one. Only the Memory page is ever open then. */
    async stand({ tab, lined, at, sizes, spots, pointer, bird }) {
      const { v } = this;
      this.on = true; this.place(); this.dress(); this.box.classList.add('on'); this.scale = 1;
      Object.assign(this, { tab, lined, at: new Map(at), sizes: new Map(sizes), spots, pointer, want: 1 });
      this.mark(); this.turnTo = v.side = $(`[data-tab=${tab}]`, this.box).q; v.open = v.lift = 1;
      this.bloom.classList.add('deep'); this.perch(); Object.assign(this.bird, bird);
      this.bloom.focus({ preventScroll: true }); this.last = this.born = performance.now(); requestAnimationFrame((t) => this.frame(t)); this.D.opened();
      await this.weigh(true); this.draw(); this.leaf.classList.add('in');
      this.beat = setInterval(() => this.weigh(), 2000);
    }
    /** What is painted goes with the graphics process, and the engine only gives the empty sheets back, later. So new ones are taken at once. */
    fresh() {
      if (!this.on) return;
      for (const o of [this, this.bird]) { const n = o.cv.cloneNode(); o.cv.replaceWith(n); o.cv = n; }
      this.heal(); Cloth.rest(); this.drawn = '';
    }
    heal() { for (const o of [this, this.bird]) o.cv.addEventListener('contextrestored', () => this.fresh(), { once: true }); }
    close() {
      if (!this.on || this.leaving) return;
      this.leaving = performance.now(); this.box.classList.remove('on'); this.hearing = ''; clearInterval(this.beat); this.D.leaving?.();
      this.bird.sleepy = false; this.bird.busy++; this.bird.aim = 0; this.want = 0; this.bird.go(...this.D.home(), 1.7);
    }
    gone() { this.on = false; this.end.abort(); clearTimeout(this.soon); clearInterval(this.beat); this.box.remove(); Cloth.rest(); Bird.rest(); this.D.closed(); }
    /** Colours for the chosen flower, by day or by night. */
    dress(t = this.S.tint) {
      const s = this.box.style, night = this.S.night, paper = paperOf(t, night);
      for (const k of 'omd') s.setProperty(`--${k}`, TINTS[t][k]);
      for (const [k, v] of [['--ink', inkOf(t)], ['--field', night ? mix(paper, '#ffffff', 0.12) : '#f3e4d6'], ['--text', night ? '#fdeee8' : '#2b1a1c'], ['--soft', night ? '#d6b9b3' : '#745c5a'], ['--paper', paper], ['--card', night ? mix(paper, '#ffffff', 0.2) : '#fffdf9']]) s.setProperty(k, v);
      this.v.paper = paper; this.drawn = '';
    }
    /** The line about the version: `at` is what an update is doing, or what the last look for one found. */
    version() {
      const { about } = this, { is, version, part } = about.at || {}, now = Math.floor((part || 0) * 100), again = is === 'failed' || is === 'off';
      const does = about.ready ? '<button class="do" data-restart="1">Restart now</button>' : is === 'coming' ? `<button class="do fills" disabled style="--part:${now}%">Fetching ${now}%</button>` : `<button class="do" data-check="1" ${is === 'look' ? 'disabled' : ''}>${is === 'look' ? 'Looking' : again ? 'Try again' : 'Check for a newer one'}</button>`;
      const says = about.ready ? `${about.ready} is ready` : { coming: `${version} is coming`, failed: `${version} could not be fetched`, off: 'No answer. Is the PC online?', same: `${about.version} is the newest` }[is] || `${about.version}, updates itself`;
      return line('Version', `<span class="two"><button class="do" data-news="1">What’s new</button>${does}</span>`, esc(says), 'ver');
    }
    /** An update came a step further. Only its own line is drawn anew. */
    coming(at) {
      if (!this.about) return;
      this.about.at = at; if (at?.is === 'ready') this.about.ready = at.version;
      const row = this.tab === 'pc' && $('[data-row="Version"]', this.leaf); if (!row) return;
      const old = $('.do:last-child', row), held = row.contains(document.activeElement) && document.activeElement === old, go = $('.fills', row);
      if (go && at?.is === 'coming') { const n = Math.floor(at.part * 100); go.style.setProperty('--part', `${n}%`); go.textContent = `Fetching ${n}%`; return; }
      row.outerHTML = this.version(); $('#ver', this.leaf).setAttribute('role', 'status');
      if (held) { const b = $('[data-row="Version"] .do:last-child', this.leaf); (b.disabled ? this.bloom : b).focus({ preventScroll: true }); }
    }
    /** Something changed elsewhere in the browser. */
    news() { if (!this.on) return; if (this.wore !== this.S.night) { this.wore = this.S.night; this.dress(); } }
    greet(s) { this.hello.innerHTML = s || '<b>Hummingbird</b>'; }
    home(first) {
      this.tab = ''; this.query = ''; this.hearing = ''; this.adding = false; this.want = 0; this.found = null; this.greet(); clearInterval(this.beat);
      if (!first && this.leaf.contains(document.activeElement)) this.bloom.focus({ preventScroll: true });
      this.bird.sleepy = false; this.leaf.classList.remove('in'); this.leaf.inert = true; this.bloom.classList.remove('deep'); this.mark(); if (!first) this.bird.busy++; this.bird.aim = 0; this.perch();
    }
    mark() { for (const b of $$('nav button', this.box)) { b.setAttribute('aria-current', b.dataset.tab === this.tab); b.classList.toggle('dim', !!this.query && !this.hits?.some((x) => x[0] === b.dataset.tab)); b.classList.toggle('hit', this.found?.[0] === b.dataset.tab); } }
    show(k, row) {
      if (this.tab === k) return;
      const b = $(`[data-tab=${k}]`, this.box), was = this.tab;
      this.tab = k; this.query = ''; this.found = null; this.hearing = this.clash = ''; this.adding = false; this.mark(); clearInterval(this.beat);
      let to = b.q;
      if (was) { while (to - this.v.side > Math.PI) to -= 2 * Math.PI; while (to - this.v.side < -Math.PI) to += 2 * Math.PI; } else this.v.side = to;
      this.turnTo = to; this.want = 1;
      this.bird.busy++; this.bird.aim = 0; this.bird.sleepy = false; this.bloom.classList.add('deep'); this.perch(); this.leaf.classList.remove('in'); this.leaf.inert = false; clearTimeout(this.soon);
      this.soon = setTimeout(async () => {
        if (k === 'memory') await this.weigh(true);
        if (this.tab !== k || !this.on || this.leaving) return;
        if (/^Sleep /.test(row)) { this.lined = false; if (this.S.auto) row = 'When pages sleep'; } // the times only show without Auto
        this.draw(); this.leaf.classList.add('in');
        if (k === 'memory') this.beat = setInterval(() => this.weigh(), 2000);
        if (row) { const r = $(`[data-row="${row}"]`, this.leaf); r?.classList.add('here'); $('button,input,[tabindex]', r || this.leaf)?.focus({ preventScroll: true }); }
      }, was ? 130 : 230);
    }

    /* ---------- finding a setting by typing ---------- */
    seek(q) {
      this.query = q;
      const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const rank = ([, name, more]) => (words.every((w) => name.toLowerCase().includes(w)) ? (name.toLowerCase().startsWith(words[0]) ? 0 : 1) : words.every((w) => `${name} ${more}`.toLowerCase().split(' ').some((x) => x.startsWith(w))) ? 2 : 9);
      this.hits = words.length ? FIND.map((x) => [rank(x), x]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, x]) => x) : [];
      this.found = this.hits[0] || null;
      this.mark();
      if (!q) return this.greet();
      this.greet(`<b>${esc(q)}<i class="caret"></i></b><small>${this.found ? `${this.found[1]}, in ${TABS.find(([k]) => k === this.found[0])[1]}. Press Enter` : 'No setting goes by that word'}</small>`);
    }

    /* ---------- the subjects ---------- */
    pick(k, all, label, now = this.S[k]) { return `<div class="pick" role="radiogroup" aria-label="${label}"><i></i>${all.map(([v, l]) => `<button role="radio" tabindex="${now === v ? 0 : -1}" data-set="${k}" data-to='${JSON.stringify(v)}' aria-checked="${now === v}">${l}</button>`).join('')}</div>`; }
    slider(k, label) { const { a, z } = SLIDE[k]; return `<div class="grow ${k === 'text' ? 'text' : ''}" data-slide="${k}" role="slider" tabindex="0" aria-label="${label}" aria-valuemin="${a}" aria-valuemax="${z}" aria-valuenow="${this.S[k]}"><i></i><span class="knob">${k === 'text' ? 'Aa' : ''}</span></div>`; }
    nightNote() { const { nightBy } = this.S, { sunset } = this.about; return nightBy === 'sun' ? (sunset ? `Next sunset is at ${sunset}` : 'The sun does not set today') : nightBy === 'win' ? 'Dark when Windows is dark' : 'You switch it in Tools'; }
    sends() { const { engine, hints } = this.S; return !hints ? 'Nothing is sent before you press Enter' : engine === 'brave' ? 'From what you have used before' : `Sends what you type to ${NAMES[engine]}, never from the private room`; }
    keepNote() { const n = this.about.kept; return this.S.history === -1 ? `${n.toLocaleString('en')} ${n === 1 ? 'page' : 'pages'} kept so far` : this.S.history ? 'Older pages go when you close this' : 'What is kept now goes when you close this'; }
    leafOf() {
      const { S, about } = this, full = S.words.length > 11; // no room for another short word
      BOX[1] = S.auto ? 140 : LESS;
      return {
        look: () => `<div class="flowers" data-row="Colour" role="radiogroup" aria-label="Colour">${Object.keys(TINTS).map((t) => `<button role="radio" data-tint="${t}" aria-checked="${S.tint === t}" aria-label="${TINTS[t].name}" title="${TINTS[t].name}">${petal(t)}</button>`).join('')}</div>
          ${line('Size of the bar', this.slider('size', 'Size of the bar'), 'Its circle, as big as it will be')}
          ${line('When I stop using the bar', this.pick('rest', PICK.rest, 'When I stop using the bar'))}
          ${line('Night mode', this.pick('nightBy', PICK.nightBy, 'Night mode'), this.nightNote(), 'dusk')}`,
        search: () => `${line('Search with', this.pick('engine', Object.entries(NAMES), 'Search with'))}
          ${line('Suggest while I type', this.pick('hints', ON, 'Suggest while I type'), this.sends(), 'sends')}
          <div class="ln top" data-row="Short words"><span>Short words<small>${full ? 'These are all that fit' : 'Type one, then what you want'}</small></span><div class="words">${this.adding ? `<form id="add"><input name="w" maxlength="12" placeholder="word" aria-label="Short word" autocomplete="off" spellcheck="false"><input name="site" placeholder="site.com" aria-label="Site" autocomplete="off" spellcheck="false"><button>Add</button></form>` : `${full ? '' : `<button class="plus" data-add="1" aria-label="Add a short word">${g('plus')}</button>`}${S.words.map((x) => `<span class="wd"><b>${esc(x.w)}</b>${esc(x.name)}<button data-unword="${esc(x.w)}" aria-label="Remove ${esc(x.name)}">${g('x')}</button></span>`).join('')}`}</div></div>`,
        privacy: () => `<div class="count"><b>${about.stopped.toLocaleString('en')}</b><span>trackers and ads stopped since ${esc(about.since)}</span></div>
          ${line('Keep my history', this.pick('history', [[0, 'Never'], [7, 'A week'], [90, '3 months'], [-1, 'Always']], 'Keep my history'), this.keepNote(), 'kept')}
          <div class="ln" data-row="Forget now"><span>Forget now<small>Press and hold. You stay signed in</small></span><div class="holds">${[['hour', 'Last hour'], ['day', 'Today'], ['all', 'Everything']].map(([k, l]) => `<button class="hold" data-wipe="${k}"><i></i><span>${l}</span></button>`).join('')}</div></div>
          <div class="ln top" data-row="What sites may do"><span>What sites may do<small>The cross makes them ask again</small></span><div class="yes">${about.allowed.length ? about.allowed.map((a) => `<span class="wd"><b title="${esc(a.site)}">${esc(a.site)}</b><span class="may">${esc([a.can, a.not && `no ${a.not}`].filter(Boolean).join(', '))}</span><button data-unallow="${esc(a.site)}" aria-label="Make ${esc(a.site)} ask again">${g('x')}</button></span>`).join('') : '<em>No site asked for anything yet</em>'}</div></div>`,
        memory: () => `<div class="count"><b id="mb">${this.mem.total ?? '…'}</b><span>MB in use</span><button class="do" data-lines="1" aria-pressed="${!!this.lined}">${this.lined ? 'Only pages' : 'Every part'}</button></div>
          <div class="parts"><div><i></i><i></i><i></i></div>${['Pages', 'Graphics', 'The browser itself'].map((l) => `<span><u></u>${l}<b></b></span>`).join('')}</div>
          <div class="bubs" style="height:${this.lined ? 203 : BOX[1]}px">${this.mem.pages.length || this.lined ? '' : '<em>No pages are open. Each one shows up here as a circle, as big as the memory it uses.</em>'}</div><p class="tip" id="about"></p>
          ${this.sleeps()}`,
        files: () => `${S.byroom ? this.roomFolders() : this.path()}
          ${line('Save to', '<button class="do" data-folder="1">Change</button>', esc(about.folderName))}
          ${line('A folder for each room', this.pick('byroom', ON, 'A folder for each room'), S.byroom ? 'Click a room to choose its folder' : 'Now all rooms use the same one')}
          ${line('Ask me every time', this.pick('ask', ON, 'Ask me every time'))}`,
        keys: () => `<div class="kys" data-row="Shortcuts">${Object.entries(KEYS).map(([k, l]) => { const c = keyFor(k, S.keys); return `<div class="ky ${this.hearing === k ? 'on' : ''}" data-row="${l}"><button data-hear="${k}"><span>${l}</span>${this.hearing === k ? '<em>Press the new keys</em>' : c ? `<kbd>${caps(c)}</kbd>` : '<kbd class="none">Add key</kbd>'}</button>${c && this.hearing !== k ? `<button class="un" data-unhear="${k}" aria-label="Remove the keys of ${l}" title="Remove the keys">${g('x')}</button>` : ''}</div>`; }).join('')}</div><p class="tip" role="status">${this.clash || (this.hearing ? `${this.hearing === 'seek' ? 'It works in every app. ' : ''}Backspace brings the usual keys back.` : this.about.held ? `Another app holds ${esc(this.about.held.replaceAll(' ', ' + '))}. Click Search and press other keys.` : 'Click a line to give it other keys. The cross removes only the keys.')}</p>`,
        pc: () => `${line('Start with Windows', this.pick('login', ON, 'Start with Windows', about.login), 'Only the bar appears')}
          ${line('Default browser', about.main ? '<em class="fine">It is the default browser</em>' : '<button class="do" data-main="1">Make it the default browser</button>')}
          ${line('Text on every site', this.slider('text', 'Text on every site'), `${S.text}%`, 'pct')}
          ${this.version()}
          ${line('My setup', '<span class="two"><button class="do" data-save="1">Save to a file</button><button class="do" data-bring="1">Bring one in</button></span>', 'Rooms, pins, tools and settings')}
          ${line('Another browser', '<button class="do" data-move="1">Bring my things</button>', 'Its bookmarks and history')}`,
      }[this.tab]();
    }
    /** Who decides when pages sleep. With Auto it says how, otherwise there are the times. The list of every part needs the room for itself. */
    sleeps() {
      const { auto } = this.S, why = (d, a, b) => `<div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${a}<small>${b}</small></span></div>`;
      return line('When pages sleep', this.pick('auto', PICK.auto, 'When pages sleep'), auto ? 'The browser decides for you' : 'After the times you choose') + (this.lined ? '' : auto
        ? `<div class="why">${why('M12 5v10M7.500 11l4.500 4.500 4.500-4.500M5 20h14', 'All minimised', 'asleep in 20 sec')}${why('M7 9h10l2.500 11h-15zM12 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5', 'Heavy pages', 'sleep sooner')}${why('M9 6 4.500 10.500 9 15M5 10.500h9a5 5 0 0 1 0 10h-2', 'Ones you go back to', 'stay awake longer')}</div>`
        : `${line('Sleep when all is minimised', this.pick('low', PICK.low, 'Sleep when all is minimised'), 'Every page, after this time')}${line('Sleep while I browse', this.pick('nap', PICK.nap, 'Sleep while I browse'), 'Only pages out of sight, the oldest first')}`);
    }
    /** Every room and where its downloads go. A folder chosen for a room can be given up again. */
    roomFolders() {
      const { S, about } = this;
      return `<div class="rfs">${about.folders.map((f) => { const r = S.rooms.find((x) => x.id === f.id); return r ? `<div class="rf"><button data-room="${esc(r.id)}" title="${esc(f.full)}">${this.D.chip(r)}<b dir="auto">${esc(r.name)}</b><span dir="auto">${esc(f.name)}</span></button>${f.own ? `<button class="un" data-unroom="${esc(r.id)}" aria-label="Save downloads from ${esc(r.name)} with the others again" title="With the others again">${g('x')}</button>` : ''}</div>` : ''; }).join('')}</div>`;
    }
    path() { const { S, about } = this; return `<div class="path"><span class="paper"><b>Your file</b></span><svg viewBox="0 0 90 24" aria-hidden="true"><path d="M4 12h74M70 5l9 7-9 7"/></svg><span class="folder">${S.ask ? '<b>You choose</b>' : `<b>${esc(about.folderName)}</b>`}</span></div>`; }
    draw() { if (!this.tab) return; const y = $('.yes,.rfs', this.leaf)?.scrollTop || 0; this.leaf.innerHTML = `<div class="rows r-${this.tab}">${this.leafOf()}</div>`; this.slide(true); this.grow(); if (this.tab === 'memory') { this.count(); this.bubbles(); this.tell(); } if (this.adding) $('#add input', this.leaf)?.focus(); const l = $('.yes,.rfs', this.leaf); if (l) l.scrollTop = y; }
    slide(still) { for (const p of $$('.pick', this.leaf)) { const b = $('[aria-checked=true]', p), i = $('i', p); if (!b) continue; if (still) i.style.transition = 'none'; Object.assign(i.style, { left: `${b.offsetLeft}px`, width: `${b.offsetWidth}px` }); if (still) { void i.offsetWidth; i.style.transition = ''; } } }
    grow() {
      for (const s of $$('.grow', this.leaf)) {
        const n = s.dataset.slide, { a, z, w } = SLIDE[n], v = this.S[n], kn = $('.knob', s), px = w(v), q = (v - a) / (z - a) * (s.clientWidth - px);
        kn.style.width = kn.style.height = `${px}px`; kn.style.left = `${q}px`; $('i', s).style.width = `${q + px / 2}px`; s.setAttribute('aria-valuenow', v);
        if (n === 'text') { kn.style.fontSize = `${17 * v / 100}px`; $('#pct', this.leaf).textContent = `${v}%`; } else if (kn.dataset.t !== this.S.tint) { kn.dataset.t = this.S.tint; kn.innerHTML = `<img src="birds/${this.S.tint}.png" alt="" draggable="false">`; }
      }
    }
    async tint(t, b) {
      if (t === (this.wish || this.S.tint)) return;
      this.wish = t; // the flower clicked last counts, also when the bird is still on its way to another one or the person already went on
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, ready = Bird.ready(t);
      $$('[data-tint]', this.leaf).forEach((e) => e.setAttribute('aria-checked', e === b));
      const back = await this.bird.sip(x, y, 84 * this.k);
      if (this.wish !== t) return;
      this.wish = '';
      if (back) await ready;
      Object.assign(this.v, { was: this.v.tint, tint: t, wash: 0, from: [Cloth.CX + (x - this.ox) / this.k, Cloth.CY + (y - this.oy) / this.k] });
      this.bird.tint = t; this.D.set('tint', t); this.dress(t); b.classList.add('sip'); setTimeout(() => b.classList.remove('sip'), 500); this.grow(); back?.();
    }

    /* ---------- memory: a circle for each page ---------- */
    async weigh(first) {
      const m = await this.D.ask('memory');
      if (this.tab !== 'memory') return;
      const was = this.mem; this.mem = m;
      if (first) return;
      if (!this.lined && !was?.pages.length !== !m.pages.length) return this.draw();
      this.count(); this.bubbles(); this.tell();
    }
    bubbles() {
      const box = $('.bubs', this.leaf);
      if (box && this.lined) return this.lines(box);
      if (!box || !this.mem.pages.length) return;
      const list = [...this.mem.pages].sort((a, b) => a.nap - b.nap || b.mb - a.mb).slice(0, MOST), was = this.sizes;
      // a page's MB go up and down all the time. The circles hold still through that, and move only when a page comes, goes, sleeps, wakes or really grows
      this.sizes = new Map(list.map((p) => { const now = sizeOf(p), old = was.get(p.id); return [p.id, Math.abs(now - old) < 6 ? old : now]; }));
      if (was.size !== list.length || list.some((p) => was.get(p.id) !== this.sizes.get(p.id))) this.spots = pack(list, this.sizes, this.at) || [];
      const { spots } = this;
      for (const b of $$('.bub', box)) if (!spots.some((c) => c.id === +b.dataset.page)) b.remove();
      for (const c of spots) {
        const p = list.find((x) => x.id === c.id), name = this.D.name(p); this.at.set(c.id, { x: c.x, y: c.y });
        let b = $(`[data-page="${c.id}"]`, box);
        if (!b) { b = document.createElement('button'); b.dataset.page = c.id; b.innerHTML = '<i class="face"></i><b dir="auto"></b><span></span>'; box.append(b); }
        b.className = `bub ${p.nap ? 'nap' : ''} ${p.keep ? 'keep' : ''} ${c.r > 40 ? '' : c.r > 29 ? 'mid' : 'low'}`;
        Object.assign(b.style, { left: `${c.x - c.r}px`, top: `${c.y - c.r}px`, width: `${c.r * 2}px`, height: `${c.r * 2}px` });
        const pic = this.D.pic(p), text = p.nap ? 'asleep' : p.mb === null ? '…' : `${p.mb} MB`;
        if (b.pic !== pic) { b.pic = pic; b.firstChild.innerHTML = pic; }
        $(':scope>b', b).textContent = name; $(':scope>span', b).textContent = text; b.setAttribute('aria-label', `${name}, ${text}${p.keep ? ', always awake' : ''}`);
      }
      this.bird.sleepy = list.every((p) => p.nap);
    }
    /** The same memory line by line, as Windows' Task Manager lists it. There nearly every line has the browser's own name. */
    lines(box) {
      const l = this.mem.lines, key = `${l.map((x) => x.id).sort()} ${l.some((x) => x.mb)}`;
      if (this.stood !== key) { this.stood = key; this.rank = [...l].sort((a, b) => b.mb - a.mb).map((x) => x.id); box.innerHTML = '<ul class="lns"></ul>'; } // they keep their places while only the MB change
      const list = this.rank.map((id) => l.find((x) => x.id === id)), ul = box.firstChild;
      ul.classList.toggle('wide', list.length > 6); ul.style.gridTemplateRows = `repeat(${Math.max(6, Math.ceil(list.length / 2))},29px)`;
      const html = list.map((x) => `<li class="${x.kind}"><u></u><span dir="auto">${esc(this.lineName(x))}</span><b>${x.mb === null ? '' : x.mb.toFixed(1)}</b></li>`).join('');
      if (ul.told !== html) ul.innerHTML = ul.told = html;
    }
    lineName({ kind, pages, host }) {
      const [p] = pages.map((id) => this.mem.pages.find((x) => x.id === id)).filter(Boolean), name = p ? this.D.name(p) : 'A page';
      return { core: 'The browser’s core', graphics: 'Graphics', bar: 'The bar', net: 'Internet connection', sound: 'Sound', camera: 'Camera', helper: 'A helper', eye: 'Looking at a picture for Notes', spare: 'A page coming or going', counter: 'Windows PowerShell, counts this',
        page: pages.length > 1 ? `${name} and ${pages.length - 1} more` : name, inside: `${host || 'A part'} inside ${name}`, worker: `${host}, in the background` }[kind];
    }
    /** The line under the circles. It stays one line: a long page name is cut short, what is said about it is not. */
    tell() {
      const e = $('#about', this.leaf), l = this.mem.pages, p = l.find((x) => x.id === this.over);
      const state = !p ? '' : p.nap ? 'Asleep, click to wake it.' : p.mb === null ? '' : `${p.mb} MB${p.shown ? ', on your screen' : ''}.`;
      const [name, more, room] = this.news_ || (this.lined ? ['', 'Each line is one in Task Manager. The one with a page’s title there is the core.'] : p ? [this.D.name(p), `. ${state}${p.keep ? ' Always awake, hold to change that.' : ''}`, p.room] : ['', l.length > MOST ? `The ${MOST} largest of ${l.length} pages. Click one to put it to sleep, hold it to keep it awake.` : HOW]);
      const html = `<b dir="auto">${esc(name)}</b><span>${room ? ` in <bdi>${esc(room)}</bdi>` : ''}${esc(more)}</span>`;
      if (e && (!e.firstChild || this.told !== html)) e.innerHTML = this.told = html;
    }
    say(name, more) { this.news_ = [name, more]; this.tell(); clearTimeout(this.hush); this.hush = setTimeout(() => { this.news_ = null; this.tell(); }, 3200); }
    async touch(id, hold) {
      const p = this.mem.pages.find((x) => x.id === id);
      if (!p) return;
      const name = this.D.name(p);
      this.over = id;
      if (hold) { await this.D.ask('keepAwake', id); this.say(name, p.keep ? ' may sleep again' : ' stays awake from now on'); } else { const no = await this.D.ask('napPage', id); if (no) this.say(name, ` stays awake. ${no}.`); else this.say(name, p.nap ? ' is awake again' : ' is asleep, and comes back as you left it'); }
      await this.weigh();
    }
    count() {
      const e = $('#mb', this.leaf), { total, parts } = this.mem;
      if (!e) return;
      $$('.parts i', this.leaf).forEach((i, n) => { i.style.flexGrow = total ? parts[n] : 1; });
      $$('.parts b', this.leaf).forEach((b, n) => { b.textContent = total ? parts[n] : '…'; });
      if (!total) return;
      const a = +e.textContent || 0, s = performance.now(), go = (t) => { const q = Math.min(1, Math.max(0, (t - s) / 420)); e.textContent = Math.round(a + (total - a) * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(go); };
      if (a !== total) requestAnimationFrame(go);
    }

    /* ---------- every picture ---------- */
    frame(t) {
      if (!this.on) return;
      const dt = Math.min(0.034, (t - this.last) / 1000), v = this.v, e = (k) => 1 - Math.exp(-dt * k); this.last = t;
      this.scale += ((this.leaving ? 0 : 1) - this.scale) * e(this.leaving ? 11 : 8.5); this.bloom.style.transform = Math.abs(this.scale - 1) < 0.0015 && this.k === 1 ? 'none' : `scale(${this.scale * this.k})`; this.bloom.style.opacity = Math.min(1, Math.max(0, (this.scale - 0.05) * 3));
      v.open += (this.want - v.open) * e(10); if (Math.abs(this.want - v.open) < 0.002) v.open = this.want;
      v.side += (this.turnTo - v.side) * e(11); v.lift += ((this.tab ? 1 : 0) - v.lift) * e(9); v.wash = Math.min(1, v.wash + dt * 1.5);
      const key = [v.tint, v.was, v.wash.toFixed(3), v.open.toFixed(3), v.side.toFixed(3), v.lift.toFixed(3), v.d, v.paper].join(); if (key !== this.drawn) { this.drawn = key; Cloth.draw(this.cv, v); }
      this.bird.cv.style.opacity = 1; this.bird.step(dt, this.leaving ? null : this.eye || this.pointer);
      if (this.leaving && (this.bird.near || t - this.leaving > 1300)) return this.gone();
      requestAnimationFrame((q) => this.frame(q));
    }

    /* ---------- what the person does ---------- */
    async change(b) {
      const { S, leaf } = this, k = b.dataset.set, v = JSON.parse(b.dataset.to), was = k === 'login' ? this.about.login : S[k];
      if (v === was) return;
      $$('button', b.parentNode).forEach((x) => { x.setAttribute('aria-checked', x === b); x.tabIndex = x === b ? 0 : -1; }); this.slide();
      if (k === 'login') this.about.login = v;
      const no = await this.D.set(k, v);
      if (no) { if (k === 'login') this.about.login = was; else S[k] = was; return this.draw(); }
      const put = (id, text) => { const e = $(id, leaf); if (e) e.textContent = text; };
      if (k === 'engine' || k === 'hints') put('#sends', this.sends());
      if (k === 'nightBy') put('#dusk', this.nightNote());
      if (k === 'history') put('#kept', this.keepNote());
      if (k === 'byroom') { this.about.folders = await this.D.ask('folders'); if (this.tab === 'files') this.draw(); }
      if (k === 'auto' && this.tab === 'memory') { this.sizes = new Map(); this.draw(); $('[data-set=auto][aria-checked=true]', leaf)?.focus({ preventScroll: true }); }
      if (k === 'ask') { const p = $('.path', leaf); if (p) p.outerHTML = this.path(); }
    }
    async listen(e) {
      e.preventDefault();
      if (e.repeat || /^(Control|Shift|Alt|Meta|AltGraph)$/.test(e.key)) return;
      if (e.key === 'Escape') { this.hearing = this.clash = ''; return this.draw(); }
      const c = chordOf({ key: e.key, code: e.code, control: e.ctrlKey, meta: e.metaKey, alt: e.altKey, shift: e.shiftKey });
      return this.took(c);
    }
    /** Keys for the shortcut being changed. The ones for search never arrive as a key press, as Windows gives them to the browser itself. */
    took(c) {
      const { S } = this, name = this.hearing;
      if (!name) return;
      const back = c === 'Backspace', other = back ? takenBy(USUAL[name], S.keys, name) : takenBy(c, S.keys, name);
      if (!back && !/^(Ctrl|Alt) /.test(c) && !/^(Shift )?F\d+$/.test(c)) this.clash = 'Start with Ctrl or Alt.';
      else if (other) this.clash = `${(back ? USUAL[name] : c).replaceAll(' ', ' + ')} is taken by "${esc(other[0] === '=' ? other.slice(1) : KEYS[other])}".`;
      else return this.bind(back ? USUAL[name] : c);
      this.draw();
      $(`[data-hear=${name}]`, this.leaf)?.focus({ preventScroll: true });
    }
    /** Gives the shortcut being changed new keys, or none. */
    async bind(c) {
      const { S } = this, name = this.hearing, keys = { ...S.keys }, was = S.keys;
      if (c === USUAL[name]) delete keys[name]; else keys[name] = c;
      const no = await this.D.set('keys', keys);
      if (no) { S.keys = was; this.clash = `${no}.`; } else { this.hearing = this.clash = ''; this.about.held = await this.D.ask('held'); }
      this.draw();
      $(`[data-hear=${name}]`, this.leaf)?.focus({ preventScroll: true });
    }
    key(e) {
      if (!this.on || this.leaving || this.D.menuOn()) return;
      e.stopPropagation(); // nothing here is for the bar
      if (this.hearing) return this.listen(e);
      if (e.altKey && e.key === 'F4') { e.preventDefault(); return this.close(); } // it would end the whole browser, whose bar this window belongs to
      const field = e.target.matches?.('input'), i = TABS.findIndex(([k]) => k === this.tab), side = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (e.key === 'Escape') { e.preventDefault(); if (this.adding) { this.adding = false; return this.draw(); } if (this.query) return this.seek(''); return this.tab ? this.home() : this.close(); }
      const s = e.target.closest?.('.grow'), h = e.target.closest?.('[data-wipe]'), p = e.target.closest?.('.pick');
      if (s && side) { e.preventDefault(); const n = s.dataset.slide, { a, z, step } = SLIDE[n]; this.D.set(n, Bird.clamp(this.S[n] + (/Right|Up/.test(e.key) ? step : -step), a, z)); return this.grow(); }
      if (p && side) { e.preventDefault(); const l = $$('button', p), to = l[(l.indexOf(e.target) + side + l.length) % l.length]; to.focus(); return this.change(to); }
      if (h && !e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.hold(h); return addEventListener('keyup', () => dispatchEvent(new PointerEvent('pointerup')), { once: true, capture: true }); } // before the one in wire(), which lets no key go further
      if (field || e.ctrlKey || e.altKey || e.metaKey) return;
      if (side) { e.preventDefault(); return this.show(TABS[(i + side + TABS.length) % TABS.length][0]); }
      if (e.key === 'Enter' && this.found && !this.tab) { e.preventDefault(); return this.show(this.found[0], this.found[1]); }
      if (e.key === 'Backspace' && this.query) { e.preventDefault(); return this.seek(this.query.slice(0, -1)); }
      if (e.key.length === 1 && (e.key !== ' ' || this.query)) { e.preventDefault(); if (this.tab) this.home(); this.seek((this.query + e.key).slice(0, 30)); }
    }
    hold(h) {
      h.classList.add('go'); this.bird.excited = true;
      const stop = () => { clearTimeout(id); h.classList.remove('go'); this.bird.excited = false; removeEventListener('pointerup', stop); h.removeEventListener('pointerleave', stop); };
      const id = setTimeout(async () => {
        stop(); h.classList.add('done'); $('span', h).textContent = 'Forgotten';
        await this.D.ask('forget', h.dataset.wipe); this.about.kept = (await this.D.ask('about')).kept;
        setTimeout(() => { if (this.tab === 'privacy') this.draw(); }, 1400);
      }, 950);
      addEventListener('pointerup', stop); h.addEventListener('pointerleave', stop);
    }
    pull(e, s) {
      e.preventDefault(); s.focus({ preventScroll: true }); s.setPointerCapture(e.pointerId);
      const n = s.dataset.slide, { a, z, step, w } = SLIDE[n];
      const to = (x) => { const r = s.getBoundingClientRect(), px = w(this.S[n]) * this.k, v = a + Bird.clamp((x - r.left - px / 2) / (r.width - px), 0, 1) * (z - a), v2 = n === 'text' ? Math.round(v / step) * step : Math.round(v); if (v2 !== this.S[n]) { this.D.set(n, v2); this.grow(); } };
      to(e.clientX);
      const mv = (m) => to(m.clientX); s.addEventListener('pointermove', mv); s.addEventListener('lostpointercapture', () => s.removeEventListener('pointermove', mv), { once: true });
    }
    async press(b) {
      const d = b.dataset, { D, S } = this, wait = async (text, f) => { const was = b.textContent; b.disabled = true; b.textContent = text; const r = await f; if (r) { b.textContent = r; await new Promise((q) => setTimeout(q, 2400)); } if (b.isConnected) { b.textContent = was; b.disabled = false; } };
      if (d.set) return this.change(b);
      if (d.tint) return this.tint(d.tint, b);
      if (d.unword) { await D.set('words', S.words.filter((x) => x.w !== d.unword)); return this.draw(); }
      if (d.add) { this.adding = true; return this.draw(); }
      if (d.unallow) { this.about.allowed = await D.ask('unallow', d.unallow); return this.draw(); }
      if (d.hear) { this.hearing = this.hearing === d.hear ? '' : d.hear; this.clash = ''; this.draw(); return $(`[data-hear=${d.hear}]`, this.leaf).focus({ preventScroll: true }); }
      if (d.folder) { const name = await D.ask('pickFolder'); if (name) { this.about.folderName = name; this.about.folders = await D.ask('folders'); this.draw(); } return; }
      if (d.room || d.unroom) { this.about.folders = await D.ask('roomFolder', d.room || d.unroom, !!d.unroom); return this.tab === 'files' && this.draw(); }
      if (d.unhear) { this.hearing = d.unhear; return this.bind(''); }
      if (d.main) { await D.ask('makeMain'); clearInterval(this.beat); if (!this.on) return; this.beat = setInterval(async () => { if (await D.ask('isMain')) { clearInterval(this.beat); this.about.main = true; this.draw(); } }, 2000); return; }
      if (d.move) return wait('Looking', D.move(this).then((some) => (some ? '' : 'None found on this PC')));
      if (d.save) return wait('Saving', D.ask('saveSetup'));
      if (d.bring) { const said = await D.ask('bringSetup'); this.about = await D.ask('about'); /* its rooms too, and by then the bar knows them */ const { tint } = this.S; this.v.tint === tint || (await Bird.ready(tint), Object.assign(this.v, { was: this.v.tint, tint, wash: 0 }), this.bird.tint = tint, this.dress()); this.grow(); if (said) await wait(said, Promise.resolve(said)); return; }
      if (d.news) return D.news(this);
      if (d.restart) return D.update(this);
      if (d.check) { this.coming({ is: 'look' }); const [r] = await Promise.all([D.ask('checkNew'), new Promise((q) => setTimeout(q, 500))]); if (this.about.at?.is !== 'look') return; if (r === 'same' || r === 'off') return this.coming({ is: r }); const now = await D.ask('about'); return this.coming(now.at || { is: now.ready ? 'ready' : 'failed', version: now.ready || 'It' }); }
    }
    wire() {
      const { box, leaf } = this, nav = $('nav', box), { signal } = this.end;
      addEventListener('pointermove', (e) => { this.pointer = [e.clientX, e.clientY]; }, { signal });
      for (const ev of ['pointermove', 'pointerdown', 'pointerup', 'keydown', 'wheel']) addEventListener(ev, () => { this.stirred = performance.now(); }, { signal, capture: true, passive: true });
      addEventListener('resize', () => { if (this.on) { this.place(); this.perch(); } }, { signal });
      addEventListener('keydown', (e) => this.key(e), { signal, capture: true });
      addEventListener('keyup', (e) => { if (this.on && !this.leaving) e.stopImmediatePropagation(); }, { signal });
      box.addEventListener('contextmenu', (e) => { e.preventDefault(); if (this.on && !this.leaving && e.target.closest('.bloom')) this.D.menu(e.clientX, e.clientY); });
      box.addEventListener('pointerdown', (e) => { if (!e.target.closest('.bloom') && performance.now() - this.born > 500) this.close(); }); // the second half of a double click in the menu does not close them again
      this.nest.addEventListener('click', () => { if (this.tab) this.home(); else { this.bird.loop(410 * this.k, 371 * this.k, this.ox, this.oy); this.greet('<b>Whee</b>'); setTimeout(() => { if (!this.tab && !this.query) this.greet(); }, 1600); } });
      nav.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { if (b.dataset.tab === this.tab) this.home(); else this.show(b.dataset.tab, this.found?.[0] === b.dataset.tab ? this.found[1] : ''); } });
      for (const [ev, on] of [['pointerover', 1], ['pointerout', 0]]) nav.addEventListener(ev, (e) => { const b = e.target.closest('[data-tab]'); if (b && !this.tab && !this.query) this.greet(on ? `<b>${TABS.find(([k]) => k === b.dataset.tab)[2]}</b>` : ''); });
      let held = false;
      leaf.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.dataset.wipe) return; if (b.dataset.page) { if (!held) this.touch(+b.dataset.page); held = false; return; } if (b.dataset.lines) { this.lined = !this.lined; this.over = 0; this.stood = ''; this.sizes = new Map(); this.draw(); return $('[data-lines]', leaf).focus(); } this.press(b); });
      leaf.addEventListener('submit', async (e) => { e.preventDefault(); const f = e.target; if (await this.D.ask('addWord', f.w.value, f.site.value)) { this.adding = false; setTimeout(() => this.draw(), 60); } else (/^[^\s./:]{1,12}$/.test(f.w.value.trim()) ? f.site : f.w).focus(); });
      leaf.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        const s = e.target.closest('.grow'), h = e.target.closest('[data-wipe]'), p = e.target.closest('[data-page]');
        if (s) this.pull(e, s);
        if (h) this.hold(h);
        if (p) { held = false; const id = setTimeout(() => { held = true; this.touch(+p.dataset.page, true); }, 480); for (const [t, ev] of [[window, 'pointerup'], [p, 'pointerleave']]) t.addEventListener(ev, () => clearTimeout(id), { once: true }); }
      });
      for (const ev of ['pointerover', 'focusin']) leaf.addEventListener(ev, (e) => { if (this.tab === 'memory') { const b = e.target.closest('[data-page]'); if (!b && e.target.closest('.bubs')) return; this.over = b ? +b.dataset.page : 0; this.tell(); } });
    }
  }
  return Settings;
})();
