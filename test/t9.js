// The settings: they open from the bar's right-click menu, and what they change really changes.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const server = http.createServer((q, r) => { if (q.url.startsWith('/file')) { r.setHeader('content-disposition', 'attachment; filename="plan.txt"'); return r.end('x'); } r.setHeader('content-type', 'text/html'); r.end(`<title>${q.url.slice(1) || 'front'}</title><p>${'words '.repeat(300)}</p><a id=f href="/file">f</a>`); });
server.listen(0, async () => {
  const data = fresh(); fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ keys: { call: 'Ctrl O', seek: 'Ctrl O', clip: 'Ctrl S', reopen: 'Alt W' } })); // as a test version may have left them
  const L = await launch(data), { main, bar, app } = L, base = `http://localhost:${server.address().port}`, S = (k) => main((f, x) => f.B.S[x], k);
  bar.setDefaultTimeout(5000);
  ok('search starts with the usual keys, the other shortcuts stay', JSON.stringify(await S('keys')) === '{"reopen":"Alt W"}' && await main((f) => f.settings.dialled) === 'Ctrl+S', await S('keys'));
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
  ok('the middle says only the name', (await bar.innerText('.hello')).trim() === 'Hummingbird', await bar.innerText('.hello'));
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
  await main((f, l) => { const real = f.settings.memory.bind(f.settings); let n = 0; f.settings.memory = () => { const m = real(), up = n++ % 2; return { total: up ? 1013 : 998, parts: up ? [200, 502, 311] : [97, 613, 288], pages: m.pages.map((p, i) => ({ ...p, title: i ? p.title : l, room: 'A room with a long name', keep: true, nap: false, mb: (up ? 84 : 70) + i })) }; }; }, 'A very long page title about gardens and birds that goes on and on');
  await wait(2700); const stands = () => bar.evaluate(() => { const at = (e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom].map((v) => Math.round(v * 2) / 2); }, $ = (q) => document.querySelector(q); return { total: at($('#mb')).slice(1), parts: [...document.querySelectorAll('.parts span')].map((e) => at(e).filter((_, i) => i !== 1)).join(' '), tip: at($('#about')).slice(2), row: at($('.r-memory .ln')), pages: [...document.querySelectorAll('.bub')].map((b) => at(b)).join(' ') }; });
  await bar.mouse.move(720, 60); const before = JSON.stringify(await stands()), seen = new Set(), moved = new Set();
  for (let i = 0; i < 14; i++) { seen.add(await bar.innerText('#mb')); const q = JSON.stringify(await stands()); if (q !== before) moved.add(q); if (i > 8) { const c = await bar.locator('.bub').nth(i % 2).boundingBox(); await bar.mouse.move(c.x + c.width / 2, c.y + c.height / 2); } await wait(330); }
  ok('in Memory only the numbers change, the text stays where it is', seen.has('998') && seen.has('1013') && !moved.size, [before, ...moved]);
  await bar.locator('.bub').first().hover(); ok('the line under the pages fits, with the longest names too', await bar.evaluate(() => { const e = document.querySelector('#about'); return /Always awake/.test(e.textContent) && e.scrollWidth <= e.clientWidth && e.firstChild.clientWidth > 40; }), await bar.evaluate(() => [...document.querySelectorAll('#about,#about *')].map((e) => [e.scrollWidth, e.clientWidth]))); await shot('memory-long');

  // names in Arabic: read from the right, cut at their own end, and the room stands after the page
  await main((f, l) => { const real = f.settings.memory; f.settings.memory = () => { const m = real(); return { ...m, pages: m.pages.map((p) => ({ ...p, title: l, room: 'سفر' })) }; }; }, 'أرخص تذاكر طيران، فنادق، أنشطة، مواصلات، تأجير سيارات والمزيد على هذا الموقع');
  await wait(2300); await bar.locator('.bub').first().hover(); await wait(100); ok('an Arabic page name reads the right way', await bar.evaluate(() => { const [b, s] = document.querySelector('#about').children; return getComputedStyle(b).direction === 'rtl' && b.scrollWidth > b.clientWidth && b.getBoundingClientRect().right <= s.getBoundingClientRect().left + 1 && getComputedStyle(document.querySelector('.bub>b')).direction === 'rtl'; }), await bar.innerHTML('#about')); await shot('memory-arabic');
  await main((f) => { delete f.settings.memory; });
  const sums = await main((f) => { const m = f.settings.memory(); return { total: m.total, parts: m.parts.reduce((a, v) => a + v, 0), pages: m.pages.reduce((a, p) => a + p.mb, 0), first: m.parts[0], gpu: m.parts[1] }; }); ok('the parts add up to the total', sums.total === sums.parts && sums.pages === sums.first && sums.gpu > 0, sums);
  // every process has a name of its own, for the Task Manager gives nearly all of them the browser's
  await wait(2200); await bar.click('[data-lines]'); await wait(300); const lns = await bar.locator('.lns li>span').allInnerTexts(), procs = await main(() => process.mainModule.require('electron').app.getAppMetrics().length);
  ok('every line of the Task Manager is named', lns.length === procs && new Set(lns).size === procs && ['The bar', 'Graphics', 'The browser’s core', 'Internet connection'].every((n) => lns.includes(n)) && lns.some((n) => /^(one|two)( and 1 more)?$/.test(n)), [lns, procs]); await shot('memory-lines');
  ok('and the button for it covers nothing', await bar.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.count span')); return r.getBoundingClientRect().right < document.querySelector('[data-lines]').getBoundingClientRect().left; }));
  await bar.click('[data-lines]'); await wait(300); ok('the circles come back', await bar.locator('.bub').count() === 2);
  const { parts } = require('../src/main/parts'), wc = (pid, ...frames) => ({ getOSProcessId: () => pid, mainFrame: { framesInSubtree: [{ url: 'https://shop.test/', osProcessId: pid }, ...frames] } });
  const said = parts([['Browser', 1], ['GPU', 2], ['Utility', 3, 'audio.mojom.AudioService'], ['Utility', 4, 'x'], ['Tab', 5], ['Tab', 6], ['Tab', 7], ['Tab', 8]].map(([type, pid, serviceName]) => ({ type, pid, serviceName })), [[11, wc(5, { url: 'https://ads.test/a', osProcessId: 6 })], [12, wc(5)]], [wc(7)], ['https://shop.test/sw.js', 'https://mail.test/sw.js']);
  ok('what each process is for', said.map((x) => [x.kind, x.pages, x.host].join(' ').trim()).join('|') === 'core|graphics|sound|helper|page 11,12|inside 11 ads.test|bar|worker  mail.test', said);
  await bar.click(`[data-page="${one}"]`); await wait(300); ok('a page kept awake is not put to sleep by a click', /You chose that/.test(await bar.innerText('#about')) && await main((f, i) => f.B.live.has(i), one), await bar.innerText('#about'));
  // Windows counts slower than the engine: until it answered, nothing is shown that would be wrong
  await main((f) => { f.settings.weight.read = () => f.counted; f.counted = undefined; }); ok('no figure before Windows has counted', await main((f) => { const m = f.settings.memory(); return m.total === null && m.pages.every((p) => p.mb === null); }));
  await until(async () => (await bar.innerText('#mb')) === '…'); await bar.evaluate(() => 0);
  await main((f) => { const { app } = process.mainModule.require('electron'); f.counted = new Map(app.getAppMetrics().map((x) => [x.pid, 10])); }); ok('then what Windows says counts', await main((f) => { const m = f.settings.memory(); return m.total === f.counted.size * 10 && m.pages.every((p) => p.mb <= 10); }), await main((f) => f.settings.memory())); await main((f) => { delete f.settings.weight.read; });

  // the helper that asks Windows, played by a small script
  const { Weight } = require('../src/main/weight'), helper = path.join(data, 'helper'), quits = path.join(data, 'quits'); fs.writeFileSync(helper, '#!/bin/sh\nwhile true; do echo "12=104857600 13=5242880"; sleep 0.2; done\n', { mode: 0o755 }); fs.writeFileSync(quits, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const w1 = new Weight({ file: helper, on: true }), w2 = new Weight({ file: quits, on: true }), w3 = new Weight({ file: path.join(data, 'none'), on: true }), first = [w1.read(), w2.read(), w3.read()]; await until(() => w1.read() && w2.read() === null && w3.read() === null);
  ok('what Windows says is read as MB, and a PC that says nothing is not waited for', first.every((v) => v === undefined) && w1.read()?.get(12) === 100 && w1.read().get(13) === 5 && w2.read() === null && w3.read() === null); const { child } = w1; w1.stop(); ok('the helper ends', await until(() => child.signalCode === 'SIGTERM')); w1.stop();

  await tab('keys'); await bar.click('[data-hear=find]'); await bar.keyboard.press('Control+w'); ok('taken keys are refused', /taken by "Close the page"/.test(await bar.innerText('.r-keys .tip')), await bar.innerText('.r-keys .tip')); await bar.keyboard.press('Control+j'); await wait(200); ok('new keys are kept', (await S('keys')).find === 'Ctrl J'); await shot('keys');
  await bar.click('[data-unhear=reopen]'); await wait(200); ok('a shortcut can be deleted', (await S('keys')).reopen === '' && /Add key/.test(await bar.innerText('[data-hear=reopen]')) && !(await bar.$('[data-unhear=reopen]')), await S('keys'));
  await bar.click('[data-hear=reopen]'); await bar.keyboard.press('Backspace'); await wait(200); ok('and its usual keys come back', (await S('keys')).reopen === undefined && /T/.test(await bar.innerText('[data-hear=reopen]')));
  await bar.click('[data-unhear=smaller]'); await wait(200);
  const dialled = () => main((f) => f.settings.dialled); ok('search has one shortcut, for every app', (await dialled()) === 'Ctrl+S' && await bar.locator('[data-hear=call]').count() === 0, await dialled());
  await bar.click('[data-hear=seek]'); await main((f) => f.settings.search()); await wait(200); ok('its own keys are heard while they are being changed', !(await bar.$('.ky.on')) && !(await bar.$('#goin')));
  await bar.click('[data-hear=seek]'); await bar.keyboard.press('Control+r'); ok('Ctrl+R is for reloading', /taken by "Reload"/.test(await bar.innerText('.r-keys .tip'))); await bar.keyboard.press('Control+Alt+g'); await wait(250); ok('search takes other keys, everywhere', (await dialled()) === 'Ctrl+Alt+G', await dialled());
  await app.evaluate(({ globalShortcut: g }) => { g.was = g.register; g.register = () => false; }); await bar.click('[data-hear=seek]'); await bar.keyboard.press('Backspace'); await wait(250); ok('keys that another app holds are refused', /Another app already uses/.test(await bar.innerText('.r-keys .tip')) && (await S('keys')).seek === 'Ctrl Alt G', await bar.innerText('.r-keys .tip'));
  await main((f) => { f.settings.dialled = ''; }); await bar.keyboard.press('Escape'); await bar.click('#st .veil', { position: { x: 5, y: 5 } }); await until(() => bar.evaluate(() => !document.querySelector('#st'))); await open(); await tab('keys');
  ok('and it says so when they were taken before it started', /Another app holds Ctrl \+ Alt \+ G/.test(await bar.innerText('.r-keys .tip')), await bar.innerText('.r-keys .tip')); await shot('held');
  await app.evaluate(({ globalShortcut: g }) => { g.register = g.was; }); ok('it gets them once they are free', await main((f) => f.settings.held()) === '' && (await dialled()) === 'Ctrl+Alt+G');
  await bar.click('[data-unhear=seek]'); await wait(250); ok('deleted, no app loses keys to it', (await dialled()) === ''); await bar.click('[data-hear=seek]'); await bar.keyboard.press('Backspace'); await wait(250); ok('and back to the usual ones', (await dialled()) === 'Ctrl+S' && (await S('keys')).seek === undefined, await S('keys'));
  await tab('files'); const dir = path.join(data, 'mine'); await main((f, d) => f.settings.set('folder', d), dir); await set('byroom', true); await wait(300);
  ok('every room is listed with its folder', await bar.$$eval('.rf', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim())).then((l) => l.length === 3 && l[0] === 'Home Home' && /University/.test(l[1])), await bar.$$eval('.rf', (l) => l.map((e) => e.innerText)));
  const own = path.join(data, 'uni work'); fs.mkdirSync(own); await app.evaluate(({ dialog }, d) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [d] }); }, own);
  await bar.click('[data-room=uni]'); await wait(300); ok('a room gets the folder chosen for it', await main((f, d) => { const r = f.B.S.rooms.find((x) => x.id === 'uni'); return f.B.folderFor(r) === d && f.B.folderFor(f.B.room('home')) !== d; }, own) && /uni work/.test(await bar.innerText('.rf:nth-child(2)'))); await shot('files');
  ok('a folder is not taken to another PC', !JSON.stringify(await main((f) => f.settings.setup())).includes('uni work'));
  await bar.click('[data-unroom=uni]'); await wait(300); ok('and its usual one again', await main((f) => f.B.folderFor(f.B.room('uni')).endsWith('University') && !f.B.room('uni').folder));
  await tab('pc'); const t = await bar.locator('.grow.text').boundingBox(); await bar.mouse.click(t.x + t.width - 3, t.y + 20); await wait(400); ok('text grows on every site', await main((f) => [...f.B.live.values()].every((r) => Math.abs(r.wc.getZoomFactor() - 1.5) < 0.01))); await shot('pc');
  await bar.mouse.click(8, 8); ok('a click outside closes it', await until(() => bar.evaluate(() => !document.querySelector('#st')))); ok('older pages went when it closed', await until(() => main((f) => !f.B.past.list.some((x) => x.title === 'old') && !f.B.S.hosts['old.example'])));

  const page = app.windows().find((w) => w.url().endsWith('/two')); await page.click('p'); await main((f) => f.B.live.get(f.B.page().id).wc.sendInputEvent({ type: 'keyDown', keyCode: 'J', modifiers: ['control'] })); ok('the new shortcut works in a page', await until(() => bar.$('#findin'))); await bar.keyboard.press('Escape');
  const size = () => main((f) => Math.round(f.B.live.get(f.B.page().id).wc.getZoomFactor() * 100)), press = (keyCode, ...modifiers) => main((f, i) => f.B.live.get(f.B.page().id).wc.sendInputEvent({ type: 'keyDown', ...i }), { keyCode, modifiers: ['control', ...modifiers] });
  const usual = await size(); await press('='); ok('Ctrl and + make the text larger', await until(async () => (await size()) === usual + 10), await size()); await press('-'); await wait(200); ok('a deleted shortcut does nothing', (await size()) === usual + 10, await size());
  await press('0'); ok('Ctrl and 0 bring the usual size', await until(async () => (await size()) === usual), await size());
  await main((f) => f.B.live.get(f.B.page().id).wc.emit('zoom-changed', {}, 'in')); ok('so does the wheel, one step at a time', await until(async () => (await size()) === usual + 10), await size()); await press('0'); await wait(200);
  await page.click('#f'); ok('a download lands in the room’s folder', await until(() => fs.existsSync(path.join(dir, 'Home', 'plan.txt'))));
  await bar.keyboard.press('Control+s'); await bar.waitForSelector('#goin'); await bar.fill('#goin', 'lo blue tits'); await wait(250); await shot('go'); await bar.keyboard.press('Enter'); ok('a short word searches its site', await until(() => app.windows().some((w) => w.url().endsWith('/find?q=blue%20tits'))));
  const file = await main((f) => f.settings.setup()); ok('the setup holds rooms and settings, no history', file.rooms.length === 2 && file.settings.tint === 'blue' && !JSON.stringify(file).includes('example'));
  file.rooms.push({ name: 'Studio', icon: 'cube', color: '#2f6bff', sites: [{ url: 'https://studio.example/', name: 'Studio' }, { url: 'javascript:1', name: 'no' }] }); file.settings.tint = 'mint'; file.settings.size = 9999; await main((f, x) => f.settings.take(x), file);
  ok('a setup brings in what is new and nothing harmful', await main((f) => { const r = f.B.S.rooms.filter((x) => x.name === 'Studio'); return r.length === 1 && r[0].sites.length === 1 && f.B.S.rooms.filter((x) => x.name === 'Home').length === 1 && f.B.S.tint === 'mint' && f.B.S.size === 84; }));
  await main((f) => { f.B.S.tools = ['note', 'colour', 'clip', 'read', 'find']; f.B.S.clips = Array.from({ length: 128 }, (_, i) => ({ id: `x${i}`, at: Date.now(), title: 'x', url: 'https://a.example/' })); f.B.changed(); }); await bar.dblclick('#puck'); await bar.waitForSelector('#panel .pt'); await wait(400); await shot('pinned');
  ok('the settings leave the bar as it was: all pinned tools fit, two in a row', await bar.evaluate(() => { const like = (a, b) => Math.abs(a - b) < 1, t = document.querySelector('.pt'), r = [...t.children].map((b) => b.getBoundingClientRect()); return !document.querySelector('#st') && t.scrollWidth <= t.clientWidth && like(r[0].top, r[1].top) && r[2].top > r[0].bottom - 1 && like(r[0].width, r[1].width) && r.every((q) => like(q.height, r[0].height)); }));
  ok('nothing went wrong on the way', !L.errors.length, L.errors);
  await app.close(); done();
});
