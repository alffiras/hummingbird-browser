// The tags that cards get by themselves: from their words in English and Arabic, from what is on a picture, and from what the person did before.
const { launch, fresh, ok, until, sites, done } = require('./kit'), path = require('path');
const { Tags, form } = require('../src/main/tags');

const T = new Tags(path.join(__dirname, '../src/sight')), names = (t) => T.named(form(t)).join();

ok('a name inside a longer one is not meant', names('Taylor Swift in concert') === 'taylor swift', names('Taylor Swift in concert'));
ok('a word that only begins like a name is not it', !/canva/.test(names('oil on canvas')) && names('My Canva posters').includes('canva'), [names('oil on canvas'), names('My Canva posters')]);
ok('a word with two meanings waits for the eye', !names('the python in the zoo').includes('python'));
ok('Arabic words are known with "the" and "in" before them', names('أفضل المطاعم في الرياض').includes('riyadh') && names('رحلة بالرياض').includes('riyadh'), names('أفضل المطاعم في الرياض'));
const every = [...T.wider.keys(), ...T.above.keys(), ...T.topics.map((x) => x.t), ...T.seen.map((x) => x[0])]; ok('no tag is long or has a sign in it that a tag can\'t have', every.every((t) => t.length <= 28 && t === t.toLowerCase().trim() && !/^#|,/.test(t)), every.filter((t) => t.length > 28 || t !== t.toLowerCase().trim() || /^#|,/.test(t)));

const SAID = [ // the text, a site, what has to be among its tags, what may not
  ['Learn Python in 4 Hours - Full Course for Beginners', 'https://www.youtube.com/watch?v=1', 'python programming', 'snake animal'],
  ['The ball python: how to keep one as a pet', '', 'pets', 'programming python'],
  ['Tadao Ando’s Church of the Light: a study in concrete and light', 'https://www.archdaily.com/x', 'architecture', ''],
  ['طريقة كبسة الدجاج السعودية', '', 'recipe rice', 'football'],
  ['كأس العالم 2034 في السعودية: الملاعب الجديدة', '', 'football', 'recipe'],
  ['Façade panelization in Rhino and Grasshopper', '', 'rhino grasshopper architecture', 'animal insect'],
  ['How to change a flat tire in 10 minutes', '', 'car', 'recipe'],
  ['Cheap hotels in Dubai near the Burj Khalifa', '', 'hotel dubai travel', ''],
];

const G = (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`, CARDS = [ // a card as a page or a clip gives it, what has to be among its tags, what may not
  [{ k: 'shot', t: 'Forza Horizon 5 on Steam', url: 'https://store.steampowered.com/app/1551360/x/', words: 'STORE COMMUNITY ABOUT SUPPORT Browse Recommendations Categories Ways to Play All Games Racing Games Forza Horizon 5 Explore the vibrant open world landscapes of Mexico' }, 'forza horizon,steam,video games', 'game,gaming,mexico'],
  [{ k: 'shot', t: 'Apple iPhone 18 Pro Max, 256 GB, Black - Jarir Bookstore KSA', url: 'https://www.jarir.com/sa-en/iphone.html', words: 'Pickup from Rubeen Plaza - Riyadh Our Location Saudi Arabia EN Shop By Category Search in Jarir Apple iPhone 18 Pro Max You saved 220 5,879 Add to Cart' }, 'iphone,apple,phone,shopping', 'mockup,website,saudi arabia,riyadh'],
  [{ k: 'page', t: 'برج خليفة - بحث Google', url: G('برج خليفة'), x: 'برج خليفة. السعودية جدة، من عنوان IP. '.repeat(60) }, 'burj khalifa,dubai,uae', 'jeddah,saudi arabia'],
  [{ k: 'page', t: 'برج خليفة: أطول مبنى في العالم', url: 'https://records.example/a', x: 'السعودية جدة. '.repeat(9) }, 'burj khalifa,dubai', 'jeddah,saudi arabia'],
  [{ k: 'page', t: 'Hollow Bastion Racers 3', url: 'https://store.steampowered.com/app/9/' }, 'hollow bastion racers,steam,video games', 'movie'],
  [{ k: 'thing', t: 'Dyson V8 Cordless Vacuum, Cleans Hard Floors', url: 'https://www.amazon.com/x/dp/B09', price: '$349' }, 'dyson,shopping,amazon', ''],
  [{ k: 'thing', t: 'Handmade mug, speckled glaze', url: 'https://www.etsy.com/listing/1', is: { sort: 'Product', brand: 'ClayByAnna' } }, 'shopping,etsy', 'claybyanna,handmade'],
  [{ k: 'thing', t: 'عطر سوفاج او دو بارفيوم 100 مل', url: 'https://scent.example/p', price: 'SAR 560', is: { sort: 'Product', brand: 'Dior' } }, 'dior,perfume,shopping', ''],
  [{ k: 'video', t: 'Asterigos: Curse of the Stars - Official Gameplay Trailer', url: 'https://www.youtube.com/watch?v=2' }, 'asterigos,youtube,video games', 'movie'],
  [{ k: 'page', t: 'Best Office Furniture for Small Rooms', url: 'https://a.example/b', x: 'Best Office Furniture. '.repeat(5) }, 'furniture', 'best office,office furniture'],
  [{ k: 'page', t: 'Saudi Arabia beat Japan 2-1 at the World Cup', url: 'https://www.bbc.com/sport/1' }, 'world cup,saudi arabia,japan,bbc', ''],
];
const SHOP = `<title>Zorvex Trail Runner 2, blue - Shoe House</title><style>body{margin:0;font:14px/1.5 sans-serif;background:#fff}h1{font-size:34px;margin:20px}</style><p>Your shop: Riyadh, Saudi Arabia. Home, Men, Women, Sale, Help and contact, Store finder, Sign in to your account</p><h1>Zorvex Trail Runner 2</h1><p>Light running shoes for rough ground.</p><button class="add-to-cart">Add to cart</button><script type="application/ld+json">{"@type":"Product","name":"Zorvex Trail Runner 2","brand":{"@type":"Brand","name":"Zorvex"},"offers":{"price":"99","priceCurrency":"USD"}}</script>`;

(async () => {
  const { app, bar, errors, main } = await launch(fresh());
  const said = await main(async ({ notes }, l) => { const out = []; for (const [t, url] of l) { const o = notes.put({ k: url ? 'page' : 'note', ...(url ? { t, url, small: undefined } : { x: t }) }); o.blind = 1; await notes.look(o.id); out.push(notes.get(o.id).tags); } return out; }, SAID);
  SAID.forEach(([t, , must, not], i) => ok(`“${t.slice(0, 44)}”`, must.split(' ').every((x) => said[i].includes(x)) && !not.split(' ').some((x) => x && said[i].includes(x)), said[i]));
  const got = await main(async ({ notes }, l) => { const out = []; for (const o of l) { const n = notes.put(o); n.blind = 1; await notes.look(n.id); out.push(notes.get(n.id).tags); } return out; }, CARDS.map((x) => x[0]));
  CARDS.forEach(([o, must, not], i) => ok(`${o.k}: “${o.t.slice(0, 40)}”`, must.split(',').every((x) => got[i].includes(x)) && !not.split(',').some((x) => x && got[i].includes(x)) && got[i].length <= 8, got[i]));

  // a clip taken for real, from the page of a shop nobody knows
  const port = await sites.start(), url = `http://shoes.localhost:${port}/trail`; await main(({ B }, u) => { B.open(u); }, url);
  const page = await until(() => app.windows().find((w) => w.url() === url)); await page.waitForLoadState(); await until(() => main(({ B }) => !B.live.get(B.page().id).loading));
  await page.evaluate((h) => { document.documentElement.innerHTML = h; }, SHOP); await until(() => main(({ B }) => /^Zorvex/.test(B.page().title)));
  const cut = await main(async ({ B, notes }) => { const c = await notes.clips.take(B.page().id, { x: 0, y: 0, width: 700, height: 300 }), o = await notes.does.noteClip(c.id); await notes.look(o.id); return { ...notes.get(o.id) }; });
  ok('a clip knows the maker, the kind of thing and that it was in a shop', ['zorvex', 'shoes', 'shopping'].every((t) => cut.tags.includes(t)) && !cut.tags.some((t) => /riyadh|saudi|website/.test(t)), [cut.tags, cut.is]); ok('and what is written largest in it', /^Zorvex Trail/.test(cut.is?.big), cut.is);
  const whole = await main(async ({ B, notes }) => { const o = await notes.fromPage(B.page().id); await notes.look(o.id); return notes.get(o.id); }); ok('so does the page', ['zorvex', 'shopping'].every((t) => whole.tags.includes(t)) && whole.is.sort === 'Product' && whole.is.shop === 1, [whole.tags, whole.is]);

  const pic = (n, name) => main(async ({ notes }, [f, name_]) => { const o = await notes.fromFile(f, name_), at = Date.now(); await notes.look(o.id); return { ...notes.get(o.id), took: Date.now() - at }; }, [path.join(__dirname, 'spot', n), name]);
  const cup = await pic('coffee.jpg', 'IMG_2041.jpg'), her = await pic('astronaut.jpg', 'photo.jpg');
  ok('a cup of coffee', cup.tags.includes('coffee') && cup.tags.length <= 8, cup.tags); ok('an astronaut', her.tags.includes('astronaut') && her.tags.length <= 8, her.tags);
  console.log('     ', cup.tags.join(', '), '|', her.tags.join(', '), '|', cup.took, her.took, 'ms');

  // from the person
  const keep = (x) => main(async ({ notes }, t) => { const o = notes.put({ k: 'note', x: t }); await notes.look(o.id); return notes.get(o.id); }, x);
  let a = await keep('Ideas for the living room of our small flat: a low sofa and warm light'); const off = a.tags[0];
  await main(({ notes }, [i, t]) => notes.edit(i, { tags: [...notes.get(i).tags.slice(1), t] }), [a.id, 'casa']);
  const b = await keep('Ideas for the living room of our small apartment: a low sofa, warm light and plants'); ok('something very much like it gets the person\'s own tag too, and not the one they took off', b.tags.includes('casa') && !b.tags.includes(off), [off, a.tags, b.tags, b.no]);
  const d = await keep('كيف تتعلم البرمجة من الصفر'); ok('something else does not', !d.tags.includes('casa') && d.tags.length > 0, d.tags);
  a = await main(async ({ notes }, i) => { notes.edit(i, { x: 'Premier League: all goals of the weekend' }); clearTimeout(notes.again); await notes.look(i); return notes.get(i); }, a.id);
  ok('a note that says something else now has other tags, but keeps the person\'s own', a.tags.includes('football') && a.tags.includes('casa') && !a.tags.some((t) => /living|interior/.test(t)), a.tags);

  // cards from an earlier eye
  await main(({ notes }, i) => { const c = notes.get(i); delete c.a; delete c.auto; c.v = 'AAAA'; c.tags = ['spoon', 'morning', 'kept']; c.mark = ['kept']; notes.data.cols = [{ id: 'k', t: 'K', c: '#b9a4f5', F: [{ f: 'tag', v: 'morning' }], ids: [], not: [] }]; notes.store.save(); notes.store.flush(); notes.store = null; }, cup.id);
  await main(({ notes }) => { notes.inUse = true; return notes.lookBack(); });
  const old = await main(({ notes }, i) => { notes.inUse = false; return notes.get(i); }, cup.id);
  ok('an older card gets the new tags, and keeps its own and those a collection is made of', old.tags.includes('coffee') && old.tags.includes('kept') && old.tags.includes('morning') && !old.tags.includes('spoon') && old.v.length === 1024 && old.was.includes('spoon'), [old.tags, old.was]);
  const face = await main(({ notes }) => Object.keys(notes.does.notes().cards.at(-1))); await main(({ notes }) => notes.does.notesShut()); ok('the bar gets no numbers', !face.some((k) => ['v', 'q', 'no', 'mark', 'auto', 'was', 'say', 'is'].includes(k)), face);

  // without an eye
  const blind = await main(async ({ notes }) => { const { sight } = notes, ask = sight.ask; sight.ask = () => Promise.reject(new Error('no')); const o = notes.put({ k: 'page', t: 'Cheap flights to Istanbul', url: 'https://shut.example/x' }); o.blind = 1; await notes.look(o.id); sight.ask = ask; return notes.get(o.id); });
  ok('when the eye can\'t open, names still count', blind.tags.includes('istanbul') && !blind.a, blind.tags);
  ok('the eye closes when there is nothing more to see', await until(() => main(({ notes }) => !notes.sight.eye), 20000));
  ok('no errors', !errors.length, errors); void bar;
  await app.close(); sites.stop?.(); done();
})().catch((e) => { console.error(e); process.exit(1); });
