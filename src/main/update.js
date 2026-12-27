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
  constructor(B, { toast, news }) {
    this.B = B; this.toast = toast; this.ready = null; this.told = false; /* the button beside the circle says it (src/ui/tell.js) */ this.busy = false; this.started = false;
    this.dir = path.join(app.getPath('userData'), 'updates');
    const was = B.S.version, now = app.getVersion();
    if (was !== now) { B.S.version = now; B.save(); if (was && newer(now, was) && !news.waiting) this.whenSeen(() => toast(`Updated to ${said(now)}`)); } // with something new to see, a button beside the circle offers it (news.js)
    try { fs.rmSync(this.dir, { recursive: true, force: true }); } catch {} // the one that brought this version; still open for a moment, it goes next time
    if (!app.isPackaged || process.platform !== 'win32') return;
    setTimeout(() => this.look(), 60000);
    setInterval(() => this.look(), 4 * HOUR);
    setInterval(() => { if (this.ready && this.free()) this.install(true); }, 60000);
    app.on('quit', () => { if (this.ready) this.install(false); });
  }

  /** Waits until the person is using the browser, so nothing appears over a game or a film. */
  whenSeen(f) { if (BrowserWindow.getFocusedWindow()) f(); else app.once('browser-window-focus', () => setTimeout(f, 800)); }

  /** Looks for a newer version, and says what it found: 'new' while it is being fetched, 'same', 'off' without a connection. */
  async look() {
    if (this.busy) return 'new';
    this.busy = true;
    try {
      const from = session.fromPartition('updates'), get = (url, headers) => from.fetch(url, { credentials: 'omit', headers });
      const r = await get(FROM, { accept: 'application/vnd.github+json' });
      if (!r.ok) return 'off';
      const { tag_name = '', assets = [] } = await r.json(), version = /^v(\d+\.\d+\.\d+)$/.exec(tag_name)?.[1];
      if (!version || !newer(version, this.ready?.version || app.getVersion())) return 'same';
      const file = assets.find((a) => a.name === `Hummingbird-Browser-Setup-${version}.exe`), sum = /^sha256:([0-9a-f]{64})$/.exec(file?.digest || '')?.[1];
      if (!sum) return 'same';
      this.fetch(version, file, sum, get);
      return 'new';
    } catch { return 'off'; } finally { if (!this.fetching) this.busy = false; } // offline: it looks again later
  }

  async fetch(version, file, sum, get) {
    this.fetching = true;
    try {
      const got = await get(file.browser_download_url);
      if (!got.ok) return;
      fs.mkdirSync(this.dir, { recursive: true });
      const to = path.join(this.dir, file.name), hash = crypto.createHash('sha256');
      await pipeline(Readable.fromWeb(got.body), async function* (parts) { for await (const p of parts) { hash.update(p); yield p; } }, fs.createWriteStream(to));
      if (hash.digest('hex') !== sum) { fs.rmSync(to, { force: true }); return; } // cut short or changed on the way
      this.ready = { version, file: to };
      this.whenSeen(() => { if (this.ready?.version === version) { this.told = true; this.B.changed(); } });
    } catch {} finally { this.busy = this.fetching = false; } // cut off: it looks again later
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
    const back = () => { if (!this.started) return; this.started = this.told = false; this.ready = null; this.B.changed(); }; // gone, blocked, or no room on the disk: it is fetched again later
    spawn(file, args, { detached: true, stdio: 'ignore', cwd: this.dir /* not the folder that is about to be replaced */ }).on('error', back).on('exit', () => { if (this.started && !this.B.quitting) { back(); this.toast('The update could not be put in place. It will be tried again later'); } }).unref(); // one that works closes the browser before it is done
  }
}

module.exports = { Update };
