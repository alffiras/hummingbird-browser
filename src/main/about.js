'use strict';
/* What Notes asks of a page. Each of these runs in the page, in a world of its own. */

/** What a page is: its name, picture and kind as it tells them itself, and its text when it has an article. */
function about(withText) {
  const meta = (...n) => { for (const k of n) { const e = document.querySelector(`meta[property="${k}"],meta[name="${k}"]`); if (e?.content?.trim()) return e.content.trim(); } return ''; };
  const ld = [], name = (v) => (Array.isArray(v) ? v.map(name).filter(Boolean).slice(0, 3).join(', ') : typeof v === 'string' ? v : v?.name || '');
  const flat = (o, deep = 0) => { if (Array.isArray(o)) o.forEach((x) => flat(x, deep)); else if (o && typeof o === 'object' && deep < 3) { ld.push(o); flat(o['@graph'], deep + 1); flat(o.mainEntity, deep + 1); } };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) try { flat(JSON.parse(s.textContent)); } catch {}
  const is = (...t) => ld.find((o) => [].concat(o['@type'] || []).some((x) => t.includes(x))), front = location.pathname === '/' && !location.search;
  /* A site that changes its pages without loading them leaves what it said about the first one. That no longer counts. */
  const place = (u) => { try { const l = new URL(u, location.href); return l.pathname.replace(/\/$/, '') + (l.searchParams.get('v') || ''); } catch { return ''; } }, here = place(location.href), came = performance.getEntriesByType('navigation')[0]?.name;
  const old = !!came && place(came) !== here && place(meta('og:url') || came) !== here;
  const og = old ? '' : meta('og:type'), film = /^(www\.|m\.)?(youtube\.com\/(watch|shorts|live)|vimeo\.com\/\d|dailymotion\.com\/video|ted\.com\/talks)/.test(location.host + location.pathname) || /^video/.test(og);
  const recipe = is('Recipe'), thing = is('Product', 'ProductGroup') || /product/.test(og), book = is('Book') || /^books?\b/.test(og), video = is('VideoObject');
  const kind = film ? 'video' : recipe ? 'recipe' : thing ? 'thing' : book ? 'book' : 'page', main = { video, recipe, thing, book }[kind];
  const pick = (v) => (Array.isArray(v) ? pick(v[0]) : typeof v === 'string' ? v : v?.url || v?.contentUrl || '');
  const tube = /(^|\.)youtube\.com$/.test(location.host) && (new URLSearchParams(location.search).get('v') || /^\/(?:shorts|live)\/([\w-]+)/.exec(location.pathname)?.[1]);
  const pics = [...(tube ? ['maxresdefault', 'hqdefault'].map((n) => `https://i.ytimg.com/vi/${tube}/${n}.jpg`) : []), ...(old ? [] : [meta('og:image:secure_url', 'og:image'), meta('twitter:image', 'twitter:image:src'), pick(main?.image || main?.thumbnailUrl)])];
  const offer = [].concat(thing?.offers || [])[0], cost = offer?.price ?? offer?.lowPrice ?? (kind === 'thing' ? meta('product:price:amount', 'og:price:amount') : ''), coin = offer?.priceCurrency || meta('product:price:currency', 'og:price:currency');
  let price = '';
  if (kind === 'thing' && cost) try { price = coin ? new Intl.NumberFormat(undefined, { style: 'currency', currency: coin }).format(cost) : String(cost); } catch { price = String(cost); }
  const long = (iso) => { const m = /^P(?:\d+D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || ''); return m ? (+m[1] || 0) * 60 + (+m[2] || 0) + (+m[3] >= 30 ? 1 : 0) : 0; };
  let text = '', min = 0;
  if (withText && kind !== 'video' && !front) {
    const art = new Readability(document.cloneNode(true), { charThreshold: 300 }).parse(); // eslint-disable-line no-undef
    if (art?.content && art.length > 300) {
      const d = new DOMParser().parseFromString(art.content, 'text/html');
      text = [...d.querySelectorAll('p,li,h2,h3,h4,blockquote,pre')].filter((e) => !e.parentElement.closest('li,blockquote,pre')).map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n').slice(0, 20000);
      pics.push(d.querySelector('img[src]')?.src);
    }
  }
  if (kind === 'video') min = long(video?.duration) || Math.round((document.querySelector('video')?.duration || 0) / 60);
  if (kind === 'recipe') { min = long(recipe.totalTime) || long(recipe.cookTime); const l = [].concat(recipe.recipeIngredient || []).filter((x) => typeof x === 'string'); if (withText && l.length) text = `${l.join('\n')}\n\n${text}`.slice(0, 20000); }
  if (kind === 'page' && text) min = Math.max(1, Math.round(text.split(/\s+/).length / 220));
  if (!front) pics.push([...document.images].filter((i) => i.naturalWidth >= 300 && i.naturalHeight >= 180 && i.getBoundingClientRect().width > 200)[0]?.currentSrc);
  const images = [...new Set(pics.map((i) => { try { return i && new URL(i, document.baseURI).href; } catch { return ''; } }).filter(Boolean))].slice(0, 4);
  if (withText && !text && !old) text = meta('og:description', 'description').slice(0, 2000);
  /* what it says it is about: its section, the way to it, its keywords */
  const way = [].concat(is('BreadcrumbList')?.itemListElement || []).slice(1, -1).map((x) => x?.name || x?.item?.name), art_ = is('Article', 'NewsArticle', 'BlogPosting', 'TechArticle') || {}, list = (v) => [].concat(v || []).flatMap((x) => (typeof x === 'string' ? x.split(/[,،]/) : []));
  const tags = old ? [] : [...new Set([meta('article:section'), ...list(art_.articleSection), ...list((main || art_).genre), ...list((main || art_).category), ...list((main || art_).recipeCuisine), ...way, ...list(meta('article:tag')), ...list(meta('keywords')), ...list((main || art_).keywords)].map((t) => String(t || '').replace(/\s+/g, ' ').trim()).filter((t) => t && t.length < 40 && t.split(' ').length < 5))].slice(0, 14);
  /* the thing it is about, in its own words: a game, a film, a product, and who makes it */
  const SORTS = ['VideoGame', 'Movie', 'TVSeries', 'TVSeason', 'TVEpisode', 'Book', 'Product', 'ProductGroup', 'IndividualProduct', 'Car', 'SoftwareApplication', 'MobileApplication', 'WebApplication', 'MusicRecording', 'MusicAlbum', 'MusicGroup', 'Person', 'LandmarksOrHistoricalBuildings', 'TouristAttraction', 'Museum', 'Restaurant', 'Hotel', 'Recipe'];
  const sorts = (o) => [].concat(o?.['@type'] || []).filter((x) => SORTS.includes(x)), whole = old || front ? null : SORTS.map((t) => ld.find((o) => sorts(o).includes(t) && name(o.name))).find(Boolean), item = !whole && !old && !front && document.querySelectorAll('[itemscope][itemtype*="schema.org/Product"]').length === 1 && document.querySelector('[itemtype*="schema.org/Product"]');
  const tell = (e) => (e?.content || e?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120), h1 = [...document.querySelectorAll('h1')].filter((e) => e.checkVisibility()).map(tell).filter(Boolean);
  const is_ = { sort: whole ? sorts(whole)[0] : item ? 'Product' : !old && /^(video\.(movie|tv_show|episode)|music\.|book|product)/.test(og) ? { v: /movie/.test(og) ? 'Movie' : 'TVSeries', m: 'MusicRecording', b: 'Book', p: 'Product' }[og[0]] : '', name: whole ? name(whole.name).slice(0, 120) : (item && tell(item.querySelector('[itemprop=name]'))) || (h1.length === 1 ? h1[0] : ''), brand: String(name(whole?.brand || whole?.manufacturer) || (item && tell(item.querySelector('[itemprop=brand]'))) || '').slice(0, 60), shop: !front && !!(whole?.offers || thing || document.querySelector('[id*="add-to-cart" i],[class*="add-to-cart" i],[class*="addtocart" i],[id*="addtocart" i],[name="add-to-cart"],form[action*="/cart/add"]')) };
  return { is: is_, kind, images, title: (!old && meta('og:title')) || document.title, text, by: name(main?.author) || (kind === 'video' ? meta('author') : ''), price: String(price), min: min && min < 1440 ? (kind === 'page' ? `${min} min read` : `${min} min`) : '', tags };
}

/** What a page says in its scripts for search engines. */
function scripts(html) {
  let out = '', from = 0;
  for (const m of html.matchAll(/<script\b[^<>]{0,300}application\/ld\+json[^<>]{0,300}>/gi)) {
    if (m.index < from) continue;
    const at = m.index + m[0].length, end = html.indexOf('</script', at);
    if (end < 0 || out.length > 400000) break;
    out += ` ${html.slice(at, end)}`; from = end;
  }
  return out.slice(0, 400000);
}

/** The same in short for a page that isn't open, from its text. */
function told(html, url) {
  const plain = (t) => t.replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return ''; } }).replace(/&(amp|quot|apos|lt|gt|nbsp);/g, (_, n) => ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' })[n]).replace(/\s+/g, ' ').trim(), meta = {};
  for (const [tag] of html.matchAll(/<meta\s[^<>]{0,20000}>|<meta\s[^>]{0,1000}>/gi)) {
    const a = Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((m) => [m[1].toLowerCase(), m[2] ?? m[3] ?? m[4]])), k = (a.property || a.name || '').toLowerCase();
    if (k && a.content) meta[k] ??= plain(a.content);
  }
  const at = new URL(url), tube = /(^|\.)youtube\.com$/.test(at.host) && (at.searchParams.get('v') || /^\/(?:shorts|live)\/([\w-]+)/.exec(at.pathname)?.[1]);
  const images = [...new Set([meta['og:image:secure_url'], meta['og:image'], meta['twitter:image'], tube && `https://i.ytimg.com/vi/${tube}/hqdefault.jpg`].map((i) => { try { return i && new URL(i, url).href; } catch { return ''; } }).filter((i) => /^https?:/.test(i)))];
  const ld = scripts(html), is = (...t) => t.some((x) => new RegExp(`"@type"\\s*:\\s*(\\[[^\\]]*)?"${x}"`).test(ld)), said = (k) => /^\s*"((?:[^"\\]|\\.){2,200})"/.exec(ld.split(new RegExp(`"${k}"\\s*:\\s*\\[?`))[1] || '')?.[1] || '', og = meta['og:type'] || '';
  const front = at.pathname === '/' && !at.search, kind = front ? '' : /^(www\.|m\.)?(youtube\.com\/(watch|shorts|live)|vimeo\.com\/\d|dailymotion\.com\/video|ted\.com\/talks)/.test(at.host + at.pathname) || /^video/.test(og) ? 'video' : is('Recipe') ? 'recipe' : is('Product', 'ProductGroup') || /product/.test(og) ? 'thing' : is('Book') || /^books?\b/.test(og) ? 'book' : '';
  const tags = [...new Set([meta['article:section'], said('articleSection'), said('genre'), said('recipeCuisine'), ...(meta['article:tag'] || '').split(/[,،]/), ...(meta.keywords || '').split(/[,،]/)].map((t) => plain(t || '')).filter((t) => t && t.length < 40 && t.split(' ').length < 5))].slice(0, 14);
  const sort = front ? '' : ['VideoGame', 'Movie', 'TVSeries', 'Book', 'Product', 'ProductGroup', 'SoftwareApplication', 'MobileApplication', 'MusicRecording', 'MusicAlbum', 'MusicGroup', 'TouristAttraction', 'Museum', 'Restaurant', 'Hotel', 'Recipe'].find((x) => is(x)) || (/product/.test(og) ? 'Product' : '');
  return { is: { sort, name: '', brand: plain(/"brand"\s*:\s*(?:\{[^{}]*?"name"\s*:\s*)?"([^"\\]{2,60})"/.exec(ld)?.[1] || ''), shop: !front && (/product/.test(og) || is('Product', 'ProductGroup')) }, kind, title: meta['og:title'] || plain(/<title\b[^<>]{0,500}>([^<]*)/i.exec(html)?.[1] || ''), text: (meta['og:description'] || meta.description || '').slice(0, 2000), images, tags };
}

/** The picture under a point, also when the page has laid something over it. */
function beneath(x, y) {
  for (const e of document.elementsFromPoint(x, y)) {
    const r = e.getBoundingClientRect(), own = e.localName === 'img' ? e.currentSrc || e.src : e.localName === 'picture' ? e.querySelector('img')?.currentSrc : /^url\("?(.*?)"?\)$/.exec(getComputedStyle(e).backgroundImage)?.[1];
    if (own && r.width > 60 && r.height > 60 && (e.localName !== 'body' && e.localName !== 'html')) return new URL(own, document.baseURI).href;
  }
  return '';
}

/** Where the selected words are, or the picture with this address: in the page (`box`), and as seen now (`see`). */
function chosen(src) {
  const i = src && [...document.images].filter((e) => e.currentSrc === src || e.src === src).map((e) => [e, e.getBoundingClientRect()]).find(([, r]) => r.width > 4 && r.bottom > 0 && r.top < innerHeight), g = getSelection(), r = src ? i?.[1] : g?.rangeCount ? g.getRangeAt(0).getBoundingClientRect() : null;
  if (!r || r.width < 1) return null;
  const x = Math.max(0, r.left), y = Math.max(0, r.top);
  return { alt: i ? (i[0].alt || i[0].title || i[0].closest('figure')?.querySelector('figcaption')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120) : '', y: Math.max(0, Math.round(r.top + scrollY - 80)), see: [x, y, Math.min(innerWidth, r.right) - x, Math.min(innerHeight, r.bottom) - y], box: { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, W: document.documentElement.clientWidth } };
}

async function fetched(src) { const b = new Uint8Array(await (await fetch(src)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }

/** Goes to the place a card was taken from and lights it up. The words in it are looked for first, because a page is laid out anew
    every time: another width, a new banner. Without any, the place is the one it had. */
function spot({ y = 0, box, hold, src }) {
  const root = document.documentElement, t0 = performance.now(), flat = (s) => s.toLowerCase().replace(/\s+/g, ''), want = flat(hold?.t || '');
  const near = box && Math.abs(root.clientWidth - box.W) <= box.W * 0.03; // the same width, so most likely the same place
  /* the words as one long text without gaps, and for each letter where it is */
  const look = () => {
    const w = document.createTreeWalker(document.body || root, NodeFilter.SHOW_TEXT, (n) => (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(n.parentNode.nodeName) ? 2 : 1)), at = [];
    let all = '', n;
    while ((n = w.nextNode()) && all.length < 1.5e6) { const s = flat(n.data); if (s) { at.push([all.length, n]); all += s; } }
    const letter = (i) => { let a = 0, b = at.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (at[m][0] <= i) a = m; else b = m - 1; } const [from, node] = at[a]; let k = i - from; for (let j = 0; j < node.data.length; j++) if (!/\s/.test(node.data[j]) && k-- === 0) return [node, j]; return [node, 0]; };
    let best = null, far = Infinity;
    for (let i = all.indexOf(want), c = 0; i >= 0 && c < 200; i = all.indexOf(want, i + 1), c++) {
      const g = document.createRange(), a = letter(i), b = letter(i + want.length - 1);
      g.setStart(...a); g.setEnd(b[0], b[1] + 1);
      const r = g.getBoundingClientRect(), d = Math.abs(r.top + scrollY - (box ? box.y + hold.dy : 0));
      if (r.width && a[0].parentElement.checkVisibility() && d < far) { far = d; best = g; }
    }
    return best;
  };
  const find = () => {
    const i = src && [...document.images].filter((e) => e.currentSrc === src || e.src === src).sort((a, b) => b.clientWidth - a.clientWidth)[0];
    if (i?.clientWidth > 4) return { e: i, rect: () => i.getBoundingClientRect() };
    const g = want.length > 2 && look();
    if (!g) return null;
    const own = !hold.dx && !hold.dy;
    return { e: g.startContainer.parentElement, rect: () => { const r = g.getBoundingClientRect(); return own || !box ? r : { left: r.left - hold.dx, top: r.top - hold.dy, width: Math.min(box.w, root.clientWidth), height: box.h }; } };
  };
  scrollTo({ top: Math.max(0, box ? box.y - Math.max(40, (innerHeight - box.h) / 2) : y), behavior: 'instant' });
  const show = (o) => {
    o.e?.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (o.e) { const r = o.rect(), off = r.top - Math.max(20, (innerHeight - r.height) / 2); if (Math.abs(off) > 4 && r.height < innerHeight) scrollBy({ top: off, behavior: 'instant' }); }
    document.getElementById('hummingbird-spot')?.remove();
    const host = document.createElement('div'), s = document.createElement('div'), start = performance.now(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    host.id = 'hummingbird-spot'; host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;overflow:hidden';
    s.style.cssText = 'position:absolute;border-radius:6px;box-shadow:0 0 0 4px #ffcf4d,0 0 0 6px #1c1613,0 0 0 9999px rgb(0 0 0/.45);opacity:0';
    host.attachShadow({ mode: 'closed' }).append(s);
    root.append(host);
    s.animate([{ opacity: 0, scale: calm ? 1 : 1.12 }, { opacity: 1, scale: 1, offset: 0.14 }, { opacity: 1, scale: 1, offset: 0.72 }, { opacity: 0, scale: 1 }], { duration: 2600, easing: 'ease-out' });
    const go = () => {
      if (performance.now() - start > 2600 || !host.isConnected) return host.remove();
      const r = o.rect(), m = 4;
      Object.assign(s.style, { left: `${r.left - m}px`, top: `${r.top - m}px`, width: `${r.width + 2 * m}px`, height: `${r.height + 2 * m}px` });
      requestAnimationFrame(go);
    };
    go();
    setTimeout(() => host.remove(), 3200); // a page out of sight draws nothing
  };
  const plain = () => { if (near) show({ rect: () => ({ left: box.x - scrollX, top: box.y - scrollY, width: box.w, height: box.h }) }); };
  if (!want && !src) return void setTimeout(plain, 300);
  const go = () => { const o = find(); if (o) setTimeout(() => show(find() || o), document.readyState === 'complete' ? 60 : 400); else if (performance.now() - t0 < 4500) setTimeout(go, 300); else plain(); };
  go();
}

module.exports = { about, beneath, chosen, told, fetched, spot };
