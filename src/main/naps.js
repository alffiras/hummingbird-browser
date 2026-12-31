'use strict';
/* A page that is out of sight for a while is put to sleep: its process ends and its memory goes back to the PC. Where it was,
   its history, what was filled in and how far a video had played are kept, and it comes back like that when it is shown. */
const v8 = require('v8');
const os = require('os');
const vm = require('vm');
const { app, powerMonitor, session } = require('electron');
const { Habits } = require('./habits');
const { isWeb, hostOf } = require('./address');

/* With Auto the browser weighs each page by itself, see habits.js. Otherwise these are parts of the time chosen in the settings (5 minutes unless changed), which is for the page left most recently: it is likely wanted again. */
const OTHERS = 0.3; // and this for the ones before it. While every window is minimised or put away another time counts, the same for all pages
const LOT = 600; // MB. When the pages out of sight take more than this together, those left longest ago don't wait for their time
const SOON = 20000; // but no page goes sooner than this
const UNSEEN = 3 * 60000; // nor one that was opened behind the others and is still to be looked at
const IDLE = 120; // seconds without the mouse or a key: nobody is there to go back to a page, so nothing is learned from it
const MANY = 100; // drawings of the bar and the strip
const EXTRA = { bar: 8, gpu: 15 }; // MB that a process may keep from what is closed
const DESK = { bar: 25, gpu: 70 }; // the same while the settings are open, which take 15 and 35 themselves
const LEAST = { bar: 28, gpu: 100 }; // MB they take for the bar alone on Windows, until that was measured
const STILL = 15000; // nothing moved in the pages for this long: they are being read or watched
const TIDY = 3 * 60000; // between two times that a page is tidied, or that unpacked pictures are let go though nobody used a page
/* The engine counts how often the graphics process was lost, and takes one off for every 5 minutes since the last time. At the
   third it takes the graphics for broken and draws without them until the next start. So it is ended at most twice in a row,
   and once when it was lost by itself before. */
const FORGET = 5 * 60000 + 5000;

/** Tidies the browser's own scripts, in some 7 ms. */
let gc = null;
function collect() { if (!gc) { v8.setFlagsFromString('--expose-gc'); gc = vm.runInNewContext('gc'); } gc(); }

class Naps {
  constructor(B) {
    this.B = B;
    this.kept = new Map(); // page id -> what is needed to bring it back; only ever in memory
    this.bar = null; // the bar's own page, through which background workers are reached
    this.stale = false; // a page went, and may have left its worker behind
    this.touched = false; // the pointer is on the bar
    this.down = 0; // since when no window of pages shows
    this.habits = new Habits(B.S.habits);
    this.left = new Map(); // page id -> how long it was out of sight while others showed, in minutes, and when it was left
    this.back = new Map(); // page id -> how often somebody went back to it
    this.looked = 0; // when that was last counted
    this.desk = false; // the settings are open
    this.lost = { n: 0, at: 0 }; // graphics processes, as the engine counts them
    this.parts = {}; // the processes that stay when nothing is open, and how much they took before they were used
    this.anew = null; // starts a new process for the bar
    this.used = Date.now(); // when a page or the bar was last used
    this.eased = Date.now(); // when that was last let go
    this.stirred = 0; // when a page or the bar was last used, unless what that left behind was let go since
    this.drawn = 0; // how often the bar drew itself since what that left behind was cleared away
    B.on('changed', () => { this.drawn++; this.sink(); });
    B.on('page-gone', () => { this.gone(); this.mark(); });
    B.on('page-left', () => this.gone());
    for (const e of ['page-arrived', 'page-gone']) B.on(e, () => this.stir());
    app.on('child-process-gone', (e, { type, reason }) => { if (type !== 'GPU' || reason === 'clean-exit') return; if (this.ending) this.ending = false; else this.lose(2); });
    setTimeout(() => this.renew().catch(() => {}), 4000); // what they take before anything was opened
    setInterval(() => { this.round(); this.renew().catch(() => {}); this.relieve().catch(() => {}); this.gather().catch(() => {}); if (this.stale || this.drawn > MANY) this.gone(); }, 10000);
  }

  /** A site's background worker lives on after its last page and holds the whole process, 220 MB for YouTube. It is stopped
      as soon as the page is closed, and once more shortly after, in case the page woke it with its last words; the browser
      starts it again whenever the site needs it, for a message too. */
  gone() { this.stale = true; clearTimeout(this.soon); this.soon = setTimeout(() => this.sweep().catch(() => {}), 1500); }

  /** The settings were drawn in the bar, and leave some 100 MB behind when they close. */
  clear() { this.desk = false; this.drawn = MANY + 1; this.stir(); this.gone(); this.mark(); }

  /** The processes that stay were used for more than the bar. */
  mark() { this.tidy = false; for (const part of Object.values(this.parts)) Object.assign(part, { used: true, bare: 0 }); }

  stir() { this.stirred = this.used = Date.now(); }

  /** Pictures stay unpacked long after they were scrolled past, 170 MB for 40 photos, and the engine only lets go of them when
      the whole PC runs short of memory. So it is told that this is so, for a moment, whenever the pages come to rest. What is
      on screen stays as it is, and a picture that is scrolled to again is unpacked again. The two calls around it take the
      word back: otherwise the engine would go on saving, and keep too little ready. A page also gathers them without being
      used, as a video site that goes on by itself does, so it is said now and then as well. */
  async relieve(now = Date.now()) {
    const { bar } = this;
    if (now - this.used < STILL || (!this.stirred && (!this.B.live.size || now - this.eased < TIDY)) || !bar || bar.isDestroyed() || bar.debugger.isAttached()) return false;
    this.stirred = 0; this.eased = now;
    bar.debugger.attach();
    try {
      await bar.debugger.sendCommand('Memory.setPressureNotificationsSuppressed', { suppressed: true });
      try { await bar.debugger.sendCommand('Memory.simulatePressureNotification', { level: 'critical' }); } finally { await bar.debugger.sendCommand('Memory.setPressureNotificationsSuppressed', { suppressed: false }); }
    } finally { bar.debugger.detach(); }
    return true;
  }

  async sweep() {
    const { B, bar } = this, open = [...B.live.values()].flatMap((r) => [r.wc, ...[...r.own].map((w) => w.webContents)]).filter((wc) => !wc.isDestroyed());
    if (!bar || bar.isDestroyed() || bar.debugger.isAttached() || open.some((wc) => wc.isLoading())) return; // a worker may be at work for these; it tries again once they are there
    this.stale = false;
    const loads = [...B.loads].flatMap((x) => x.getURLChain()).map((u) => new URL(u).origin); // a worker can also be what hands over a download
    const unused = (ses) => {
      const used = new Set([...open.filter((wc) => wc.session === ses).flatMap((wc) => wc.mainFrame.framesInSubtree.map((f) => f.origin)), ...loads]);
      return Object.entries(ses.serviceWorkers.getAllRunning()).map(([id, w]) => [id, new URL(w.scriptUrl).origin]).filter(([, origin]) => !used.has(origin));
    };
    const hidden = session.fromPartition('private'), idle = unused(bar.session);
    for (const [, origin] of unused(hidden)) hidden.clearStorageData({ origin, storages: ['serviceworkers'] }).catch(() => {}); // the bar can't reach these to stop them; the site sets its worker up again on the next visit
    const full = this.drawn > (open.length ? MANY : 0); // the bar holds on to what it drew before, some 40 MB, until it is told to let go
    if (!idle.length && !full) return;
    bar.debugger.attach();
    try {
      if (full) { this.drawn = 0; await bar.debugger.sendCommand('HeapProfiler.collectGarbage'); }
      if (!idle.length) return;
      await bar.debugger.sendCommand('ServiceWorker.enable');
      for (const [versionId] of idle) await bar.debugger.sendCommand('ServiceWorker.stopWorker', { versionId });
    } finally { bar.debugger.detach(); }
  }

  /** What a page's scripts have dropped is only cleared away when they need room, so a page that is watched or read holds on to
      it: 30 to 40 MB for YouTube beside Pinterest. While nothing is being done it is cleared away; the page stops for some 70 ms,
      a video plays on. */
  async gather(now = Date.now()) {
    if (now - this.used < STILL) return;
    for (const run of this.B.live.values()) {
      const { wc } = run;
      run.tidied ??= now;
      if (now - run.tidied < TIDY || run.loading || run.napping || wc.isDestroyed() || wc.isDevToolsOpened() || (wc.debugger.isAttached() && !run.sessions && !run.frames)) continue;
      const held = wc.debugger.isAttached();
      run.tidied = now;
      try { if (!held) wc.debugger.attach(); await wc.debugger.sendCommand('HeapProfiler.collectGarbage'); } catch {} finally { if (!held && !this.B.S.night && !wc.isDestroyed() && wc.debugger.isAttached()) wc.debugger.detach(); } // it may close meanwhile
    }
  }

  /** No window of pages shows any more, or one does again. The pages go right when their time is over. */
  sink(now = Date.now()) {
    const { B } = this;
    if (B.shows) { this.down = 0; clearTimeout(this.sinking); return; }
    if (this.down) return;
    this.down = now;
    clearTimeout(this.sinking);
    if (this.low) this.sinking = setTimeout(() => this.round(), this.low + 100);
  }

  /** ms until every page sleeps while no window shows. 0 is never. */
  get low() { return this.B.S.auto ? SOON : this.B.S.low * 1000; }

  /** Which pages were left and which were gone back to since the last time. Every page counts, also one that sleeps. */
  learn(now) {
    const { B, left, back, habits } = this, min = Math.max(0, Math.min(now - this.looked, 30000)) / 60000, all = B.S.rooms.flatMap((r) => r.pages), ids = new Set(all.map((p) => p.id));
    this.looked = now;
    if (this.down) return;
    for (const id of [...left.keys(), ...back.keys()]) if (!ids.has(id)) { left.delete(id); back.delete(id); }
    const there = powerMonitor.getSystemIdleTime() < IDLE, order = [...left].filter(([id]) => !B.onScreen(id)).sort((a, b) => b[1].at - a[1].at).map(([id]) => id), again = [...left].filter(([id]) => B.onScreen(id));
    for (const [id, x] of again) {
      const n = back.get(id);
      if (n !== undefined && x.age) { habits.returned(x.age, [...left].filter(([i, y]) => i !== id && y.at > x.at).length, n); back.set(id, n + 1); }
      left.delete(id);
    }
    for (const { id } of all) {
      if (B.onScreen(id)) { if (!back.has(id)) back.set(id, 0); continue; }
      const x = left.get(id);
      if (!x) { if (back.has(id) || B.live.has(id)) left.set(id, { age: 0, at: now }); continue; } // one from last time that was not looked at yet says nothing
      if (there && back.has(id)) habits.stayed(x.age, order.indexOf(id), back.get(id), min);
      x.age += min;
    }
    B.S.habits = habits.kept;
  }

  /** The pages that are not worth their memory any more. When the PC itself runs short of it, that is sooner. */
  weigh(away, now) {
    const { B } = this, mb = this.sizes(away), free = os.freemem() / os.totalmem(), short = free < 0.12 ? 4 : free < 0.25 ? 2 : 1;
    away.forEach(([id, r]) => {
      const age = now - r.seen, x = this.left.get(id), n = this.back.get(id), rank = x ? [...this.left].filter(([i, y]) => i !== id && !B.onScreen(i) && y.at > x.at).length : 0;
      if (age < (n === undefined ? UNSEEN : SOON) || this.keeps(B.find(id)?.p)) return;
      if (!this.habits.worth(x ? x.age : age / 60000, rank, n || 0, Math.max(15, mb.get(id)), Math.max(1, Math.min(6, r.took || 2)), short)) this.sleep(id).catch(() => {});
    });
  }

  /** What each of these pages takes, in MB. A process they share is split between them, and one that a page on screen needs counts for nothing. */
  sizes(away) {
    const { B } = this, size = new Map(app.getAppMetrics().map((m) => [m.pid, Math.min(m.memory.workingSetSize, m.memory.privateBytes || Infinity) / 1024])), seen = new Set(), by = new Map();
    const pids = (r) => (r.wc.isDestroyed() ? [] : [...new Set(r.wc.mainFrame.framesInSubtree.map((f) => f.osProcessId))]);
    for (const [id, r] of B.live) if (B.onScreen(id)) pids(r).forEach((p) => seen.add(p)); // these stay whatever sleeps
    const of = new Map(away.map(([id, r]) => [id, pids(r).filter((p) => !seen.has(p))]));
    for (const l of of.values()) for (const p of l) by.set(p, (by.get(p) || 0) + 1);
    return new Map([...of].map(([id, l]) => [id, l.reduce((a, p) => a + (size.get(p) || 0) / by.get(p), 0)]));
  }

  round(now = Date.now()) {
    const { B } = this;
    this.sink(now);
    for (const [id, r] of B.live) if (!r.seen || B.onScreen(id)) r.seen = now;
    const away = [...B.live].filter(([id]) => !B.onScreen(id)).sort((a, b) => b[1].seen - a[1].seen);
    this.learn(now);
    const last = this.down || B.S.auto ? 0 : B.S.nap * 60000, low = this.down ? this.low : 0; // 0 is never
    if (low) for (const [id, r] of away) if (now - Math.max(this.down, r.seen) >= low && !this.keeps(B.find(id)?.p)) this.sleep(id).catch(() => {});
    if (last) away.forEach(([id, r], i) => { if (now - r.seen >= last * (i ? OTHERS : 1) && !this.keeps(B.find(id)?.p)) this.sleep(id).catch(() => {}); });
    if (B.S.auto && !this.down) this.weigh(away, now);
    if (last || (B.S.auto && !this.down)) this.lighten(away.slice(1), now);
    B.tidy();
  }

  /** How many losses of the graphics process the engine still remembers, and `n` more of them. */
  losses(now = Date.now()) { return Math.max(0, this.lost.n - Math.floor((now - this.lost.at) / FORGET)); }
  lose(n, now = Date.now()) { this.lost = { n: this.losses(now) + n, at: now }; }

  /** Puts pages to sleep before their time while the pages out of sight are heavy: the one left longest ago first, and no more
      than it takes. `away` are those pages, but for the one left last. */
  lighten(away, now) {
    const { B } = this, mb = this.sizes(away);
    let sum = [...mb.values()].reduce((a, v) => a + v, 0);
    for (const [id, r] of [...away].reverse()) {
      if (sum <= LOT) return;
      if (now - r.seen < SOON || this.keeps(B.find(id)?.p)) continue;
      sum -= mb.get(id);
      this.sleep(id).catch(() => {});
    }
  }

  /** What pages, the settings and notes drew leaves its mark on two processes that stay: the bar's keeps pieces of it, some
      20 MB, and the driver in the graphics process some 40 after the settings and 75 after YouTube. Neither gives it back. So
      once nothing is open and the bar is at rest, each that kept much is ended, and a new one starts at once. The
      settings may stand open meanwhile; the bar says whether they are being used. */
  async renew(now = Date.now()) {
    const held = () => this.touched && !this.desk;
    const bar = this.spent('bar', this.process((m) => m.pid === this.barPid()), now), gpu = this.spent('gpu', this.graphics(), now);
    if (this.parts.gpu?.bare && now - this.parts.gpu.bare >= 8000 && !held()) this.quiet();
    if (held() || this.renewing || !(bar || gpu)) return;
    this.renewing = true;
    try {
      const still = () => !held() && !this.B.live.size && !this.B.shows;
      if (bar && await this.anew?.run(still)) return; // the graphics process has its turn once the bar let go of it
      if (gpu && this.losses(now) < 2) await this.anew?.graphics(still, () => { this.lose(1, now); this.ending = true; process.kill(gpu.pid); });
    } catch {} finally { this.renewing = false; }
  }

  /** Once after everything was closed. The process for sound would stay, with 6 MB, and is started again by the next sound. The
      browser's own scripts are only tidied when they need room, which the bar alone never makes them do: up to 20 MB. */
  quiet() {
    if (this.tidy) return;
    this.tidy = true;
    this.B.shield.putAway();
    try { const sound = app.getAppMetrics().find((m) => m.serviceName === 'audio.mojom.AudioService'); if (sound) process.kill(sound.pid); } catch {}
    collect();
  }

  /** Process `x`, when it holds much more than it took while there was only the bar. */
  spent(name, x, now) {
    const { B } = this, part = this.parts[name] ||= {};
    if (!x) return null;
    if (part.pid !== x.pid) Object.assign(part, { pid: x.pid, used: false, bare: 0 });
    if (B.live.size || [...B.windows.values()].some((W) => W.visible)) { part.used = true; part.bare = 0; return null; }
    if (!part.used) { if (!this.touched && !this.desk) part.least = Math.min(part.least || Infinity, x.mb); return null; }
    part.bare ||= now;
    return now - part.bare >= 8000 && x.mb > (part.least || LEAST[name]) + (this.desk ? DESK : EXTRA)[name] ? x : null;
  }

  process(is) { const x = app.getAppMetrics().find(is); return x && { pid: x.pid, mb: Math.min(x.memory.workingSetSize, x.memory.privateBytes || Infinity) / 1024 }; }
  graphics() { return this.process((m) => m.type === 'GPU'); }
  barPid() { return this.bar && !this.bar.isDestroyed() ? this.bar.getOSProcessId() : 0; }

  /** The person wants this site awake always. One hidden as a phone goes on as well: its sound, and what it waits for. */
  keeps(p) { return !!p && (!!p.keep || !!p.phone || !!this.B.S.awake[hostOf(p.url)]); }

  shared(wc) { return wc.isBeingCaptured(); }

  /** Something is going on in the page that would be lost, or that the person counts on: what it is, or an empty text.
      `asked` when the person puts it to sleep themselves. */
  busy(run, url, asked) {
    const { wc } = run;
    if (run.napping || wc.isDestroyed()) return 'It is already going to sleep';
    if (run.loading) return 'It is still loading';
    if (wc.isCurrentlyAudible()) return 'Something is playing in it';
    if (this.B.film?.on?.id === this.B.idOf(wc)) return 'Its film is in picture in picture';
    if (this.B.find(this.B.idOf(wc))?.p.phone) return 'It is open as a phone';
    if (this.shared(wc)) return 'It is being recorded or shared';
    if (!isWeb(url) || run.posted || run.kids > 0 || run.own.size || wc.isDevToolsOpened() || (wc.opener && !wc.opener.isDestroyed?.())) return 'It is in the middle of something';
    if (asked) return '';
    const { origin } = new URL(url), may = this.B.secret(this.B.idOf(wc)) ? {} : this.B.S.allowed;
    return ['notifications', 'camera', 'microphone'].some((w) => may[`${origin} ${w}`]) ? 'It may be waiting for a message' : ''; // it may be waiting for a message, or be in a call
  }

  async sleep(id, asked) {
    const { B } = this, run = B.live.get(id), p = B.find(id)?.p;
    if (!run || !p) return false;
    this.why = B.onScreen(id) ? 'It is on your screen now' : this.busy(run, p.url, asked);
    if (this.why) return false;
    const { wc } = run, h = wc.navigationHistory, rest = { fresh: run.fresh, tone: run.tone, thumb: run.thumb, scroll: run.scroll };
    if (!run.err) {
      const looks = await Promise.race([Promise.all(wc.mainFrame.framesInSubtree.map((f) => f.executeJavaScript(`(${look})(${!!run.wrote}, ${f === wc.mainFrame})`).catch(() => null))), new Promise((done) => setTimeout(done, 3000))]);
      if (!looks) { this.why = 'It does not answer'; return false; } // a page that hangs never says whether something was written in it
      if (looks.some((x) => x?.typed)) { this.why = 'You wrote something in it'; return false; }
      rest.origin = looks[0]?.origin; rest.store = looks[0]?.store; rest.video = looks[0]?.video;
    }
    if (B.live.get(id) !== run || B.onScreen(id) || this.busy(run, p.url, asked)) return false; // shown again meanwhile
    rest.url = p.url; rest.index = h.getActiveIndex(); rest.entries = h.getAllEntries();
    run.napping = true;
    return new Promise((done) => {
      const stay = () => { run.napping = false; this.why = 'It holds something unsaved'; run.seen = Date.now(); wc.removeListener('destroyed', gone); clearTimeout(late); done(false); }; // the page said it holds something unsaved
      const late = setTimeout(() => { this.why = 'It is taking long to close'; done(false); }, 5000); // it may still go, and `gone` has to hear of that
      const gone = () => {
        clearTimeout(late);
        if (B.live.get(id) === run) {
          B.live.delete(id);
          this.kept.set(id, rest);
          for (const W of B.windows.values()) { W.win?.contentView.removeChildView(run.view); if (W.full === id) { W.full = null; W.stretch(); } } // its film doesn't fill the screen any more when it wakes, and there would be no way out
          if (B.windowOf(id).visible && B.windowOf(id).view?.panes.includes(id)) B.present(false);
          B.changed();
          this.gone();
        }
        done(true);
      };
      run.stay = stay;
      wc.once('destroyed', gone);
      wc.close({ waitForBeforeUnload: true });
    });
  }

  /** What a second copy of page `id` needs to open at the same place, with the same history. */
  async like(id) {
    const run = this.B.live.get(id);
    if (!run) return this.kept.has(id) ? { ...this.kept.get(id) } : null;
    if (run.err || run.wc.isDestroyed()) return null;
    const h = run.wc.navigationHistory, at = { url: this.B.find(id)?.p.url, index: h.getActiveIndex(), entries: h.getAllEntries(), tone: run.tone, thumb: run.thumb, scroll: run.scroll };
    const x = await Promise.race([run.wc.executeJavaScript(`(${look})(false, true)`).catch(() => null), new Promise((done) => setTimeout(done, 600))]); // a page still loading doesn't answer
    return { ...at, origin: x?.origin, store: x?.store, video: x?.video };
  }

  /** Whether something that was typed in a page and not sent would be lost now. */
  async typed() {
    const frames = [...this.B.live.values()].filter((r) => r.wrote && !r.err && !r.wc.isDestroyed()).flatMap((r) => r.wc.mainFrame.framesInSubtree);
    const looks = await Promise.all(frames.map((f) => Promise.race([f.executeJavaScript(`(${look})(true, false)`).catch(() => null), new Promise((done) => setTimeout(done, 600))])));
    return looks.some((x) => x?.typed);
  }

  take(id) { const rest = this.kept.get(id); this.kept.delete(id); return rest; }
}

/** Runs inside the page. */
function look(wrote, top) {
  const all = (root, css, out = []) => { for (const e of root.querySelectorAll('*')) { if (e.matches(css)) out.push(e); if (e.shadowRoot) all(e.shadowRoot, css, out); } return out; };
  const search = (e) => /^(search|hidden|submit|button|checkbox|radio|range|color|image|reset)$/.test(e.type) || e.closest('[role=search],search') || /search|query|بحث/i.test([e.name, e.id, e.placeholder, e.getAttribute('aria-label')].join(' ')) || e.name === 'q';
  const typed = wrote && all(document, 'input,textarea,[contenteditable]').some((e) => ('value' in e ? !search(e) && e.value.trim() : e.isContentEditable && e.textContent.trim()));
  if (typed || !top) return { typed: !!typed };
  let store = null;
  try { if (sessionStorage.length) { store = JSON.stringify(Object.entries(sessionStorage)); if (store.length > 4e6) return { typed: true }; } } catch {}
  const v = [...document.querySelectorAll('video')].filter((x) => x.currentTime > 5 && x.duration > 60 && x.duration < 1e6 && !x.ended).sort((a, b) => b.clientWidth - a.clientWidth)[0];
  return { typed: false, origin: location.origin, store, video: v ? { t: v.currentTime, d: v.duration } : null };
}

/** Runs inside a page that woke up: its video goes on from where it was, once it is the same one. */
function goOn(t, d) {
  const end = Date.now() + 15000, id = setInterval(() => {
    const v = [...document.querySelectorAll('video')].find((x) => x.readyState > 0 && Math.abs(x.duration - d) < 2);
    if (v && v.currentTime < t - 3) v.currentTime = t;
    if (v || Date.now() > end) clearInterval(id);
  }, 250);
}

module.exports = { Naps, goOn };
