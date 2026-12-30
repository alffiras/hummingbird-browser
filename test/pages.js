// The open pages in the strip: their names, widths and order, their menu and preview, and the circle's names.
const { launch, fresh, ok, wait, until, sites, done, topOf, tabAt } = require('./kit'), { shortName, toAddress } = require('../src/main/address');
(async () => {
  for (const [title, url, to] of [
    ['How bees fly - YouTube', 'https://www.youtube.com/watch?v=1', 'How bees fly'], ['Hummingbird - Wikipedia', 'https://en.wikipedia.org/wiki/Hummingbird', 'Hummingbird'],
    ['GitHub - a/b: A thing', 'https://github.com/a/b', 'a/b: A thing'], ['Pull requests · a/b · GitHub', 'https://github.com/a/b', 'Pull requests · a/b'], ['Inbox (12) - me@x.com - Gmail', 'https://mail.google.com/', 'Inbox (12) - me@x.com'],
    ['Plan - Google Docs', 'https://docs.google.com/d/1', 'Plan'], ['Rain again | BBC News', 'https://www.bbc.co.uk/news', 'Rain again'], ['Well-made chairs - Comfort first', 'https://shop.com.au/', 'Well-made chairs - Comfort first'],
    ['YouTube', 'https://www.youtube.com/', 'YouTube'], ['', 'https://www.youtube.com/', 'YouTube'], ['LMS', 'https://lms.uni.edu/', 'LMS'], ['', 'https://موقع.السعودية/', 'موقع']]) ok(`“${title}” is called “${to}”`, shortName(title, url) === to, shortName(title, url));
  ok('an Arabic number is looked up, an Arabic address is opened', toAddress('٣.٥') === null && toAddress('موقع.السعودية') === 'https://xn--4gbrim.xn--mgberp4a5d4ar/');
  ok('an address with a name and password opens without them, and is no search', toAddress('https://me:secret@site.com/a?b=1') === 'https://site.com/a?b=1' && toAddress('http://me@localhost:80/') === 'http://localhost/' && toAddress('me@site.com') === null);

  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`;
  const { app, bar, errors, main } = await launch(fresh());
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); };
  const on = (s) => bar.evaluate((q) => document.querySelector(q).classList.contains('on'), s), titles = () => main(({ B }) => B.room().pages.map((p) => p.title).join());
  await open(u('uni')); await open(u('lms')); await open(u('video'));
  const top = topOf(app), tabs = () => top.evaluate(() => [...document.querySelectorAll('.tab:not(.gone)')].map((e) => ({ name: e.querySelector('b').textContent, w: e.offsetWidth, now: e.classList.contains('now'), slim: e.classList.contains('slim'), cut: e.classList.contains('cut'), pic: !!e.querySelector('i img') })));
  await until(async () => (await tabs()).every((t) => t.pic)); await wait(400); let t = await tabs();
  ok('every open page is there with its icon and name', t.map((x) => x.name).join() === 'University,LMS,Video' && t.every((x) => x.pic && !x.cut), t);
  ok('the one on screen is marked', t.map((x) => +x.now).join('') === '001', t); ok('the bar has none of them', !(await bar.$('#track [data-show]')));
  await top.mouse.click(...await tabAt(app, 0)); ok('one click shows a page', await until(() => main(({ B }) => B.page().title === 'University' && B.window.shown.join() === `${B.page().id}`))); await wait(800);
  ok('and its picture does not lie over it while the pointer stays there', !(await on('#look'))); await top.mouse.move(400, 400); await wait(300); await top.mouse.move(...await tabAt(app, 0)); await wait(700); ok('until it comes back to the name', /University/.test(await bar.textContent('#look')) && await on('#look')); await top.mouse.move(400, 400); await wait(900);

  // preview: rests on a page, follows to the next, and stays while the pointer is in it
  await top.mouse.move(...await tabAt(app, 1)); await wait(150); ok('passing over shows nothing', !(await on('#look'))); await wait(700); ok('resting shows the page', await on('#look') && /LMS/.test(await bar.textContent('#look')));
  await top.mouse.move(...await tabAt(app, 2)); await wait(150); ok('and the next one at once', /Video/.test(await bar.textContent('#look'))); ok('with one button to close it, not two', !(await bar.$('#look [data-close]')) && !!(await bar.$('#look [data-link]')));
  await top.mouse.move(400, 400); await wait(600); ok('it goes when the pointer leaves', !(await on('#look')));

  // menu
  await top.mouse.click(...await tabAt(app, 1), { button: 'right' }); ok('right-click has the menu of that page', await until(() => on('#ctx')) && /LMS.*Copy link.*Save to.*Close other pages/.test(await bar.textContent('#ctx')), await bar.textContent('#ctx'));
  await top.mouse.click(...await tabAt(app, 1), { button: 'right' }); await wait(250); ok('again closes it', !(await on('#ctx')));

  // saved to a room that is not the one in use
  const rooms = () => main(({ B }) => ({ open: B.S.rooms.map((r) => r.pages.length).join(), home: B.S.rooms.find((r) => r.id === 'home').sites.length, uni: B.S.rooms.find((r) => r.id === 'uni').sites.map((x) => x.url) })), had = await rooms();
  await top.mouse.click(...await tabAt(app, 1), { button: 'right' }); await until(() => on('#ctx')); await wait(250); await bar.screenshot({ path: '/tmp/p-saveto.png' });
  ok('the menu has Duplicate and Save to', /Duplicate/.test(await bar.textContent('#ctx')) && /Save to/.test(await bar.textContent('#ctx .to')) && !/Move to|Make a copy/.test(await bar.innerHTML('#ctx')), await bar.textContent('#ctx'));
  await bar.click('#ctx .to [aria-label="Save to University"]'); await wait(300); let is_ = await rooms();
  ok('a room in it saves the site there', is_.uni.length === had.uni.length + 1 && /lms\./.test(is_.uni.at(-1)) && is_.home === had.home, is_); ok('and the page stays open where it is', is_.open === had.open, [had.open, is_.open]);
  await top.mouse.click(...await tabAt(app, 1), { button: 'right' }); await until(() => on('#ctx')); await wait(250); await bar.click('#ctx .to [aria-label="Remove from University"]'); await wait(300); is_ = await rooms(); ok('a room that has it already gives it up', is_.uni.length === had.uni.length, is_);
  await bar.locator('#cards .card button', { hasText: 'Undo' }).click(); await wait(300); is_ = await rooms(); ok('and gets it back with Undo', is_.uni.length === had.uni.length + 1 && /lms\./.test(is_.uni.at(-1)), is_);
  await top.mouse.click(...await tabAt(app, 1), { button: 'right' }); await until(() => on('#ctx')); await wait(250); await bar.hover('#ctx .to .has'); await wait(100); ok('a room says its name under the pointer, over the menu', await bar.evaluate(() => { const t = document.querySelector('#tip'); return t.matches('.on') && t.textContent === 'Remove from University' && +getComputedStyle(t).zIndex > +getComputedStyle(document.querySelector('#ctx')).zIndex; }));
  await bar.click('#ctx .to .has'); await wait(300);
  const was = await main(({ B }) => { const p = B.room().pages[1]; return B.live.get(p.id).wc.executeJavaScript('window.old = 1').then(() => p.id); });
  await top.mouse.click(...await tabAt(app, 1), { button: 'right' }); await until(() => on('#ctx')); await wait(250); await bar.click('#ctx .mi:has-text("Reload")'); ok('Reload loads that page anew', await until(() => main(({ B }, i) => B.live.get(i).wc.executeJavaScript('!window.old && document.readyState === "complete"').catch(() => false), was)));

  // order
  const [x0, y0] = await tabAt(app, 0), [x2] = await tabAt(app, 2);
  await top.mouse.move(x0, y0); await top.mouse.down(); await top.mouse.move(x2 + 20, y0, { steps: 8 }); await top.mouse.up(); ok('dragged along, a page changes places', await until(async () => (await titles()) === 'LMS,Video,University'), await titles()); await wait(300);
  ok('and does not open or close anything', await main(({ B }) => B.page().title === 'University' && B.room().panes.length === 1)); ok('the strip shows it', (await tabs()).map((x) => x.name).join() === 'LMS,Video,University');
  await top.mouse.move(...await tabAt(app, 0)); await top.mouse.down(); await top.mouse.move(100, 300, { steps: 5 }); await wait(150); ok('pulled out, it can go to a side', /LMS on the left/.test(await bar.textContent('#drop')) && await bar.evaluate(() => document.querySelector('#carry').style.display === 'block'));
  await top.keyboard.press('Escape'); await wait(200); ok('Escape puts it back', await bar.evaluate(() => document.querySelector('#carry').style.display === 'none') && await main(({ B }) => B.room().panes.length === 1) && !(await top.$('.tab.away,.tab.held'))); await top.mouse.up();
  await top.mouse.move(...await tabAt(app, 0)); await top.mouse.down(); await top.mouse.move(100, 300, { steps: 5 }); await top.mouse.up(); ok('let go there, two pages stand side by side', await until(() => main(({ B }) => B.room().panes.map((id) => B.find(id).p.title).join() === 'LMS,University')));
  await wait(300); ok('the right page is above itself, the others on the left', await top.evaluate(() => [...document.querySelectorAll('.name')].map((n) => [...n.querySelectorAll('.tab')].map((e) => e.textContent).join('+')).join('|')) === 'LMS+Video|University');
  await main(({ B }) => B.put(B.room().pages.find((p) => p.title === 'University').id, 2));

  // many pages: names shorten, then only icons stay, and the one on screen keeps its name
  await main(({ B }, l) => { for (const x of l) B.open(x, { quiet: true }); }, [...Array(9)].map((_, i) => u('article', `/${i}`))); await until(async () => (await tabs()).length === 12 && (await tabs()).at(-1).name.length > 20); await wait(500); t = await tabs();
  ok('long names are shortened first', t.filter((x) => x.cut).length === 9 && !t.some((x) => /LMS|Video|University/.test(x.name) && x.cut), t);
  await main(({ B }) => B.window.win.setSize(560, 600)); await wait(500); t = await tabs();
  ok('with little room only icons stay', t.filter((x) => x.slim).length === 11 && t.every((x) => x.w >= 30) && !t.find((x) => x.now).cut, t);
  await top.mouse.move(...await tabAt(app, 0)); await wait(800); ok('there the preview can close the page', !!(await bar.$('#look [data-close]'))); await top.mouse.move(300, 400);
  await main(({ B }) => B.show(B.room().pages.at(-1).id)); await wait(700); ok('the page on screen is never out of sight', await top.evaluate(() => { const a = document.querySelector('.tab.now').getBoundingClientRect(), b = document.querySelector('.tabs').getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1; }));
  await main(({ B }) => { B.window.win.setSize(1200, 700); for (const p of B.room().pages.slice(3)) B.close(p.id); }); await wait(500); ok('closed pages leave the strip', (await tabs()).length === 3 && !(await top.$('.tab.gone')));

  // the x on a page
  await top.hover('.tab >> nth=0'); await top.click('.tab >> nth=0 >> .close'); ok('its x closes it', await until(async () => (await titles()) === 'Video,University')); await wait(400);

  // the private room's icons are shown there and saved nowhere
  await main(({ B }) => B.enter('private')); await open(u('maps')); ok('a private page has its icon', await until(async () => { const l = await tabs(); return l.length === 1 && l[0].pic; })); ok('kept only in memory', await main(({ B }) => B.faces.size > 0));
  await main(({ B }) => B.enter('home')); await wait(500); ok('and forgotten with the room', await main(({ B }) => B.faces.size === 0)); ok('each room has its own pages in the strip', (await tabs()).map((x) => x.name).join() === 'Video,University', await tabs());

  // without a window: hold the circle of the open bar
  await main(({ B }) => { B.window.hide(); B.changed(); }); await wait(500); const c = await (await bar.$('#puck')).boundingBox(); await bar.mouse.move(c.x + 24, c.y + 24); await bar.mouse.down(); await wait(700);
  const r = await bar.evaluate(() => [...document.querySelectorAll('#ring .page')].map((e) => { const b = e.getBoundingClientRect(); return [e.querySelector('em').textContent, b.left, b.right, b.top, b.bottom]; }));
  ok('the circle shows them with their names', r.map((x) => x[0]).join() === 'Video,University' && r[0][4] <= r[1][3] + 1, r);
  await bar.mouse.move(r[1][2] - 8, (r[1][3] + r[1][4]) / 2, { steps: 4 }); ok('a name can be aimed at, not only its icon', await bar.evaluate(() => document.querySelector('#ring .hit em')?.textContent === 'University')); await bar.mouse.up(); ok('letting go opens it', await until(() => main(({ B }) => B.window.visible && B.page().title === 'University')));
  await wait(500); ok('and the bar is as it was', await bar.evaluate(() => document.querySelector('#bar').classList.contains('rail')));

  // a page opened from another one goes on when that one is closed
  await open(u('uni', '/list')); const list = await main(({ B }) => B.page().id), web = () => app.windows().find((w) => w.url() === u('uni', '/list')); await web().click('#n'); await until(() => main(({ B }) => /three/.test(B.page().url)));
  await main(({ B }, i) => B.show(i), list); await web().click('#n', { button: 'middle' }); const born = await until(() => main(({ B }) => { const l = B.room().pages.filter((p) => /three/.test(p.url)).map((p) => p.id); return l.length === 2 && l; }));
  await main(({ B }, i) => B.close(i), list); await wait(600); ok('closing a page leaves those opened from it running', await main(({ B }, l) => l?.every((i) => B.live.has(i) && !B.live.get(i).wc.isDestroyed()), born)); await main(({ B }, l) => l.forEach((i) => B.close(i)), born || []);
  // the corner
  await main(({ B }) => { B.show(B.room().pages[0].id); }); await wait(400); const corner = () => top.evaluate(() => { const at = [[0, 0], [0, 14], [20, 0], [0, 27], [20, 27]].map(([x, y]) => document.elementFromPoint(x, y)?.closest('button')), b = document.querySelector('.name .back'); return [at.every((e) => e === b), b.disabled, getComputedStyle(b, '::after').webkitAppRegion || getComputedStyle(b, '::after').getPropertyValue('-webkit-app-region')].join(); });
  const url_ = () => main(({ B }) => B.page().url), from = await url_(); await main(({ B }, x) => { B.live.get(B.page().id).go(x); }, new URL('/corner', from).href); await until(async () => /corner$/.test(await url_()) && !(await top.evaluate(() => document.querySelector('.name .back').disabled)));
  ok('the arrow back reaches into the corner and both edges', /^true,false/.test(await corner()), await corner()); await top.mouse.move(300, 300); await top.mouse.move(0, 0); await wait(250); ok('and lights up there', await top.evaluate(() => { const b = document.querySelector('.name .back'); return b.matches(':hover') && getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)'; }));
  if (process.env.PICS) await top.screenshot({ path: `${process.env.PICS}/corner.png`, clip: { x: 0, y: 0, width: 400, height: 46 } });
  await top.mouse.click(0, 0); ok('a press there goes back', await until(async () => await url_() === from), await url_());
  while (await main(({ B }) => B.live.get(B.page().id).wc.navigationHistory.canGoBack())) { await main(({ B }) => B.history(-1)); await wait(400); } await until(() => top.evaluate(() => document.querySelector('.name .back').disabled)); const end = await url_(); await top.mouse.click(0, 0); await wait(400); ok('with nowhere to go back to it does nothing', await url_() === end && /true,true/.test(await corner()), [await url_(), await corner()]);
  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
