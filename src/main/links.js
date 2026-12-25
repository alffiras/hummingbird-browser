'use strict';
/* Makes addresses honest before they are opened: without the codes that say who clicked and where, straight to where a
   tracking link leads, and over a secure connection. */
const fs = require('fs');
const path = require('path');
const { isWeb, isLocal } = require('./address');

/* Codes that name a person or a click. Ones that only name a campaign (utm_) are the same for everyone, so they stay. */
const CODES = new Set(`__hsfp __hssc __hstc __s _bhlid _branch_match_id _branch_referrer _gl _hsenc _kx _openstat at_recipient_id at_recipient_list bbeml bsft_clkid bsft_uid
dclid epik et_rid fb_action_ids fb_comment_id fbclid gbraid gclid guce_referrer guce_referrer_sig hsctatracking igsh igshid irclickid mc_eid mkt_tok ml_subscriber ml_subscriber_hash
msclkid mtm_cid oly_anon_id oly_enc_id pk_cid rb_clickid s_cid sc_customer sc_eh sc_uid sms_click sms_source sms_uph srsltid ss_email_id syclid ttclid twclid unicorn_click_id
vero_conv vero_id vgo_ee wbraid wickedid yclid ymclid ysclid`.split(/\s+/));

/** Leaves the rest of the address letter for letter, because some sites check it. */
function clean(url) {
  const [, start, query, hash] = /^([^?#]*)(?:\?([^#]*))?(#.*)?$/s.exec(url);
  if (!query) return url;
  const parts = query.split('&'), keep = parts.filter((p) => !CODES.has(p.split('=')[0].toLowerCase()));
  return keep.length === parts.length ? url : `${start}${keep.length ? `?${keep.join('&')}` : ''}${hash || ''}`;
}

const escape = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
/** "*://*.site.com/go/*" as a test for whole addresses. */
function pattern(p) {
  const m = /^(\*|https?):\/\/(\*|(?:\*\.)?[^/*]+)(\/.*)$/.exec(p);
  if (!m) return /$^/;
  const host = m[2] === '*' ? '[^/]+' : m[2].startsWith('*.') ? `(?:[^/]+\\.)?${escape(m[2].slice(2))}` : escape(m[2]);
  return new RegExp(`^${m[1] === '*' ? 'https?' : m[1]}://${host}${escape(m[3])}$`, 'i');
}

/** Where tracking links lead, from Brave's open list (MPL 2.0, github.com/brave/adblock-lists). */
class Detours {
  constructor(file) {
    try { this.rules = JSON.parse(fs.readFileSync(file, 'utf8')).map((r) => ({ ...r, include: r.include.map(pattern), exclude: (r.exclude || []).map(pattern) })); } catch { this.rules = []; }
  }

  past(url) {
    for (const r of this.rules) {
      if (!r.include.some((x) => x.test(url)) || r.exclude.some((x) => x.test(url))) continue;
      const to = this.target(r, new URL(url));
      if (to && isWeb(to) && new URL(to).host !== new URL(url).host) return new URL(to).href;
    }
    return url;
  }

  target({ action, param, prepend_scheme: scheme }, u) {
    try {
      const kinds = action.split(',');
      let v = kinds.includes('regex-path') ? decodeURIComponent(new RegExp(param).exec(u.pathname)?.slice(1).join('') || '') : kinds.includes('redirect') ? u.searchParams.get(param) : null;
      if (v && kinds.includes('base64')) v = Buffer.from(v, 'base64').toString('utf8');
      return v && scheme && !/^https?:/i.test(v) ? `${scheme}://${v}` : v;
    } catch { return null; }
  }
}

class Links {
  constructor() { this.asked = new Set(); this.detours = new Detours(path.join(__dirname, '../lists/detours.json')); this.plain = new Set(); /* sites that only speak http, until the browser closes */ }

  /** The address to open instead, or the same one. `own` is true when the site links to itself; then its codes are its own business. */
  better(url, own) {
    let to = url;
    for (let i = 0; i < 5; i++) { const next = this.detours.past(to); if (next === to) break; to = next; }
    if (!own) to = clean(to);
    const u = new URL(to);
    if (u.protocol === 'http:' && !u.port && !isLocal(u.hostname) && !this.plain.has(u.host)) to = to.replace(/^http:/i, 'https:');
    return to;
  }

  /** The secure version of `url` didn't answer. Gives the plain one, if that is what was asked for. */
  fallBack(url) {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !this.asked.has(u.host)) return null;
    this.asked.delete(u.host);
    this.plain.add(u.host);
    return url.replace(/^https:/i, 'http:');
  }

  /** `from` was raised to the secure `to`. Some old sites never answer that, so `late` is called when it takes too long. */
  lifted(from, to, late) {
    const host = new URL(to).host;
    if (!/^http:/i.test(from) || !/^https:/i.test(to)) return;
    this.asked.add(host);
    setTimeout(() => { const plain = this.asked.has(host) && this.fallBack(to); if (plain) late(plain); }, 5000);
  }

  answered(url) { this.asked.delete(new URL(url).host); }
}

module.exports = { Links, clean, pattern, Detours };
