'use strict';
const { domainToUnicode } = require('url');

const NAMES = {
  'mail.google.com': 'Gmail', 'docs.google.com': 'Google Docs', 'drive.google.com': 'Google Drive', 'calendar.google.com': 'Google Calendar',
  'meet.google.com': 'Google Meet', 'classroom.google.com': 'Google Classroom', 'maps.google.com': 'Google Maps', 'music.youtube.com': 'YouTube Music',
  youtube: 'YouTube', github: 'GitHub', linkedin: 'LinkedIn', chatgpt: 'ChatGPT', whatsapp: 'WhatsApp', tiktok: 'TikTok', icloud: 'iCloud', ebay: 'eBay', x: 'X', bbc: 'BBC',
};

const isWeb = (url) => { try { return /^https?:$/.test(new URL(url).protocol); } catch { return false; } };
const hostOf = (url) => { try { return new URL(url).host.replace(/^www\./, ''); } catch { return ''; } };

/** A short name for a site, from its address: "youtube.com" is YouTube, "lms.uni.edu" is LMS. */
function siteName(url) {
  const host = hostOf(url);
  if (!host) return 'New page';
  if (NAMES[host]) return NAMES[host];
  if (/^[\d.:[\]]+$/.test(host) || host.startsWith('localhost')) return host;
  const word = host.split('.')[0];
  if (NAMES[word]) return NAMES[word];
  const own = word.startsWith('xn--') && domainToUnicode(word); // an Arabic address, which travels as xn--ngbrx4e
  if (own && /^[\p{Script=Arabic}\d-]+$/u.test(own)) return own;
  return word.length <= 3 ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1);
}

/** What a page is called where there is little room: its title without the site's own name, which its icon already tells. */
function shortName(title, url) {
  const flat = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), host = hostOf(url).replace(/:\d+$/, ''), site = flat(siteName(url));
  const words = host.split('.').slice(0, -1).filter((w) => w.length > 2 && !/^(com|net|org|edu|gov|www)$/.test(w)).map(flat);
  const parts = String(title || '').trim().split(/(\s+[-–—|·•:]\s+)/); // the pieces, with what stands between them
  const last = flat(parts.at(-1)), first = flat(parts[0]);
  if (parts.length > 2 && last && last.length <= 30 && (last === site || words.some((w) => last.startsWith(w)))) parts.splice(-2);
  else if (parts.length > 2 && (first === site || words.includes(first))) parts.splice(0, 2);
  return parts.join('') || siteName(url);
}

/** Two addresses count as the same page when only a trailing slash or the hash differs. */
function tidy(url) {
  try {
    const u = new URL(url);
    if (!u.hash.startsWith('#/') && !u.hash.startsWith('#!')) u.hash = '';
    return u.href.replace(/\/$/, '');
  } catch { return url; }
}

const isLocal = (host) => host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.startsWith('[');

/** An address to read and change: its letters as letters, not as %D8%A7. All else stays, so it still leads to the same place. */
const readable = (url) => url.replace(/(?:%[89a-f][\da-f])+/gi, (m) => { try { const t = decodeURIComponent(m); return /^[\p{L}\p{M}\p{N}]+$/u.test(t) ? t : m; } catch { return m; } });

/* Names of files and of tools such as node.js: no site ends like this. With https:// or a slash behind it, it still opens. */
const FILES = /^[^/?#:]+\.(js|mjs|jsx|ts|tsx|css|html?|php|aspx|json|xml|txt|pdf|docx?|xlsx?|pptx?|csv|jpe?g|png|gif|webp|svg|psd|dwg|dxf|skp|mp[34]|exe|msi|dll|ini|apk|cpp|rar)$/i;

/** What was typed, as a web address, or null when it reads as something to search for. */
function toAddress(text) {
  const t = String(text).trim(), typed = /^https?:\/\//i.test(t);
  if (!t || (!typed && (/\s/.test(t) || FILES.test(t) || /^[a-z]:\\/i.test(t)))) return null; // C:\ is a folder on this PC
  if (!typed && !/^[^/?#@]+\.[^/?#@.\d٠-٩۰-۹][^/?#@.]*(:\d+)?([/?#]|$)/.test(t) && !/^(localhost|[\w-]+\.localhost|\d+\.\d+\.\d+\.\d+|\[[\da-f:]+\])(:\d+)?([/?#]|$)/i.test(t)) return null;
  try {
    const u = new URL(typed ? t : `https://${t}`);
    u.username = u.password = ''; // a site behind a name and password asks for them itself; they are never sent to a search
    if (!typed && isLocal(u.hostname)) u.protocol = 'http:';
    return u.href;
  } catch { return null; }
}

module.exports = { isWeb, isLocal, hostOf, siteName, shortName, tidy, readable, toAddress };
