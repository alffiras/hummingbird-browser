// The settings: they open from the bar's right-click menu, and what they change really changes.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const server = http.createServer((q, r) => { if (q.url.startsWith('/file')) { r.setHeader('content-disposition', 'attachment; filename="plan.txt"'); return r.end('x'); } r.setHeader('content-type', 'text/html'); r.end(`<title>${q.url.slice(1) || 'front'}</title><p>${'words '.repeat(300)}</p><a id=f href="/file">f</a>`); });
server.listen(0, async () => {
  const data = fresh(), L = await launch(data), { main, bar, app } = L, base = `http://localhost:${server.address().port}`, S = (k) => main((f, x) => f.B.S[x], k);
  bar.setDefaultTimeout(5000);
  const shot = (n) => bar.screenshot({ path: `/tmp/st-${n}.png` });
  const open = async () => { await bar.click('#puck', { button: 'right' }); await bar.waitForSelector('#ctx.on'); if (!(await bar.$('#ctx [data-row]'))) await bar.click('#ctx >> text=Tools'); await wait(120); await bar.click('#ctx >> text=Settings'); await bar.waitForSelector('#st.on'); await wait(1100); };
  const tab = async (k) => { await bar.click(`#st [data-tab=${k}]`); await bar.waitForSelector(`.leaf.in .r-${k}`); await wait(450); };
  const set = async (k, v) => { await bar.click(`#st [data-set=${k}][data-to='${JSON.stringify(v)}']`); await wait(120); };

  await bar.click('#puck', { button: 'right' }); await wait(200);
  const rows = await bar.$$eval('#ctx .mi', (l) => l.map((b) => b.textContent.trim()));
  ok('Settings stands right above Quit', /^Quit/.test(rows.at(-1)) && rows.at(-2) === 'Settings', rows); await shot('menu'); await bar.keyboard.press('Escape');
  await open(); await shot('home');
  const b = await bar.evaluate(() => { const r = document.querySelector('.bloom').getBoundingClientRect(); return [r.x + r.width / 2 - innerWidth / 2, r.y + r.height / 2 - innerHeight / 2]; });
  ok('it opens in the middle of the screen', b.every((v) => Math.abs(v) < 2), b);
  await bar.keyboard.type('dark'); await wait(300); ok('typing finds a setting', /Night mode, in Look/.test(await bar.innerText('.hello')), await bar.innerText('.hello')); await shot('find');
  await bar.keyboard.press('Enter'); await bar.waitForSelector('.leaf.in .r-look'); await wait(500);

  await bar.click('[data-tint=blue]'); ok('a flower changes the colour', await until(async () => (await S('tint')) === 'blue')); await wait(1300); await shot('look');
  ok('the circle in the bar follows', /blue/.test(await bar.getAttribute('#puck img', 'src')));
  const g = await bar.locator('.grow').boundingBox(); await bar.mouse.move(g.x + 30, g.y + 30); await bar.mouse.down(); await bar.mouse.move(g.x + g.width - 1, g.y + 30, { steps: 6 }); await bar.mouse.up(); await wait(400);
  const puck = () => bar.evaluate(() => { const r = document.querySelector('#puck').getBoundingClientRect(); return [r.width, r.x + r.width / 2, r.y + r.height / 2]; });
  ok('the bar grows', await S('size') === 84 && Math.abs((await puck())[0] - 48 * 1.4) < 1, await puck());
  await set('nightBy', 'sun'); const dark = await main((f) => require === undefined ? null : f.B.S.night).catch(() => S('night')); ok('night mode follows the sun', typeof dark === 'boolean' && await main((f) => f.B.S.night === f.B.S.nightWas) && /sunset/i.test(await bar.innerText('#dusk')), await bar.innerText('#dusk'));
  await main((f) => f.tools.night(true)); await wait(400); await shot('night'); await main((f) => f.tools.night(false)); await set('nightBy', 'win'); ok('or Windows', await S('nightBy') === 'win'); await set('nightBy', 'me'); await set('rest', 'circle');

  await tab('search'); ok('search holds settings only, no box to try it', await bar.locator('.r-search input').count() === 0 && !/such as/i.test(await bar.innerText('.r-search'))); await set('engine', 'duck'); ok('the search changes', await S('engine') === 'duck' && /DuckDuckGo/.test(await bar.innerText('#sends'))); await set('hints', false);
  await bar.click('[data-add]'); await bar.fill('#add [name=w]', 'x'); await bar.fill('#add [name=site]', 'nonsense'); await bar.press('#add [name=site]', 'Enter'); await wait(150); ok('a bad address is not taken', !!(await bar.$('#add'))); await bar.fill('#add [name=w]', 'lo'); await bar.fill('#add [name=site]', `${base}/find?q=%s`); await bar.press('#add [name=site]', 'Enter'); await wait(300);
  ok('a short word is added', (await S('words')).some((x) => x.w === 'lo' && x.url.endsWith('%s')), await S('words')); await shot('search'); await set('engine', 'google');

  await main((f, u) => { f.B.S.allowed[`${u} camera`] = true; f.B.S.allowed[`${u} geolocation`] = false; f.B.past.list.push({ url: 'https://old.example/', title: 'old', n: 1, t: Date.now() - 40 * 864e5 }, { url: 'https://new.example/', title: 'new', n: 1, t: Date.now() }); f.B.S.hosts['old.example'] = 'k'; }, base);
  await bar.keyboard.press('Escape'); await wait(300); await bar.keyboard.press('Escape'); ok('Esc goes to the middle and then closes', await until(() => bar.evaluate(() => !document.querySelector('#st')))); ok('the bird is back in the bar', await bar.evaluate(() => !document.querySelector('.flown')));
  await open(); await tab('privacy'); ok('sites are listed with what they may do', /localhost.*camera, no place/s.test(await bar.innerText('.yes')), await bar.innerText('.yes')); await shot('privacy');
  await bar.click('[data-unallow]'); await wait(200); ok('and can be taken back', !Object.keys(await S('allowed')).length);
  await set('history', 7); ok('a shorter history waits until the settings close', await main((f) => f.B.past.list.length) === 2);
  const h = await bar.locator('[data-wipe=hour]').boundingBox(); await bar.mouse.move(h.x + 20, h.y + 20); await bar.mouse.down(); await wait(400); await bar.mouse.up(); await wait(200); ok('a short press forgets nothing', await main((f) => f.B.past.list.length) === 2);
  await bar.mouse.down(); await wait(1200); await bar.mouse.up(); ok('holding forgets the last hour only', await until(() => main((f) => f.B.past.list.length === 1 && f.B.past.list[0].title === 'old')));

  await main((f, u) => { f.does.go(`${u}/one`); f.does.go(`${u}/two`); f.B.naps.shared = () => false; }, base); await until(() => app.windows().find((w) => w.url().endsWith('/two'))); await wait(700);
  await tab('memory'); await wait(300); ok('each page is a circle', await bar.locator('.bub').count() === 2 && +(await bar.innerText('#mb')) > 100, await bar.innerText('.r-memory')); await shot('memory');
  const id = (n) => main((f, x) => f.B.room().pages.find((p) => p.url.endsWith(x)).id, n), one = await id('/one'), two = await id('/two');
  await bar.click(`[data-page="${two}"]`); await wait(300); ok('the page on screen does not sleep', /on your screen/.test(await bar.innerText('#about')) && await main((f, i) => f.B.live.has(i), two), await bar.innerText('#about'));
  await bar.click(`[data-page="${one}"]`); ok('another falls asleep with a click', await until(() => main((f, i) => !f.B.live.has(i), one))); await until(() => bar.$(`[data-page="${one}"].nap`)); await wait(500); await shot('asleep');
  const m = await bar.locator(`[data-page="${one}"]`).boundingBox(); await bar.mouse.move(m.x + m.width / 2, m.y + m.height / 2); await bar.mouse.down(); await wait(700); await bar.mouse.up(); await wait(400); ok('holding keeps the site awake', (await S('awake')).localhost === undefined ? Object.keys(await S('awake')).length === 1 : true, await S('awake')); ok('and wakes it', await until(() => main((f, i) => f.B.live.has(i), one)));
  await main((f) => { f.B.naps.round(Date.now()); f.B.naps.round(Date.now() + 36e5); }); await wait(300); ok('it no longer sleeps by itself', await main((f, i) => f.B.live.has(i), one));

  // the numbers change, the text stays: MB that go up and down, a total that gains a digit, long page and room names
  await main((f, l) => { const real = f.settings.memory.bind(f.settings); let n = 0; f.settings.memory = () => { const m = real(), up = n++ % 2; return { total: up ? 1013 : 998, base: up ? 311 : 288, pages: m.pages.map((p, i) => ({ ...p, title: i ? p.title : l, room: 'A room with a long name', keep: true, nap: false, mb: (up ? 84 : 70) + i })) }; }; }, 'A very long page title about gardens and birds that goes on and on');
  await wait(2700); const stands = () => bar.evaluate(() => { const at = (e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom].map((v) => Math.round(v * 2) / 2); }, $ = (q) => document.querySelector(q); return { total: at($('#mb')).slice(1), base: at($('#base')), tip: at($('#about')).slice(2), row: at($('.r-memory .ln')), pages: [...document.querySelectorAll('.bub')].map((b) => at(b)).join(' ') }; });
  await bar.mouse.move(720, 60); const before = JSON.stringify(await stands()), seen = new Set(), moved = new Set();
  for (let i = 0; i < 14; i++) { seen.add(await bar.innerText('#mb')); const q = JSON.stringify(await stands()); if (q !== before) moved.add(q); if (i > 8) { const c = await bar.locator('.bub').nth(i % 2).boundingBox(); await bar.mouse.move(c.x + c.width / 2, c.y + c.height / 2); } await wait(330); }
  ok('in Memory only the numbers change, the text stays where it is', seen.has('998') && seen.has('1013') && !moved.size, [before, ...moved]);
  await bar.locator('.bub').first().hover(); ok('the line under the pages fits, with the longest names too', await bar.evaluate(() => { const e = document.querySelector('#about'); return /Always awake/.test(e.textContent) && e.scrollWidth <= e.clientWidth && e.firstChild.clientWidth > 40; }), await bar.evaluate(() => [...document.querySelectorAll('#about,#about *')].map((e) => [e.scrollWidth, e.clientWidth]))); await shot('memory-long');

  await tab('keys'); await bar.click('[data-hear=find]'); await bar.keyboard.press('Control+w'); ok('taken keys are refused', /taken by "Close the page"/.test(await bar.innerText('.r-keys .tip')), await bar.innerText('.r-keys .tip')); await bar.keyboard.press('Control+j'); await wait(200); ok('new keys are kept', (await S('keys')).find === 'Ctrl J'); await shot('keys');
  await tab('files'); const dir = path.join(data, 'mine'); await main((f, d) => f.settings.set('folder', d), dir); await set('byroom', true); await shot('files');
  await tab('pc'); const t = await bar.locator('.grow.text').boundingBox(); await bar.mouse.click(t.x + t.width - 3, t.y + 20); await wait(400); ok('text grows on every site', await main((f) => [...f.B.live.values()].every((r) => Math.abs(r.wc.getZoomFactor() - 1.5) < 0.01))); await shot('pc');
  await bar.mouse.click(8, 8); ok('a click outside closes it', await until(() => bar.evaluate(() => !document.querySelector('#st')))); ok('older pages went when it closed', await until(() => main((f) => !f.B.past.list.some((x) => x.title === 'old') && !f.B.S.hosts['old.example'])));

  const page = app.windows().find((w) => w.url().endsWith('/two')); await page.click('p'); await main((f) => f.B.live.get(f.B.page().id).wc.sendInputEvent({ type: 'keyDown', keyCode: 'J', modifiers: ['control'] })); ok('the new shortcut works in a page', await until(() => bar.$('#findin'))); await bar.keyboard.press('Escape');
  await page.click('#f'); ok('a download lands in the room’s folder', await until(() => fs.existsSync(path.join(dir, 'Home', 'plan.txt'))));
  await bar.keyboard.press('Control+r'); await bar.waitForSelector('#goin'); await bar.fill('#goin', 'lo blue tits'); await wait(250); await shot('go'); await bar.keyboard.press('Enter'); ok('a short word searches its site', await until(() => app.windows().some((w) => w.url().endsWith('/find?q=blue%20tits'))));
  const file = await main((f) => f.settings.setup()); ok('the setup holds rooms and settings, no history', file.rooms.length === 2 && file.settings.tint === 'blue' && !JSON.stringify(file).includes('example'));
  file.rooms.push({ name: 'Studio', icon: 'cube', color: '#2f6bff', sites: [{ url: 'https://studio.example/', name: 'Studio' }, { url: 'javascript:1', name: 'no' }] }); file.settings.tint = 'mint'; file.settings.size = 9999; await main((f, x) => f.settings.take(x), file);
  ok('a setup brings in what is new and nothing harmful', await main((f) => { const r = f.B.S.rooms.filter((x) => x.name === 'Studio'); return r.length === 1 && r[0].sites.length === 1 && f.B.S.rooms.filter((x) => x.name === 'Home').length === 1 && f.B.S.tint === 'mint' && f.B.S.size === 84; }));
  ok('nothing went wrong on the way', !L.errors.length, L.errors);
  await app.close(); done();
});
