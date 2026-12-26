// What is new after an update: the screen comes once, goes through everything, and can be opened again from the settings.
const fs = require('fs'), path = require('path');
const { launch, fresh, ok, until, wait, done } = require('./kit'), { version } = require('../package.json');
const from = (o) => { const d = fresh(); fs.writeFileSync(path.join(d, 'browser.json'), JSON.stringify(o)); return d; };

(async () => {
  /* ---------- the first start after an update ---------- */
  const data = from({ version: '1.10.0', hinted: true, oneSeek: 2, keys: { seek: 'Ctrl Space' } });
  let L = await launch(data), { bar: b, main } = L;
  b.setDefaultTimeout(6000);
  const head = () => b.evaluate(() => document.querySelector('#nw h1')?.textContent || ''), gone = () => until(() => b.evaluate(() => !document.querySelector('#nw') && !document.querySelector('.flown')));
  const says = (t) => until(() => b.evaluate((x) => [...document.querySelectorAll('.card')].some((c) => c.textContent.includes(x)), t), 4000);
  const names = () => b.$$eval('#nw nav button', (l) => l.map((x) => x.textContent)), now = () => b.evaluate(() => document.querySelector('#nw [aria-current=step]')?.textContent || '');
  ok('after an update the first thing is the screen with what is new', !!(await b.waitForSelector('#nw.on').catch(() => null)) && /^What’s new in 1\.11/.test(await head()), await head());
  const all = await main((f) => f.news.get(true));
  ok('with a name for each new thing, and the rest', (await names()).join() === [...all.items.map((x) => x.name), 'And more'].join() && all.items.length > 0, await names());
  await wait(900);
  const mid = await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return [r.x + r.width / 2 - innerWidth / 2, r.y + r.height / 2 - innerHeight / 2, r.x, r.y].map(Math.round); });
  ok('it stands in the middle and fits the screen', Math.abs(mid[0]) < 2 && Math.abs(mid[1]) < 2 && mid[2] > 0 && mid[3] > 0, mid);
  ok('and leaves most of the screen alone', await b.evaluate(() => { const r = document.querySelector('#nw .big').getBoundingClientRect(); return r.width * r.height < innerWidth * innerHeight * 0.45; }));
  ok('it catches the pointer, also beside it', await b.evaluate(() => !!document.elementFromPoint(5, 5).closest('#nw')));
  ok('and goes on by itself', await until(() => now().then((x) => x === all.items[0].name), 5000), await now());
  ok('it counts as seen from then on', await main((f) => f.B.S.told) === version);
  await b.keyboard.press('ArrowRight'); ok('an arrow goes to the next', await now() === all.items[1].name, await now());
  await b.keyboard.press('ArrowLeft'); await b.keyboard.press('Enter'); ok('so does Enter', await now() === all.items[1].name, await now());
  await b.click('#nw nav button:has-text("Search")');
  ok('a click goes anywhere, and the person’s own keys are named', /Ctrl \+ Space/.test(await b.innerText('#nw .talk p')) && await until(() => b.$$eval('#nw .keys kbd', (l) => l.map((x) => x.textContent).join() === 'Ctrl,Space')), await b.innerText('#nw .talk p'));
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
  await b.click('#nw nav button:has-text("And more")');
  ok('the last one lists the smaller things', (await b.$$('#nw .also li')).length === all.more.length && await b.innerText('#nw .on1') === 'Done');
  await wait(700); await b.click('#nw .on1');
  ok('Done brings the bird back into the bar', await gone()); ok('nothing went wrong', !L.errors.length, L.errors);
  await L.app.close();

  /* ---------- later ---------- */
  L = await launch(data); ({ bar: b, main } = L); b.setDefaultTimeout(6000);
  await wait(1500); ok('it comes only once', !(await b.$('#nw')));
  const again = async () => { await b.click('#puck', { button: 'right' }); await b.waitForSelector('#ctx.on'); await b.click('#ctx >> text=Settings'); await b.waitForSelector('#st.on'); await wait(900); await b.click('#st [data-tab=pc]'); await b.waitForSelector('.leaf.in .r-pc'); await wait(300); await b.screenshot({ path: '/tmp/news-pc.png' }); await b.click('.leaf.in [data-news]'); await b.waitForSelector('#nw.on'); };
  await again(); ok('the settings open it again', (await names()).length === all.items.length + 1);
  await wait(500); await b.keyboard.press('Escape'); ok('Esc closes it', await gone());
  await b.emulateMedia({ reducedMotion: 'reduce' }); await again();
  await b.click('#nw nav button:has-text("Notes")'); await wait(300);
  const still = () => b.evaluate(() => [...document.querySelectorAll('#nw .cd')].map((e) => getComputedStyle(e).opacity + getComputedStyle(e).transform).join()), one = await still();
  await wait(500); ok('without motion a scene stands still at its best moment', one === await still() && /sea[^]*Blue/.test(await b.innerText('#nw .seekbar')));
  await b.mouse.click(4, 4); ok('a click beside it closes it', await gone());
  await b.emulateMedia({ reducedMotion: null });
  await main((f) => { f.news.waiting = true; f.news.from = '1.10.0'; });
  await b.click('#track [data-pop=room]'); await b.waitForSelector('#pop.on'); await main((f) => f.news.send('news'));
  ok('it never comes over something else: a card offers it', await says('Updated to') && !(await b.$('#nw')));
  await b.keyboard.press('Escape'); await b.click('.card button:has-text("See what’s new")');
  ok('and opens it', !!(await b.waitForSelector('#nw.on').catch(() => null)));
  ok('nothing went wrong later either', !L.errors.length, L.errors);

  /* ---------- which versions show what ---------- */
  const pick = (was, at, S = {}) => main((f, [w, n, s]) => { const x = new f.news.constructor({ S: s, save() {} }, w, {}, n); return JSON.stringify([x.waiting, x.get().items.length, x.get().more.length]); }, [was, at, S]);
  const full = JSON.stringify([true, all.items.length, all.more.length]), none = '[false,0,0]', top = await main((f) => f.news.constructor.last);
  ok('someone new is told of nothing', await pick('', '1.11.0') === none);
  ok('the version for everyone tells all of it', await pick('1.10.3', '1.11.0') === full, await pick('1.10.3', '1.11.0'));
  ok('the first test version with this screen tells all since the last release', await pick('1.11.0-test.3', version) === full, [top, await pick('1.11.0-test.3', version)]);
  ok('what got something new to show comes again, the rest does not', await main((f, n) => new f.news.constructor({ S: { told: '1.11.0-test.4' }, save() {} }, '1.11.0-test.4', {}, n).get().items.map((x) => x.id).join(), version) === 'pages,notes,clips,search');
  ok('the next one only what came since', await pick(top, '1.11.0', { told: '1.11.0-test.99' }) === none);
  ok('a version with a newer engine alone has nothing to tell', await pick('1.11.0', '1.11.1', { told: '1.11.0' }) === none);
  await L.app.close();

  /* ---------- it updated itself while nobody was there ---------- */
  process.env.HUMMINGBIRD_FLAGS = '--quiet';
  L = await launch(from({ version: '1.10.0', hinted: true })); ({ bar: b, main } = L); await wait(1200);
  ok('after an update by itself it waits until the browser is used', !(await b.$('#nw')));
  await main((f) => f.over.focus()); await b.evaluate(() => dispatchEvent(new Event('focus')));
  ok('and comes then', !!(await b.waitForSelector('#nw.on', { timeout: 4000 }).catch(() => null)));
  await L.app.close();
  done();
})().catch((e) => { console.log(e); process.exit(1); });
