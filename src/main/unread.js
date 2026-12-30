'use strict';
/* Many sites put how much is unread before the name of their page: "(14) Pinterest". Here only the name is shown. The number stays
   where it is a part of the name, as in "(500) Days of Summer": the address has it as well, or the page calls the thing so itself. */
const { siteName } = require('./address');

const COUNT = /^[\u200e\u200f]?\(([\d٠-٩۰-۹][\d٠-٩۰-۹.,]*[kKmM]?\+?)\)\s*(?=[^\s)])/;
const flat = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const bare = (title) => String(title || '').replace(COUNT, '');

/** The address has the number too, with what follows it: /wiki/(500)_Days_of_Summer, or a search for it. */
function inAddress(title, url) {
  const n = COUNT.exec(title)?.[1];
  if (!n) return false;
  let l = [url]; try { const u = new URL(url); l = [u.hostname, u.pathname + u.search + u.hash]; } catch {} // apart, or a port and what comes after it read as one
  return l.some((x) => { try { x = decodeURIComponent(x.replace(/\+/g, ' ')); } catch {} return flat(x).includes(flat(n) + flat(bare(title)).slice(0, 6)); });
}

/** Runs in the page: does it call what it shows by this name, number and all? */
function calls(start) {
  const is = (t) => { const x = (t || '').replace(/\s+/g, ' ').trim().toLowerCase(); return x.startsWith(start) || (x.length > start.indexOf(')') + 2 && start.startsWith(x)); }, meta = (n) => document.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.content;
  return [...document.querySelectorAll('h1')].slice(0, 20).some((e) => is(e.textContent)) || ['og:title', 'twitter:title', 'title'].some((n) => is(meta(n)))
    || [...document.querySelectorAll('input[type=search],[role=searchbox],[role=combobox],textarea[name=q],input[name=q]')].slice(0, 9).some((e) => is(e.value));
}
/** The question for the page, with enough of the name to tell "(5) Five songs" from a "(5)" that stands somewhere else. */
const asks = (title) => `(${calls})(${JSON.stringify(title.replace(/^[\u200e\u200f]/, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, COUNT.exec(title)[0].length + 8).trim())})`;

/** A name kept from before, without its page to ask: a number goes where the site's name comes right after it, a small one also where that name comes later. */
function old(title, url) {
  const n = COUNT.exec(title)?.[1], rest = bare(title), site = siteName(url);
  if (!n || inAddress(title, url)) return title;
  if (rest === site || (site.length > 2 && flat(rest).startsWith(flat(site)))) return rest;
  if (!/^\S{1,2}\+?$/.test(n)) return title;
  return (site.length < 3 ? rest === site || rest.endsWith(` ${site}`) : flat(rest).includes(flat(site))) ? rest : title;
}

/** Once: what was kept before the numbers were left out. */
function tidyUp(S, past, cards) {
  if (S.uncounted) return false;
  S.uncounted = true;
  const mend = (l, k) => { for (const x of Array.isArray(l) ? l : []) if (x && typeof x[k] === 'string' && x.url) x[k] = old(x[k], x.url); };
  mend(S.pins, 'name'); for (const f of S.folders || []) mend(f.sites, 'name'); mend(past, 'title'); mend(S.clips, 'title');
  for (const r of S.rooms) { mend(r.sites, 'name'); mend(r.pages, 'title'); mend(r.closed, 'title'); }
  const from = cards.filter((c) => c.k !== 'note'); mend(from, 't'); mend(from, 'from');
  return true;
}

module.exports = { COUNT, bare, inAddress, asks, old, tidyUp };
