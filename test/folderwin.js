/* Folders as they are used: made, opened, put in another order and filled with the mouse, and found again. test/folders.js has how they are kept. */
const { launch, fresh, wait, ok, until, sites, done } = require('./kit'), fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const port = await sites.start(), url = (h) => `http://${h}.localhost:${port}/`, { app, bar, errors, main } = await launch(fresh());
  const shot = process.env.SHOTS ? (n) => bar.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : () => {};
  await bar.evaluate(() => document.fonts.ready);
  await main(({ B }, l) => { B.S.hinted = true; for (const [u, n] of l) B.keep(B.S.cur, { url: u, name: n }); }, [[url('mail'), 'Mail'], [url('shop'), 'Shop'], [url('news'), 'News'], [url('maps'), 'Maps'], [url('bank'), 'Bank']]);
  await wait(300);
  const look = () => main(({ B, folders }) => ({ room: B.mixed(B.S.cur).map((x) => x.name), pins: B.mixed('pins').map((x) => x.name), F: folders.list.map((f) => ({ id: f.id, name: f.name, e: f.e, c: f.c, in: f.in, sites: f.sites.map((x) => x.name), refs: folders.stream(f).map((x) => x.card?.x || x.card?.t || x.file?.name) })) }));
  const mid = async (q, n = 0) => { const b = await bar.locator(q).nth(n).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2, b]; };
  const drag = async (from, to, { rest = 60, name } = {}) => { const [x, y] = from, m = bar.mouse; await m.move(x, y); await m.down(); await m.move(x + 9, y + 9, { steps: 2 }); await m.move(to[0], to[1], { steps: 8 }); await wait(rest); if (name) await shot(name); await m.up(); await wait(350); };
  const tile = (n) => `#pop [data-list] .app:has(span:text-is("${n}"))`;

  /* ---------- made in the rooms window ---------- */
  await bar.click('[data-pop=room]'); await wait(500);
  ok('the button says Add', await bar.evaluate(() => document.querySelector('#pop [data-add]').innerText.trim() === 'Add'));
  await bar.click('#pop [data-add]'); await wait(200);
  ok('it offers a site and a folder', await bar.evaluate(() => [...document.querySelectorAll('#ctx .mi')].map((b) => b.innerText.trim()).join() === 'Site,Folder'));
  await bar.click('#ctx .mi >> nth=1'); await bar.waitForSelector('#fname'); await wait(300);
  ok('the name can be typed at once', await bar.evaluate(() => document.activeElement.id === 'fname'));
  await bar.keyboard.type('Trip to Japan'); await wait(400);
  const four = await bar.evaluate(() => [...document.querySelectorAll('.ems [data-em]')].map((b) => b.dataset.em));
  ok('four emojis that fit the name', four.length === 4 && four.some((e) => /✈|🗾|🏯|🧳|🗼/u.test(e)), four);
  ok('the folder shows what is typed', await bar.evaluate(() => document.querySelector('.foldbig').textContent.includes('Trip to Japan') && document.querySelector('.foldbig').textContent.includes('No items')));
  await bar.click('.ems [data-em] >> nth=1'); await bar.click('[data-fc=lilac]'); await wait(150); await shot('make');
  ok('typing goes on after a sticker is chosen, and the sticker stays', await bar.evaluate(() => document.querySelector('.ems [aria-pressed=true]')?.dataset.em) === four[1]);
  await bar.click('.mk .more'); await bar.waitForSelector('.alls [data-em]'); await bar.keyboard.type('bird'); await until(() => bar.evaluate(() => document.querySelector('.alls [data-em]')?.dataset.em.match(/🐦|🦜|🦅|🐤/u)));
  await bar.keyboard.press('Escape'); await wait(150); ok('Escape goes from all emojis back to the folder', await bar.evaluate(() => !!document.querySelector('.fcs') && !document.querySelector('.alls')));
  await bar.click('.mk .b.hot'); await wait(600);
  let s = await look();
  ok('it stands in the room, with what was chosen', s.room.at(-1) === 'Trip to Japan' && s.F[0].c === 'lilac' && s.F[0].e === four[1], s);
  ok('and the rooms window is back', !!(await bar.$('#pop [data-folder]')));
  const japan = s.F[0].id;

  /* ---------- order in the room, and one on another ---------- */
  await drag(await mid(tile('Trip to Japan')), await mid(tile('Mail')).then(([x, y, b]) => [b.x + 4, y]), { name: 'line' });
  s = await look(); ok('a folder is dragged before the first site', s.room[0] === 'Trip to Japan', s.room);
  await drag(await mid(tile('Mail')), await mid(tile('News')).then(([x, y, b]) => [b.x + b.width - 4, y]));
  s = await look(); ok('a site is dragged behind another', String(s.room) === 'Trip to Japan,Shop,News,Mail,Maps,Bank', s.room);
  await drag(await mid(tile('Shop')), await mid(tile('Trip to Japan')), { name: 'into' });
  s = await look(); ok('a site let go on a folder is in it, and no longer beside it', String(s.F[0].sites) === 'Shop' && !s.room.includes('Shop'), s);
  ok('the window of the room is still there', !!(await bar.$('#pop.on [data-list]')));
  await drag(await mid(tile('Bank')), await mid(tile('Maps')), { name: 'onto' }); await wait(300);
  ok('a site let go on another begins a folder with both', await bar.evaluate(() => document.querySelector('.foldbig')?.textContent.includes('2 items')));
  await bar.keyboard.type('Work'); await wait(300); await bar.keyboard.press('Enter'); await wait(600);
  s = await look(); ok('which stands where the other was', String(s.F[1].sites) === 'Maps,Bank' && String(s.room) === 'Trip to Japan,News,Mail,Work', s);
  const work = s.F[1].id, opened = await main(({ B }) => B.room().pages.length);
  { const [x, y, b] = await mid(tile('News')); await drag([x, y], [b.x + b.width / 2, b.y + b.height + 60]); } // near nothing, inside the window
  ok('a miss inside the window opens nothing', await main(({ B }) => B.room().pages.length) === opened);

  /* ---------- pinned ---------- */
  { const [x, y] = await mid(tile('Trip to Japan')), z = await mid('#track .pz'); await drag([x, y], [z[0], z[2].y + z[2].height - 6], { name: 'pinning' }); }
  s = await look(); ok('a folder is pinned by dragging it to the bar', s.pins.includes('Trip to Japan'), s); ok('and it stays in its room', s.room.includes('Trip to Japan'), s);
  await bar.mouse.click(1000, 600); await wait(300);
  await bar.click(`#track [data-folder="${japan}"]`); await wait(500); await shot('open');
  ok('a click opens its window', await bar.evaluate(() => document.querySelector('#pop.folder .fh b')?.textContent === 'Trip to Japan'));
  await bar.click('#fnote'); for (const t of ['First', 'Second', 'Third']) { await bar.keyboard.type(t); await bar.keyboard.press('Control+Enter'); await until(async () => (await look()).F[0].refs[0] === t); await wait(150); }
  s = await look(); ok('what is written comes in at the top', String(s.F[0].refs) === 'Third,Second,First', s.F[0].refs);
  const file = path.join(os.tmpdir(), `Ticket ${Date.now()}.pdf`); fs.writeFileSync(file, 'x');
  await main(({ folders }, [id, f]) => folders.put(id, { path: f }, true), [japan, file]); await main(({ folders }, [id, l]) => folders.put(id, l.map((u) => ({ site: { url: u, name: u.slice(7, 11) } })), true), [japan, [url('taxi'), url('food')]]); await wait(400);

  /* ---------- order in the folder ---------- */
  const card = (t) => `.flow .it:has-text("${t}")`;
  await shot('filled');
  await drag(await mid(card('First')), await mid(card('Third')), { name: 'cards' });
  s = await look(); ok('a note is dragged to another place among notes and files', s.F[0].refs.indexOf('First') === s.F[0].refs.indexOf('Third') - 1, s.F[0].refs);
  await drag(await mid(card('Ticket')), await mid('.flow .it >> nth=-1').then(([x, y, b]) => [x, y]));
  const order = (await look()).F[0].refs; await wait(300);
  await main(({ folders }, id) => folders.put(id, { note: 'Newest' }, true), japan); await wait(300);
  s = await look(); ok('what is new comes to the top and the rest stays', String(s.F[0].refs) === String(['Newest', ...order]), [order, s.F[0].refs]);
  ok('on screen too', await bar.evaluate(() => { const l = [...document.querySelectorAll('.flow .it')].map((e) => [...e.style.transform.matchAll(/[\d.]+/g)].map(Number)); return l.some(([x, y]) => x === 0 && y === 0) && new Set(l.map(String)).size === l.length; }));
  await drag(await mid(tile('food')), await mid(tile('Shop')).then(([x, y, b]) => [b.x + 5, y]));
  s = await look(); ok('its sites are put in another order', String(s.F[0].sites) === 'food,Shop,taxi', s.F[0].sites);
  const before = JSON.stringify(s.F[0]);
  { const [x, y] = await mid(card('Second')); await bar.mouse.move(x, y); await bar.mouse.down(); await bar.mouse.move(x, y + 90, { steps: 5 }); await bar.keyboard.press('Escape'); await wait(100); await bar.mouse.up(); await wait(200); }
  ok('Escape puts a carried note back', JSON.stringify((await look()).F[0]) === before && !!(await bar.$('#pop.folder')));

  /* ---------- out of it, and from one to another ---------- */
  await main(({ folders }, id) => folders.does.folderKeep(id, 'pins'), work); await wait(300);
  await drag(await mid(card('Second')), await mid(`#track [data-folder="${work}"]`), { name: 'other' });
  s = await look(); ok('a note dragged to a folder in the bar moves there', s.F[1].refs.includes('Second') && !s.F[0].refs.includes('Second'), s.F.map((f) => f.refs));
  await bar.hover(card('Newest')); await bar.click(`${card('Newest')} [data-off]`); await wait(300);
  s = await look(); ok('the small x takes a note out', !s.F[0].refs.includes('Newest'));
  ok('and it is still in Notes', await main(({ notes }) => notes.data.cards.some((c) => c.x === 'Newest' && !c.gone)));
  await bar.click('.card button:has-text("Undo") >> nth=-1'); await wait(300); s = await look(); ok('Undo brings it back', s.F[0].refs.includes('Newest')); ok('and the folder is still open', !!(await bar.$('#pop.folder')));
  fs.rmSync(file); await main(({ B }) => B.changed()); await wait(500);
  ok('a file that is gone is grey and says so', await bar.evaluate(() => document.querySelector('.it.file.gone')?.innerText.includes('Moved or deleted')));

  /* ---------- opening ---------- */
  await bar.click(tile('Shop')); await until(() => main(({ B }) => B.room().pages.some((p) => p.url.includes('shop')))); ok('a site opens beside it and the window stays under the pointer', !!(await bar.$('#pop.folder')));
  await bar.mouse.move(1200, 700); await wait(900); ok('and goes once the pointer has left', !(await bar.$('#pop.folder')));
  await bar.click(`#track [data-folder="${japan}"]`); await wait(400); ok('nothing opens all of it at once', !(await bar.evaluate(() => /open all/i.test(document.querySelector('#pop.folder').innerText)))); await bar.keyboard.press('Escape'); await wait(300);

  /* ---------- right-click, and search ---------- */
  await bar.click('[data-pop=room]'); await wait(400); await bar.click(tile('News'), { button: 'right' }); await wait(250);
  const line = () => bar.evaluate(() => [...document.querySelectorAll('#ctx .in button')].map((b) => `${b.getAttribute('aria-label')}${b.ariaChecked === 'true' ? ' (tick)' : ''}`).join()), japan1 = '#ctx .in button[aria-label$="Trip to Japan"]';
  ok('all folders stand in the menu, the one used last in front, and a + for a new one', await line() === 'Put in Trip to Japan,Put in Work,New folder', await line());
  await bar.click(japan1); await wait(300); s = await look(); ok('one press puts it in, and it stays where it was too', s.F[0].sites.includes('News') && s.room.includes('News'), s);
  await bar.click(tile('News'), { button: 'right' }); await wait(250); ok('then it has a tick', /Remove from Trip to Japan \(tick\)/.test(await line()), await line());
  await bar.click(japan1); await wait(300); s = await look(); ok('another press takes it out', !s.F[0].sites.includes('News'));
  await wait(200);
  await bar.keyboard.press('Escape'); await wait(150); await bar.keyboard.press('Escape'); await wait(250);
  await bar.evaluate(() => document.activeElement?.blur()); await bar.keyboard.press('/'); await bar.waitForSelector('#goin'); await bar.keyboard.type('trip'); await wait(400); await shot('search');
  const first = await bar.evaluate(() => document.querySelector('#golist .app[data-folder]')?.ariaLabel || ''); ok('search finds the folder', /Trip to Japan, Folder, 3 sites, 3 notes, 1 file/.test(first), first);
  await bar.fill('#goin', 'newest'); await until(() => bar.$('#golist [data-mnote]')); ok('and a note in it', await bar.evaluate(() => /Note in .*Trip to Japan/.test(document.querySelector('#golist [data-mnote]')?.innerText)));
  await bar.fill('#goin', 'ticket'); await wait(300); ok('and a file', await bar.evaluate(() => /File in .*Trip to Japan/.test(document.querySelector('#golist [data-ffile]')?.innerText)));
  await bar.fill('#goin', 'trip'); await wait(300); await bar.click('#golist .app[data-folder]'); await until(() => bar.$('.shelf')); ok('which opens in the search itself', await bar.evaluate(() => document.querySelector('#gofold')?.textContent.trim() === 'Trip to Japan' && !document.querySelector('#pop.folder.on')));
  await bar.keyboard.press('Escape'); await wait(150); await bar.keyboard.press('Escape'); await wait(250); await bar.click(`#track [data-folder="${japan}"]`); await wait(500);

  /* ---------- in Notes ---------- */
  await bar.click('[data-seeall]'); await bar.waitForSelector('#notes'); await wait(700); await shot('notes');
  const N = (q) => bar.locator('#notes').locator(q), names = () => bar.evaluate(() => [...document.querySelector('#notes').shadowRoot.querySelectorAll('#grid .card:not(.off)')].map((e) => [e, e.style.transform.match(/[\d.]+/g).map(Number)]).sort((a, b) => a[1][1] - b[1][1] || a[1][0] - b[1][0]).map(([e]) => e.innerText.trim().split('\n')[0]));
  ok('See all opens Notes on this folder', await bar.evaluate(() => document.querySelector('#notes').shadowRoot.querySelector('.row[aria-current=true]')?.innerText.includes('Trip to Japan')));
  ok('with its sites and files as well', await N('.ks').count() === 4, await N('.ks').count());
  const was = (await look()).F[0].refs; { const [x, y] = await mid('#notes #grid .card:has-text("First")'); await bar.mouse.move(x, y); await bar.mouse.down(); await bar.mouse.move(x + 9, y + 9, { steps: 2 }); await wait(400); const [tx, , b] = await mid('#notes #grid .card:has-text("Newest")'); await bar.mouse.move(tx, b.y + 9, { steps: 8 }); await wait(60); await shot('sort'); await bar.mouse.up(); await wait(400); }
  s = await look(); ok('the order can be changed there too', s.F[0].refs.indexOf('First') < s.F[0].refs.indexOf('Newest') && s.F[0].refs.length === was.length, [was, s.F[0].refs]);
  await drag(await mid('#notes #grid .card:has-text("First")'), await mid(`#track [data-folder="${work}"]`), { name: 'tobar' }); s = await look(); ok('a card goes from there to a folder in the bar', s.F[1].refs.includes('First') && !s.F[0].refs.includes('First'), s.F.map((f) => f.refs)); await main(({ folders }, [a, b]) => folders.move(a, b, { cards: [folders.cards(a).find((c) => c.x === 'First').id] }), [work, japan]); await wait(300);
  await N('#cnew').click(); await bar.waitForSelector('#fname'); await wait(300); await shot('over'); await bar.keyboard.press('Escape'); await wait(200); ok('Escape there closes only the window of the new folder', !(await bar.$('#fname')) && !!(await bar.$('#notes')));
  await bar.keyboard.press('Escape'); await wait(300); if (await bar.$('#notes')) await bar.keyboard.press('Escape'); await wait(300);

  /* ---------- its own menu ---------- */
  await bar.click(`#track [data-folder="${japan}"]`, { button: 'right' }); await wait(250);
  ok('its menu', await bar.evaluate(() => [...document.querySelectorAll('#ctx .rw button')].map((b) => b.innerText.trim()).join()) === 'Edit,Add files,Unpin'); await shot('menu');
  await bar.click('#ctx .rw button >> nth=0'); await bar.waitForSelector('#fname'); await wait(250); await bar.keyboard.type('Tokyo'); await wait(300); await bar.keyboard.press('Enter'); await wait(500);
  s = await look(); ok('its name is changed and nothing else', s.F[0].name === 'Tokyo' && s.F[0].e === four[1] && s.F[0].c === 'lilac', s.F[0]);
  await bar.click(`#track [data-folder="${japan}"]`, { button: 'right' }); await wait(250); await bar.click('#ctx .mi:has-text("Delete folder")'); await wait(400);
  s = await look(); ok('deleted, its sites are in the room', !s.F.some((f) => f.id === japan) && s.room.includes('taxi') && s.room.includes('Shop'), s);
  await bar.click('.card button:has-text("Undo") >> nth=-1'); await wait(400); s = await look(); ok('Undo brings all of it back', s.F.find((f) => f.id === japan)?.sites.length === 3 && !s.room.includes('taxi') && s.pins.includes('Tokyo'), s);
  { // a gap opens in the bar and pushes the folder on: where it stood is still meant for it
    await bar.keyboard.press('Escape'); await bar.click('#track [data-pop=room]'); await wait(500);
    const [x, y] = await mid(tile('News')), [fx, fy, f] = await mid(`#track [data-folder="${japan}"]`), m = bar.mouse, top = async () => (await mid(`#track [data-folder="${japan}"]`))[2].y; await m.move(x, y); await m.down(); await m.move(x + 9, y + 9, { steps: 2 }); await wait(200);
    const lent = await mid(`#track [data-folder="${japan}"]`); await m.move(lent[0], lent[2].y - 4, { steps: 8 }); await wait(150); const pushed = await top(); await m.move(lent[0], lent[1], { steps: 1 }); await wait(150); const back = await top(); await m.up(); await wait(400);
    s = await look(); ok('a site carried to a pinned folder from above goes in', pushed > lent[2].y + 20 && Math.abs(back - lent[2].y) < 3 && s.F.find((q) => q.id === japan).sites.includes('News') && !s.pins.includes('News'), [f.y, lent[2].y, pushed, back, s]);
  }
  ok('nothing went wrong on the way', errors.filter((e) => !/ERR_|net::/.test(e)).length === 0, errors);
  done();
})().catch((e) => { console.error(e); process.exit(1); });
