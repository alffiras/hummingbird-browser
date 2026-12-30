'use strict';
/* Keeps the browser new without anyone doing anything. A new version is fetched in the background and put in place when
   the browser is closed, when the person presses Update, or while nobody is at the PC and nothing would be lost. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { app, BrowserWindow, powerMonitor, session } = require('electron');
const { newer, said } = require('./version');

const FROM = (!app.isPackaged && process.env.HUMMINGBIRD_UPDATES) || 'https://api.github.com/repos/alffiras/hummingbird-browser/releases/latest';
const HOUR = 3600000, AWAY = 20 * 60; // seconds without a key or the mouse

class Update {
  constructor(B, { toast, news, send }) {
    this.B = B; this.toast = toast; this.send = send; this.at = null; this.tries = 0; this.patience = 60000; this.ready = null; this.told = false; /* the button beside the circle says it (src/ui/tell.js) */ this.busy = false; this.started = false;
    this.dir = path.join(app.getPath('userData'), 'updates');
    const was = B.S.version, now = app.getVersion();
    if (was !== now) { B.S.version = now; B.save(); if (was && newer(now, was) && !news.waiting) this.whenSeen(() => toast(`Updated to ${said(now)}`)); } // with something new to see, a button beside the circle offers it (news.js)
    this.held = this.here(); // fetched before, and not in place yet: whoever only shuts the PC down never quits the browser, and it would be fetched at every start
    if (!this.held) try { fs.rmSync(this.dir, { recursive: true, force: true }); } catch {} // the one that brought this version; still open for a moment, it goes next time
    if (!app.isPackaged || process.platform !== 'win32') return;
    setTimeout(() => this.look(), 60000);
    setInterval(() => { this.tries = 0; if (Date.now() > (this.later || 0)) this.look(); }, 4 * HOUR);
    setInterval(() => { if (this.ready && this.free()) this.install(true); }, 60000);
    app.on('quit', () => { if (this.ready) this.install(false); });
  }

  /** What was fetched and is newer than this version: { version, name, file, sum, size }, or null. */
  here() {
    try {
      const x = JSON.parse(fs.readFileSync(path.join(this.dir, 'ready.json'), 'utf8')), file = path.join(this.dir, path.basename(String(x.file)));
      return /^\d+\.\d+\.\d+$/.test(x.version) && newer(x.version, app.getVersion()) && /^[0-9a-f]{64}$/.test(x.sum) && fs.statSync(file).size === x.size ? { version: x.version, name: String(x.name).slice(0, 40), file, sum: x.sum, size: x.size, bad: +x.bad || 0 } : null;
    } catch { return null; }
  }
  /** Takes that one, when it is still what was asked for to the last byte. `sum`: what the release says it has to be. */
  async take(sum) {
    const x = this.held;
    this.held = null;
    if (!x || x.sum !== sum) return false;
    try { const hash = crypto.createHash('sha256'); for await (const part of fs.createReadStream(x.file)) hash.update(part); if (hash.digest('hex') !== x.sum) return false; } catch { return false; }
    this.got(x);
    return true;
  }
  got(x) {
    this.ready = x; this.tries = 0;
    this.tell({ is: 'ready', version: x.name });
    this.whenSeen(() => { if (this.ready?.version === x.version) { this.told = true; this.B.changed(); } });
  }
  note(x) { try { fs.writeFileSync(path.join(this.dir, 'ready.json'), JSON.stringify({ ...x, file: path.basename(x.file) })); } catch {} }

  /** Waits until the person is using the browser, so nothing appears over a game or a film. */
  whenSeen(f) { if (BrowserWindow.getFocusedWindow()) f(); else app.once('browser-window-focus', () => setTimeout(f, 800)); }

  /** What it is doing, for the settings while they are open: { is: 'coming', version, part } with part from 0 to 1, 'ready' or 'failed'. */
  tell(at) { this.at = at; this.send('update-at', at); }

  /** Looks for a newer version, and says what it found: 'new' while it is being fetched, 'same', 'off' without a connection. */
  look() { return this.busy ? Promise.resolve('new') : this.looking ||= this.seek().finally(() => { this.looking = null; }); }
  async seek() {
    try {
      const from = session.fromPartition('updates'), get = (url, headers, signal) => from.fetch(url, { credentials: 'omit', headers, signal });
      const r = await get(FROM, { accept: 'application/vnd.github+json' }, AbortSignal.timeout(20000));
      if (!r.ok) return 'off';
      const { tag_name = '', name = '', assets = [] } = await r.json(), version = /^v(\d+\.\d+\.\d+)$/.exec(tag_name)?.[1];
      if (!version || !newer(version, this.ready?.version || app.getVersion())) return 'same';
      const file = assets.find((a) => a.name === `Hummingbird-Browser-Setup-${version}.exe`), sum = /^sha256:([0-9a-f]{64})$/.exec(file?.digest || '')?.[1];
      if (!sum) return 'same';
      if (this.held?.version === version && await this.take(sum)) return 'new';
      this.fetch(version, file, sum, get, /^Hummingbird Browser (\d+\.\d+(?:\.\d+)?)$/.exec(name)?.[1] || said(version)); // the release's title is what people call it
      return 'new';
    } catch { return 'off'; } // offline: it looks again later
  }

  async fetch(version, file, sum, get, name) {
    const to = path.join(this.dir, file.name), stop = new AbortController();
    let quiet, had = 0, said_ = 0;
    const alive = () => { clearTimeout(quiet); quiet = setTimeout(() => stop.abort(), this.patience); }; // a connection that broke off, or a PC that slept, can stay silent for ever
    this.busy = true; this.tell({ is: 'coming', version: name, part: 0 }); alive();
    try {
      const got = await get(file.browser_download_url, undefined, stop.signal), all = file.size || +got.headers.get('content-length') || 0;
      if (!got.ok) throw new Error(`${got.status}`);
      fs.mkdirSync(this.dir, { recursive: true });
      const hash = crypto.createHash('sha256'), seen = (n) => { alive(); had += n; const part = all ? Math.min(1, had / all) : 0; if (Math.floor(part * 100) > said_) { said_ = Math.floor(part * 100); this.tell({ is: 'coming', version: name, part }); } };
      await pipeline(Readable.fromWeb(got.body), async function* (parts) { for await (const p of parts) { seen(p.length); hash.update(p); yield p; } }, fs.createWriteStream(to), { signal: stop.signal });
      if (hash.digest('hex') !== sum) throw new Error('cut short or changed on the way');
      const x = { version, name, file: to, sum, size: fs.statSync(to).size, bad: 0 };
      for (const f of fs.readdirSync(this.dir)) if (f !== file.name) fs.rmSync(path.join(this.dir, f), { force: true }); // an older one that never got its turn
      this.note(x); this.got(x);
    } catch {
      fs.rmSync(to, { force: true });
      this.tell({ is: 'failed', version: name });
      if (++this.tries < 3) setTimeout(() => this.look(), 5 * 60000).unref(); // then it waits for its usual time
    } finally { clearTimeout(quiet); this.busy = false; }
  }

  /** Nobody is here, and nothing playing, downloading or half written would be lost. */
  free() {
    if (powerMonitor.getSystemIdleTime() < AWAY || this.B.loads.size) return false;
    return ![...this.B.live.values()].some((r) => r.wrote || r.wc.isDestroyed() || r.wc.isCurrentlyAudible() || r.wc.isBeingCaptured());
  }

  install(open) {
    if (this.started) return;
    this.started = true;
    this.run(this.ready.file, open ? ['/S', '/RUN'] : ['/S']);
  }

  /** The installer unpacks first, then closes the browser, so it is away for only a moment. */
  run(file, args) {
    const x = this.ready, back = () => { if (!this.started) return; this.started = this.told = false; this.ready = this.at = null; if (x && ++x.bad < 4) { this.held = x; this.later = Date.now() + 3 * HOUR; this.note(x); } this.B.changed(); }; // blocked, or no room on the disk: the same file is tried again later, and only after some times fetched anew
    spawn(file, args, { detached: true, stdio: 'ignore', cwd: this.dir /* not the folder that is about to be replaced */ }).on('error', back).on('exit', () => { if (this.started && !this.B.quitting) { back(); this.toast('The update could not be put in place. It will be tried again later'); } }).unref(); // one that works closes the browser before it is done
  }
}

module.exports = { Update };
