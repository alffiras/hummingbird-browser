'use strict';
/* Keeps sites from following the person around: requests to known ad and tracking companies are not sent, companies
   the person never visited can't leave cookies, and each page is told less about this PC (src/preload/veil.js). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Worker } = require('worker_threads');
const { app, ipcMain, session } = require('electron');
const { FiltersEngine, Request } = require('@ghostery/adblocker');
const { getDomain, getHostname } = require('tldts-experimental');
const { isWeb } = require('./address');

const LISTS = [
  ['https://easylist.to/easylist/', 'https://raw.githubusercontent.com/easylist/easylist/gh-pages/'], // the second is the same lists, for when the first is down
  ['easylist.txt', 'easyprivacy.txt'],
];
const DAYS = 86400000;

/* Sign-in pages and "are you human" checks look closely at a browser and turn away one that seems odd, so they see it as it is. */
const PLAIN = /^(accounts\.(google\.com|youtube\.com)|login\.(microsoftonline|live|microsoft)\.com|(appleid|idmsa)\.apple\.com|challenges\.cloudflare\.com|(.+\.)?(hcaptcha\.com|recaptcha\.net|arkoselabs\.com|funcaptcha\.com))$/;
const isPlain = (url) => PLAIN.test(getHostname(url) || '') || /^https:\/\/www\.google\.com\/recaptcha\//.test(url);
/* YouTube stops playing when it notices its own ads are blocked. */
const isAlone = (site) => site === 'youtube.com';

/* The fonts every Windows has, and the Arabic ones it adds. Any other font came with an app or was chosen, and the set of those is close to a name tag. */
const COMMON = /^(Arial( Black)?|Bahnschrift|Calibri|Cambria( Math)?|Candara|Comic Sans MS|Consolas|Constantia|Corbel|Courier New|Ebrima|Franklin Gothic Medium|Gabriola|Gadugi|Georgia|HoloLens MDL2 Assets|Impact|Ink Free|Javanese Text|Leelawadee UI|Lucida (Console|Sans Unicode)|Malgun Gothic|Marlett|Microsoft (Himalaya|JhengHei|New Tai Lue|PhagsPa|Sans Serif|Tai Le|Uighur|YaHei|Yi Baiti)|P?MingLiU|Mongolian Baiti|MS (P?Gothic|UI Gothic)|MV Boli|Myanmar Text|Nirmala|Palatino Linotype|Sans Serif Collection|Segoe .+|N?SimSun|Sitka|Sylfaen|Symbol|Tahoma|Times New Roman|Trebuchet MS|Verdana|Webdings|Wingdings|Yu Gothic|Arabic Typesetting|Sakkal Majalla|(Simplified|Traditional) Arabic|Urdu Typesetting|Andalus|Aldhabi)( (UI|Light|Semilight|Semibold|Fixed|Banner|Display|Heading|Small|Subheading|Text)|[-_].+)*$/;

const siteOf = (url) => (isWeb(url) ? getDomain(url) || getHostname(url) || '' : '');
const topOf = (d) => { try { return d.frame?.top?.url || ''; } catch { return ''; } };
const urlOf = (f) => { try { return f?.url || ''; } catch { return ''; } };

class Shield {
  constructor(B) {
    this.B = B;
    this.trusted = B.S.trusted ||= {}; // sites the person turned the protection off for
    this.file = path.join(app.getPath('userData'), 'block.bin');
    this.secret = crypto.randomBytes(16); // new at every start, so nothing made from it lasts
    this.load();
    this.cover(B.S.fonts || []);
    this.met = new Set();
    for (const x of [...B.past.list, ...B.S.pins, ...B.S.rooms.flatMap((r) => [...r.sites, ...r.pages])]) this.met.add(siteOf(x.url));
    app.on('web-contents-created', (e, wc) => wc.on('did-navigate', (_, url) => this.met.add(siteOf(url))));
    session.defaultSession.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, '../preload/veil.js') });
    this.watch(session.defaultSession);
    this.sweep(session.defaultSession).catch(() => {});
    ipcMain.on('veil', (e, href) => { try { e.returnValue = this.veil(e, String(href)); } catch { e.returnValue = null; } });
    ipcMain.handle('veil:hide', (e, href, seen) => this.hide(e, String(href), seen));
    if (app.isPackaged) { setTimeout(() => this.renew(), 60000); setInterval(() => this.renew(), 6 * 3600000); }
  }

  /* ---------- the lists ---------- */
  load() {
    for (const f of [this.file, path.join(__dirname, '../lists/block.bin')]) {
      try { this.engine = FiltersEngine.deserialize(new Uint8Array(fs.readFileSync(f))); return; } catch {} // none yet, or made by another version
    }
    this.engine = FiltersEngine.empty();
  }

  /** New trackers appear all the time, so the lists are fetched again every three days. */
  async renew() {
    try { if (Date.now() - fs.statSync(this.file).mtimeMs < 3 * DAYS) return; } catch {}
    const from = session.fromPartition('lists');
    for (const base of LISTS[0]) {
      try {
        const texts = await Promise.all(LISTS[1].map(async (n) => { const r = await from.fetch(base + n, { credentials: 'omit', signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(r.status); return r.text(); }));
        await new Promise((done, fail) => { const w = new Worker(path.join(__dirname, 'lists.js'), { workerData: { texts, to: this.file } }); w.once('message', done); w.once('error', fail); w.once('exit', () => fail(new Error('stopped'))); });
        this.load();
        return;
      } catch {} // the lists it has stay in use
    }
  }

  /* ---------- which pages it looks after ---------- */
  off(site) { return !!this.trusted[site]; }
  guards(url) { const s = siteOf(url); return !!s && !this.off(s); }
  trust(url) { const s = siteOf(url); if (!s) return; if (this.off(s)) delete this.trusted[s]; else this.trusted[s] = true; this.B.save(); }

  /** Pages see only the fonts every Windows has. Each other one gets a stand-in that holds no letters, so a page moves on to
      its next choice, as on a PC without it. A font that a site brings itself still works. */
  cover(fonts) {
    const own = [...new Set(fonts)].filter((f) => typeof f === 'string' && !COMMON.test(f)).slice(0, 3000);
    this.fonts = own.map((f) => `@font-face{font-family:"${f.replace(/["\\\n]/g, '\\$&')}";src:local("Arial"),local("DejaVu Sans");unicode-range:U+10FFFD}`).join('');
  }

  /* ---------- requests and cookies ---------- */
  ask(d, page) {
    const r = Request.fromRawDetails({ requestId: String(d.id), url: d.url, type: d.resourceType || 'other', sourceUrl: page });
    if (r.type === 'other') r.guessTypeOfRequest();
    return r;
  }

  watch(ses) {
    const all = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] };
    ses.webRequest.onBeforeRequest(all, (d, done) => {
      if (d.resourceType === 'mainFrame') return done({});
      const page = topOf(d) || d.referrer, site = siteOf(page); // a site's background worker has no frame, only a referrer
      if (!site || this.off(site) || isAlone(site)) return done({});
      let answer = {};
      try {
        const own = d.resourceType === 'subFrame' ? page : urlOf(d.frame);
        const { match, redirect } = this.engine.match(this.ask(d, isWeb(own) ? own : page));
        if (redirect) answer = { redirectURL: redirect.dataUrl }; else if (match) answer = { cancel: true };
      } catch {}
      done(answer);
    });
    ses.webRequest.onHeadersReceived(all, (d, done) => {
      if (d.resourceType === 'mainFrame' || !d.responseHeaders) return done({});
      const key = Object.keys(d.responseHeaders).find((k) => k.toLowerCase() === 'set-cookie');
      if (!key || !this.stranger(d.url, topOf(d) || d.referrer)) return done({});
      const responseHeaders = { ...d.responseHeaders }, keep = responseHeaders[key].filter((c) => /;\s*partitioned\s*(;|$)/i.test(c)); // these only work on the one site they were made on
      if (keep.length) responseHeaders[key] = keep; else delete responseHeaders[key];
      done({ responseHeaders });
    });
  }

  /** Another company inside a page, whose own site the person has never opened. Sign-ins come from sites they did open. */
  stranger(url, page) {
    const site = siteOf(url), top = siteOf(page);
    return !!site && !!top && site !== top && !this.met.has(site) && !this.off(top);
  }

  /** Cookies that such companies left before this version, removed once. */
  async sweep(ses) {
    if (this.B.S.swept) return;
    this.B.S.swept = true;
    this.B.save();
    for (const c of await ses.cookies.get({})) {
      const host = c.domain.replace(/^\./, ''), url = `http${c.secure ? 's' : ''}://${host}${c.path}`;
      if (!this.met.has(siteOf(url))) await ses.cookies.remove(url, c.name).catch(() => {});
    }
  }

  /* ---------- what each page is told ---------- */
  veil(e, href) {
    const f = e.senderFrame, top = f && f.parent ? urlOf(f.top) : href, site = siteOf(top), own = isWeb(href) ? href : top;
    if (!site || this.off(site)) return null;
    const plain = isPlain(own) || isPlain(top);
    return {
      seed: plain ? 0 : crypto.createHmac('sha256', this.secret).update(site).digest().readUInt32LE(0) || 1,
      hide: !isAlone(site), mute: !!f?.parent && this.stranger(own, top), fonts: plain ? '' : this.fonts,
    };
  }

  /** The style that closes the gaps where ads were. */
  hide(e, href, seen) {
    const f = e.senderFrame, top = f?.parent ? urlOf(f.top) : href, url = isWeb(href) ? href : top;
    if (!f || !this.guards(top) || isAlone(siteOf(top))) return '';
    const list = (v) => (Array.isArray(v) ? v.slice(0, 5000).filter((x) => typeof x === 'string') : []);
    const { active, styles } = this.engine.getCosmeticsFilters({
      url, hostname: getHostname(url) || '', domain: getDomain(url) || '', classes: list(seen?.classes), ids: list(seen?.ids), hrefs: list(seen?.hrefs),
      getBaseRules: !!seen?.first, getRulesFromHostname: !!seen?.first, getInjectionRules: false, getExtendedRules: false, getRulesFromDOM: true,
    });
    return active === false ? '' : styles;
  }
}

module.exports = { Shield, siteOf };
