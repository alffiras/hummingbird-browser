// The tags that cards get by themselves: from their words in English and Arabic, from what is on a picture, and from what the person did before.
const { launch, fresh, ok, until, done } = require('./kit'), path = require('path');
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

(async () => {
  const { app, bar, errors, main } = await launch(fresh());
  const said = await main(async ({ notes }, l) => { const out = []; for (const [t, url] of l) { const o = notes.put({ k: url ? 'page' : 'note', ...(url ? { t, url, small: undefined } : { x: t }) }); o.blind = 1; await notes.look(o.id); out.push(notes.get(o.id).tags); } return out; }, SAID);
  SAID.forEach(([t, , must, not], i) => ok(`“${t.slice(0, 44)}”`, must.split(' ').every((x) => said[i].includes(x)) && !not.split(' ').some((x) => x && said[i].includes(x)), said[i]));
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
  const face = await main(({ notes }) => Object.keys(notes.does.notes().cards.at(-1))); await main(({ notes }) => notes.does.notesShut()); ok('the bar gets no numbers', !face.some((k) => ['v', 'q', 'no', 'mark', 'auto', 'was', 'say'].includes(k)), face);

  // without an eye
  const blind = await main(async ({ notes }) => { const { sight } = notes, ask = sight.ask; sight.ask = () => Promise.reject(new Error('no')); const o = notes.put({ k: 'page', t: 'Cheap flights to Istanbul', url: 'https://shut.example/x' }); o.blind = 1; await notes.look(o.id); sight.ask = ask; return notes.get(o.id); });
  ok('when the eye can\'t open, names still count', blind.tags.includes('istanbul') && !blind.a, blind.tags);
  ok('the eye closes when there is nothing more to see', await until(() => main(({ notes }) => !notes.sight.eye), 20000));
  ok('no errors', !errors.length, errors); void bar;
  await app.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
