// The plus behind the open pages opens the search, and before anything is typed the search has the sites saved in this room.
const { launch, fresh, ok, wait, until, sites, done, topOf, tabAt } = require('./kit');
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, { app, bar, main, errors } = await launch(fresh());
  const shot = async (n, at = bar) => { if (process.env.PICS) await at.screenshot({ path: `${process.env.PICS}/plus-${n}.png` }); };
  const open = () => bar.evaluate(() => !!document.querySelector('#goin') && document.querySelector('#bar').classList.contains('seek')), own = () => bar.$$eval('#golist .own .app[data-url]', (l) => l.map((e) => e.querySelector('span').textContent).join()), seek = async () => { await bar.evaluate(() => document.activeElement?.blur()); await main(({ B }) => B.emit('key', 'seek')); await until(open); await wait(250); }, shut = async () => { await bar.keyboard.press('Escape'); await until(async () => !(await open())); await wait(150); };
  const here = (l, room) => main(({ B }, [x, r]) => { (r ? B.S.rooms.find((o) => o.id === r) : B.room()).sites = x; B.changed(); }, [l, room]);
  await here([['University', 'uni'], ['LMS', 'lms']].map(([name, n]) => ({ url: u(n), name, icon: '' }))); await here([{ url: u('article'), name: 'Only in the other room', icon: '' }], 'uni');

  // no page is open
  await seek(); ok('without pages the search has the sites of this room', await own() === 'University,LMS', await own());
  ok('and none of another room, nor any of them twice', !/Only in/.test(await bar.innerText('#golist')) && (await bar.innerText('#golist')).split('LMS').length === 2, await bar.innerText('#golist')); await shot('alone');
  await bar.click('#golist .own .app:has-text("LMS")'); ok('a click opens one', await until(() => main(({ B }) => B.page()?.title === 'LMS')) && !(await open()));

  const top = topOf(app), plus = async (n = 0) => { const b = await top.evaluate((i) => { const L = [...document.querySelectorAll('#strip .plus')].filter((e) => e.offsetWidth), r = L[i]?.getBoundingClientRect(); return r && { n: L.length, x: r.x, w: r.width, h: r.height, y: r.y + r.height / 2 }; }, n); return b; };
  const last = () => top.evaluate(() => Math.max(...[...document.querySelectorAll('.name:first-child .tab:not(.gone),.name .tab:not(.gone)')].map((e) => e.getBoundingClientRect().right))), press = async () => { const b = await plus(); await top.mouse.click(b.x + b.w / 2, b.y); };
  await wait(500); let b = await plus(); ok('the plus stands right behind the last page', b.n === 1 && b.x - await last() > 0 && b.x - await last() < 6, [b, await last()]);
  await press(); ok('it opens the search', await until(open)); await wait(300); ok('ready to type in', await bar.evaluate(() => document.activeElement.id === 'goin') && await main(({ over }) => over.isFocused()));
  ok('with the sites above the open pages', await own() === 'University,LMS' && await bar.evaluate(() => document.querySelector('.own').getBoundingClientRect().bottom <= document.querySelector('.deck').getBoundingClientRect().top)); await shot('open');
  await press(); ok('pressed again it closes it', await until(async () => !(await open()))); await wait(500); ok('for good', !(await open())); await press(); ok('and once more it is there', await until(open)); await wait(200);
  await bar.click('#golist .own .app:has-text("University")'); await until(() => main(({ B }) => B.page().title === 'University')); await wait(400); ok('a site opens in a new page beside the others', (await main(({ B }) => B.room().pages.length)) === 2 && !(await open()));
  b = await plus(); ok('and the plus moves on', Math.abs(b.x - await last() - 4) < 4, [b, await last()]); await shot('strip', top);

  // typing
  await press(); await until(open); await wait(200); await bar.keyboard.type('only in'); await wait(500); ok('typing finds nothing that is saved in another room', !/Only in the other/.test(await bar.innerText('#golist')) && !(await bar.$('#golist .own')), await bar.innerText('#golist'));
  const key = () => bar.evaluate(() => { const k = document.querySelector('#gokey'), i = document.querySelector('#goin').getBoundingClientRect(), r = k?.getBoundingClientRect(); return k && [k.textContent, getComputedStyle(k).visibility, r.top === i.top && r.bottom === i.bottom && r.right === i.right && r.left > i.left + i.width / 2, document.querySelector('#golist').getBoundingClientRect().top >= i.bottom].join(); });
  await bar.fill('#goin', ''); await wait(300);
  const mid = await bar.evaluate(() => { const g = document.createRange(), i = document.querySelector('#goin').getBoundingClientRect(); g.selectNodeContents(document.querySelector('#gokey')); const r = g.getBoundingClientRect(); return (r.left + r.width / 2 - i.left) / i.width; }); ok('its middle is at 90.8 % of the box, a little away from its end', Math.abs(mid - 0.908) < 0.002, mid);
  ok('its shortcut stands at the right end of the box', await key() === 'Ctrl + S,visible,true,true', await key()); if (process.env.PICS) await bar.screenshot({ path: `${process.env.PICS}/gokey.png`, omitBackground: true });
  await bar.fill('#goin', 'lms'); ok('and goes once something is typed', /hidden/.test(await key())); await bar.keyboard.press('Escape'); await main(({ B }) => { B.S.keys = { ...B.S.keys, seek: 'Alt Q' }; B.changed(); }); await wait(300); await press(); await until(open); await wait(200); ok('another one that was chosen stands there instead', /^Alt \+ Q,visible/.test(await key()), await key()); await bar.keyboard.press('Escape'); await main(({ B }) => { delete B.S.keys.seek; B.changed(); }); await wait(300); await press(); await until(open); await bar.fill('#goin', 'lms'); await wait(400); ok('but what is saved here', /LMS/.test(await bar.innerText('#golist'))); await bar.fill('#goin', ''); ok('emptied, the sites are back', await until(async () => await own() === 'University,LMS'));
  await bar.click('#golist .own .app:has-text("LMS")', { button: 'right' }); await until(() => bar.$('#ctx.on')); ok('right-click has the menu of a saved site', !!(await bar.$('#ctx [aria-label^="Remove from"]'))); await bar.keyboard.press('Escape'); await wait(200); await shut();

  // many
  await here([...Array(31)].map((_, i) => ({ url: u('video', `/${i}`), name: i === 1 ? 'موقع الجامعة' : i === 2 ? 'A site with quite a long name' : `Site ${i + 1}`, icon: '' })));
  await seek(); const rows = () => bar.evaluate(() => new Set([...document.querySelectorAll('.own .app')].map((e) => Math.round(e.getBoundingClientRect().y))).size);
  ok('many take two lines, with the number of all', await rows() === 2 && /All 31$/.test((await bar.innerText('.own')).trim()), [await rows(), await bar.innerText('.own')]); await shot('many');
  await bar.click('.own [data-allsites]'); await wait(200); ok('all are there when asked for, and typing goes on', (await own()).split(',').length === 31 && await bar.evaluate(() => document.activeElement.id === 'goin')); await shot('all');
  ok('nothing reaches out of the screen', await bar.evaluate(() => { const r = document.querySelector('#bar').getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; })); await shut();
  await seek(); ok('next time it is short again', await rows() === 2); await shut();
  await here([]); await seek(); ok('a room without saved sites has none of it', !(await bar.$('.own')) && !!(await bar.$('.deck'))); await shut();

  // more pages than fit, side by side
  await main(({ B }, l) => { for (const x of l) B.open(x, { quiet: true }); }, [...Array(14)].map((_, i) => u('article', `/${i}`))); await main(({ B }) => B.window.win.setSize(700, 600)); await wait(900);
  ok('with more pages than fit the plus stays in sight, and there is room to move the window', await top.evaluate(() => { const r = [...document.querySelectorAll('#strip .plus')].find((e) => e.offsetWidth).getBoundingClientRect(), t = document.querySelector('.tabs').getBoundingClientRect(), o = document.querySelector('.own').getBoundingClientRect(); return t.right <= r.left && o.left - r.right >= 20; })); await shot('narrow', top);
  await main(({ B }) => { B.show(B.room().pages.at(-1).id); }); ok('the page on screen is whole', await until(() => top.evaluate(() => { const a = document.querySelector('.tab.now').getBoundingClientRect(), r = document.querySelector('.tabs').getBoundingClientRect(); return a.left >= r.left - 1 && a.right <= r.right + 1; })));
  await main(({ B }) => { for (const p of B.room().pages.slice(3)) B.close(p.id); B.window.win.setSize(1100, 700); B.show(B.room().pages[0].id); B.put(B.room().pages[1].id, 1); }); await wait(800);
  b = await plus(); ok('two pages side by side have one plus, behind the pages of the left one', b.n === 1 && b.x < await top.evaluate(() => document.querySelectorAll('.name')[1].getBoundingClientRect().left), b); await shot('pair', top);
  const [x0, y0] = await tabAt(app, 0); await top.mouse.move(x0, y0); await top.mouse.down(); await top.mouse.move(x0 + 330, y0, { steps: 6 }); ok('a page that is dragged stays before the plus', await top.evaluate(() => document.querySelector('.tab.held').getBoundingClientRect().right <= document.querySelector('.plus').getBoundingClientRect().left + 1)); await top.mouse.up();
  await press(); await until(open); await wait(200); await bar.keyboard.type('nothing'); await bar.keyboard.press('Escape'); await wait(300); ok('search left alone changes nothing', await main(({ B }) => B.window.shown.length) === 2);
  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
