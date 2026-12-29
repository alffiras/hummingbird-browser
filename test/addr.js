// The name of a page at the top: its menu copies the link, and a double click lets its address be changed.
const { launch, fresh, ok, wait, until, sites, done, topOf, tabAt } = require('./kit'), { readable, toAddress } = require('../src/main/address');
(async () => {
  for (const [url, as] of [['https://ar.wikipedia.org/wiki/%D8%B7%D8%A7%D8%A6%D8%B1', 'https://ar.wikipedia.org/wiki/طائر'], ['https://a.com/a%20b?c=%2F%26d', 'https://a.com/a%20b?c=%2F%26d'], ['https://a.com/%E2%80%AEx', 'https://a.com/%E2%80%AEx'], ['https://a.com/%', 'https://a.com/%']]) ok(`${url} is read as ${as} and leads to the same place`, readable(url) === as && toAddress(as) === new URL(url).href, [readable(url), toAddress(as)]);
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, { app, bar, main, errors } = await launch(fresh());
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); };
  await open(u('uni')); await open(u('lms')); await wait(400);
  const top = topOf(app), shot = async (n) => { if (process.env.PICS) await top.screenshot({ path: `${process.env.PICS}/addr-${n}.png`, clip: { x: 0, y: 0, width: await top.evaluate(() => innerWidth), height: 46 } }); };
  const box = () => top.evaluate(() => { const b = document.querySelector('.tab input'); return b && { v: b.value, at: document.activeElement === b, all: b.selectionStart === 0 && b.selectionEnd === b.value.length, w: b.offsetWidth, h: document.hasFocus() }; }), gone = () => until(async () => !(await box())), twice = async (n) => { await top.mouse.dblclick(...await tabAt(app, n)); await until(box); await wait(250); }, now = () => main(({ B }) => ({ url: B.page().url, n: B.room().pages.length, on: B.window.shown.length, naming: B.window.naming })), key = () => main(({ B }) => B.live.get(B.page().id).wc.isFocused());
  const lands = (x) => until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x));

  // the menu
  await top.mouse.click(...await tabAt(app, 0), { button: 'right' }); await until(() => bar.$('#ctx.on')); const rows = (await bar.innerText('#ctx')).split('\n').map((x) => x.trim()).filter(Boolean);
  ok('the menu has Copy link, after what opens and before Notes', rows.indexOf('Copy link') === rows.indexOf('Duplicate') + 1 && rows.indexOf('Add to Notes') === rows.indexOf('Copy link') + 1, rows);
  await wait(250); await bar.click('#ctx button:has-text("Copy link")'); ok('it copies the address of that page', await until(async () => await app.evaluate(({ clipboard }) => clipboard.readText()) === u('uni'))); await wait(300);

  // changing it
  await twice(1); let b = await box(); ok('two clicks show the address, all of it chosen and ready to type over', b && b.v === u('lms') && b.at && b.all && b.h, b); ok('nothing else opened', (await now()).n === 2 && !(await bar.evaluate(() => document.querySelector('#look').classList.contains('on')))); await shot('edit');
  await top.keyboard.press('End'); await top.keyboard.type('two'); await top.keyboard.press('Enter'); ok('Enter goes there', await lands(u('lms', '/two')) && await gone()); let n = await now(); ok('in the same page', n.n === 2 && !n.naming, n);
  ok('the page has the keyboard again', await until(key)); await main(({ B }) => B.history(-1)); ok('and Back leads back', await lands(u('lms')));
  await twice(0); ok('on a page that was behind it comes up first', (await now()).url === u('uni') && (await box())?.v === u('uni') && (await box()).at, await box());
  await top.keyboard.type('half'); await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript('document.title = "Renamed"'); }); await wait(500); ok('news from the page does not disturb it', (await box())?.v === 'half' && (await box()).at, await box());
  await top.keyboard.press('Escape'); ok('Escape leaves it as it was', await gone() && (await now()).url === u('uni') && await until(key)); ok('its name is back', /Renamed/.test(await top.textContent('.tab.now')));
  await twice(0); const [x1, y1] = await tabAt(app, 1); await top.mouse.click(x1, y1); ok('a press on another page leaves it and shows that one', await gone() && await until(async () => (await now()).url === u('lms') && !(await now()).naming));
  await twice(1); await main(({ B }) => { const wc = B.live.get(B.page().id).wc; for (const type of ['mouseDown', 'mouseUp']) wc.sendInputEvent({ type, x: 300, y: 500, button: 'left', clickCount: 1 }); }); const left = await gone(); ok('so does a press in the page', left && !(await now()).naming, await box());
  await twice(1); await main(({ B }) => { B.close(B.page().id); }); await wait(400); ok('or closing it', !(await box()) && !(await now()).naming); await open(u('lms'));
  await twice(1); await top.keyboard.press('Enter'); await wait(300); ok('Enter without a change loads nothing', await gone() && (await now()).url === u('lms'));
  await twice(1); await top.keyboard.type('javascript:alert(1)'); await top.keyboard.press('Enter'); ok('what is no address is looked up', await until(async () => /google\.com\/search\?.*javascript/.test((await now()).url), 8000), await now());
  await wait(300); await twice(1); ok('a page that failed can be sent elsewhere', !!(await box()), await now()); await top.keyboard.type(u('article')); await top.keyboard.press('Enter'); ok('and goes there', await lands(u('article')));

  // its own menu
  await app.evaluate(({ clipboard }, x) => clipboard.writeText(x), u('video')); await wait(600); await twice(1); const i = await (await top.$('.tab input')).boundingBox(); await top.mouse.click(i.x + 60, i.y + i.height / 2, { button: 'right' });
  ok('a right-click there has Paste', await until(() => bar.$('#ctx.on')) && /Cut[^]*Copy[^]*Paste[^]*Select all/.test(await bar.innerText('#ctx')) && !!(await box())); await wait(200);
  await bar.click('#ctx button:has-text("Select all")'); await wait(500); ok('Select all keeps the address open', (await box())?.all && (await box()).at, await box());
  await top.mouse.click(i.x + 60, i.y + i.height / 2, { button: 'right' }); await until(() => bar.$('#ctx.on')); await wait(300); await top.evaluate(() => document.querySelector('.tab input').select()); await bar.click('#ctx button:has-text("Paste")'); ok('and Paste puts the link in', await until(async () => (await box())?.v === u('video')), [await box(), u('video')]);
  await wait(300); await top.keyboard.press('Enter'); ok('which then opens', await lands(u('video')));

  // little room, side by side
  await main(({ B }, l) => { for (const x of l) B.open(x, { quiet: true }); }, [...Array(12)].map((_, k) => u('article', `/${k}`))); await main(({ B }) => B.window.win.setSize(700, 600)); await wait(900);
  await twice(1); b = await box(); ok('among many pages there is still room to read it', b.w >= 230, b); await shot('many'); await top.keyboard.press('Escape'); await gone(); await wait(300);
  await main(({ B }) => { for (const p of B.room().pages.slice(2)) B.close(p.id); B.window.win.setSize(1100, 700); B.show(B.room().pages[0].id); B.put(B.room().pages[1].id, 1); }); await wait(800);
  await twice(0); await shot('pair'); await top.keyboard.type(u('lms', '/pair')); await top.keyboard.press('Enter'); ok('side by side it changes only that page', await until(() => main(({ B }, x) => B.room().pages[0].url === x, u('lms', '/pair'))) && (await now()).on === 2 && await main(({ B }) => B.room().pages.length) === 2);
  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
