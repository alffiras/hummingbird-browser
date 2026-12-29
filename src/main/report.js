'use strict';
/* A bug or an idea that someone sends from the browser (src/ui/report.js). It goes to an address that puts it in a private list;
   nobody needs an account, and nothing goes along but what the person was shown. What can't go out now is kept on the PC and goes by itself later. */
const fs = require('fs'), os = require('os'), path = require('path');
const { randomUUID } = require('crypto');
const { app, nativeImage, screen, session } = require('electron');
const { said } = require('./version');
const { shoot } = require('./shot');

const TO = (!app.isPackaged && process.env.HUMMINGBIRD_REPORTS) || 'https://hummingbird-reports.vercel.app/api/report';
const HOUR = 36e5, MOST = 3e6; // letters of a picture; the address takes some more, but not twice that
const cut = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

class Report {
  constructor(B, over) {
    this.does = {
      /** What is seen of the bar and the windows it opens, without anything behind them. */
      shotBar: async ({ x, y, w, h }) => { const i = await shoot(over.webContents, { x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h) }).catch(() => null); return i && !i.isEmpty() ? i.toDataURL() : ''; },
      shotPage: async (id) => { const run = B.live.get(id), i = run && await shoot(run.wc).catch(() => null); return i && !i.isEmpty() ? small(i) : ''; },
      reportWith: () => { const { size, scaleFactor: k } = B.display(); return `Hummingbird ${said(app.getVersion())}, ${windows()}, screen ${Math.round(size.width * k)} × ${Math.round(size.height * k)} at ${Math.round(k * 100)}%`; },
      /** 'sent', 'kept' for later, 'refused', or 'off' when it can be neither sent nor kept. */
      sendReport: async (r) => {
        const from = cut(r?.from, 80).trim();
        if (B.S.reporter !== from) { B.S.reporter = from; B.changed(); }
        let picture = cut(r.picture, 4e7);
        if (picture.length > MOST) picture = small(nativeImage.createFromDataURL(picture));
        const id = randomUUID(), body = JSON.stringify({ id, part: cut(r.part, 80), text: cut(r.text, 5000), from, about: cut(r.about, 300), page: cut(r.page, 2000), picture }), is = await this.post(body);
        if (is === 'sent') this.again();
        if (is !== 'later') return is;
        try { await fs.promises.mkdir(this.dir, { recursive: true }); if (this.kept().length >= 20) return 'off'; await fs.promises.writeFile(path.join(this.dir, `${Date.now()}-${id}.json`), body); return 'kept'; } catch { return 'off'; }
      },
    };
    this.dir = path.join(app.getPath('userData'), 'reports'); // those that could not go out yet
    setTimeout(() => this.again(), 2 * 60000).unref(); setInterval(() => this.again(), HOUR).unref();
  }

  async post(body) {
    try {
      const a = await session.fromPartition('updates').fetch(TO, { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(40000), body });
      return a.status === 201 ? 'sent' : [400, 413].includes(a.status) ? 'refused' : 'later';
    } catch { return 'later'; }
  }
  kept() { try { return fs.readdirSync(this.dir).filter((n) => n.endsWith('.json')).sort(); } catch { return []; } }
  /** Sends what is waiting, the oldest first, until one doesn't go. The number in each keeps one from being listed twice. */
  async again() {
    if (this.busy) return;
    this.busy = true;
    try {
      for (const n of this.kept()) {
        const f = path.join(this.dir, n);
        if (Date.now() - parseInt(n, 10) < 60 * 24 * HOUR && await this.post(await fs.promises.readFile(f, 'utf8')) === 'later') break;
        await fs.promises.rm(f, { force: true });
      }
    } catch {} finally { this.busy = false; }
  }
}

/** Large enough to read what is on it. */
const small = (i) => { const w = i.getSize().width; return `data:image/jpeg;base64,${(w > 1600 ? i.resize({ width: 1600, quality: 'best' }) : i).toJPEG(82).toString('base64')}`; };
const windows = () => { const n = +os.release().split('.')[2]; return process.platform !== 'win32' ? os.type() : `Windows ${n >= 22000 ? 11 : 10} (${n})`; };

module.exports = { Report };
