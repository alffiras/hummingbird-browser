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

/**
 * Finds a site's icon. Pictures are fetched here and handed to the bar, which draws them
 * to one size and works out the site's colour; the result comes back through `done`.
 */
class Icons {
  constructor(B, send) { this.B = B; this.send = send; this.asked = new Map(); this.busy = new Set(); }

  async fetch(url, from = session.defaultSession) {
    if (url.startsWith('data:image/')) return url.length < 400000 ? url : null;
    if (!/^https?:/.test(url)) return null;
    try {
      const r = await from.fetch(url, { credentials: from === session.defaultSession ? 'include' : 'omit', signal: AbortSignal.timeout(8000) });
      if (!r.ok) return null;
      const b = Buffer.from(await r.arrayBuffer());
      if (!b.length || b.length > 600000) return null;
      return picture(b);
    } catch { return null; }
  }

  /** `list` holds {href, size} for every icon the page names. A big square one beats the usual tiny one. */
  async fromPage(host, list, ses) {
    const rank = (x) => (/\.svg($|\?)|^data:image\/svg/.test(x.href) ? 180 : x.size || (/apple-touch/.test(x.href) ? 170 : 24));
    const best = [...list].sort((a, b) => Math.min(rank(b), 256) - Math.min(rank(a), 256)).slice(0, 4);
    const key = crypto.createHash('sha1').update(best.map((x) => x.href).join()).digest('hex').slice(0, 12);
    if (!best.length || !host || this.busy.has(host) || (this.B.S.hosts[host] === key && this.B.S.icons[key])) return;
    this.busy.add(host);
    for (const x of best) { const data = await this.fetch(x.href, ses); if (data) { this.asked.set(key, { host, secret: !!ses }); this.send('icon-raw', key, data); break; } }
    this.busy.delete(host);
  }

  /** For a site that was saved but never opened. */
  async fromSite(url) {
    const { origin } = new URL(url), host = hostOf(url);
    if (this.B.S.hosts[host]) return;
    await this.fromPage(host, [{ href: `${origin}/apple-touch-icon.png`, size: 180 }, { href: `${origin}/favicon.ico`, size: 32 }]);
  }

  done(key, png, tint, kind) {
    const { host, secret } = this.asked.get(key) || {}, { icons } = this.B.S, fine = ['solid', 'clear', 'light'].includes(kind);
    if (!host && icons[key] && !icons[key].kind && fine && /^data:image\/png;base64,/.test(png) && png.length < 60000) { icons[key] = { png, tint: icons[key].tint, kind }; this.B.emit('icon-new', key, icons[key]); return; } // one from before 1.2, drawn again
    if (!host || !fine || !/^data:image\/png;base64,/.test(png) || png.length > 60000 || !/^#[\da-f]{6}$/.test(tint)) return;
    this.asked.delete(key);
    this.B.setIcon(host, key, { png, tint, kind }, secret);
  }

  /** Forget icons nothing uses any more. */
  tidy() {
    const { S } = this.B, hosts = Object.entries(S.hosts).slice(-400);
    const used = new Set([...hosts.map(([, k]) => k), ...S.pins.map((x) => x.icon), ...S.rooms.flatMap((r) => [...r.sites, ...r.pages].map((x) => x.icon))]);
    S.hosts = Object.fromEntries(hosts);
    for (const k of Object.keys(S.icons)) if (!used.has(k)) delete S.icons[k];
  }
}

module.exports = { Icons, picture };
