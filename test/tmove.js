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
  const at = async (sel) => { const r = await b.locator(sel).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }, line = () => b.innerText('#mv .word p');
  const from = (name) => `#mv [data-b]:has-text("${name}")`, rested = () => until(() => b.evaluate(() => !document.querySelector('#mv')?.getAnimations({ subtree: true }).some((a) => a.effect.getTiming().iterations === 1 && a.playState === 'running')), 6000);
  const drag = async (name, to) => { const [x, y] = await at(`${from(name)} i`), [u, v] = to || await at('#puck'); await b.mouse.move(x, y); await b.mouse.down(); for (let i = 1; i <= 10; i++) { await b.mouse.move(x + (u - x) * i / 10, y + (v - y) * i / 10); await wait(16); } await wait(120); await b.mouse.up(); };
  const came = async (t) => { const v = await until(async () => (await line()).match(t), 9000); await rested(); await wait(150); return !!v; }, floats = () => b.$$eval('#mv .orb:not(.away)', (l) => l.map((x) => `${x.classList[1]} ${x.lastChild.textContent}`));
  const shot = (n) => b.screenshot({ path: `/tmp/move-${n}.png` }), settings = async () => { await b.click('#puck', { button: 'right' }); await b.waitForSelector('#ctx.on'); if (!(await b.$('#ctx [data-row]'))) await b.click('#ctx >> text=Tools'); await wait(120); await b.click('#ctx >> text=Settings'); await b.waitForSelector('#st.on'); await wait(900); };
  b.setDefaultTimeout(6000);
  ok('someone new is met', !!(await b.waitForSelector('#mv [data-b]').catch(() => null)) && /Drop your old browser on the circle/.test(await line())); await rested(); await shot('1');
  const all = (await floats()).map((x) => x.slice(5)); ok('every browser and profile floats there', [...all].sort().join() === 'Brave,Edge,Firefox,Me,Studio <x>' && all.indexOf('Me') < all.indexOf('Brave') && all.indexOf('Brave') < all.indexOf('Edge'), all);
  ok('with its own logo where there is one', await b.$$eval('#mv .from img', (l) => l.length) === 2); ok('the bar is only its circle meanwhile', await b.$('#bar.mini') !== null);
  const apart = () => b.evaluate(() => { const L = [...document.querySelectorAll('#mv .orb:not(.away),#mv .word,#puck')].map((e) => [e.textContent, (e.matches('.orb') ? e.firstChild : e).getBoundingClientRect()]), out = []; L.forEach(([n, a], i) => { if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) out.push(`${n} is off the screen`); for (const [m, c] of L.slice(i + 1)) if (a.left < c.right - 4 && c.left < a.right - 4 && a.top < c.bottom - 4 && c.top < a.bottom - 4) out.push(`${n} on ${m}`); }); return out; });
  ok('nothing lies on anything else', !(await apart()).length, await apart());

  await drag('Me', [700, 600]); await until(() => b.evaluate(() => !document.querySelector('#mv .held'))); ok('let go elsewhere it swings back, and nothing came', (await rooms()).length === 3 && (await floats()).length === 5);
  await main((f) => { f.B.past.list.push({ url: 'https://known.example/', title: 'Ours', n: 1, t: 5 }); });
  await drag('Me'); ok('on the circle it is taken in, and says what came', await came(/^9 saved sites and your history came along\n+Sign in once/), await line()); await shot('2');
  ok('its folders float around the circle as rooms, the other browsers wait', (await floats()).filter((x) => /^room/.test(x)).join() === 'room Home,room <b>Work</b> & play,room Recipes,room University,room From my account' && (await floats()).filter((x) => /^from/.test(x)).length === 4, await floats());
  ok('and still nothing lies on anything else', !(await apart()).length, await apart());
  const work = await room('<b>Work</b> & play'), home = await room('Home'), uni = (await rooms()).filter((r) => r.name === 'University');
  ok('a folder became a room, with what was deeper in it, once each', work?.sites.join() === 'https://desk.example/,https://lamp.example/' && work.icon === 'work', work);
  ok('links outside folders are in Home, scripts are not', home.sites.join() === 'https://tube.example/,https://blank.example/,https://loose.example/' && home.names[1] === 'Blank', home);
  ok('a folder named like a room joins it', uni.length === 1 && uni[0].sites.length === 1, uni); ok('two folders of one name are one room', (await room('Recipes')).sites.length === 2);
  const p = await past(); ok('history came, without hidden pages and the browser’s own', p.map((x) => x.url).sort().join() === 'https://desk.example/,https://known.example/,https://old.example/' && p.find((x) => /desk/.test(x.url)).n === 30, p);
  ok('what was here stays as it was', p.find((x) => /known/.test(x.url)).title === 'Ours'); ok('times are right', Math.abs(Date.now() - p.find((x) => /desk/.test(x.url)).t - 72e5) < 3e5);
  ok('the sites have their pictures, without asking the sites', await until(async () => (await room('Recipes')).pics === 1 && (await room('<b>Work</b> & play')).pics === 1), await rooms());
  await b.click('#mv .room:has-text("Work")'); await rested(); ok('a click on a room shows its sites, and steps into it', (await floats()).join() === 'room <b>Work</b> & play,site Desk,site Lamp' && await main((f) => f.B.room().name) === '<b>Work</b> & play' && await b.$$eval('#mv .site img', (l) => l.length) === 1, await floats()); await shot('3');
  await b.click('#mv .now'); await rested(); ok('another one goes back to all rooms', (await floats()).length === 9);

  await b.click('#mv [data-undo]'); ok('undo takes back everything that came, and nothing else', await came(/Drop your old browser/) && (await rooms()).map((r) => `${r.name}${r.sites.length}`).join() === 'Home0,University0,Private0' && (await past()).map((x) => x.title).join() === 'Ours' && await main((f) => !Object.keys(f.B.S.hosts).some((h) => /soup|desk/.test(h))) && (await floats()).length === 5, await rooms());
  await drag('Me'); await came(/^9 saved/); await b.click(from('Firefox')); await came(/^10 saved/);
  ok('a click does the same. Firefox while it is open: its folder, not its own links', (await room('Music'))?.sites.length === 1 && !(await room('Mozilla Firefox')) && (await past()).some((x) => x.title === 'Heard'), await rooms()); ok('and its pictures', await until(async () => (await room('Music')).pics === 1));
  await b.click('#mv [data-undo]'); await came(/Firefox is taken back/); ok('undo goes one browser at a time', !(await room('Music')) && !!(await room('Recipes')) && (await floats()).includes('from Firefox'));
  await b.focus(from('Studio')); await b.keyboard.press('Enter'); await came(/^10 saved/); ok('so does Enter. With sites in Home, loose ones get their own room', (await room('Bookmarks'))?.sites.join() === 'https://second.example/', await rooms());
  await drag('Brave'); await came(/^56 saved/); const left = (await rooms()).filter((r) => /^Folder/.test(r.name)); ok('of many folders eight stand by themselves, the others share a room, nothing is lost', left.length === 8 && left.every((r) => r.sites.length === 2) && (await room('Bookmarks')).sites.length === 31, (await rooms()).map((r) => `${r.name} ${r.sites.length}`)); await shot('4');
  ok('many rooms find their places too', !(await apart()).length, await apart());
  await drag('Edge'); ok('files that cannot be read are said so, and it can be dropped again', await came(/Edge is using its files/) && (await floats()).includes('from Edge'), await line()); await shot('5');
  await b.click('#mv .room:has-text("Bookmarks")'); await rested(); ok('a full room shows some, and the rest in its window', (await floats()).filter((x) => /^site/.test(x)).length === 13); await shot('6');
  await b.click('#mv .more'); ok('which takes over', await until(async () => !(await b.$('#mv')) && await b.$('#pop.on [data-url="https://second.example/"]')) && !(await b.$('#bar.mini')));
  ok('nothing of the other browsers was touched, no copy is left', every(root) === before && !fs.readdirSync(data).some((f) => f === 'moving' && fs.readdirSync(path.join(data, f)).length));
  ok('nothing went wrong on the way', !L.errors.length, L.errors); const count = (await rooms()).length; await L.app.close();

  /* ---------- the second start, and someone who was here before ---------- */
  L = await launch(data); ({ bar: b, main } = L); b.setDefaultTimeout(6000); await wait(1500); ok('nobody is met twice', !(await b.$('#mv')) && (await rooms()).length === count, (await rooms()).length);
  await main((f) => { f.B.S.history = 7; f.B.past.list.length = 0; f.B.S.rooms = f.B.S.rooms.filter((r) => ['Home', 'Private'].includes(r.name)); f.B.changed(); });
  await settings(); await b.keyboard.type('chrome'); await wait(150); ok('it is found by typing', /Another browser, in This PC/.test(await b.innerText('.hello')), await b.innerText('.hello')); await b.keyboard.press('Enter'); await b.waitForSelector('.leaf.in [data-move]'); await wait(450); await shot('7');
  await b.click('[data-move]'); await b.waitForSelector('#mv [data-b]'); await rested(); ok('the settings make way for it', !(await b.$('#st')) && (await floats()).length === 5);
  await drag('Me'); await came(/^6 saved/); ok('history no older than it is kept, and what is here is not brought twice', (await past()).map((x) => x.url).join() === 'https://desk.example/' && /^6 saved/.test(await line()) && !(await room('Bookmarks')), [await line(), await past()]);
  await b.keyboard.press('Escape'); ok('Escape ends it, and what came stays', await until(async () => !(await b.$('#mv'))) && !!(await room('Recipes')) && !(await b.$('#bar.mini')));

  /* ---------- its own icon, dropped on the circle ---------- */
  const cdp = await L.app.context().newCDPSession(b), let_go = async (file) => { const [x, y] = await at('#puck'), d = { x, y, data: { items: [], files: [file], dragOperationsMask: 1 } }; for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, ...d }); };
  await main((f) => { f.B.S.rooms = f.B.S.rooms.filter((r) => r.name !== 'Recipes'); f.B.changed(); }); await let_go(path.join(programs, 'chrome.exe'));
  ok('the icon of a browser dropped on the circle brings it in as well', !!(await b.waitForSelector('#mv').catch(() => null)) && await came(/^2 saved/) && (await floats()).join() === 'room Recipes', await floats()); await shot('8');
  await b.click('#mv .end'); await until(async () => !(await b.$('#mv'))); const other = path.join(root, 'notes.txt'); fs.writeFileSync(other, ''); await let_go(other); ok('any other file says what belongs there', await until(async () => /Drop another browser/.test(await b.innerText('#tip'))) && !(await b.$('#mv')));

  await main((f) => { f.B.S.history = 0; f.B.past.list.length = 0; f.B.changed(); f.B.open('https://open.example/'); }); await until(() => main((f) => f.B.window.visible)); await wait(300);
  await settings(); await b.click('[data-tab=pc]'); await b.click('.leaf.in [data-move]'); await b.waitForSelector('#mv [data-b]'); await rested(); await drag('Firefox'); await came(/^1 saved site came along/); ok('history stays out for someone who keeps none', !(await past()).length);
  await b.click('#mv .room'); await rested(); await b.click('#mv .site'); ok('a site opens with one click, with a page open too', await until(async () => !(await b.$('#mv')) && await main((f) => f.B.room().name === 'Music' && f.B.page()?.url === 'https://band.example/')));
  ok('still nothing went wrong', !L.errors.filter((e) => !/open\.example|band\.example|ERR_/.test(e)).length, L.errors); await L.app.close();

  const old = fresh(); fs.writeFileSync(path.join(old, 'browser.json'), '{}'); L = await launch(old); await wait(1500); ok('someone from before this version is not met as new', !(await L.bar.$('#mv'))); await L.app.close();
  const none = fresh(); L = await launch(none); ({ bar: b, main } = L); await b.waitForSelector('#mv [data-b]'); await rested(); for (const e of ['left', 'top', 'bottom', 'right']) for (const p_ of [0, 0.5, 1]) { await main((f, a) => f.does.dock(...a), [e, p_]); await wait(120); await b.evaluate(() => dispatchEvent(new Event('resize'))); await wait(600); const l = await apart(); ok(`it has room at the ${e}, ${p_}`, !l.length, l); }
  await b.click('#mv .end'); ok('closing it brings nothing, and says where to find it later', await until(async () => !(await b.$('#mv')) && /Settings, This PC/.test(await b.innerText('#tip'))) && (await rooms()).length === 3); await L.app.close();

  {
  /* ---------- a PC with browsers of every kind ---------- */
  const many = fresh(), here = (...p) => path.join(many, ...p), one = { bar: [['Garden', [['Seeds', 'https://seeds.example/']]]], visits: [['https://seeds.example/', 'Seeds', 2, 1]] }, exe = (...p) => pc.put(here(...p), ''), info = {};
  for (let i = 0; i < 9; i++) { const d = i ? `Profile ${i}` : 'Default'; pc.chrome(here('local/Google/Chrome/User Data', d), { ...one, visits: [['https://seeds.example/', 'Seeds', 2, 1]] }); info[d] = { name: `Person ${i}` }; }
  pc.put(here('local/Google/Chrome/User Data/Local State'), JSON.stringify({ profile: { info_cache: info } }));
  pc.chrome(here('local/Nova/Star/User Data/Default'), one); pc.put(here('local/Nova/Star/User Data/Local State'), '{}'); exe('apps/Nova/Star/Application/star.exe'); // on no list of ours, and in a folder of its own
  const fern = pc.firefox(here('roaming/Fern'), one); exe('apps/Fern Web/fern.exe'); exe('programs/Microsoft/Edge/Application/msedge.exe'); exe('apps/Shell/shell.exe'); exe('programs/Internet Explorer/iexplore.exe'); exe('apps/Hummingbird Browser/Hummingbird Browser.exe'); exe('apps/Fox/firefox.exe');
  const reg = (id, name, file) => `HKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\${id}\r\n    (Standard)    REG_SZ    ${name}\r\n\r\nHKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\${id}\\Capabilities\r\n    ApplicationName    REG_SZ    Something else\r\n\r\nHKEY_LOCAL_MACHINE\\SOFTWARE\\Clients\\StartMenuInternet\\${id}\\shell\\open\\command\r\n    (Standard)    REG_SZ    ${file}\r\n\r\n`;
  pc.put(here('registry.txt'), [['Star.ABCDEFGHIJKLMNOP', 'Nova Star', '"C:\\apps\\Nova\\Star\\Application\\star.exe"'], ['Fern-308046B0AF4A39CB', 'Fern', 'C:\\apps\\Fern Web\\fern.exe'], ['Microsoft Edge', 'Microsoft Edge', '"C:\\programs\\Microsoft\\Edge\\Application\\msedge.exe"'], ['Shell', 'Shell Browser', '"C:\\apps\\Shell\\shell.exe" --open'], ['IEXPLORE.EXE', 'Internet Explorer', '"C:\\programs\\Internet Explorer\\iexplore.exe"'], ['Hummingbird Browser', 'Hummingbird Browser', '"C:\\apps\\Hummingbird Browser\\Hummingbird Browser.exe"'], ['Gone', 'Gone', '"C:\\apps\\Gone\\gone.exe"'], ['Firefox-1', 'Mozilla Firefox', '"C:\\apps\\Fox\\firefox.exe"']].map((x) => reg(...x)).join('') + ['Leaf.LeafBrowser_1.2.3.0_x64__ab1', 'Locked.Moth_2.0.0.0_x64__ab1', 'Microsoft.MicrosoftEdge.Stable_1.0_neutral__8wek'].map((p) => `HKEY_CURRENT_USER\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\Repository\\Packages\\${p}\\App\\Capabilities\\URLAssociations\r\n    https    REG_SZ    AppXabc\r\n\r\n`).join('') + 'End of search: 3 match(es) found.\r\n');
  pc.chrome(here('local/Packages/Leaf.LeafBrowser_ab1/LocalCache/Local/Leaf/User Data/Default'), one); pc.put(here('local/Packages/Locked.Moth_ab1/x'), ''); pc.put(here('local/Packages/Microsoft.MicrosoftEdge.Stable_8wek/x'), ''); pc.put(here('local/Packages/Some.Player_ab1/LocalCache/Local/Player/User Data/Default/Bookmarks'), '{}');
  pc.chrome(here('local/Quiet/User Data/Default'), one); // never told Windows that it is a browser
  pc.chrome(here('local/CEF/User Data/Default'), { visits: one.visits }); pc.put(here('roaming/Thunderbird/profiles.ini'), '[Profile0]\nPath=x\n'); // no browsers
  const tab = (id, title, url) => [id, { id, title: null, childrenIds: [], data: { tab: { savedTitle: title, savedURL: url } } }], space = (id, title) => [id, { id, title, newContainerIDs: [{ pinned: {} }, `${id}-in`, { unpinned: { _0: { shared: {} } } }, `${id}-out`] }];
  pc.put(here('local/Packages/TheBrowserCompany.Arc_ab1/LocalCache/Local/Arc/StorableSidebar.json'), JSON.stringify({ sidebar: { containers: [{ global: {} }, { spaces: [...space('s1', 'Studio'), ...space('s2', 'Reading')], topAppsContainerIDs: [{ default: true }, 'top'], items: ['top', { id: 'top', childrenIds: ['t0'] }, 's1-in', { id: 's1-in', childrenIds: ['t2', 'f1'] }, 'f1', { id: 'f1', title: 'Deeper', childrenIds: ['t1'], data: { list: {} } }, 's1-out', { id: 's1-out', childrenIds: ['t9'] }, 's2-in', { id: 's2-in', childrenIds: ['t3'] }, ...tab('t0', 'Mail', 'https://mail.example/'), ...tab('t1', 'Desk', 'https://desk.example/'), ...tab('t2', 'Lamp', 'https://lamp.example/'), ...tab('t3', 'Book', 'https://book.example/'), ...tab('t9', 'Only open', 'https://open.example/')] }] } }));
  pc.put(here('local/Packages/DuckDuckGo.DesktopBrowser_ab1/x'), '');
  const others = require('../src/main/others'), got = await others.find(many), names = got.map((o) => o.name + (o.none ? ` ${o.none}` : '')), arc = got.find((o) => o.name === 'Arc'), held = arc && await others.read(arc, here('room'));
  ok('every browser is found, wherever it is, and one of each comes before the second profile of any', [...names.slice(0, 6)].sort().join() === 'Arc,Chrome,Fern,Leaf,Nova Star,Quiet' && names.slice(6, 14).every((n) => n === 'Chrome'), names);
  ok('those with nothing are there too, last, and say which kind; no Internet Explorer, nothing removed, not itself', [...names.slice(14)].sort().join() === 'DuckDuckGo shut,Edge empty,Firefox empty,Moth shut,Shell shut', names);
  ok('the spaces of Arc are folders, with what is pinned in them', held?.folders.map((f) => `${f.name}: ${f.links.map((l) => l.name)}`).join() === 'Studio: Lamp,Desk,Reading: Book' && held.loose.map((l) => l.name).join() === 'Mail' && !held.held, held);
  for (const [file, want] of [['C:\\Program Files\\Opera\\opera.exe', 'Opera'], ['C:\\U\\AppData\\Local\\Programs\\Opera GX\\launcher.exe', 'Opera GX'], ['C:\\U\\AppData\\Local\\Programs\\Opera\\132.0.1\\opera.exe', 'Opera'], ['D:\\Fox\\firefox.exe', 'Firefox'], ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'Chrome'], ['C:\\Program Files\\Google\\Chrome Beta\\Application\\chrome.exe', ''], ['C:\\Tor Browser\\Browser\\firefox.exe', ''], ['C:\\Windows\\notepad.exe', '']]) ok(`${file} is ${want || 'none of the known ones'}`, others.nameOf(file) === want, others.nameOf(file));
  for (const f of ['local/Google', 'local/Quiet', 'local/Packages/Leaf.LeafBrowser_ab1', 'local/Packages/Locked.Moth_ab1']) fs.rmSync(here(f), { recursive: true }); process.env.HUMMINGBIRD_PC = many; L = await launch(fresh()); ({ bar: b, main } = L); b.setDefaultTimeout(6000); await b.waitForSelector('#mv [data-b]'); await rested();
  ok('all of them float there', (await floats()).length === 7 && await b.$$eval('#mv .none', (l) => l.length) === 4 && !(await apart()).length, [await floats(), await apart()]); await shot('9');
  await drag('Edge'); ok('an empty one says so and swings back', await came(/^Edge has nothing to bring/) && await until(() => b.evaluate(() => !document.querySelector('#mv .held') && ![...document.querySelectorAll('#mv .from')].some((e) => e.style.transform))) && (await floats()).length === 7, await line());
  await b.click(from('Duck')); ok('a closed one too', await came(/^DuckDuckGo can’t be read/)); await drag('Arc'); ok('Arc comes in', await came(/^4 saved/) && !!(await room('Studio')), [await line(), await rooms()]);
  await drag('Fern'); ok('and one that is on no list', await came(/^5 saved/) && !!(await room('Garden')), await line()); ok('without errors', !L.errors.length, L.errors); await L.app.close(); fern.close();
  for (const f of ['apps', 'local/Nova', 'local/Packages/TheBrowserCompany.Arc_ab1', 'roaming/Fern']) fs.rmSync(here(f), { recursive: true });
  L = await launch(fresh()); await wait(1800); ok('someone new is not met with only empty ones', !(await L.bar.$('#mv'))); await L.app.close();
  }
  fox.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
