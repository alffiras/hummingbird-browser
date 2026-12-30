'use strict';
/* What a page or a clip is called: the game, the product, the film or the place it is about, also when nobody has ever heard of it, and the
   site it is from. It goes by how sites write their titles, and by which words are ordinary ones: "Forza Horizon 5 on Steam" is the page of
   a thing named Forza Horizon, "Best Office Furniture" is not. Texts go in, words come out; nothing is asked of anybody. */
const AR = /[\u0600-\u06ff]/, CAP = /^[\p{Lu}\p{Lt}]/u;
const flat = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
const tidy = (s) => String(s || '').replace(/[®™©℠\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();

/** Where a site has one page for each thing: [site, the path, what sort of thing]. The name of such a page is the name of the thing. */
const ONE = [
  [/steampowered\.com$/, /^\/(app|sub|bundle)\/\d/, 'game'], [/steamcommunity\.com$/, /^\/app\/\d/, 'game'], [/epicgames\.com$/, /\/p\//, 'game'], [/gog\.com$/, /\/game\//, 'game'], [/playstation\.com$/, /\/(product|concept|games)\/./, 'game'], [/xbox\.com$/, /\/games\/(store\/)?./, 'game'],
  [/nintendo\.com$/, /\/store\/products\/./, 'game'], [/itch\.io$/, /^\/[\w-]+$/, 'game'], [/metacritic\.com$/, /^\/game\/./, 'game'], [/igdb\.com$/, /^\/games\/./, 'game'], [/ign\.com$/, /^\/games\/[^/]+\/?$/, 'game'],
  [/imdb\.com$/, /\/title\/tt/, 'film'], [/letterboxd\.com$/, /^\/film\/./, 'film'], [/rottentomatoes\.com$/, /^\/(m|tv)\/./, 'film'], [/themoviedb\.org$/, /^\/(movie|tv)\/\d/, 'film'], [/netflix\.com$/, /\/title\/\d/, 'film'], [/elcinema\.com$/, /\/work\/\d/, 'film'], [/myanimelist\.net$/, /^\/(anime|manga)\/\d/, 'anime'],
  [/goodreads\.com$/, /\/book\/show\//, 'book'], [/spotify\.com$/, /\/(track|album|artist)\//, 'music'], [/music\.apple\.com$/, /\/(album|artist|song)\//, 'music'],
  [/apps\.apple\.com$/, /\/app\//, 'app'], [/play\.google\.com$/, /\/apps\/details/, 'app'], [/apps\.microsoft\.com$/, /\/detail\//, 'app'], [/alternativeto\.net$/, /\/software\/./, 'app'], [/producthunt\.com$/, /^\/(products|posts)\/./, 'app'],
  [/(^|\.)amazon\./, /\/(dp|gp\/product)\//, 'product'], [/(^|\.)noon\.com$/, /\/p\/?$/, 'product'], [/(^|\.)ebay\./, /^\/itm\//, 'product'], [/(^|\.)etsy\.com$/, /\/listing\//, 'product'], [/aliexpress\./, /\/item\//, 'product'], [/(^|\.)ikea\.com$/, /\/p\/./, 'product'], [/apple\.com$/, /\/shop\/buy/, 'product'],
  [/(^|\.)wikipedia\.(org|com)$|wikiwand\.com$/, /^\/(wiki|en|ar|[a-z]{2})\/(?!.*:)./i, 'topic'], [/fandom\.com$/, /\/wiki\/(?!.*:)./, 'topic'], [/britannica\.com$/, /^\/(topic|biography|place|animal|science|technology|event|plant)\/./, 'topic'],
];
/** What a page says it is (schema.org), in the same words. */
const SORT = { VideoGame: 'game', Movie: 'film', TVSeries: 'series', TVSeason: 'series', TVEpisode: 'series', Book: 'book', Product: 'product', ProductGroup: 'product', IndividualProduct: 'product', Car: 'product', Vehicle: 'product', SoftwareApplication: 'app', MobileApplication: 'app', WebApplication: 'app', MusicRecording: 'music', MusicAlbum: 'music', MusicGroup: 'music', Person: 'topic', LandmarksOrHistoricalBuildings: 'topic', TouristAttraction: 'topic', Museum: 'topic', Restaurant: 'topic', Hotel: 'topic', Recipe: 'recipe' };
/** The tag that says what sort of thing it is. */
const IS = { game: 'video games', film: 'movie', series: 'tv series', anime: 'anime', book: 'book', music: 'music', app: 'apps', recipe: 'recipe', product: 'shopping' };
/** What stands before a name in a title, and behind it. */
const BEFORE = /^(?:(?:save|get|up to|خصم|وفر|وفّر)\s+-?\d+\s?[%٪]\s*(?:off|on|على|في)?\s+|(?:buy|pre-?order|pre-?purchase|download|watch|play|get|stream|shop|listen to|اشتر|شراء|تحميل|تنزيل|مشاهدة|شاهد|لعبة|فيلم|مسلسل|تطبيق|برنامج|كتاب|رواية|سعر و ?مواصفات|سعر|مواصفات|مراجعة)\s+)/iu;
const BEHIND = /\s+(?:on steam|on the app store|on apple music|on spotify|for (?:pc|mac|windows|ios|android)|على (?:steam|ستيم|app store)|app|مترجم(?:ة)?|اون لاين|كامل(?:ة)?|preis|price|review|wiki|guide|walkthrough|gameplay|trailer|soundtrack|download)$/iu;
/** Words a name neither begins nor ends with. */
const SMALL = /^(the|a|an|and|of|or|to|how|why|what|when|where|who|is|are|was|my|your|our|this|these|best|top|new|first|every|all|in|on|at|for|with|from|by|meet|inside|official|i|we|you|it|its|vs|review|wins|gets|unveils|reveals|says|will|de|van|von)$/i;
/** What tells one edition of a thing from another: "5", "II", "Deluxe Edition", "Pro Max", "256 GB". */
const EDITION = /^(?:\d{1,2}(?:\.\d+)?|(?:19|20)[0-4]\d|\d[\d.,]*(?:st|nd|rd|th|gb|tb|mm|cm|ml|w|k|p|x|"|″)|[ivx]{1,5}|edition|deluxe|ultimate|standard|premium|gold|complete|definitive|enhanced|legendary|collector'?s|anniversary|goty|remastered|remake|reloaded|director'?s|cut|bundle|season|part|episode|chapter|vol\.?|volume|s\d+|e\d+|pro|max|ultra|plus|lite|mini|se|fe|gb|tb|new|series|movie|film|collection|demo|beta|vr|online|الجزء|الموسم|الحلقة|الاول|الثاني|الثالث|الأول|برو|ماكس|بلس|الترا)$/iu;

class Subject {
  /** `common` are the ordinary words. */
  constructor(common) { this.common = common; }

  plain(w) { const x = w.toLowerCase().replace(/[’']s?$/, '').replace(/[^\p{L}\p{N}+]/gu, ''); return !x || /^\d+$/.test(x) || (!AR.test(x) && x.length < 2) || this.common.has(x) || (x.endsWith('s') && this.common.has(x.slice(0, -1))); }

  /** What was looked for, when a page is the answer of a search. */
  static asked(url) {
    try {
      const u = new URL(url), p = u.searchParams, h = u.hostname;
      const q = /(^|\.)(google|bing|duckduckgo|ecosia|startpage|qwant)\.|search\.(yahoo|brave)\.|(^|\.)yandex\./.test(h) ? !/^(maps|mail|drive|docs|play|translate|scholar)\./.test(h) && (p.get('q') || p.get('text') || p.get('p'))
        : /\/(search|results|s|find|catalogsearch|explore|sch)\b/i.test(u.pathname) ? p.get('q') || p.get('query') || p.get('search_query') || p.get('k') || p.get('term') || p.get('keyword') || p.get('_nkw') || p.get('text') : '';
      return tidy(q).slice(0, 120);
    } catch { return ''; }
  }

  /** What sort of thing a page is of, by its address, else by what it says itself. */
  static sort(url, own) {
    try { const u = new URL(url), o = ONE.find(([h, p]) => h.test(u.hostname) && p.test(u.pathname)); if (o) return (o[2] === 'film' && SORT[own] === 'series') || (o[2] === 'product' && SORT[own] && SORT[own] !== 'topic') ? SORT[own] : o[2]; } catch {}
    return SORT[own] || '';
  }

  /** The name in the title of a thing's own page, without what the site writes around it. */
  name(title, sort) {
    let s = tidy(title), last;
    s = s.replace(/^\(\d+\)\s*/, '').replace(/^amazon\.[\w.]+\s*[-:|]\s*/i, '').replace(/^github - /i, '').replace(/^[\w.-]+\/(?=[\w.-]+:)/, '');
    do { last = s; s = s.replace(BEFORE, ''); } while (s !== last);
    s = s.split(/\s+[-–—|·•⭐]\s*|\s*[|·•⭐]\s*|\s*[([{،,؛;"“”]/u)[0];
    if (sort === 'book') s = s.replace(/\s+(by|تأليف|للكاتب)\s+.*$/iu, '');
    do { last = s; s = s.replace(BEHIND, ''); } while (s !== last);
    const [a, b] = s.split(/\s*:\s+/); // a series and its part: "Dune: Part Two"
    if (b && a.length > 2 && (this.word(a) || a.split(' ').length > 1)) s = a;
    return this.short(s);
  }
  word(s) { return s.split(' ').some((w) => !this.plain(w)); }
  /** Without its number and edition, small, and only if it can be a tag. */
  short(s) {
    const l = tidy(s).replace(/\s+game of the year( edition)?$/i, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#!?]+$/gu, '').split(' ');
    while (l.length > 1 && EDITION.test(l.at(-1).replace(/[^\p{L}\p{N}.']/gu, ''))) l.pop();
    const t = l.join(' ').toLowerCase().replace(/[!?:,]+$/, '').trim();
    return l.length <= 4 && t.length > 1 && t.length <= 28 && /\p{L}{2}/u.test(t) ? t : '';
  }

  /** The words a product's title begins with that no other thing is called by: "Dyson V8 Cordless Vacuum" is a Dyson. */
  make(title) {
    const l = [];
    for (const w of tidy(title).replace(BEFORE, '').split(' ').slice(0, 3)) { const x = w.replace(/[^\p{L}\p{N}&+-]/gu, ''); if (!CAP.test(x) || this.plain(x) || /\d/.test(x) || x.length < 3) break; l.push(x); if (l.length > 1 || /[,:;|]$/.test(w)) break; }
    return l.length ? this.short(l.join(' ')) : '';
  }

  /** Names inside a title: capitals next to each other, one of them no ordinary word, that come back in what the page says. */
  inside(title, rest) {
    const s = tidy(title), out = [];
    const film = /^(.{3,60}?)\s+[-–—|:]\s+(?:the\s+)?(?:official|gameplay|launch|reveal|announcement|cinematic|teaser|story|final|new)\b.*\b(?:trailer|teaser|gameplay|walkthrough)\b/iu.exec(s)?.[1];
    if (film) { const t = this.name(film); if (t) out.push(t); }
    if (AR.test(s) && !/[a-z]{3}/i.test(s)) return out;
    const back = tidy(rest);
    for (const part of s.split(/\s+[-–—|·•]\s+|[:,;()[\]"“”!?،]+\s*|\.\s/u)) {
      let run = [];
      const end = () => { // the longest piece of it that the page says again
        let best = '', long = 0;
        for (let i = 0; i < run.length; i++) for (let j = Math.min(run.length, i + 5); j > i + long; j--) {
          const l = run.slice(i, j), odd = l.filter((w) => !this.plain(w)).length, name = l.join(' ').replace(/[’']s$/, '');
          if (!odd || !CAP.test(l[0].replace(/^[a-z](?=[A-Z])/, '')) || SMALL.test(l[0]) || SMALL.test(l.at(-1)) || (l.length < 2 && name.length < 4)) continue;
          if (back.split(name).length - 1 >= (l.length > 1 && odd > 1 ? 1 : 2) && this.short(name)) { best = this.short(name); long = j - i; }
        }
        if (best) out.push(best);
        run = [];
      };
      for (const w of part.split(' ')) {
        const x = w.replace(/[^\p{L}\p{N}’'&+.-]/gu, '');
        if (CAP.test(x)) run.push(x);
        else if (run.length && (/^\d+$/.test(x) || /^(of|the|and|&|de|van|von|bin|al|el|la|le)$/i.test(x))) run.push(x);
        else if (/^[a-z]+[A-Z]/.test(x)) run.push(x); // iPhone
        else end();
      }
      end();
    }
    return [...new Set(out)].slice(0, 2);
  }
}

/** The words on a button of a shop. */
const CART = /\b(add to (cart|bag|basket|trolley)|buy (it )?now|add to wish ?list|free (shipping|delivery)|in stock|out of stock)\b|أضف (إلى|الى|للسلة|لعربة)|(إضافة|اضافة|أضف|اضف) (إلى|الى|ل)\s?(ال)?(سلة|عربة|حقيبة)|اشتر (الآن|الان)|شراء الآن|توصيل مجاني/iu;

module.exports = { Subject, IS, CART, flat };
