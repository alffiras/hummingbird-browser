/* Folders: how they are kept, and that what was in Collections comes along. The window and dragging are in folderwin.js. */
const { launch, fresh, ok, until, sites, done } = require('./kit');
const fs = require('fs'), path = require('path');
(async () => {
  await sites.start?.();
  /* a browser as 1.12 left it, with two collections: one the person filled, one that fills itself */
  const dir = fresh(), at = (n) => path.join(dir, n), day = 864e5, now = Date.now();
  fs.mkdirSync(at('notes'));
  const card = (id, o) => ({ id, at: now - o.d * day, r: 'home', tags: [], a: 2, ...o });
  const cols = [{ id: 'k1', t: 'Trip to Japan', c: '#6fb1f2', F: [], ids: ['n1', 'n3'], not: [] }, { id: 'k2', t: 'Facades', c: '#f0923a', F: [{ f: 'tag', v: 'facade' }], ids: ['n1'], not: ['n4'] }];
  fs.writeFileSync(at('notes/notes.json'), JSON.stringify({ v: 1, draft: '', cols, cards: [card('n1', { k: 'note', x: 'Buy the rail pass', d: 1 }), card('n2', { k: 'note', x: 'Brick wall', tags: ['facade'], d: 2 }), card('n3', { k: 'page', t: 'Kyoto', url: 'https://kyoto.example/walks', site: 'kyoto.example', blind: 1, d: 3 }), card('n4', { k: 'note', x: 'not this one', tags: ['facade'], d: 4 })] }));
  fs.writeFileSync(at('browser.json'), JSON.stringify({ v: 1, next: 1, cur: 'home', version: '1.12.2', noPrivate: false, hinted: true, pins: [{ url: 'https://pin.example/', name: 'Pin' }], rooms: [{ id: 'home', name: 'Home', icon: 'home', color: '#ff8a3d', clear: true, sites: [{ url: 'https://a.example/', name: 'A' }, { url: 'https://b.example/', name: 'B' }, { url: 'https://c.example/', name: 'C' }], pages: [], panes: [], focus: 0, ratio: 50, closed: [] }, { id: 'uni', name: 'University', icon: 'cap', color: '#f7c62f', sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [] }] }));
  let { app, bar, errors, main } = await launch(dir);
  const S = () => main(({ B }) => B.S), F = (id) => main(({ folders }, i) => folders.picture().find((f) => f.id === i), id), ids = (id) => main(({ folders }, i) => folders.cards(i).map((c) => c.id), id), mixed = (w) => main(({ B }, i) => B.mixed(i).map((x) => x.id || x.name), w), ask = (n, ...a) => bar.evaluate(([x, y]) => window.bar.ask(x, ...y), [n, a]);
  const undo = () => bar.evaluate(() => { const b = [...document.querySelectorAll('#cards button')].find((x) => x.textContent === 'Undo'); b?.click(); return !!b; });

  /* 1. Collections are folders now */
  let k1 = await F('k1'), k2 = await F('k2');
  ok('both collections are folders', k1?.name === 'Trip to Japan' && k2?.name === 'Facades', [k1, k2]);
  ok('with the nearest colour and an emoji that fits', k1.c === 'blue' && k2.c === 'orange' && k1.e === '🗾' || /\p{Extended_Pictographic}/u.test(k1.e), [k1.c, k1.e, k2.c, k2.e]);
  ok('the same notes are in them', String(await ids('k1')) === 'n1,n3' && String(await ids('k2')) === 'n1,n2' && k1.n === 2 && k2.n === 2, [await ids('k1'), await ids('k2')]);
  ok('they stand in no room yet', k1.in === '' && k2.in === '');

  /* 2. A new one, among the sites */
  const id = await ask('folderMake', { name: '  University  work ', c: 'green', e: '🎓', in: 'home', at: 1 });
  ok('it stands where it was put', String(await mixed('home')) === `A,${id},B,C`, await mixed('home'));
  ok('Notes has it too', (await main(({ notes }) => notes.data.cols.map((k) => k.t))).join() === 'Trip to Japan,Facades,University work');
  await ask('keep', 'home', { url: 'https://d.example/', name: 'D' }, 1);
  ok('a site can go before it', String(await mixed('home')) === `A,D,${id},B,C`, await mixed('home'));
  await ask('drop', 'home', 'https://a.example/');
  ok('and it stays between the same sites', String(await mixed('home')) === `D,${id},B,C`, await mixed('home'));
  await ask('folderKeep', id, 'home', 4); ok('it moves to the end', String(await mixed('home')) === `D,B,C,${id}`, await mixed('home'));
  await ask('folderKeep', 'k1', 'home', 1); await ask('folderKeep', 'k2', 'home', 2);
  ok('two stand side by side', String(await mixed('home')) === `D,k1,k2,B,C,${id}`, await mixed('home'));
  await ask('folderKeep', 'k1', 'home', 3); ok('and change places', String(await mixed('home')) === `D,k2,k1,B,C,${id}`, await mixed('home'));
  await ask('folderKeep', 'k2', 'pins', 0); ok('one goes to the bar', String(await mixed('pins')) === 'k2,Pin' && String(await mixed('home')) === `D,k2,k1,B,C,${id}`, [await mixed('pins'), await mixed('home')]);
  await ask('folderKeep', 'k2', 'pins', 2); ok('its place there is its own', String(await mixed('pins')) === 'Pin,k2' && String(await mixed('home')) === `D,k2,k1,B,C,${id}`, [await mixed('pins'), await mixed('home')]);
  await ask('folderUnpin', 'k2'); ok('unpinned it is only gone from the bar', String(await mixed('pins')) === 'Pin' && String(await mixed('home')) === `D,k2,k1,B,C,${id}`, [await mixed('pins'), await mixed('home')]);
  await undo(); ok('and Undo pins it again', await until(async () => String(await mixed('pins')) === 'Pin,k2'));

  /* 3. Things go in */
  await ask('folderPut', id, { site: { url: 'https://b.example/', name: 'B' }, from: 'home' });
  ok('a site moves in', (await F(id)).sites.map((x) => x.name).join() === 'B' && String(await mixed('home')) === `D,k2,k1,C,${id}`, await mixed('home'));
  ok('it says so, with Undo', await until(undo)); await until(async () => (await mixed('home')).includes('B'));
  ok('Undo puts it back where it was', String(await mixed('home')) === `D,k2,k1,B,C,${id}` && !(await F(id)).sites.length, await mixed('home'));
  await ask('folderPut', id, { site: { url: 'https://b.example/', name: 'B' }, from: 'home' }, true);
  await ask('folderPut', id, { url: 'https://c.example/', name: 'C' }, true);
  ok('a whole site is an icon', (await F(id)).sites.length === 2 && !(await F(id)).n);
  await ask('folderPut', id, { note: 'Ask about the exam' }, true);
  const [note] = await ids(id);
  ok('a note is a card', (await F(id)).n === 1 && !!note);
  const file = at('Plan.pdf'); fs.writeFileSync(file, 'x'.repeat(2000));
  await ask('folderPut', id, { path: file }, true); await ask('folderPut', id, { path: file }, true);
  let v = await ask('folder', id);
  ok('a file is there once, and on top', v.items.map((x) => x.file?.name || x.card.x).join() === 'Plan.pdf,Ask about the exam' && v.all === 2, v.items);
  ok('where it is stays in the browser itself', !JSON.stringify(v.items).includes(dir));
  await ask('folderPut', id, { cards: ['n1'] }, true); v = await ask('folder', id);
  ok('what is new comes on top', v.items[0].ref === 'n:n1' && v.items.length === 3);
  await ask('folderSort', id, { refs: [v.items[2].ref, v.items[0].ref, v.items[1].ref], sites: ['https://c.example/', 'https://b.example/'] });
  const w = await ask('folder', id);
  ok('it stays in the order the person gave', w.items.map((x) => x.ref).join() === [v.items[2], v.items[0], v.items[1]].map((x) => x.ref).join() && (await F(id)).sites.map((x) => x.name).join() === 'C,B', w.items.map((x) => x.ref));
  await ask('folderPut', id, { cards: ['n3'] }, true);
  ok('and the next new one leaves that order alone', (await ask('folder', id)).items.map((x) => x.ref).join() === ['n:n3', ...w.items.map((x) => x.ref)].join());
  ok('a note is in two folders and only once in Notes', (await ids('k1')).includes('n1') && await main(({ notes }) => notes.data.cards.filter((c) => c.id === 'n1').length === 1));

  /* 4. and out again */
  await ask('folderOut', 'k2', { cards: ['n2'] });
  ok('taken out of one that fills itself, it stays out', !(await ids('k2')).includes('n2') && await main(({ notes }) => notes.data.cols[1].not.includes('n2')));
  await until(undo); await until(async () => (await ids('k2')).includes('n2')); ok('Undo brings it back', (await ids('k2')).includes('n2'));
  await ask('folderMove', id, 'k1', { file: (await F(id)).files[0].id });
  ok('a file moves from one to the other', !(await F(id)).files.length && (await F('k1')).files.length === 1);
  await ask('folderMove', id, 'k1', { site: { url: 'https://c.example/', name: 'C' } });
  ok('a site too', (await F(id)).sites.length === 1 && (await F('k1')).sites[0]?.name === 'C', await F('k1'));
  fs.rmSync(file); v = await ask('folder', 'k1');
  ok('a file that is gone is still in the list', v.items.find((x) => x.file)?.file.gone === true);

  /* 5. never lost */
  const order = await mixed('home');
  await ask('folderDel', id);
  ok('deleted, its site is back in the room', !(await F(id)) && (await mixed('home')).includes('B') && await main(({ notes }) => notes.data.cards.some((c) => c.x === 'Ask about the exam' && !c.gone)), await mixed('home'));
  await until(undo); await until(() => F(id));
  ok('Undo brings all of it back', String(await mixed('home')) === String(order) && (await F(id)).sites.length === 1 && (await ids(id)).includes(note), [await mixed('home'), order]);
  await ask('folderKeep', 'k1', 'home', 2); await ask('folderKeep', 'k2', 'home', 4); await ask('folderKeep', id, 'home', 0); const three = await mixed('home');
  await ask('folderDel', id); await until(undo); await until(() => F(id));
  ok('and every other folder is where it was', String(await mixed('home')) === String(three), [await mixed('home'), three]);
  const mine = String(await ids('k1')); await ask('folderPut', 'k1', { cards: [mine.split(',')[1]], from: 'k1' }); await until(undo);
  ok('a note put where it already was, and undone, is still in it', await until(async () => String(await ids('k1')) === mine), [await ids('k1'), mine]);
  await ask('folderKeep', 'k2', 'uni'); await ask('deleteRoom', 'uni');
  ok('a deleted room leaves its folder in the room one is in', (await F('k2')).in === 'home');
  await ask('folderKeep', 'k2', 'private'); ok('none goes into the private room', (await F('k2')).in === 'home');
  await ask('folderKeep', 'k2', ''); ok('one can be only in Notes', (await F('k2')).in === '' && !(await mixed('home')).includes('k2'));

  /* 6. found by the search */
  ok('the search looks inside', (await ask('lookUp', 'rail pass')).inside.map((x) => x.id).join() === 'n1' && !(await ask('lookUp', 'trip to')).inside.length, (await ask('lookUp', 'trip to')).inside);
  ok('four that fit a name', (await ask('emojiFits', 'Football')).length === 4 && (await ask('emojiAll', '')).length > 1000);

  /* 7. after a restart, and after a version from before folders wrote the notes */
  await app.close();
  const N = JSON.parse(fs.readFileSync(at('notes/notes.json'), 'utf8')), kept = N.cols.length;
  ok('the file still reads as collections', N.cols.every((k) => k.id && k.t && /^#[\da-f]{6}$/.test(k.c) && Array.isArray(k.F) && Array.isArray(k.ids)), N.cols);
  const S0 = JSON.parse(fs.readFileSync(at('browser.json'), 'utf8')), o0 = S0.folders.find((f) => f.id === id); o0.in = 'pins'; o0.at = 0.0001; delete o0.pin; fs.writeFileSync(at('browser.json'), JSON.stringify(S0)); // as up to 1.13.0-test.4
  N.cols[0].t = 'Japan 2027'; N.cols[1].ids.push('n4'); N.cols[1].not = []; N.cols.push({ id: 'k9', t: 'Made there', c: '#48cf8e', F: [], ids: ['n4'], not: [] }); N.cols = N.cols.filter((k) => k.id !== id);
  fs.writeFileSync(at('notes/notes.json'), JSON.stringify(N));
  ({ app, bar, errors, main } = await launch(dir));
  k1 = await F('k1');
  ok('a name changed there is taken over, the place and the sites stay', k1.name === 'Japan 2027' && k1.in === 'home' && k1.sites.length === 1, k1);
  ok('one that an older version pinned is in the bar and back in a room', (await mixed('pins')).includes(id) && (await mixed('home')).at(-1) === id, [await mixed('pins'), await mixed('home')]);
  ok('one made there is a folder', (await F('k9'))?.name === 'Made there' && (await F('k9')).n === 1);
  ok('one that is missing there is still here, with its sites', (await F(id))?.sites.length === 1 && await main(({ notes }, n) => notes.data.cols.length === n, kept + 1));
  /* 9. A minute after notes were used they are put away. The sites of a folder can still be changed. */
  await until(() => main(({ notes }) => { notes.inUse = false; notes.leave(); return !notes.store; }));
  await ask('folderPut', 'k1', { url: 'https://late.example/', name: 'Late' }, true); ok('a site goes in while the notes are put away', (await F('k1')).sites.length === 2);
  await ask('folderSort', 'k1', { sites: ['https://late.example/'] }); ok('they can be sorted', (await F('k1')).sites[0].name === 'Late', (await F('k1')).sites);
  await ask('folderOut', 'k1', { url: 'https://late.example/' }); ok('one can be taken out', (await F('k1')).sites.length === 1);
  await ask('folderKeep', 'k1', 'pins', 0); ok('and the folder can be pinned', (await F('k1')).pin >= 0 && (await F('k1')).in === 'home');
  const rest_ = () => until(() => main(({ notes }) => { notes.inUse = false; notes.leave(); return !notes.store; })), twins = (n) => main(({ notes }, m) => notes.data.cols.filter((k) => k.t === m).length, n);
  await rest_(); const f9 = await main(({ folders }) => folders.make({ name: 'Made late', in: 'home', F: [{ f: 'tag', v: 'late' }] })); ok('one made while the notes are put away is written with them once, with what fills it', await twins('Made late') === 1 && await main(({ folders }, i) => folders.col(i).F.length === 1, f9), await twins('Made late'));
  await ask('folderDel', f9); await rest_(); ok('deleted, it stays away when the notes are read again', await twins('Made late') === 0 && !(await F(f9)));
  await main(({ notes }) => { const { cols } = notes.data, k = cols.find((x) => x.id === 'k9'); cols.push({ ...k, F: [], ids: [], not: [] }); notes.store.save(); }); await rest_(); ok('one that was written twice before is one again, with its notes', await twins('Made there') === 1 && (await F('k9')).n === 1, [await twins('Made there'), await F('k9')]);
  ok('no errors', !errors.length, errors);
  const before = await F('k1'); await app.close();
  /* 10. The notes are not read at the start when nothing touched their file: the folders know all the bar needs. */
  ({ app, bar, errors, main } = await launch(dir));
  ok('the notes stay on the disk at the start', await main(({ notes }) => !notes.store)); ok('and the folder is as it was', JSON.stringify(await F('k1')) === JSON.stringify(before) && before.n > 0, [before, await F('k1')]);
  await app.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
