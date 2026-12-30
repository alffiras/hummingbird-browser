'use strict';
/* The small white cards in the search window: a note, a picture, a file, colours. `typed` is marked yellow where it stands.
   Cards.card({ data, title, text, items, foot, src, shape, ext, cols, label }, typed) gives the card, a button whose data- attributes are in `data`;
   Cards.three([...]) lays cards out in three columns, in reading order. */
const Cards = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  /* as it is typed: café is also cafe, and أحمد is also احمد */
  const bare = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  /** The text without marks, and for each of its letters where it stands in the text as it is written. */
  function flat(s) { let t = '', i = 0; const at = []; for (const c of s) { for (const x of bare(c)) { t += x; at.push(i); } i += c.length; } at.push(i); return { t, at }; }
  const wordsOf = (typed) => [...new Set(bare(String(typed || '')).split(/\s+/).filter(Boolean))];
  /** Where a word stands: at the beginning of one if there is such a place. One or two letters count only there. */
  function placeOf(t, w) {
    for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (!i || !/[\p{L}\p{N}]/u.test(t[i - 1])) return i;
    return w.length > 3 ? t.indexOf(w) : -1;
  }
  /** The text is made bare all at once: letter by letter, a few hundred notes held the whole browser up at every key. */
  const finds = (s, typed) => { const t = bare(String(s || '')), W = wordsOf(typed); return W.length > 0 && W.every((w) => placeOf(t, w) >= 0); };
  /** A piece of the text with the typed words marked, beginning near the first of them. */
  function lit(s, typed, most = 110) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    const { t, at } = flat(s); let hits = wordsOf(typed).map((w) => [placeOf(t, w), w.length]).filter(([i]) => i >= 0).map(([i, n]) => [at[i], at[i + n]]).sort((a, b) => a[0] - b[0]), from = 0;
    if (s.length > most && hits.length && hits[0][1] > most - 20) { from = Math.max(0, hits[0][0] - 24); while (from && s[from - 1] !== ' ' && from < hits[0][0]) from++; }
    const end = Math.min(s.length, from + most); let out = from ? '…' : '', i = from;
    for (const [a, b] of hits) if (a >= i && b <= end) { out += `${esc(s.slice(i, a))}<mark>${esc(s.slice(a, b))}</mark>`; i = b; }
    return out + esc(s.slice(i, end)) + (end < s.length ? '…' : '');
  }
  function card(o, typed) {
    const foot = o.foot ? `<small dir="auto">${esc(o.foot)}</small>` : '', title = o.title ? `<b dir="auto">${lit(o.title, typed, 70)}</b>` : '', name = esc(o.label || [o.title || o.text, o.foot].filter(Boolean).join(', '));
    const inner = o.ext !== undefined || (o.src && o.file) ? `<i>${o.src ? `<img src="${esc(o.src)}" alt="" draggable="false">` : esc(o.ext.slice(0, 4))}</i><span>${title}${foot}</span>`
      : `${o.src ? `<span class="pc" style="aspect-ratio:${Math.min(2.1, Math.max(1.35, o.shape || 1.6))}"><img src="${esc(o.src)}" alt="" draggable="false"></span>` : o.cols?.length ? `<span class="pc co">${o.cols.map((c) => `<u style="background:${esc(c)}"></u>`).join('')}</span>` : ''}<span class="tx">${title}${o.text ? `<span class="wd" dir="auto">${lit(o.text, typed)}</span>` : ''}${(o.items || []).slice(0, 4).map((x) => `<span class="ti ${x[1] ? 'done' : ''}" dir="auto">${lit(x[0], typed, 50)}</span>`).join('')}${foot}</span>`;
    return `<button class="sc ${o.ext !== undefined || o.file ? 'fi' : ''} ${o.sel ? 'sel' : ''} ${o.off ? 'off' : ''}" ${o.data || ''} aria-label="${name}">${inner}</button>`;
  }
  const three = (l) => (l.length ? `<div class="scs">${[0, 1, 2].map((n) => `<div>${l.filter((_, i) => i % 3 === n).join('')}</div>`).join('')}</div>` : '');
  return { card, three, lit, finds, wordsOf, bare };
})();
if (typeof module !== 'undefined') module.exports = Cards;
