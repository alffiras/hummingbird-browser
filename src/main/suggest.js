'use strict';
const { app, session } = require('electron');
const { isWeb, hostOf, siteName, toAddress } = require('./address');
const { popular, byHost } = require('./popular');

/* Google completes what is typed in search. It is asked from a separate, empty session, so it never sees who is signed in. */
const TRY = !app.isPackaged && process.env.FLOATING_BAR_SUGGEST; // the tests answer for themselves
const WORDS = TRY ? `${TRY}/complete?q=` : 'https://www.google.com/complete/search?client=chrome&ie=utf-8&oe=utf-8&q=';
const ICONS = TRY ? `${TRY}/icon?domain=` : 'https://www.google.com/s2/favicons?sz=64&domain=';

class Suggest {
  constructor(B, icons) { this.B = B; this.icons = icons; this.kept = new Map(); this.pictures = new Map(); }

  get session() { return this.own ||= session.fromPartition('suggestions'); }
  site({ name, url, exact }) { return { name, url, exact: !!exact, icon: this.B.S.hosts[hostOf(url)] || '' }; }

  /** Known at once, without asking anyone. */
  quick(text) { return popular(text).map((x) => this.site(x)); }

  /** An address, a mail address or a long passage stays on this computer. */
  private(text) { return !text || text.length > 80 || /[@/\\]|^\S+:\S/.test(text) || (toAddress(text) !== null && /[\d:]/.test(text)); }

  async ask(text) {
    this.asking?.abort();
    if (this.private(text)) return { sites: [], words: [] };
    if (this.kept.has(text)) return this.kept.get(text);
    const stop = this.asking = new AbortController();
    try {
      const r = await this.session.fetch(WORDS + encodeURIComponent(text), { credentials: 'omit', signal: AbortSignal.any([stop.signal, AbortSignal.timeout(4000)]) });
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
      if (kind[i] === 'NAVIGATION') {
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
    if (!/^[a-z\d.-]+$/i.test(host)) return null;
    if (!this.pictures.has(host)) this.pictures.set(host, this.icons.fetch(ICONS + encodeURIComponent(host), this.session));
    return this.pictures.get(host);
  }
}

module.exports = { Suggest };
