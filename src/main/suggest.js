'use strict';
const { app, session } = require('electron');
const { isWeb, hostOf, siteName, toAddress } = require('./address');
const { engine } = require('./engines');
const { popular, byHost } = require('./popular');

/* The chosen search completes what is typed. It is asked from a separate, empty session, so it never sees who is signed in.
   In the private room nobody is asked, neither for words nor for the picture of a site: what is typed there leaves the computer only with Enter. */
const TRY = !app.isPackaged && process.env.HUMMINGBIRD_SUGGEST; // the tests answer for themselves
const TEST = { words: `${TRY}/complete?q=`, icon: (host) => `${TRY}/icon?domain=${host}` };

class Suggest {
  constructor(B, icons) { this.B = B; this.icons = icons; this.kept = new Map(); this.pictures = new Map(); }

  get from() { return TRY ? TEST : engine(this.B.S.engine); }
  get quiet() { return !this.B.S.hints || !!this.B.room().secret; }
  get session() { return this.own ||= session.fromPartition('suggestions'); }
  site({ name, url, exact }) { return { name, url, exact: !!exact, icon: this.B.S.hosts[hostOf(url)] || '' }; }

  /** Known at once, without asking anyone. */
  quick(text) { return popular(text).map((x) => this.site(x)); }

  /** An address, a mail address or a long passage stays on this computer. */
  private(text) { return !text || text.length > 80 || /[@/\\]|^\S+:\S/.test(text) || (toAddress(text) !== null && /[\d:]/.test(text)); }

  async ask(text) {
    this.asking?.abort();
    if (this.quiet || !this.from.words || this.private(text)) return { sites: [], words: [] };
    if (this.kept.has(text)) return this.kept.get(text);
    const stop = this.asking = new AbortController();
    try {
      const r = await this.session.fetch(this.from.words + encodeURIComponent(text), { credentials: 'omit', signal: AbortSignal.any([stop.signal, AbortSignal.timeout(4000)]) });
      if (!r.ok) return null;
      const out = this.read(JSON.parse((await r.text()).replace(/^\)\]\}'/, '')));
      this.kept.set(text, out);
      if (this.kept.size > 200) this.kept.delete(this.kept.keys().next().value);
      return out;
    } catch { return null; }
  }

  read([, list, about = [], , more = {}]) {
    const kind = more['google:suggesttype'] || [], sites = [], words = [];
    list.slice(0, 20).forEach((s, i) => {
      if (typeof s !== 'string') return;
      if (kind[i] === 'NAVIGATION' || (!kind[i] && toAddress(s))) {
        const url = isWeb(s) ? s : toAddress(s);
        if (!url) return;
        const known = byHost.get(hostOf(url)), title = String(about[i] || '').split(/\s[|–—-]\s|:\s/)[0].trim();
        sites.push(this.site({ url, name: known?.name || (title && title.length < 40 ? title : siteName(url)) }));
      } else if (!kind[i] || kind[i] === 'QUERY' || kind[i] === 'ENTITY') words.push(s.slice(0, 120));
    });
    return { sites: sites.slice(0, 4), words: words.slice(0, 8) };
  }

  /** The picture for a site that is only being suggested. It is not kept once the app closes. */
  async icon(host) {
    if (this.quiet || !this.from.icon || !/^[a-z\d.-]+$/i.test(host)) return null;
    if (!this.pictures.has(host)) this.pictures.set(host, this.icons.fetch(this.from.icon(encodeURIComponent(host)), this.session));
    return this.pictures.get(host);
  }
}

module.exports = { Suggest };
