// What is new after an update: the screen opens by itself once, goes through the big things, and ends in a guide with everything. The settings open the guide again.
process.env.HUMMINGBIRD_AS = '1.13.0'; // the guide of 1.12 as it came out last: six new films, then the eight of the first one, whatever the number of this version
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit'), version = '1.13.0';
const from = (o) => { const d = fresh(); fs.writeFileSync(path.join(d, 'browser.json'), JSON.stringify(o)); return d; };
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>Page</title><h1>Page</h1>'); }).listen(0, '127.0.0.1');

(async () => {
  /* ---------- the first start after an update ---------- */
  const data = from({ version: '1.11.4', told: '1.11.4', shown: '1.11.4', hinted: true, oneSeek: 2, keys: { seek: 'Ctrl Space' } });
  const pic = () => b.evaluate(() => [...document.querySelectorAll('#nw .big>.lay *')].map((e) => getComputedStyle(e).transform + getComputedStyle(e).opacity).join());
  let L = await launch(data), { bar: b, main } = L;
  b.setDefaultTimeout(6000);
  const head = () => b.evaluate(() => document.querySelector('#nw h1')?.textContent || ''), gone = () => until(() => b.evaluate(() => !document.querySelector('#nw') && !document.querySelector('.flown')));
  const names = () => b.$$eval('#nw .line button', (l) => l.filter((x) => x.offsetWidth).map((x) => x.textContent)), now = () => b.evaluate(() => document.querySelector('#nw .line [aria-current=step]')?.textContent || '');
  ok('after an update the screen with what is new opens by itself', !!(await b.waitForSelector('#nw.on').catch(() => null)) && /^What’s new in \d/.test(await head()), await head());
  const all = await main((f) => f.news.get(true)), intro = all.items, fresh_ = all.items.filter((x) => x.first), before = all.items.filter((x) => !x.first); ok('the intro takes all: six new ones, then the eight from before', intro.length === 14 && fresh_.length === 6 && intro.slice(0, 6).every((x) => x.first), intro.map((x) => x.name));
  ok('its number is the one people know', /1\.12$/.test(await head()) && !/1\.13/.test(await b.innerText('#nw')), await head()); ok('no two of them have one name', new Set(intro.map((x) => x.name)).size === 14);
  ok('with a name for each new thing, and the rest', (await names()).join() === [...fresh_.map((x) => x.name), '8 more', 'All details'].join(), await names());
  await wait(900);
  const mid = await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return [r.x + r.width / 2 - innerWidth / 2, r.y + r.height / 2 - innerHeight / 2, r.x, r.y].map(Math.round); });
  ok('it stands in the middle and fits the screen', Math.abs(mid[0]) < 2 && Math.abs(mid[1]) < 2 && mid[2] > 0 && mid[3] > 0, mid);
  ok('and leaves most of the screen alone', await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return r.width * r.height < innerWidth * innerHeight * 0.45; }));
  ok('it catches the pointer, also beside it', await b.evaluate(() => !!document.elementFromPoint(5, 5).closest('#nw')));
  ok('and goes on by itself', await until(() => now().then((x) => x === all.items[0].name), 6000), await now());
  ok('it opens by itself only once, but is not yet read to its end', await main((f) => [f.B.S.shown, f.news.waiting, f.news.opens]).then((x) => x.join()) === [version, true, false].join());
  await b.keyboard.press('ArrowRight'); ok('an arrow goes to the next', await now() === all.items[1].name, await now());
  await b.keyboard.press('ArrowLeft'); await b.keyboard.press('Enter'); ok('so does Enter', await now() === all.items[1].name, await now());
  /* the page between: the eight from before, to choose one of or to go through */
  await b.click('#nw .line button:has-text("8 more")'); await wait(900); ok('a page between has the eight from before', (await b.$$eval('#nw .tl_ button', (l) => l.map((x) => x.innerText.trim()).join())) === before.map((x) => x.name).join() && /eight more/.test(await head()), await head());
  ok('from there one goes on, or to all details', await b.innerText('#nw .on1') === 'Next' && await b.innerText('#nw .go .try') === 'All details');
  await b.click('#nw .on1'); ok('Next begins with the first of them, and the line has their names', await now() === before[0].name && (await names()).join() === ['Newest', ...before.map((x) => x.name), 'All details'].join(), await names());
  await b.click('#nw .line [aria-label^="Back"]'); ok('and there is a way back to the newest', await now() === fresh_[0].name && (await names())[0] === fresh_[0].name, await names());
  await b.click('#nw .line button:has-text("8 more")'); await wait(900); await b.click('#nw .tl_ button:has-text("Video")'); ok('a click on one goes to its film', await now() === 'Video', await now());
  ok('a line under the film says what the hand does', await until(() => b.evaluate(() => (document.querySelector('#nw .big>.lay .sub')?.textContent || '').trim().length > 5), 4000));
  /* the round button stops the film and lets it go on, so does the space bar */
  const label = () => b.getAttribute('#nw .hold', 'aria-label');
  await b.click('#nw .hold'); await wait(250); const held = await pic(); await wait(1500);
  ok('a button stops the film', held === await pic() && /play/i.test(await label()), await label());
  await b.keyboard.press(' '); ok('and the space bar lets it go on', /pause/i.test(await label()) && await until(async () => held !== await pic(), 4000), await label());
  /* every scene that is told of is there, runs to its end, and has the time it needs */
  const run = (ids) => b.evaluate(async (ids) => {
    const out = {};
    await Promise.all(Object.entries(window.NewsScenes).filter(([id]) => !ids || ids.includes(id)).map(async ([id, s]) => {
      const lay = document.createElement('div'); lay.className = 'lay'; lay.style.opacity = 0;
      document.querySelector('#nw .big').append(lay);
      const h = new window.News.Hand(lay, { tint: 'red', keys: { seek: 'Ctrl S', clip: 'Ctrl Shift S' }, calm: false });
      lay.innerHTML = s.html(h); h.start();
      const t = performance.now(); await s.play(h); out[id] = [Math.round(performance.now() - t), s.time];
    }));
    return out;
  }, ids);
  const len = await run(), long = () => Object.keys(len).filter((id) => len[id][0] + 420 > len[id][1]); for (let i = 0; i < 4 && long().length; i++) for (const id of long()) { const [a] = (await run([id]))[id]; if (a < len[id][0]) len[id][0] = a; } // a busy computer is slower: what counts is the best of a few times
  ok('every new thing has its scene', all.items.every((x) => len[x.id]), Object.keys(len));
  ok('the new ones take a minute, the others a minute and a half', fresh_.reduce((t, x) => t + len[x.id][1], 3600) < 74000 && before.reduce((t, x) => t + len[x.id][1], 0) < 92000, intro.map((x) => len[x.id][1]));
  ok('no scene is cut short, and none waits long at its end', Object.values(len).every(([a, z]) => a + 420 <= z && z - a < 2500), len);
  ok('once the person leads, nothing goes on by itself', await now() === 'Video');
  /* ---------- closed too early ---------- */
  await b.keyboard.press('Escape'); ok('Esc closes it', await gone());
  ok('closed before its end, a button stays', await until(() => b.evaluate(() => !!document.querySelector('#tell.on')), 4000));
  await b.click('#tell'); await b.waitForSelector('#nw.on'); await wait(700);

  /* ---------- the guide ---------- */
  await b.click('#nw .line button:has-text("All details")'); await wait(1300);
  const sizes = await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return [r.x, r.y, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); });
  ok('the window grows into the guide, within the screen', sizes.every((n) => n >= 18) && Math.abs(sizes[1] - sizes[3]) < 3, sizes);
  ok('a card for everything, and what changed', await b.evaluate(() => [document.querySelectorAll('#nw section').length, document.querySelectorAll('#nw tbody tr').length, document.querySelectorAll('#nw .film .lay *').length > 100].join()) === [2 + all.items.length + all.more.length, all.habits.length, true].join());
  ok('no line is empty or left with a placeholder', await b.$$eval('#nw dt,#nw dd,#nw td,#nw section>p,#nw section h2', (l) => l.every((x) => x.textContent.trim() && !/[{}]|undefined/.test(x.textContent))));
  ok('a card has one sentence and at most three lines, the rest under More', await b.$$eval('#nw section:has(.film)', (l) => l.every((e) => e.querySelectorAll(':scope>p').length === 1 && e.querySelectorAll(':scope>dl>div').length <= 4 && e.querySelectorAll(':scope>dl>div').length >= 1 && (!e.querySelector('details') || !e.querySelector('details').open))));
  ok('it now counts as told', await main((f) => f.B.S.told) === version && await until(() => b.evaluate(() => !document.querySelector('#tell.on')), 3000));
  await b.click('#nw aside nav button:has-text("Notes")'); await wait(2100);
  const top = (n) => b.evaluate((i) => { const c = document.querySelectorAll('#nw section')[i].getBoundingClientRect(), r = document.querySelector('#nw .roll').getBoundingClientRect(); return Math.round(c.y - r.y); }, n), part = () => b.evaluate(() => document.querySelector('#nw aside [aria-current]')?.textContent);
  ok('a name goes to its card', Math.abs(await top(await b.$$eval('#nw aside nav button', (l) => l.findIndex((x) => x.textContent === 'Notes'))) - 28) < 6 && await part() === 'Notes', await part());
  await b.mouse.move(900, 500); await b.mouse.wheel(0, -30000); await wait(600); ok('scrolling moves the mark along', await part() === all.items[0].name, await part());
  await b.mouse.wheel(0, 40000); await wait(600); ok('down to the last one', await part() === `From ${all.old}`, await part());
  /* films */
  await b.click('#nw aside nav button:nth-child(1)'); await wait(1300);
  const plays = () => b.evaluate(() => [...document.querySelectorAll('#nw .plays')].map((e) => e.closest('section').dataset.n).join());
  ok('the film of the card in view plays by itself', await until(async () => await plays() === '0', 2000), await plays());
  await b.click('#nw aside nav button:nth-child(3)'); ok('further down the next one does, and the first rests', await until(async () => await plays() === '2', 4000), await plays());
  await b.click('#nw section[data-n="2"] .stay_'); await wait(200); const rests = () => b.evaluate(() => document.querySelector('#nw section[data-n="2"] .lay').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length); ok('a click stops it', await b.evaluate(() => document.querySelector('#nw section[data-n="2"] .stay_').matches('.on')) && await rests() === 0, await rests());
  await b.click('#nw section[data-n="2"] .stay_'); await wait(200); ok('and another lets it go on', await b.evaluate(() => !document.querySelector('#nw section[data-n="2"] .stay_').matches('.on')));
  await b.click('#nw section[data-n="0"] summary'); await wait(200); ok('More shows the rest', await b.evaluate(() => document.querySelector('#nw section[data-n="0"] details dl').offsetHeight > 60));
  await b.click('#nw .again'); await wait(900); ok('the intro can be played again', await now() === all.items[0].name && await b.evaluate(() => !document.querySelector('#nw.tall')), await now());
  await b.click('#nw .line button:has-text("All details")'); await wait(900);
  /* who never saw the big version before finds its guide at the end, with its films */
  const old = await main((f) => f.news.get(true, '1.11')), older = () => until(() => b.evaluate(() => /1\.11$/.test(document.querySelector('#nw aside h1')?.textContent || '')), 5000);
  await b.click('#nw [data-act=old]'); ok('a card at the end opens the guide of the big version before', await older()); await wait(900);
  ok('with every card of its own, and no such card again', (await b.$$('#nw section')).length === 1 + old.items.length + old.more.length && old.items.length > 5 && !(await b.$('#nw [data-act=old]')));
  await b.click('#nw .again'); await b.click('#nw .line button:has-text("Search")');
  ok('the person’s own keys are named', /Ctrl \+ Space/.test(await b.innerText('#nw .talk h1')) && await until(() => b.$$eval('#nw .big>.lay .keys kbd', (l) => l.map((x) => x.textContent).join() === 'Ctrl,Space')), await b.innerText('#nw .talk h1'));
  ok('its key can be changed right there', await b.isVisible('#nw .go [data-act=keys]') && !(await b.isVisible('#nw .go [data-act=move]')));
  await b.click('#nw .line button:has-text("All details")'); await wait(900); await b.click('#nw .end');
  ok('Done brings the bird back into the bar', await gone()); ok('nothing went wrong', !L.errors.length, L.errors);
  await L.app.close();

  /* ---------- its buttons, and what goes before it ---------- */
  L = await launch(from({ version: '1.10.0', hinted: true, oneSeek: 2 })); ({ bar: b, main } = L); b.setDefaultTimeout(6000);
  await b.waitForSelector('#nw.on'); ok('who skipped a big version is shown the newest', (await names()).join() === [...fresh_.map((x) => x.name), '8 more', 'All details'].join());
  await main((f, u) => f.B.open(u), `http://127.0.0.1:${server.address().port}/`); ok('a page that is opened goes before it', await gone() && await main((f) => f.B.window.visible)); server.close();
  await until(() => b.evaluate(() => !!document.querySelector('#tell.on')), 4000); await wait(500); await b.click('#tell'); await b.waitForSelector('#nw.on');
  await wait(600); await b.click('#nw .line button:last-child'); await wait(1300); await b.click('#nw [data-act=old]'); await older(); await wait(900); await b.click('#nw .again'); await b.click('#nw .line button:has-text("Search")'); await b.click('#nw .go .act');
  ok('its button opens the settings where the key is', await until(() => b.evaluate(() => !document.querySelector('#nw') && !!document.querySelector('.leaf.in [data-tab=keys],#st [data-tab=keys][aria-current=true]')), 5000));
  await b.keyboard.press('Escape'); await b.keyboard.press('Escape'); await until(() => b.evaluate(() => !document.querySelector('#st')), 4000); await wait(400);
  ok('no errors here', !L.errors.length, L.errors); await L.app.close();

  /* ---------- later ---------- */
  /* who has seen the first 1.12: the same six, and then it waits, to go on to the eight or to all details */
  L = await launch(from({ version: '1.12.3', told: '1.12.3', shown: '1.12.3', hinted: true, oneSeek: 2 })); ({ bar: b, main } = L); b.setDefaultTimeout(6000);
  await b.waitForSelector('#nw.on'); ok('who has the first 1.12 sees the new ones by itself', (await names()).join() === [...fresh_.map((x) => x.name), '8 more', 'All details'].join() && await until(() => now().then((x) => x === fresh_[0].name), 6000), await names());
  await b.evaluate(() => { const n = window.desk_ = document.querySelector('#nw'); n.querySelectorAll('.line .b1')[5].click(); }); ok('the last of them', await now() === 'Memory'); await b.click('#nw .line button:has-text("8 more")'); await wait(700);
  ok('then it says that they were seen', /from before/.test(await head()) && await b.innerText('#nw .on1') === 'Play them again', await head()); await b.click('#nw .go .try'); await wait(900); ok('and “All details” is one click away', await b.evaluate(() => !!document.querySelector('#nw.tall')));
  ok('in it the new things stand first, and a word says which were there before', await b.evaluate(() => { const n = document.querySelector('#nw aside nav'), s = n.querySelector('small'); return s?.textContent === 'From before' && s.nextElementSibling.textContent === 'Right-click' && n.firstElementChild.textContent === 'Folders'; }));
  await b.keyboard.press('Escape'); await gone(); ok('no errors with it', !L.errors.length, L.errors); await L.app.close();

  L = await launch(data); ({ bar: b, main } = L); b.setDefaultTimeout(6000);
  await wait(1500); ok('it is offered only once', !(await b.$('#nw')) && !(await b.$('#tell')));
  const again = async () => { await b.click('#puck', { button: 'right' }); await b.waitForSelector('#ctx.on'); await b.click('#ctx >> text=Settings'); await b.waitForSelector('#st.on'); await wait(900); await b.click('#st [data-tab=pc]'); await b.waitForSelector('.leaf.in .r-pc'); await wait(300); await b.screenshot({ path: '/tmp/news-pc.png' }); await b.click('.leaf.in [data-news]'); await b.waitForSelector('#nw.on'); };
  await again(); ok('the settings open the guide again', await b.evaluate(() => !!document.querySelector('#nw.tall')) && (await b.$$('#nw section')).length === 2 + all.items.length + all.more.length);
  await wait(500); await b.keyboard.press('Escape'); ok('Esc closes that too', await gone());
  await again();
  await b.mouse.click(4, 4); ok('a click beside it closes it', await gone());
  ok('nothing went wrong later either', !L.errors.length, L.errors);

  await L.app.close();

  /* ---------- a PC where Windows' own animations are switched off, as company PCs often have it: the films play there too ---------- */
  process.env.HUMMINGBIRD_FLAGS = '--force-prefers-reduced-motion';
  L = await launch(from({ version: '1.11.4', told: '1.11.4', shown: '1.11.4', hinted: true, oneSeek: 2 })); ({ bar: b, main } = L); b.setDefaultTimeout(6000); delete process.env.HUMMINGBIRD_FLAGS;
  await b.emulateMedia({ reducedMotion: null }); await b.waitForSelector('#nw.on');
  ok('this PC wants less motion', await b.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches));
  ok('the intro goes on by itself there too', await until(() => now().then((x) => x === all.items[0].name), 8000), await now());
  const seen = new Set(); for (let i = 0; i < 8; i++) { seen.add(await pic()); await wait(700); }
  ok('and its films move', seen.size > 4, seen.size);
  ok('up to the next one', await until(() => now().then((x) => x === all.items[1].name), 20000), await now());
  await b.click('#nw .line button:last-child'); await wait(1300); ok('the guide plays them too', await until(() => b.evaluate(() => !!document.querySelector('#nw .plays')), 3000));
  ok('no errors there', !L.errors.length, L.errors); await L.app.close();

  /* ---------- an update that only mends things (made up, since this version has more) ---------- */
  L = await launch(from({ version, told: version, shown: version, hinted: true, oneSeek: 2 })); ({ bar: b, main } = L); b.setDefaultTimeout(6000); await wait(800);
  const mended = '1.11.5';
  await main((f, v) => { const n = f.news; n.now = v; n.waiting = true; f.B.S.shown = f.B.S.told = '1.11.4'; Object.defineProperty(n, 'fixed', { get: () => true }); Object.defineProperty(n, 'opens', { get: () => f.B.S.shown !== v }); n.get = () => ({ version: v, fresh: [], fixed: ['The first thing that was mended', 'And a second one'] }); }, mended);
  await b.reload(); ok('after an update with only fixes one page opens by itself', !!(await b.waitForSelector('#nw.fixed.on').catch(() => null))); await wait(900);
  const words = await b.innerText('#nw .big');
  ok('with its number on top, and what was fixed in words', /^1\.\d+\.\d+$/.test(mended) && await b.innerText('#nw h1') === mended && await b.$$eval('#nw li', (l) => l.length > 0 && l.every((x) => x.textContent.trim() && x.offsetHeight < 60)), words);
  ok('no intro, and nowhere “What’s new”', !/what.s new/i.test(words) && !(await b.$('#nw .line,#nw .lay,#nw .guide,#nw .on1')) && !(await b.$('#tell.on')));
  const at = await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return [r.x - (innerWidth - r.right), r.y - (innerHeight - r.bottom), r.y].map(Math.round); });
  ok('in the middle of the screen', Math.abs(at[0]) < 3 && Math.abs(at[1]) < 3 && at[2] > 0, at);
  await wait(4200); ok('it stays until it is closed', !!(await b.$('#nw.fixed.on'))); await b.click('#nw .off');
  ok('its cross closes it, and no button is left', await gone() && await main((f) => f.B.S.told) === mended && !(await b.$('#tell.on')));
  ok('nothing went wrong there', !L.errors.length, L.errors); await L.app.close();
  L = await launch(from({ version, told: version, shown: version, hinted: true, oneSeek: 2 })); ({ main } = L);

  /* ---------- which versions show what ---------- */
  const pick = (was, at, S = {}) => main((f, [w, n, s]) => { const x = new f.news.constructor({ S: s, save() {} }, w, n); return JSON.stringify([x.waiting, x.opens, x.get().items.length, x.get().habits.length + x.get().more.length]); }, [was, at, S]);
  const told_ = await main((f) => { const x = new f.news.constructor({ S: { keys: {} }, save() {} }, '1.10.0', '1.11.0').get(); return [x.items.length, x.habits.length + x.more.length]; }), full = JSON.stringify([true, true, ...told_]), none = '[false,false,0,0]', newest = await main((f) => f.news.constructor.last);
  ok('closed before it was seen, it comes at the next start', await main((f, [n]) => { const B = { S: {}, save() {} }, N = f.news.constructor; new N(B, '1.10.0', n); const x = new N(B, n, n); return x.waiting && x.opens && x.get().items.length; }, ['1.11.0']) === told_[0]);
  const small = await main((f) => { const x = new f.news.constructor({ S: { keys: {}, told: '1.11.1' }, save() {} }, '1.11.1', '1.11.3'), w = x.get(); return [x.waiting, x.opens, w.again, w.version, w.items.length, w.more.filter((m) => m.in).map((m) => m.in).join()]; });
  ok('something small behind the button only, in the whole guide, with its version', small.join() === ['true', 'false', 'true', '1.11.3', told_[0], '1.11.3,1.11.2'].join(), small);
  const big = await main((f, n) => { const x = new f.news.constructor({ S: { keys: {} }, save() {} }, '1.11.4', '1.12.0').get(); return JSON.stringify([true, true, n, x.habits.length + x.more.length]); }, before.length), were = ['1.10.0', '1.11.4', '1.11.5-test.5', '1.12.0-test.4'], is = [];
  for (const v of were) is.push(await pick(v, '1.12.0', { told: v, shown: v }));
  ok('everyone is told all of 1.12 and nothing older, also who tried it early', is.every((x) => x === big), [big, is]);
  /* 1.12 grew by all that was made as 1.13: whoever comes to it sees all of it, by itself, whatever they saw of an earlier one. The inside number is said nowhere */
  const anew = (told, shown, was = told, n = version) => main((f, [t, s, w, v]) => { const B = { S: { keys: {}, told: t || undefined, shown: s || undefined }, save() {} }, N = f.news.constructor, x = new N(B, w, v), g = x.get(), out = [x.opens, x.fixed, g.again, g.version, g.items?.length || 0, /1\.13|1\.12\./.test(JSON.stringify(g))]; x.shown(); const y = new N(B, v, v); out.push(y.waiting, y.opens); y.told(); out.push(new N(B, v, v).waiting); return out.join(); }, [told, shown, was, n]);
  const whole = `true,false,false,1.12,${all.items.length},false,true,false,false`;
  for (const [what, ...a] of [['from 1.11', '1.11.4', '1.11.4'], ['the first 1.12, seen to its end', '1.12.0', '1.12.0'], ['the first 1.12, closed halfway', '1.11.4', '1.12.0', '1.12.0'], ['the first 1.12, never opened', '1.11.4', '1.11.4', '1.12.0'], ['1.12.2, seen', '1.12.2', '1.12.2'], ['1.12.3, with its small page', '1.12.3', '1.12.3'], ['1.12.3, the small page never closed', '1.12.2', '1.12.3', '1.12.3'], ['a test of it', '1.13.0-test.5', '1.13.0-test.5'], ['its last test, seen to its end', '1.13.0-test.7', '1.13.0-test.7'], ['from 1.10', '', '', '1.10.0']]) { const is_ = await anew(...a); ok(`the last 1.12, ${what}: all of it, by itself, once`, is_ === whole, [is_, whole]); }
  { const is_ = await anew('1.13.0-test.5', '1.13.0-test.5', '1.13.0-test.5', '1.13.0-test.7'); ok('and in the test of it too', is_ === whole, [is_, whole]); }
  ok('who had the first one is known', (await main((f, l) => l.map((t) => new f.news.constructor({ S: { keys: {}, told: t }, save() {} }, t, '1.13.0').get().knew), ['1.11.4', '1.12.0', '1.12.3', '1.13.0-test.5'])).join() === 'false,true,true,true');
  ok('a later version without anything big doesn’t show it again', await main((f) => { const x = new f.news.constructor({ S: { keys: {}, told: '1.13.0' }, save() {} }, '1.13.0', '1.13.1'); return !x.waiting && !x.opens; }));
  ok('someone new is told of nothing', await pick('', '1.11.0') === none);
  ok('the version for everyone tells all of it, and opens by itself', await pick('1.10.3', '1.11.0') === full, [full, await pick('1.10.3', '1.11.0')]);
  ok('so does the first test version with it', await pick('1.11.0-test.7', '1.11.0', { told: '1.11.0-test.7' }) === full, await pick('1.11.0-test.7', '1.11.0', { told: '1.11.0-test.7' }));
  ok('who saw it in a test is not told again', await pick(newest, '1.11.0', { told: newest }) === none);
  ok('a version with a newer engine alone has nothing to tell', await pick('1.11.0', '1.11.1', { told: '1.11.0' }) === none);
  ok('without its shortcut the search says where to get one', await main((f) => { const x = new f.news.constructor({ S: { keys: { seek: '', clip: '', reopen: '' } }, save() {} }, '1.10.0', '1.11.0').get(); return !/[{}]|undefined/.test(JSON.stringify(x).replace(/[{}]/g, '')) && /Settings, Keys/.test(x.items.find((i) => i.id === 'search').text); }));
  await L.app.close();

  done();
})().catch((e) => { console.log(e); process.exit(1); });
