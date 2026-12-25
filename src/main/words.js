'use strict';
/* Short words: "yt birds" looks for birds on YouTube. A site without a search address here is searched through the chosen search. */
const { isWeb, hostOf, siteName, toAddress } = require('./address');

const FIND = {
  'youtube.com': 'https://www.youtube.com/results?search_query=%s', 'wikipedia.org': 'https://en.wikipedia.org/w/index.php?search=%s', 'en.wikipedia.org': 'https://en.wikipedia.org/w/index.php?search=%s',
  'ar.wikipedia.org': 'https://ar.wikipedia.org/w/index.php?search=%s', 'maps.google.com': 'https://www.google.com/maps/search/%s', 'pinterest.com': 'https://www.pinterest.com/search/pins/?q=%s',
  'amazon.com': 'https://www.amazon.com/s?k=%s', 'amazon.sa': 'https://www.amazon.sa/s?k=%s', 'noon.com': 'https://www.noon.com/search/?q=%s', 'ebay.com': 'https://www.ebay.com/sch/i.html?_nkw=%s',
  'archdaily.com': 'https://www.archdaily.com/search/all?q=%s', 'dezeen.com': 'https://www.dezeen.com/?s=%s', 'behance.net': 'https://www.behance.net/search/projects?search=%s', 'dribbble.com': 'https://dribbble.com/search/%s',
  'unsplash.com': 'https://unsplash.com/s/photos/%s', 'github.com': 'https://github.com/search?q=%s', 'reddit.com': 'https://www.reddit.com/search/?q=%s', 'x.com': 'https://x.com/search?q=%s',
  'tiktok.com': 'https://www.tiktok.com/search?q=%s', 'linkedin.com': 'https://www.linkedin.com/search/results/all/?keywords=%s', 'open.spotify.com': 'https://open.spotify.com/search/%s', 'netflix.com': 'https://www.netflix.com/search?q=%s',
  'imdb.com': 'https://www.imdb.com/find/?q=%s', 'stackoverflow.com': 'https://stackoverflow.com/search?q=%s', 'translate.google.com': 'https://translate.google.com/?text=%s', 'drive.google.com': 'https://drive.google.com/drive/search?q=%s',
  'mail.google.com': 'https://mail.google.com/mail/u/0/#search/%s', 'twitch.tv': 'https://www.twitch.tv/search?term=%s',
};
const WORDS = [{ w: 'yt', name: 'YouTube', url: 'https://www.youtube.com/' }, { w: 'wiki', name: 'Wikipedia', url: 'https://en.wikipedia.org/' }, { w: 'maps', name: 'Google Maps', url: 'https://maps.google.com/' }];

/** A word and a site as typed, or null when either makes no sense. The address may hold %s where the search goes. */
function word(w, site) {
  const short = String(w ?? '').trim().toLowerCase(), url = toAddress(String(site ?? '').trim().replaceAll('%s', '__s__'));
  if (!/^[^\s./:]{1,12}$/.test(short) || !url) return null;
  return { w: short, name: siteName(url).slice(0, 40), url: url.replaceAll('__s__', '%s') };
}

/** Where typed text goes when it begins with a short word, or null. `search` makes a search address out of words. */
function short(words, text, search) {
  const [, w, rest = ''] = /^(\S+)(?:\s+([^]*))?$/.exec(String(text).trim()) || [], x = words.find((o) => o.w === w?.toLowerCase());
  if (!x) return null;
  const root = x.url.includes('%s') ? new URL(x.url).origin : x.url, q = encodeURIComponent(rest.trim());
  if (!q) return root;
  const find = x.url.includes('%s') ? x.url : FIND[hostOf(x.url)];
  return find ? find.replaceAll('%s', q) : search(`site:${hostOf(x.url)} ${rest.trim()}`);
}

const words = (l) => (Array.isArray(l) ? l.filter((x) => typeof x?.w === 'string' && /^[^\s./:]{1,12}$/.test(x.w) && isWeb(x.url)).slice(0, 12).map((x) => ({ w: x.w, name: String(x.name || siteName(x.url)).slice(0, 40), url: String(x.url).slice(0, 500) })) : null);

module.exports = { WORDS, word, short, words };
