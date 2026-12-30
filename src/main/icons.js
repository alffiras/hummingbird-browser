'use strict';
const crypto = require('crypto');
const { session } = require('electron');
const { hostOf } = require('./address');

const TYPES = { '89504e47': 'image/png', '00000100': 'image/x-icon', ffd8ffe0: 'image/jpeg', ffd8ffe1: 'image/jpeg', 47494638: 'image/gif', 52494646: 'image/webp' };

/** A picture's bytes as an address an <img> can show, or null when it is no picture. */
function picture(b) {
  const type = TYPES[b.subarray(0, 4).toString('hex')] || (/<svg[\s>]/i.test(b.subarray(0, 2000).toString('utf8')) ? 'image/svg+xml' : null);
  return type && `data:${type};base64,${b.toString('base64')}`;
}

/** How big a picture says it is, by its `sizes`, or by its own name when the page gives none. A drawing fits every size. */
const sizeOf = ({ href, size }) => (/\.svg($|\?)|^data:image\/svg/.test(href) ? 512 : size || Math.max(0, ...[...(href.startsWith('data:') ? '' : href).matchAll(/(?:^|\D)(\d{2,3})x\1(?!\d)/g)].map((m) => +m[1])));

/**
 * Finds a site's icon. The best few pictures a site offers are fetched here and handed to the bar, which measures them,
 * keeps the best one in its own shape and works out the site's colour; the result comes back through `done`.
 */
class Icons {
  constructor(B, send) { this.B = B; this.send = send; this.asked = new Map(); this.busy = new Map(); this.named = new Map(); this.tried = new Set(); }

  async get(url, from = session.defaultSession, credentials = from === session.defaultSession ? 'include' : 'omit') {
    const r = await from.fetch(url, { credentials, signal: AbortSignal.timeout(8000) });
    return r.ok ? r : null;
  }

  async fetch(url, from, page) {
    if (url.startsWith('data:image/')) return url.length < 400000 ? url : null;
    if (!/^https?:/.test(url)) return null;
    try {
      const { shield } = this.B, far = !!page && shield.outsider(url, page); // an icon on another company's server follows the same rules as everything else in a page
      if (far && shield.refuses(url, page)) return null;
      const r = await this.get(url, from, far ? 'omit' : undefined);
      if (!r) return null;
      const b = Buffer.from(await r.arrayBuffer());
      return b.length && b.length <= 600000 ? picture(b) : null;
    } catch { return null; }
  }

  /** `list` holds {href, size, touch} for the icons a page names. `more` adds to what the page named already, since Chrome tells them once more without their sizes. */
  async fromPage(host, list, ses, more) {
    if (!host) return;
    const own = ses ? `${host} private` : host, known = more ? this.named.get(own) || [] : [], all = [...known, ...list.filter((x) => !known.some((o) => o.href === x.href))].slice(-24);
    this.named.delete(own); this.named.set(own, all);
    if (this.named.size > 60) this.named.delete(this.named.keys().next().value);
    if (this.busy.has(own)) return void this.busy.set(own, true); // looked at again when the first round is done
    this.busy.set(own, false);
    await this.look(host, all, ses);
    const again = this.busy.get(own);
    this.busy.delete(own);
    if (again) await this.fromPage(host, [], ses, true);
  }

  async look(host, all, ses) {
    const big = (l) => [...l].sort((a, b) => sizeOf(b) - sizeOf(a)), best = [...big(all.filter((x) => !x.touch)).slice(0, 4), ...big(all.filter((x) => x.touch)).slice(0, 1)];
    const key = crypto.createHash('sha1').update(best.map((x) => x.href).join()).digest('hex').slice(0, 12), { S, faces } = this.B;
    if (!best.length || (ses ? faces.has(key) : this.tried.has(key) || (S.hosts[host] === key && S.icons[key]?.v === 2))) return;
    const got = (await Promise.all(best.map((x) => this.fetch(x.href, ses, `https://${host}/`)))).filter(Boolean);
    if (!got.length) return;
    if (!ses) this.tried.add(key);
    this.asked.set(key, { host, secret: !!ses });
    this.send('icon-raw', key, got);
  }

  /** For a site that was saved but never opened, or whose icon is from before 1.11: what its first page names is asked for, as a page of it would. */
  async fromSite(url) {
    const { origin } = new URL(url), host = hostOf(url), { S } = this.B;
    if (S.icons[S.hosts[host]]?.v === 2) return;
    const list = [{ href: `${origin}/favicon.ico`, size: 0 }, { href: `${origin}/apple-touch-icon.png`, size: 170, touch: true }];
    try {
      const r = await this.get(origin, undefined, 'omit'), at = r?.url || origin;
      if (r && hostOf(at) === host && /html/.test(r.headers.get('content-type'))) for (const [tag] of (await r.text()).slice(0, 300000).matchAll(/<link\b[^>]*>/gi)) {
        const say = (k) => (tag.match(new RegExp(`\\s${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')) || []).slice(1).find(Boolean)?.replace(/&amp;/g, '&') || '', rel = say('rel'), touch = /apple-touch-icon/i.test(rel);
        if ((touch || /(^|\s)icon(\s|$)/i.test(rel)) && say('href') && !/dark/.test(say('media'))) list.push({ href: new URL(say('href'), at).href, size: parseInt(say('sizes'), 10) || (touch ? 170 : 0), touch });
      }
    } catch { /* what the site keeps in the usual places is tried */ }
    await this.fromPage(host, list);
  }

  /** Icons kept by older versions had their corners filled and were often the smallest one. The saved sites get theirs again, a few at a time. */
  async renew() {
    const { S } = this.B, urls = new Map([...S.pins, ...S.rooms.filter((r) => !r.secret).flatMap((r) => r.sites), ...this.B.inFolders()].map((x) => [hostOf(x.url), x.url]));
    for (const [host, url] of [...urls].filter(([h]) => S.icons[S.hosts[h]]?.v !== 2).slice(0, 60)) { if (S.icons[S.hosts[host]]?.v !== 2) await this.fromSite(url).catch(() => {}); await new Promise((r) => setTimeout(r, 250)); }
  }

  done(key, png, tint, kind, px) {
    const { host, secret } = this.asked.get(key) || {}, { icons } = this.B.S, fine = ['solid', 'clear', 'light'].includes(kind);
    if (!host && icons[key] && !icons[key].kind && fine && /^data:image\/png;base64,/.test(png) && png.length < 60000) { icons[key] = { png, tint: icons[key].tint, kind }; this.B.emit('icon-new', key, icons[key]); return; } // one from before 1.2, drawn again
    if (!host || !fine || !/^data:image\/png;base64,/.test(png) || png.length > 60000 || !/^#[\da-f]{6}$/.test(tint)) return;
    this.asked.delete(key);
    this.B.setIcon(host, key, { png, tint, kind, px: Math.min(512, Math.max(1, Math.round(px) || 1)), v: 2 }, secret);
  }

  /** Forget icons nothing uses any more. */
  tidy() {
    const { S } = this.B, open = [...S.pins, ...this.B.inFolders(), ...S.rooms.flatMap((r) => [...r.sites, ...r.pages]), ...S.words, ...this.B.past.list].map((x) => hostOf(x.url));
    const hosts = Object.entries(S.hosts).filter(([h]) => S.history !== 0 || open.includes(h)).slice(-400); // without a history, a site's picture must not tell that it was visited
    const used = new Set([...hosts.map(([, k]) => k), ...[...S.pins, ...this.B.inFolders()].map((x) => x.icon), ...S.rooms.flatMap((r) => [...r.sites, ...r.pages].map((x) => x.icon))]);
    S.hosts = Object.fromEntries(hosts);
    for (const k of Object.keys(S.icons)) if (!used.has(k)) delete S.icons[k];
  }
}

module.exports = { Icons, picture };
