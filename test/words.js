// The menu on selected text, with a real pointer and real keys: where it stands, its buttons, and the line that puts the text into a folder.
const http = require('http'), { launch, fresh, ok, wait, until, done } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim(), SHOTS = process.env.SHOTS;
const P = (id, css, t) => `<p id=${id} style="position:absolute;margin:0;white-space:nowrap;${css}">${t}</p>`;
const PAGE = `<!doctype html><title>Boats</title><body style="font:18px sans-serif;margin:0;height:3000px;background:#17181a;color:#eee">${P('top', 'left:300px;top:2px', 'Words at the very top of it')}${P('mid', 'left:420px;top:330px', 'A boat on the lake at noon')}${P('ar', 'left:420px;top:400px', 'قارب في البحيرة عند الظهر')}${P('end', 'right:4px;top:330px', 'Words at the edge')}${P('low', 'left:500px;top:640px', 'Words far down here')}<input id=f style="position:absolute;left:420px;top:460px">`;
(async () => {
  const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(PAGE); }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const url = `http://boats.localhost:${server.address().port}/`, { app, bar, errors, main } = await launch(fresh());
  if (process.env.STACK) bar.on('pageerror', (e) => console.log(e.stack));
  await main(({ B }) => { B.S.hinted = true; B.S.used = {}; }); bar.setDefaultTimeout(5000);
  await main(({ B }, y) => { B.open(y); }, url); await until(() => main(({ B }) => !B.live.get(B.page().id).loading)); await wait(700);
  const page = app.windows().filter((w) => w.url() === url).at(-1);
  const box = async (id) => { const b = await page.locator(`#${id}`).boundingBox(), w = await main(({ B, over }) => { const c = B.window.win.getContentBounds(), r = B.window.rects().find((q) => q.id === B.page().id), o = over.getBounds(); return [c.x + r.x, c.y + r.y, o.x, o.y]; }); return { x: w[0] + b.x, y: w[1] + b.y, w: b.width, h: b.height, o: w.slice(2) }; };
  const on = () => bar.evaluate(() => document.querySelector('#ctx').classList.contains('on')), off = () => until(async () => !(await on()), 2500), key = async (...k) => { x('key', ...k); await wait(300); };
  const pick = async (id) => { const b = await box(id), y = b.y + b.h / 2; x('mousemove', b.x + 2, y); await wait(60); x('mousedown', 1); await wait(60); x('mousemove', b.x + b.w / 2, y); await wait(60); x('mousemove', b.x + b.w - 2, y); await wait(60); x('mouseup', 1); return until(on, 2500); };
  const menu = () => bar.evaluate(() => { const r = document.querySelector('#ctx').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }), names = () => bar.$$eval('#ctx button', (l) => l.map((b) => b.ariaLabel || b.innerText.trim())), press = (n) => bar.click(`#ctx [aria-label="${n}"]`);
  const shot = async (n) => { if (SHOTS) { await wait(250); execFileSync('import', ['-window', 'root', `${SHOTS}/${n}.png`]); } }, cards = () => main(({ notes }) => notes.data.cards.filter((c) => !c.gone).map((c) => [c.id, c.k, c.x])), typing = () => main(({ B }) => !!B.live.get(B.page().id)?.wc.isFocused());
  const clear = async () => { const b = await box('low'); x('mousemove', b.x - 120, b.y + 10); await wait(60); x('click', 1); await wait(250); return off(); };

  // where it stands
  const inPlace = await bar.locator('#puck').boundingBox();
  ok('selecting text opens its menu', await pick('mid')); await wait(300); let b = await box('mid'), m = await menu();
  ok('in the middle above the text, and not on it', Math.abs(m.x + m.w / 2 - (b.x - b.o[0] + b.w / 2)) < 6 && m.y + m.h <= b.y - b.o[1] && m.y + m.h > b.y - b.o[1] - 40, [m, b]);
  ok('the bar stays where it is', JSON.stringify(await bar.locator('#puck').boundingBox()) === JSON.stringify(inPlace));
  ok('four buttons, and with no folder yet a new one', (await names()).join() === 'Copy,Search the web,Add to Notes,Translate with Google,New folder', await names());
  ok('the page keeps the keyboard', await typing()); await shot('none');
  await key('Escape'); ok('Escape closes it', await off());
  await pick('mid'); ok('a click on the page closes it', await clear());
  await pick('mid'); x('click', 5); ok('scrolling closes it', await off()); await page.evaluate(() => scrollTo(0, 0)); await wait(300);
  await pick('top'); await wait(300); b = await box('top'); m = await menu(); ok('at the top it stands below the text', m.y >= b.y - b.o[1] + b.h || m.y + m.h <= b.y - b.o[1], [m, b]); await clear();
  await pick('end'); await wait(300); m = await menu(); ok('at the edge it stays whole on the screen', m.x >= 11 && m.x + m.w <= 1440 - 11, m); await shot('edge'); await clear();

  // its buttons
  await pick('mid'); await press('Copy'); const got = [await until(() => app.evaluate(async ({ clipboard }) => await clipboard.readText() === 'A boat on the lake at noon')), await off(), await until(typing)]; ok('Copy copies, and the page has the keyboard', got.every(Boolean), got);
  await clear(); await pick('mid'); await press('Search the web'); ok('Search has the text in its field', await until(() => bar.evaluate(() => document.querySelector('#goin')?.value === 'A boat on the lake at noon'))); await key('Escape'); await wait(300);
  await clear(); await pick('mid'); await key('ctrl+f'); ok('Ctrl and F finds the selected text at once', await until(() => bar.evaluate(() => document.querySelector('#findin')?.value === 'A boat on the lake at noon' && /1 of 1/.test(document.querySelector('#fcount').textContent)))); ok('and the menu has made way', !(await on())); await key('Escape');
  await clear(); await pick('mid'); await press('Add to Notes'); ok('Notes keeps it with its place', await until(async () => (await cards()).some((c) => c[1] === 'words' && /boat on the lake/.test(c[2])))); await wait(300); await clear();

  // folders
  await pick('mid'); await bar.click('#ctx .fd .mi'); await bar.waitForSelector('#fname'); await bar.fill('#fname', 'Boats'); await bar.keyboard.press('Enter');
  ok('a new folder has the text in it', await until(() => main(({ B }) => B.S.folders.length === 1 && B.S.folders[0].name === 'Boats' && B.S.folders[0].n === 1)), await main(({ B }) => B.S.folders)); await wait(400); await clear();
  await main(async (f) => { for (const [name, c, e] of [['Work', 'blue', '💼'], ['Recipes', 'orange', '🍋']]) { await f.folders.make({ name, c, e }); await new Promise((r) => setTimeout(r, 5)); } }); await wait(300);
  await pick('low'); ok('up to three folders are all in the line, and the + makes one', (await names()).slice(4).join() === 'Put in Recipes,Put in Work,Put in Boats,New folder', await names()); await shot('three');
  { const r = await bar.locator('#ctx .in button').first().boundingBox(); x('mousemove', r.x + 20 + b.o[0], r.y + 20 + b.o[1]); await wait(400); ok('a folder says its name under the mouse', await bar.evaluate(() => document.querySelector('#tip').classList.contains('on') && document.querySelector('#tip').textContent === 'Put in Recipes'), await bar.textContent('#tip')); await shot('name'); }
  await press('Put in Recipes'); ok('one click puts the text into the folder', await until(() => main(({ B, folders }) => { const f = B.S.folders.find((o) => o.name === 'Recipes'); return f.n === 1 && folders.cards(f.id)[0].x === 'Words far down here'; }))); ok('and says so, with Undo', await until(() => bar.evaluate(() => /It is in Recipes/.test(document.querySelector('#cards').textContent + document.querySelector('#tip').textContent)))); await shot('done');
  await bar.click('text=Undo'); ok('Undo takes it out again', await until(() => main(({ B }) => B.S.folders.find((o) => o.name === 'Recipes').n === 0))); await clear();
  await main(async (f) => { for (const [name, c, e] of [['Garden', 'green', '🌱'], ['Travel', 'lilac', '✈️']]) { await f.folders.make({ name, c, e }); await new Promise((r) => setTimeout(r, 5)); } }); await wait(300);
  await pick('mid'); ok('of many the three used last', (await names()).slice(4).join() === 'Put in Travel,Put in Garden,Put in Recipes,More folders', await names()); await shot('many');
  await press('More folders'); ok('and the + has all of them, and New folder', await until(async () => /Travel.*Garden.*Recipes.*Work.*Boats.*New folder/s.test(await bar.textContent('#ctx')))); await shot('list'); await bar.click('#ctx .mi >> text=Work'); ok('one from there takes it too', await until(() => main(({ B }) => B.S.folders.find((o) => o.name === 'Work').n === 1))); await wait(300); await clear();

  // over the same text once more
  await pick('mid'); await wait(300); await key('Escape'); await off(); ok('going over text that is still selected opens the menu again', await pick('mid')); await wait(300); await key('Escape'); await off(); await clear();

  // a right-click on it
  await pick('mid'); await wait(300); b = await box('mid'); x('mousemove', b.x + 60, b.y + 10); await wait(60); x('click', 3); await wait(500); m = await menu(); ok('a right-click on the text opens the same menu at the pointer', await on() && (await names())[3] === 'Translate with Google' && Math.abs(m.y - (b.y - b.o[1] + 12)) < 8, [m, b, await names()]);
  await bar.keyboard.press('ArrowRight'); ok('with the arrow keys in it', await bar.evaluate(() => document.activeElement.closest('#ctx') && document.activeElement.ariaLabel === 'Copy')); await key('Escape'); await off(); await clear();

  // Translate
  const went = async () => until(() => main(({ B }) => { const p = B.room().pages.find((o) => /translate/.test(o.url)); return p?.url; }));
  await pick('ar'); await press('Translate with Google'); const to = await went() || ''; ok('Translate opens Google Translate with it, Arabic to English', /^https:\/\/translate\.google\.com\/\?sl=auto&tl=en&op=translate&text=%D9%82/.test(to), to);
  const { translation: t } = require('../src/main/translate'); ok('the language fits the PC', t('a boat', ['en-US', 'SA'])[0].includes('&tl=ar&') && t('a boat', ['ar-SA'])[0].includes('&tl=ar&') && t('a boat', ['de-DE', 'DE'])[0].includes('&tl=de&') && !t('a boat', ['en-US', 'US'])[0].includes('&tl=') && t('قارب', ['ar-SA', 'de-DE'])[0].includes('&tl=de&'));
  ok('a long text is cut, and that is told', t('قارب '.repeat(900), [])[1] === false && t('قارب '.repeat(900), [])[0].length < 7200 && t('a boat', [])[1] === true && t('half \ud83d', [])[1] === true);
  ok('no errors', !errors.length, errors); done();
})().catch((e) => { console.log(e); process.exit(1); });
