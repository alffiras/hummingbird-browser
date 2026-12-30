'use strict';
/* Keeps sites from following the person around: requests to known ad and tracking companies are not sent, a company
   inside another one's page has no cookies, links are cleaned (links.js), and each page is told less about this PC
   (src/preload/veil.js). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const { app, ipcMain, session, utilityProcess, webContents } = require('electron');
const { getDomain, getHostname } = require('tldts-experimental');
const { isWeb } = require('./address');
const { Links } = require('./links');
const { ownAgent } = require('./agent');

const LISTS = [
  ['https://easylist.to/easylist/', 'https://raw.githubusercontent.com/easylist/easylist/gh-pages/'], // the second is the same lists, for when the first is down
  ['easylist.txt', 'easyprivacy.txt'],
];
const DAYS = 86400000;

/* Sign-in pages and "are you human" checks look closely at a browser and turn away one that seems odd, so they see it as it is. */
const PLAIN = /^(accounts\.(google\.com|youtube\.com)|login\.(microsoftonline|live|microsoft)\.com|(appleid|idmsa)\.apple\.com|challenges\.cloudflare\.com|(.+\.)?(hcaptcha\.com|recaptcha\.net|arkoselabs\.com|funcaptcha\.com))$/;
const isPlain = (url) => PLAIN.test(getHostname(url) || '') || /^https:\/\/www\.google\.com\/recaptcha\//.test(url);
/* Sites of one owner, which sign in to each other. To the person they are one site. */
const FAMILIES = [
  'google.com youtube.com gmail.com googleusercontent.com youtube-nocookie.com', 'microsoft.com live.com office.com office365.com microsoftonline.com outlook.com sharepoint.com onedrive.com bing.com msn.com skype.com cloud.microsoft',
  'facebook.com messenger.com instagram.com threads.com threads.net', 'apple.com icloud.com', 'x.com twitter.com', 'adobe.com behance.net', 'atlassian.com atlassian.net trello.com bitbucket.org', 'zoom.us zoom.com', 'yahoo.com aol.com',
].map((f) => f.split(' '));
const familyOf = (site) => FAMILIES.find((f) => f.includes(site))?.[0] || (/^google\.(com?\.)?[a-z]{2}$/.test(site) ? 'google.com' : /^amazon\.(com?\.)?[a-z]{2,3}$/.test(site) ? 'amazon.com' : site);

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
    this.links = new Links();
    this.goal = new WeakMap(); // page -> the address it is on its way to
    this.shut = new Set(); // sites with the protection off in the private room, forgotten with it
    this.cover(B.S.fonts || []);
    this.met = new Set(); // sites the person has been on
    for (const x of [...B.past.list, ...B.S.pins, ...B.inFolders(), ...B.S.rooms.flatMap((r) => [...r.sites, ...r.pages])]) this.met.add(siteOf(x.url));
    B.S.passed ||= {}; // sites that only passed the person on to another
    app.on('web-contents-created', (e, wc) => wc.on('did-navigate', (_, url) => { if (wc.session === session.defaultSession) this.met.add(siteOf(url)); }));
    this.sweep(session.defaultSession).catch(() => {});
    this.guard(session.defaultSession);
    ipcMain.on('veil', (e, href) => { try { e.returnValue = this.veil(e, String(href)); } catch { e.returnValue = null; } });
    ipcMain.handle('veil:held', (e) => this.B.live.get(this.B.idOf(e.sender))?.held); // answers when the page is opened
    ipcMain.handle('veil:hide', (e, href, seen) => this.hide(e, String(href), seen));
    if (app.isPackaged) { setTimeout(() => this.renew(), 60000); setInterval(() => this.renew(), 6 * 3600000); }
  }

  /** Looks after everything opened in `ses`. */
  guard(ses, own = this.B.S.parts ||= {}) {
    ses.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, '../preload/veil.js') });
    this.watch(ses, own);
  }

  /* ---------- the lists ---------- */
  /** They take 7 MB and are only needed while there are pages, so they are read when the first one opens, in some 50 ms, and put away after the last. */
  get engine() {
    if (this.lists) return this.lists;
    const { FiltersEngine } = require('@ghostery/adblocker');
    for (const f of [this.file, path.join(__dirname, '../lists/block.bin')]) {
      try { return this.lists = FiltersEngine.deserialize(new Uint8Array(fs.readFileSync(f))); } catch {} // none yet, or made by another version
    }
    return this.lists = FiltersEngine.empty();
  }
  putAway() { this.lists = null; }

  /** New trackers appear all the time, so the lists are fetched again every three days. */
  async renew() {
    try { if (Date.now() - fs.statSync(this.file).mtimeMs < 3 * DAYS) return; } catch {}
    const from = session.fromPartition('lists'), files = LISTS[1].map((n) => `${this.file}.${n}`);
    for (const base of LISTS[0]) {
      try {
        await Promise.all(LISTS[1].map(async (n, i) => { const r = await from.fetch(base + n, { credentials: 'omit', signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(r.status); await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(files[i])); }));
        await new Promise((done, fail) => { utilityProcess.fork(path.join(__dirname, 'lists.js'), [this.file, ...files], { serviceName: 'Hummingbird Lists', stdio: 'ignore' }).once('exit', (code) => (code ? fail(new Error('stopped')) : done())); });
        this.putAway();
        return;
      } catch {} finally { for (const f of files) fs.promises.rm(f, { force: true }).catch(() => {}); } // the lists it has stay in use
    }
  }

  /* ---------- which pages it looks after ---------- */
  off(site) { return !!this.trusted[site] || this.shut.has(site); }
  guards(url) { const s = siteOf(url); return !!s && !this.off(s); }
  trust(url, secret) {
    const s = siteOf(url);
    if (!s) return;
    if (this.off(s)) { this.shut.delete(s); if (!secret) delete this.trusted[s]; } else if (secret) this.shut.add(s); else this.trusted[s] = true;
    this.B.save();
  }

  /** Pages see only the fonts every Windows has. Each other one gets a stand-in that holds no letters, so a page moves on to
      its next choice, as on a PC without it. A font that a site brings itself still works. */
  cover(fonts) {
    const own = [...new Set(fonts)].filter((f) => typeof f === 'string' && !COMMON.test(f)).slice(0, 3000);
    this.fonts = own.map((f) => `@font-face{font-family:"${f.replace(/["\\\n]/g, '\\$&')}";src:local("Arial"),local("DejaVu Sans");unicode-range:U+10FFFD}`).join('');
  }

  /* ---------- requests and cookies ---------- */
  ask(d, page) {
    const { Request } = require('@ghostery/adblocker');
    const r = Request.fromRawDetails({ requestId: String(d.id), url: d.url, type: d.resourceType || 'other', sourceUrl: page });
    if (r.type === 'other') r.guessTypeOfRequest();
    return r;
  }

  /** The same for a picture that the browser itself fetches for a page. */
  refuses(url, page) { const site = siteOf(page); return !!site && !this.off(site) && !isAlone(site) && this.engine.match(this.ask({ id: 0, url, resourceType: 'image' }, page)).match; }

  /** `own` remembers, for each company, the cookies that work on one site only, by name. */
  watch(ses, own) {
    const all = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, net = ses.webRequest;
    net.onBeforeRequest(all, (d, done) => {
      let answer = {};
      try {
        if (d.resourceType === 'mainFrame') { if (!this.lists) setImmediate(() => this.engine); const run = this.B.live.get(this.B.idOf(d.webContents)); if (run) run.posted = d.method === 'POST'; if (d.webContents) this.goal.set(d.webContents, d.url); /* where it is on its way to now */ const redirectURL = this.route(d); if (redirectURL) answer = { redirectURL }; }
        else {
          const page = topOf(d) || d.referrer, site = siteOf(page); // a site's background worker has no frame, only a referrer
          if (site && !this.off(site) && !isAlone(site)) {
            const from = d.resourceType === 'subFrame' ? page : urlOf(d.frame), { match, redirect } = this.engine.match(this.ask(d, isWeb(from) ? from : page));
            if (redirect || match) this.count();
            if (redirect) answer = { redirectURL: redirect.dataUrl }; else if (match) answer = { cancel: true };
          }
        }
      } catch {}
      done(answer);
    });

    net.onBeforeSendHeaders(all, (d, done) => {
      const requestHeaders = d.requestHeaders, page = topOf(d) || d.referrer;
      const name = ownAgent(d.url);
      this.B.phones?.headers(d, requestHeaders);
      if (name) requestHeaders['User-Agent'] = name;
      if (this.off(siteOf(d.resourceType === 'mainFrame' ? d.url : page))) return done({ requestHeaders });
      requestHeaders['Sec-GPC'] = '1'; // "do not sell or share my data", which sites must follow in some countries
      const key = Object.keys(requestHeaders).find((k) => k.toLowerCase() === 'cookie');
      if (key && d.resourceType !== 'mainFrame' && this.outsider(d.url, page)) {
        const names = own[siteOf(d.url)] || [], keep = requestHeaders[key].split(/;\s*/).filter((c) => names.includes(c.split('=')[0]));
        if (keep.length) requestHeaders[key] = keep.join('; '); else delete requestHeaders[key];
      }
      done({ requestHeaders });
    });

    net.onHeadersReceived(all, (d, done) => {
      if (d.resourceType === 'mainFrame') this.links.answered(d.url);
      if (d.resourceType === 'mainFrame' || !d.responseHeaders) return done({});
      const key = Object.keys(d.responseHeaders).find((k) => k.toLowerCase() === 'set-cookie');
      if (!key || !this.outsider(d.url, topOf(d) || d.referrer)) return done({});
      const responseHeaders = { ...d.responseHeaders }, keep = responseHeaders[key].filter((c) => /;\s*partitioned\s*(;|$)/i.test(c)); // these only work on the one site they were made on
      if (keep.length) {
        responseHeaders[key] = keep;
        const site = siteOf(d.url);
        own[site] = [...new Set([...(own[site] || []), ...keep.map((c) => c.split('=')[0].trim())])].slice(-40);
        if (ses === session.defaultSession) this.B.save();
      } else delete responseHeaders[key];
      done({ responseHeaders });
    });

    net.onBeforeRedirect(all, (d) => {
      const site = siteOf(d.url);
      if (d.resourceType === 'mainFrame' && ses === session.defaultSession && site !== siteOf(d.redirectURL) && !this.met.has(site)) { this.B.S.passed[site] = 1; this.B.save(); }
    });
  }

  /** The settings show how many were stopped. Saved now and then, since a page can hold dozens. */
  count() { this.B.S.stopped++; this.later ||= setTimeout(() => { this.later = 0; this.B.save(); }, 60000).unref(); }

  /** A page about to open: where to go instead, if anywhere. */
  route(d) {
    if (d.method !== 'GET' || this.off(siteOf(d.url))) return '';
    const to = this.links.better(d.url, siteOf(d.referrer) === siteOf(d.url));
    if (to === d.url) return '';
    this.links.lifted(d.url, to, (plain) => { const wc = webContents.fromId(d.webContentsId); if (wc?.isLoadingMainFrame() && this.goal.get(wc) === new URL(to).href) wc.loadURL(plain).catch(() => {}); });
    return to;
  }

  /** Another company inside a page. Sign-in frames and "are you human" checks are let through, or nobody could sign in. */
  outsider(url, page) {
    const site = siteOf(url), top = siteOf(page);
    return !!site && !!top && familyOf(site) !== familyOf(top) && !isPlain(url) && !this.off(top);
  }

  /** At every start: what was left by sites that only passed the person on. Once: what other companies left before version 1.5. */
  async sweep(ses) {
    const { S } = this.B, passed = S.passed, all = !S.swept;
    S.passed = {}; S.swept = true;
    this.B.save();
    if (!all && !Object.keys(passed).length) return;
    for (const c of await ses.cookies.get({})) {
      const url = `http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path}`, site = siteOf(url);
      if (!this.met.has(site) && (all || passed[site])) await ses.cookies.remove(url, c.name).catch(() => {});
    }
  }

  /* ---------- what each page is told ---------- */
  veil(e, href) {
    const f = e.senderFrame, top = f && f.parent ? urlOf(f.top) : href, site = siteOf(top), own = isWeb(href) ? href : top;
    const agent = ownAgent(own), run = this.B.live.get(this.B.idOf(e.sender)), hold = !!run?.held, kept = !f?.parent && run?.store, store = kept && href.startsWith(`${kept.origin}/`) ? kept.data : undefined;
    const no = f?.parent ? undefined : this.refused(e.sender.session, own);
    const phone = !!run?.start, loud = phone ? this.B.find(this.B.idOf(e.sender))?.p.loud ?? 1 : undefined;
    if (!site || this.off(site)) return { agent, store, hold, no, phone, loud };
    const plain = isPlain(own) || isPlain(top);
    return {
      agent, store, hold, no, phone, loud,
      seed: plain ? 0 : crypto.createHmac('sha256', this.secret).update(site).digest().readUInt32LE(0) || 1,
      hide: !isAlone(site), mute: !!f?.parent && this.outsider(own, top), fonts: plain ? '' : this.fonts,
    };
  }

  /** What the person refused this site. */
  refused(ses, url) {
    const { origin } = new URL(url), all = (ses === session.defaultSession ? this.B.S.allowed : this.B.hush) || {}; // the private room's own answers
    return Object.keys(all).filter((k) => !all[k] && k.startsWith(`${origin} `)).flatMap((k) => { const want = k.slice(origin.length + 1); return want === 'both' ? ['camera', 'microphone'] : want; });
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
