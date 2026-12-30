/* A folder chosen with one click (in the menus, on the card one writes on) and a folder opened inside the search window. */
const { launch, fresh, wait, ok, until, sites, done } = require('./kit'), fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const port = await sites.start(), url = (h) => `http://${h}.localhost:${port}/`, { app, bar, errors, main } = await launch(fresh());
  const shot = process.env.SHOTS ? (n) => bar.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : () => {};
  await bar.evaluate(() => document.fonts.ready);
  const file = path.join(os.tmpdir(), `Library card ${Date.now()}.pdf`), gone = path.join(os.tmpdir(), `Old plan ${Date.now()}.pdf`); fs.writeFileSync(file, 'x'); fs.writeFileSync(gone, 'x');
  const make = (name, l = []) => main(async ({ B, folders }, [n, l]) => { const id = await folders.make({ name: n, in: B.S.cur }); if (l.length) await folders.put(id, l, true); await new Promise((r) => setTimeout(r, 8)); return id; }, [name, l]);
  const look = () => main(({ folders }) => Object.fromEntries(folders.list.map((f) => [f.name, { sites: f.sites.map((x) => x.name), refs: folders.stream(f).map((x) => x.card?.x || x.card?.t || x.file?.name) }])));
  const row = () => bar.evaluate(() => [...document.querySelectorAll('#ctx .in button')].map((b) => `${b.getAttribute('aria-label')}|${b.getAttribute('aria-checked')}`));
  const sheet = (q) => bar.evaluate((s) => { const e = document.querySelector('#notes')?.shadowRoot.querySelector(`#col .sheet`); return e ? [...e.querySelectorAll(s)].map((b) => `${b.getAttribute('aria-label') || b.textContent}|${b.getAttribute('aria-pressed')}`) : null; }, q);
  await main(({ B }, u) => { B.S.hinted = true; B.keep(B.S.cur, { url: u, name: 'News' }); B.open(u); }, url('news')); await until(() => main(({ B }) => !B.live.get(B.page().id).loading)); await wait(500);

  /* ---------- nothing made yet ---------- */
  const notes = async () => { await bar.click('#track [data-t=note]'); await until(() => sheet('textarea')); await wait(500); };
  await notes(); ok('without folders the writing card has only the +', String(await sheet('.fds button')) === 'New folder|null', await sheet('.fds button'));
  await bar.keyboard.type('Buy card'); await bar.click('.sheet .nf'); await bar.waitForSelector('#fname'); await wait(300); await bar.keyboard.type('Shopping'); await wait(300); await bar.keyboard.press('Enter');
  ok('a folder is made from there, and one is back at the note with it chosen', await until(async () => /Shopping\|true/.test(String(await sheet('.fds button')))) && await bar.evaluate(() => document.querySelector('#notes').shadowRoot.querySelector('.sheet textarea').value) === 'Buy card', await sheet('.fds button'));
  await wait(400); await bar.click('.sheet .go'); ok('Keep puts the note in it', await until(async () => String((await look()).Shopping.refs) === 'Buy card'), await look());
  await bar.keyboard.press('Escape'); await until(async () => !(await sheet('textarea')));

  /* ---------- three and more ---------- */
  const cook = await make('Cooking'), trip = await make('Trip'), uni = await make('University', [{ site: { url: url('board'), name: 'Blackboard' } }, { site: { url: url('lib'), name: 'Library' } }, { note: 'Books due back to the library on Monday' }, { note: { k: 'todo', t: 'Review', items: [['Model', 0], ['Sections', 1]] } }, { path: file }, { path: gone }]);
  fs.unlinkSync(gone); await wait(300);
  await notes(); ok('the three used last, and the +', String((await sheet('.fds button')).map((x) => x.split('|')[0])) === 'Keep it in University,Keep it in Trip,Keep it in Cooking,More folders', await sheet('.fds button'));
  ok('none is chosen after the card was put away empty', !/true/.test(String(await sheet('.fds button'))));
  await bar.keyboard.type('Pack a coat'); await bar.click('.sheet .fds button >> nth=1'); await wait(150); ok('one click chooses, and the letters go on', /Trip\|true/.test(String(await sheet('.fds button'))) && await bar.evaluate(() => document.querySelector('#notes').shadowRoot.activeElement?.tagName === 'TEXTAREA'));
  await shot('sheet'); await bar.click('.sheet .fds button >> nth=1'); await wait(100); ok('a second click lets it go', !/true/.test(String(await sheet('.fds button'))));
  await bar.click('.sheet .nf'); await bar.waitForSelector('#ctx.on'); await wait(200); await shot('more'); await bar.click('#ctx .mi:has-text("Shopping")'); await wait(200); ok('an older folder is found behind the +', /Shopping\|true/.test(String(await sheet('.fds button'))), await sheet('.fds button'));
  await bar.keyboard.press('Control+Enter'); ok('and Ctrl + Enter keeps the note there', await until(async () => String((await look()).Shopping.refs) === 'Pack a coat,Buy card'), await look());
  await wait(500); await bar.keyboard.type('Loose'); await bar.click('.sheet .fds [aria-pressed=true]'); await bar.click('.sheet .go'); await wait(500); ok('without a folder a note is only in Notes', !JSON.stringify(await look()).includes('Loose') && await main(({ notes }) => notes.data.cards.some((c) => c.x === 'Loose')));
  await bar.click('.sheet .fds [aria-label$=University]'); await wait(150); ok('the page can go there as well', /Save page/.test(String(await sheet('.go')))); await bar.click('.sheet .go'); ok('and it is in the folder', await until(async () => (await look()).University.refs.length === 5), await look());
  await main(({ folders }, id) => { const f = folders.get(id); const c = folders.cards(id).find((x) => x.url && x.k !== 'note'); if (c) folders.out(id, { cards: [c.id] }); return !!f; }, uni);
  await bar.keyboard.press('Escape'); await until(async () => !(await sheet('textarea')));

  /* ---------- the line in the menus ---------- */
  await bar.click('[data-pop=room]'); await wait(400); await bar.click('#pop .app:has-text("News")', { button: 'right' }); await bar.waitForSelector('#ctx .in'); await shot('menu');
  ok('a saved site has the line of folders', (await row()).length === 4 && (await row()).at(-1).startsWith('More folders') && await bar.evaluate(() => document.querySelector('#ctx .in>span').textContent === 'Folder'), await row());
  await bar.click('#ctx .in button >> nth=0'); await wait(400); const first = Object.entries(await look()).find(([, f]) => f.sites.includes('News'))?.[0]; ok('one click puts it in', !!first, await look());
  await main(async ({ folders }, l) => { for (const id of l) { folders.get(id).used = Date.now() + 5; await new Promise((r) => setTimeout(r, 8)); } folders.B.changed(); }, [cook, trip, uni]); await wait(300);
  if (!(await bar.$('#pop .app'))) { await bar.click('[data-pop=room]'); await wait(400); }
  await bar.click('#pop .app:has-text("News")', { button: 'right' }); await bar.waitForSelector('#ctx .in'); ok('the one that has it is among them with a tick, however long ago it was used', (await row()).filter((x) => x === `Remove from ${first}|true`).length === 1 && (await row()).length === 4, await row());
  await bar.click('#ctx .in .has'); await wait(400); ok('a click on it takes it out', !(await look())[first].sites.includes('News'), await look());
  await bar.keyboard.press('Escape'); await bar.keyboard.press('Escape'); await wait(300);

  /* ---------- in the search window ---------- */
  const search = async () => { await main(({ over }) => over.webContents.send('bar', 'search')); await until(() => bar.$('#goin')); await wait(350); };
  const sel = () => bar.evaluate(() => document.querySelector('#golist [data-key].sel')?.textContent.trim()), is = () => bar.evaluate(() => ({ open: !!document.querySelector('.shelf'), field: document.querySelector('#gofold')?.textContent.trim() || '', hint: document.querySelector('#goin')?.placeholder, q: document.querySelector('#goin')?.value, cards: document.querySelectorAll('.shelf .sc').length, sites: document.querySelectorAll('.shelf .app').length, row: document.querySelectorAll('#golist>.own .app').length, deck: !!document.querySelector('.deck') }));
  const open = async () => { await bar.click('#golist .own [data-folder]:has-text("University")'); await until(() => bar.$('.shelf')); await wait(250); };
  await search(); const before = await is(); await open(); let s = await is(); await shot('shelf');
  ok('a click opens the folder below the sites', s.open && s.field === 'University' && s.hint === 'Search in this folder' && s.sites === 2 && s.cards === 4 && s.row === before.row && !s.deck, s);
  ok('the folder is lit and its tip stands under it', await bar.evaluate(() => { const l = document.querySelector('.app.lit').getBoundingClientRect(), g = document.querySelector('.shelf'), r = g.getBoundingClientRect(), x = r.x + 4 + (r.width - 8) * +g.style.getPropertyValue('--x'); return Math.abs(x - (l.x + l.width / 2)) < 3; }));
  ok('the hint and the name do not lie on each other', await bar.evaluate(() => { const c = document.querySelector('#gofold button').getBoundingClientRect(), i = document.querySelector('#goin'), r = i.getBoundingClientRect(); return r.x + parseFloat(getComputedStyle(i).paddingLeft) >= c.right && c.top >= r.top && c.bottom <= r.bottom; }));
  ok('the first site is chosen, and an arrow goes on', await sel() === 'Blackboard' || await sel() === 'BBlackboard', await sel());
  await bar.keyboard.press('ArrowRight'); const second = await sel(); await bar.keyboard.press('ArrowDown'); const third = await sel(); ok('right is the next site, down is a card', /Library$/.test(second) && await bar.evaluate(() => document.querySelector('.sc.sel') !== null), [second, third]);
  await bar.keyboard.type('libr'); await wait(300); s = await is(); await shot('shelf-typed');
  ok('typing searches in it alone: its site, its note and its file', s.sites === 1 && s.cards === 2 && s.row === 0 && await bar.evaluate(() => document.querySelectorAll('.shelf mark').length >= 2), s);
  ok('the web search is the last line', await bar.evaluate(() => /Search the web for “libr”/.test(document.querySelector('#golist .li:last-child').textContent)));
  await bar.fill('#goin', 'zebra'); await wait(200); ok('what is not in it leaves the web search', /Search the web for “zebra”/.test(await sel()) && /Nothing like that/.test(await bar.textContent('.shelf')), await sel());
  await bar.keyboard.press('Escape'); await wait(250); s = await is(); ok('Escape goes back to the search', !s.open && !s.field && s.q === '' && s.hint === before.hint && s.row === before.row && s.deck === before.deck, s);
  await open(); await bar.click('#golist .own .lit'); await wait(250); ok('a second click on the folder does so too', !(await is()).open);
  await open(); await bar.click('#gofold button'); await wait(250); ok('and the x', !(await is()).open && !!(await bar.$('#goin')));
  await open(); await bar.keyboard.press('Backspace'); await wait(250); ok('and Backspace in the empty field', !(await is()).open);
  await bar.fill('#goin', 'univ'); await wait(500); await bar.click('#golist [data-folder]'); await until(() => bar.$('.shelf')); s = await is(); ok('a folder that was found opens there as well', s.field === 'University' && s.q === '' && s.cards === 4, s);
  await main(({ folders }, id) => folders.put(id, { note: 'Just now' }, true), uni); ok('what comes in meanwhile is shown', await until(async () => (await is()).cards === 5));
  await main(({ folders }, id) => folders.edit(id, { name: 'Uni' }), uni); ok('and a new name', await until(async () => (await is()).field === 'Uni'));
  await bar.click('.shelf .sc.off').catch(() => {}); await wait(200); ok('a file that is gone does nothing', (await is()).open);
  const n = await main(({ B }) => B.room().pages.length); await bar.fill('#goin', 'black'); await wait(250); await bar.keyboard.press('Enter'); ok('Enter opens the site', await until(() => main(({ B }, [n, u]) => B.page()?.url === u, [n, url('board')])) && !(await bar.$('#goin')));
  await wait(400); await search(); ok('the next search begins without it', !(await is()).open); await bar.click('#golist .own [data-folder]:has-text("Uni")'); await until(() => bar.$('.shelf'));
  await bar.click('.shelf .sc:has-text("Books due")'); ok('a note opens in Notes', await until(() => bar.evaluate(() => /Books due back/.test(document.querySelector('#notes')?.shadowRoot.querySelector('#open:not([hidden])')?.innerHTML || '') || /Books due back/.test(document.querySelector('#notes')?.shadowRoot.querySelector('#open:not([hidden]) textarea')?.value || ''))));
  await wait(400); await shot('note'); await bar.keyboard.press('Escape'); await bar.keyboard.press('Escape'); await wait(300); await bar.keyboard.press('Escape'); await wait(300);
  await search(); await bar.click('#golist .own [data-folder]:has-text("Uni")'); await until(() => bar.$('.shelf')); await main(({ folders }, id) => folders.del(id), uni); ok('a folder that is deleted meanwhile is left', await until(async () => { const v = await is(); return !v.open && !v.field; }), await is());
  ok('nothing went wrong on the way', !errors.length, errors);
  fs.unlinkSync(file); await app.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
