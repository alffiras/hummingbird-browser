// Moving in from another browser, on a made-up PC: what is found, what comes along, what stays as it was, and taking it back.
const fs = require('fs'), path = require('path');
const { launch, fresh, ok, until, wait, done } = require('./kit'), pc = require('./pc');
const S = (name, host = `${name.toLowerCase()}.example`) => [name, `https://${host}/`], local = (r, d) => path.join(r, 'local', d);
const every = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => { const f = path.join(e.parentPath, e.name); return `${f} ${fs.statSync(f).mtimeMs} ${fs.readFileSync(f).toString('base64').length}`; }).sort().join('\n');

(async () => {
  const root = fresh(), chrome = local(root, 'Google/Chrome/User Data'), one = path.join(chrome, 'Default'), programs = path.join(root, 'programs/Google/Chrome/Application');
  process.env.HUMMINGBIRD_PC = root;
  const bar = [S('Tube'), ['', 'https://blank.example/'], ['Trick', 'javascript:alert(1)'], ['<b>Work</b> & play', [S('Desk'), ['Deeper', [S('Lamp'), S('Desk')]]]], ['Recipes', [S('Soup')]], ['Imported from Edge', [S('Loose'), ['University', [S('Library')]]]], ['Empty', []]];
  pc.chrome(one, {
    bar, other: [['Recipes', [S('Bread')]]], account: { bar: [['From my account', [S('Cloudy')]]] }, icons: ['https://soup.example/', 'https://desk.example/some/page'],
    visits: [['https://desk.example/', 'Desk <i>', 30, 2], ['https://old.example/', 'Old', 3, 24 * 30], ['https://secret.example/', 'Not shown', 3, 1, 1], ['chrome://settings/', 'Settings', 9, 1], ['https://known.example/', 'Theirs', 90, 500]],
  });
  pc.chrome(path.join(chrome, 'Profile 2'), { bar: [S('Second')] });
  pc.put(path.join(chrome, 'Local State'), JSON.stringify({ profile: { info_cache: { Default: { name: 'Me' }, 'Profile 2': { name: 'Studio <x>' }, '../../evil': { name: 'no' } } } }));
  pc.put(path.join(programs, 'chrome.exe'), ''); pc.put(path.join(programs, 'chrome.VisualElementsManifest.xml'), "<Application><VisualElements Square150x150Logo='9.9\\Logo.png'/></Application>"); pc.put(path.join(programs, '9.9/Logo.png'), pc.png([60, 140, 240], 150));
  const many = Array.from({ length: 23 }, (_, i) => [`Folder ${i}`, [S(`S${i}`), S(`T${i}`)]]);
  pc.chrome(local(root, 'BraveSoftware/Brave-Browser/User Data/Default'), { bar: many });
  fs.mkdirSync(local(root, 'Microsoft/Edge/User Data/Default'), { recursive: true }); fs.writeFileSync(local(root, 'Microsoft/Edge/User Data/Default/Bookmarks'), 'not json'); fs.writeFileSync(local(root, 'Microsoft/Edge/User Data/Default/History'), 'not a database');
  const fox = pc.firefox(path.join(root, 'roaming/Mozilla/Firefox'), { bar: [['Music', [S('Band')]]], visits: [['https://heard.example/', 'Heard', 4, 3]], icons: ['https://band.example/'] });
  for (const [d, h] of [[one, 0], [path.join(chrome, 'Profile 2'), 5], [local(root, 'BraveSoftware/Brave-Browser/User Data/Default'), 9], [local(root, 'Microsoft/Edge/User Data/Default'), 20]]) for (const f of fs.readdirSync(d)) fs.utimesSync(path.join(d, f), new Date(Date.now() - h * 36e5 + 6e4), new Date(Date.now() - h * 36e5 + 6e4));
  const before = every(root);

  /* ---------- someone new ---------- */
  const data = fresh(); let L = await launch(data), { bar: b, main } = L;
  const rooms = () => main((f) => f.B.S.rooms.map((r) => ({ name: r.name, icon: r.icon, sites: r.sites.map((s) => s.url), names: r.sites.map((s) => s.name), pics: r.sites.filter((s) => s.icon).length }))), past = () => main((f) => f.B.past.list), room = async (n) => (await rooms()).find((r) => r.name === n);
  const tab = async (name) => { if (!(await b.$(`#st nav [aria-current=true]:has-text("${name}")`))) await b.click(`#st nav button:has-text("${name}")`); await until(() => b.evaluate((n) => document.querySelector('.leaf.in .mv-h b')?.textContent.includes(n), name === 'Me' || name === 'Studio' ? 'Chrome' : name)); await wait(350); };
  const shot = (n) => b.screenshot({ path: `/tmp/move-${n}.png` });
  b.setDefaultTimeout(6000);
  ok('someone new is greeted', !!(await b.waitForSelector('#st.on').catch(() => null)) && /Welcome to Hummingbird/.test(await b.innerText('.hello'))); await wait(1200); await shot('1');
  const ring = await b.$$eval('#st nav button span', (l) => l.map((x) => x.textContent)); ok('every browser and profile lies on the ring, the last used first', ring.join() === 'Me,Firefox,Studio <x>,Brave,Edge,Start fresh' || ring.join() === 'Firefox,Me,Studio <x>,Brave,Edge,Start fresh', ring);
  ok('with its own logo where there is one', await b.$$eval('#st nav .from img', (l) => l.length) === 2);

  await tab('Me'); await shot('2');
  const chips = await b.$$eval('.mv-fold', (l) => l.map((x) => `${x.textContent}${x.getAttribute('aria-pressed') === 'true' ? '' : ' off'}`));
  ok('folders are offered as rooms, loose ones go Home', chips.join() === 'History3 pages,Home3,<b>Work</b> & play2,Recipes2,University1,From my account1', chips);
  ok('it says that sign-ins stay behind', /Sign-ins and passwords can’t come along/.test(await b.innerText('.leaf')));
  await b.click('[data-fold]:has-text("From my")'); ok('one can be left out', /Bring 4 rooms and my history/.test(await b.innerText('[data-go]')));
  await main((f) => { f.B.past.list.push({ url: 'https://known.example/', title: 'Ours', n: 1, t: 5 }); });
  await b.click('[data-go]'); await until(() => b.$('.leaf:not(.busy) [data-done]'), 9000); await wait(300); await shot('3');
  ok('it tells what came', /You have moved in/.test(await b.innerText('.leaf')) && await b.$$eval('.mv-room:not(.not)', (l) => l.length) === 4, await b.innerText('.leaf'));
  const work = await room('<b>Work</b> & play'), home = await room('Home'), uni = (await rooms()).filter((r) => r.name === 'University');
  ok('a folder became a room, with what was deeper in it, once each', work?.sites.join() === 'https://desk.example/,https://lamp.example/' && work.icon === 'work', work);
  ok('links outside folders are in Home, scripts are not', home.sites.join() === 'https://tube.example/,https://blank.example/,https://loose.example/' && home.names[1] === 'Blank', home);
  ok('a folder named like a room joins it', uni.length === 1 && uni[0].sites.length === 1, uni);
  ok('two folders of one name are one room', (await room('Recipes')).sites.length === 2); ok('what was left out stayed out', !(await room('From my account')));
  const p = await past(); ok('history came, without hidden pages and the browser’s own', p.map((x) => x.url).sort().join() === 'https://desk.example/,https://known.example/,https://old.example/' && p.find((x) => /desk/.test(x.url)).n === 30, p);
  ok('what was here stays as it was', p.find((x) => /known/.test(x.url)).title === 'Ours'); ok('times are right', Math.abs(Date.now() - p.find((x) => /desk/.test(x.url)).t - 72e5) < 3e5);
  ok('the sites have their pictures, without asking the sites', await until(async () => (await room('Recipes')).pics === 1 && (await room('<b>Work</b> & play')).pics === 1), await rooms());

  await b.click('[data-undo]'); await b.waitForSelector('.mv-folds'); await wait(200);
  ok('undo takes back everything that came, and nothing else', (await rooms()).map((r) => `${r.name}${r.sites.length}`).join() === 'Home0,University0,Private0' && (await past()).map((x) => x.title).join() === 'Ours' && await main((f) => !Object.keys(f.B.S.hosts).some((h) => /soup|desk/.test(h))), await rooms());
  await b.click('[data-go]'); await until(() => b.$('.leaf:not(.busy) [data-done]'), 9000);
  await tab('Firefox'); await shot('4'); await b.click('[data-go]'); await b.keyboard.press('Escape'); await until(() => b.$('.leaf:not(.busy) [data-done]'), 9000);
  ok('Firefox while it is open: its folder, not its own links', (await room('Music'))?.sites.length === 1 && !(await room('Mozilla Firefox')) && (await past()).some((x) => x.title === 'Heard'), await rooms()); ok('and its pictures', await until(async () => (await room('Music')).pics === 1));
  await tab('Studio'); const s2 = await b.$$eval('.mv-fold', (l) => l.map((x) => x.textContent)); ok('with sites in Home, loose ones get their own room', s2.join() === 'Bookmarks1', s2);
  await tab('Brave'); await shot('5'); ok('of many folders eight stand ready', await b.$$eval('.mv-fold[aria-pressed=true]', (l) => l.length) === 8 && await b.$$eval('.mv-fold', (l) => l.length) === 23);
  await b.evaluate(() => { for (const x of document.querySelectorAll('.mv-fold[aria-pressed=false]')) x.click(); }); await b.click('[data-go]'); await until(() => b.$('.leaf:not(.busy) [data-done]'), 12000); await wait(200); await shot('6');
  await b.keyboard.press('ArrowRight'); await wait(200); ok('the arrow keys go around, past the fresh start', await b.getAttribute('#st nav [aria-current=true]', 'data-tab') === 'from4' && !!(await b.$('#st.on')));
  await tab('Edge'); await shot('7'); ok('files that cannot be read are said so', /using its files right now/.test(await b.innerText('.leaf')) && await b.$('[data-again]') && await b.isDisabled('[data-go]'), await b.innerText('.leaf'));
  await b.click('#st nav button:has-text("Brave")'); await b.waitForSelector('[data-room]'); await b.click('[data-room]:has-text("Folder 3")'); await until(() => b.evaluate(() => !document.querySelector('#st')));
  ok('a room can be stepped into right away', await until(async () => await main((f) => f.B.room().name) === 'Folder 3' && await b.$('#pop.on [data-url="https://s3.example/"]'))); await wait(400); await shot('8');
  ok('nothing of the other browsers was touched, no copy is left', every(root) === before && !fs.readdirSync(data).some((f) => f === 'moving' && fs.readdirSync(path.join(data, f)).length));
  ok('nothing went wrong on the way', !L.errors.length, L.errors); await L.app.close();

  /* ---------- the second start, and someone who was here before ---------- */
  L = await launch(data); ({ bar: b, main } = L); await wait(1500); ok('nobody is greeted twice', !(await b.$('#st')) && (await rooms()).length === 29, (await rooms()).length);
  await b.click('#puck', { button: 'right' }); await b.waitForSelector('#ctx.on'); if (!(await b.$('#ctx [data-row]'))) await b.click('#ctx >> text=Tools'); await wait(120); await b.click('#ctx >> text=Settings'); await b.waitForSelector('#st.on'); await wait(1000);
  await b.keyboard.type('chrome'); await wait(150); ok('it is found by typing', /Another browser, in This PC/.test(await b.innerText('.hello')), await b.innerText('.hello')); await b.keyboard.press('Enter'); await b.waitForSelector('.leaf.in [data-move]'); await wait(450); await shot('9');
  await main((f) => { f.B.S.history = 7; }); await b.click('[data-move]'); await b.waitForSelector('#st nav [data-tab=from0]'); ok('no fresh start for someone who lives here', !(await b.$('[data-tab=fresh]')) && /Moving in/.test(await b.innerText('.hello'))); await wait(700);
  await main((f) => { f.B.past.list.length = 0; }); await tab('Me'); ok('history no older than it is kept', (await b.innerText('[data-past]')).includes('1 page'), await b.innerText('.mv-folds'));
  await main((f) => { f.B.S.history = 0; }); await tab('Firefox'); ok('or none', /none/.test(await b.innerText('.mv-fold:disabled')));
  await b.keyboard.press('Escape'); await wait(300); ok('Escape goes back to the ring', /Moving in/.test(await b.innerText('.hello'))); await b.keyboard.press('Escape'); ok('and out', await until(() => b.evaluate(() => !document.querySelector('#st'))));
  await main((f) => { f.B.S.history = -1; f.B.open('https://open.example/'); }); await until(() => main((f) => f.B.window.visible)); await wait(300);
  await b.click('#puck', { button: 'right' }); await b.waitForSelector('#ctx.on'); if (!(await b.$('#ctx [data-row]'))) await b.click('#ctx >> text=Tools'); await wait(120); await b.click('#ctx >> text=Settings'); await b.waitForSelector('#st.on'); await wait(700); await b.click('[data-tab=pc]'); await b.click('.leaf.in [data-move]'); await b.waitForSelector('#st nav [data-tab=from0]'); await wait(500);
  await tab('Studio'); await b.click('[data-go]'); await until(() => b.$('.leaf:not(.busy) [data-done]'), 9000); await b.click('[data-room]:has-text("Bookmarks")'); await until(() => b.evaluate(() => !document.querySelector('#st'))); await wait(900);
  ok('stepping in works with a page open too', await main((f) => f.B.room().name === 'Bookmarks' && f.B.S.rooms.some((r) => r.pages.length)) && !!(await b.$('#pop.on [data-url="https://second.example/"]')));
  ok('still nothing went wrong', !L.errors.filter((e) => !/open\.example|ERR_/.test(e)).length, L.errors); await L.app.close();

  const old = fresh(); fs.writeFileSync(path.join(old, 'browser.json'), '{}'); L = await launch(old); await wait(1500); ok('someone from before this version is not greeted as new', !(await L.bar.$('#st'))); await L.app.close();
  const none = fresh(); L = await launch(none); ({ bar: b, main } = L); await b.waitForSelector('#st.on'); await wait(900); await b.click('[data-tab=fresh]'); ok('starting fresh just closes it, and says where to find it later', await until(async () => !(await b.$('#st')) && /Settings, This PC/.test(await b.innerText('#tip'))) && (await rooms()).length === 3); await L.app.close();
  fox.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
