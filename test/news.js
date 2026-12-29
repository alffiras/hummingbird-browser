// What is new after an update: the screen opens by itself once, goes through the big things, and ends in a guide with everything. The settings open the guide again.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit'), { version } = require('../package.json');
const from = (o) => { const d = fresh(); fs.writeFileSync(path.join(d, 'browser.json'), JSON.stringify(o)); return d; };
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>Page</title><h1>Page</h1>'); }).listen(0, '127.0.0.1');

(async () => {
  /* ---------- the first start after an update ---------- */
  const data = from({ version: '1.10.0', hinted: true, oneSeek: 2, keys: { seek: 'Ctrl Space' } });
  let L = await launch(data), { bar: b, main } = L;
  b.setDefaultTimeout(6000);
  const head = () => b.evaluate(() => document.querySelector('#nw h1')?.textContent || ''), gone = () => until(() => b.evaluate(() => !document.querySelector('#nw') && !document.querySelector('.flown')));
  const names = () => b.$$eval('#nw .line button', (l) => l.map((x) => x.textContent)), now = () => b.evaluate(() => document.querySelector('#nw .line [aria-current=step]')?.textContent || '');
  ok('after an update the screen with what is new opens by itself', !!(await b.waitForSelector('#nw.on').catch(() => null)) && /^What’s new in \d/.test(await head()), await head());
  const all = await main((f) => f.news.get(true));
  ok('with a name for each new thing, and the rest', (await names()).join() === [...all.items.map((x) => x.name), 'All details'].join() && all.items.length > 0, await names());
  await wait(900);
  const mid = await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return [r.x + r.width / 2 - innerWidth / 2, r.y + r.height / 2 - innerHeight / 2, r.x, r.y].map(Math.round); });
  ok('it stands in the middle and fits the screen', Math.abs(mid[0]) < 2 && Math.abs(mid[1]) < 2 && mid[2] > 0 && mid[3] > 0, mid);
  ok('and leaves most of the screen alone', await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return r.width * r.height < innerWidth * innerHeight * 0.45; }));
  ok('it catches the pointer, also beside it', await b.evaluate(() => !!document.elementFromPoint(5, 5).closest('#nw')));
  ok('and goes on by itself', await until(() => now().then((x) => x === all.items[0].name), 6000), await now());
  ok('it opens by itself only once, but is not yet read to its end', await main((f) => [f.B.S.shown, f.news.waiting, f.news.opens]).then((x) => x.join()) === [version, true, false].join());
  await b.keyboard.press('ArrowRight'); ok('an arrow goes to the next', await now() === all.items[1].name, await now());
  await b.keyboard.press('ArrowLeft'); await b.keyboard.press('Enter'); ok('so does Enter', await now() === all.items[1].name, await now());
  await b.click('#nw .line button:has-text("Search")');
  ok('a click goes anywhere, and the person’s own keys are named', /Ctrl \+ Space/.test(await b.innerText('#nw .talk h1')) && await until(() => b.$$eval('#nw .keys kbd', (l) => l.map((x) => x.textContent).join() === 'Ctrl,Space')), await b.innerText('#nw .talk h1'));
  ok('its key can be changed right there', await b.isVisible('#nw .go [data-act=keys]') && !(await b.isVisible('#nw .go [data-act=move]')));
  /* every scene that is told of is there, runs to its end, and has the time it needs */
  const len = await b.evaluate(async () => {
    const out = {};
    await Promise.all(Object.entries(window.NewsScenes).map(async ([id, s]) => {
      const lay = document.createElement('div'); lay.className = 'lay'; lay.style.opacity = 0;
      document.querySelector('#nw .big').append(lay);
      const h = new window.News.Hand(lay, { tint: 'red', keys: { seek: 'Ctrl S', clip: 'Ctrl Shift S' }, calm: false });
      lay.innerHTML = s.html(h); h.start();
      const t = performance.now(); await s.play(h); out[id] = [Math.round(performance.now() - t), s.time];
    }));
    return out;
  });
  ok('every new thing has its scene', all.items.every((x) => len[x.id]), Object.keys(len));
  ok('no scene is cut short, and none waits long at its end', Object.values(len).every(([a, z]) => a + 420 <= z && z - a < 2500), len);
  ok('once the person leads, nothing goes on by itself', await now() === 'Search');
  /* ---------- closed too early ---------- */
  await b.keyboard.press('Escape'); ok('Esc closes it', await gone());
  ok('closed before its end, a button stays', await until(() => b.evaluate(() => !!document.querySelector('#tell.on')), 4000));
  await b.click('#tell'); await b.waitForSelector('#nw.on'); await wait(700);

  /* ---------- the guide ---------- */
  await b.click('#nw .line button:has-text("All details")'); await wait(1300);
  const sizes = await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return [r.x, r.y, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); });
  ok('the window grows into the guide, within the screen', sizes.every((n) => n >= 18) && Math.abs(sizes[1] - sizes[3]) < 3, sizes);
  ok('a card for everything, and what changed', await b.evaluate(() => [document.querySelectorAll('#nw section').length, document.querySelectorAll('#nw tbody tr').length, document.querySelectorAll('#nw .film .lay *').length > 100].join()) === [1 + all.items.length + all.more.length, all.habits.length, true].join());
  ok('no line is empty or left with a placeholder', await b.$$eval('#nw dt,#nw dd,#nw td,#nw section p,#nw section h2', (l) => l.every((x) => x.textContent.trim() && !/[{}]|undefined/.test(x.textContent))));
  ok('it now counts as told', await main((f) => f.B.S.told) === version && await until(() => b.evaluate(() => !document.querySelector('#tell.on')), 3000));
  await b.click('#nw aside nav button:has-text("Notes")'); await wait(1300);
  const top = (n) => b.evaluate((i) => { const c = document.querySelectorAll('#nw section')[i].getBoundingClientRect(), r = document.querySelector('#nw .roll').getBoundingClientRect(); return Math.round(c.y - r.y); }, n), part = () => b.evaluate(() => document.querySelector('#nw aside [aria-current]')?.textContent);
  ok('a name goes to its card', Math.abs(await top(1 + all.items.findIndex((x) => x.id === 'notes')) - 28) < 6 && await part() === 'Notes', await part());
  await b.mouse.move(900, 500); await b.mouse.wheel(0, -9000); await wait(600); ok('scrolling moves the mark along', await part() === 'What changed', await part());
  await b.mouse.wheel(0, 20000); await wait(600); ok('down to the last one', await part() === all.more.at(-1).name, await part());
  await b.click('#nw aside nav button:nth-child(2)'); await wait(1300);
  const film = await b.evaluate(() => { const r = document.querySelector('#nw section .film').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), plays = () => b.evaluate(() => document.querySelectorAll('#nw .plays').length);
  await b.mouse.move(...film); ok('pointing at a picture plays its film', await until(plays, 2000)); await wait(700);
  await b.mouse.move(film[0], film[1] + 260); ok('and leaving it stops it', await until(async () => !(await plays()), 1500));
  await b.click('#nw section[data-n="1"] .see'); await wait(200); ok('so does its button', await plays() === 1);
  await b.click('#nw .again'); await wait(900); ok('the intro can be played again', await now() === all.items[0].name && await b.evaluate(() => !document.querySelector('#nw.tall')), await now());
  await b.click('#nw .line button:has-text("All details")'); await wait(900); await b.click('#nw .end');
  ok('Done brings the bird back into the bar', await gone()); ok('nothing went wrong', !L.errors.length, L.errors);
  await L.app.close();

  /* ---------- its buttons, and what goes before it ---------- */
  L = await launch(from({ version: '1.10.0', hinted: true, oneSeek: 2 })); ({ bar: b, main } = L); b.setDefaultTimeout(6000);
  await b.waitForSelector('#nw.on'); await wait(600); await b.click('#nw .line button:has-text("Search")'); await b.click('#nw .go .act');
  ok('its button opens the settings where the key is', await until(() => b.evaluate(() => !document.querySelector('#nw') && !!document.querySelector('.leaf.in [data-tab=keys],#st [data-tab=keys][aria-current=true]')), 5000));
  await b.keyboard.press('Escape'); await b.keyboard.press('Escape'); await until(() => b.evaluate(() => !document.querySelector('#st')), 4000); await wait(400);
  await b.click('#tell'); await b.waitForSelector('#nw.on'); await wait(500);
  await main((f, u) => f.B.open(u), `http://127.0.0.1:${server.address().port}/`); ok('a page that is opened goes before it', await gone() && await main((f) => f.B.window.visible)); server.close();
  ok('no errors here', !L.errors.length, L.errors); await L.app.close();

  /* ---------- later ---------- */
  L = await launch(data); ({ bar: b, main } = L); b.setDefaultTimeout(6000);
  await wait(1500); ok('it is offered only once', !(await b.$('#nw')) && !(await b.$('#tell')));
  const again = async () => { await b.click('#puck', { button: 'right' }); await b.waitForSelector('#ctx.on'); await b.click('#ctx >> text=Settings'); await b.waitForSelector('#st.on'); await wait(900); await b.click('#st [data-tab=pc]'); await b.waitForSelector('.leaf.in .r-pc'); await wait(300); await b.screenshot({ path: '/tmp/news-pc.png' }); await b.click('.leaf.in [data-news]'); await b.waitForSelector('#nw.on'); };
  await again(); ok('the settings open the guide again', await b.evaluate(() => !!document.querySelector('#nw.tall')) && (await b.$$('#nw section')).length === 1 + all.items.length + all.more.length);
  ok('what came after the big version stands first', await b.$$eval('#nw section h2', (l, n) => l.slice(0, n).every((e) => /New in \d/.test(e.textContent)) && !/New in \d/.test(l[n].textContent), all.more.filter((x) => x.in).length));
  await wait(500); await b.keyboard.press('Escape'); ok('Esc closes that too', await gone());
  await b.emulateMedia({ reducedMotion: 'reduce' }); await again();
  await b.click('#nw .again'); await b.click('#nw .line button:has-text("Notes")'); await wait(300);
  const still = () => b.evaluate(() => [...document.querySelectorAll('#nw .big>.lay .cd')].map((e) => getComputedStyle(e).opacity + getComputedStyle(e).transform).join()), one = await still();
  await wait(500); ok('without motion a scene stands still at its best moment', one === await still() && /ocean[^]*Blue/.test(await b.innerText('#nw .big>.lay .seekbar')));
  await b.mouse.click(4, 4); ok('a click beside it closes it', await gone());
  await b.emulateMedia({ reducedMotion: null });
  ok('nothing went wrong later either', !L.errors.length, L.errors);

  await L.app.close();

  /* ---------- an update that only mends things ---------- */
  L = await launch(from({ version: '1.11.4', told: '1.11.4', shown: '1.11.4', hinted: true, oneSeek: 2 })); ({ bar: b, main } = L); b.setDefaultTimeout(6000);
  ok('after an update with only fixes one page opens by itself', !!(await b.waitForSelector('#nw.fixed.on').catch(() => null))); await wait(900);
  const mended = await main((f) => new f.news.constructor({ S: { keys: {}, told: '1.11.4' }, save() {} }, '1.11.4').get().version), words = await b.innerText('#nw .big');
  ok('with its number on top, and what was fixed in words', /^1\.\d+\.\d+$/.test(mended) && await b.innerText('#nw h1') === mended && await b.$$eval('#nw li', (l) => l.length > 0 && l.every((x) => x.textContent.trim() && x.offsetHeight < 60)), words);
  ok('no intro, and nowhere “What’s new”', !/what.s new/i.test(words) && !(await b.$('#nw .line,#nw .lay,#nw .guide,#nw .on1')) && !(await b.$('#tell.on')));
  const at = await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return [r.x - (innerWidth - r.right), r.y - (innerHeight - r.bottom), r.y].map(Math.round); });
  ok('in the middle of the screen', Math.abs(at[0]) < 3 && Math.abs(at[1]) < 3 && at[2] > 0, at);
  await wait(4200); ok('it stays until it is closed', !!(await b.$('#nw.fixed.on'))); await b.click('#nw .off');
  ok('its cross closes it, and no button is left', await gone() && await main((f) => f.B.S.told) === version && !(await b.$('#tell.on')));
  await again(); ok('the settings still open the whole guide, with what was fixed too', (await b.$$eval('#nw section h2', (l) => l.map((x) => x.textContent))).some((x) => /^New and fixed/.test(x)) && (await b.$$('#nw section')).length > 5);
  await b.keyboard.press('Escape'); await gone(); ok('nothing went wrong there', !L.errors.length, L.errors);

  /* ---------- which versions show what ---------- */
  const pick = (was, at, S = {}) => main((f, [w, n, s]) => { const x = new f.news.constructor({ S: s, save() {} }, w, n); return JSON.stringify([x.waiting, x.opens, x.get().items.length, x.get().habits.length + x.get().more.length]); }, [was, at, S]);
  const full = JSON.stringify([true, true, all.items.length, await main((f) => { const x = new f.news.constructor({ S: { keys: {} }, save() {} }, '1.10.0', '1.11.0').get(); return x.habits.length + x.more.length; })]), none = '[false,false,0,0]', newest = await main((f) => f.news.constructor.last);
  ok('closed before it was seen, it comes at the next start', await main((f, [n]) => { const B = { S: {}, save() {} }, N = f.news.constructor; new N(B, '1.10.0', n); const x = new N(B, n, n); return x.waiting && x.opens && x.get().items.length; }, ['1.11.0']) === all.items.length);
  const small = await main((f) => { const x = new f.news.constructor({ S: { keys: {}, told: '1.11.1' }, save() {} }, '1.11.1', '1.11.3'), w = x.get(); return [x.waiting, x.opens, w.again, w.version, w.items.length, w.more.filter((m) => m.in).map((m) => m.in).join()]; });
  ok('something small behind the button only, in the whole guide, with its version', small.join() === ['true', 'false', 'true', '1.11.3', all.items.length, '1.11.3,1.11.2'].join(), small);
  const tested = await main((f) => ['1.12.0-test.3', '1.12.0-test.4'].map((v) => { const x = new f.news.constructor({ S: { keys: {}, told: v, shown: v }, save() {} }, v, '1.12.0-test.4'); return x.fixed && x.opens && x.get().version; }));
  ok('an earlier test version tells of the fixes that joined it, once', tested.join() === '1.11.5,false', tested);
  ok('someone new is told of nothing', await pick('', '1.11.0') === none);
  ok('the version for everyone tells all of it, and opens by itself', await pick('1.10.3', '1.11.0') === full, [full, await pick('1.10.3', '1.11.0')]);
  ok('so does the first test version with it', await pick('1.11.0-test.7', '1.11.0', { told: '1.11.0-test.7' }) === full, await pick('1.11.0-test.7', '1.11.0', { told: '1.11.0-test.7' }));
  ok('who saw it in a test is not told again', await pick(newest, '1.11.0', { told: newest }) === none);
  ok('a version with a newer engine alone has nothing to tell', await pick('1.11.0', '1.11.1', { told: '1.11.0' }) === none);
  ok('without its shortcut the search says where to get one', await main((f) => { const x = new f.news.constructor({ S: { keys: { seek: '', clip: '', reopen: '' } }, save() {} }, '1.10.0', '1.11.0').get(); return !/[{}]|undefined/.test(JSON.stringify(x).replace(/[{}]/g, '')) && /Settings, Keys/.test(x.items.find((i) => i.id === 'search').text); }));
  await L.app.close();

  done();
})().catch((e) => { console.log(e); process.exit(1); });
