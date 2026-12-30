// The right button held down on a page: four round buttons around the pointer. Move towards one, let go. A short press still opens the menu, and a site that uses the button keeps it.
const http = require('http'), { launch, fresh, ok, wait, until, done } = require('./kit'), { Flick } = require('../src/main/flick');
const PIC = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
const srv = http.createServer((q, r) => { if (q.url === '/pic.png') { r.setHeader('content-type', 'image/png'); return r.end(PIC); } if (q.url === '/in') { r.setHeader('content-type', 'text/html'); return r.end('<body style="margin:0;height:200px;background:#def">inside</body>'); } r.setHeader('content-type', 'text/html'); r.end(`<!doctype html><title>Paper</title><body style="margin:0;font:18px sans-serif"><div id=free style="height:300px">free</div>
  <div style="display:flex;gap:20px;height:140px"><a id=a href="/other">Other page</a><img id=i src="/pic.png" width=120 height=120><input id=f value="words"><canvas id=c width=260 height=200 style="flex:none;width:260px;height:200px;background:#9cf"></canvas><div id=mine style="width:160px;height:120px;background:#fc9">own menu</div><div id=grab style="width:120px;height:120px;background:#9fc">grabs</div></div><iframe id=fr src="/in" style="width:300px;height:200px;border:0"></iframe>
  <script>window.n=0;mine.oncontextmenu=(e)=>{e.preventDefault();n++};grab.onpointerdown=(e)=>grab.setPointerCapture(e.pointerId)</script>`); });
(async () => {
  // what Windows does: it asks for the menu once the button is up
  { let log = []; const mk = (early) => { log = []; return new Flick({ early, tell: (...a) => log.push(a.join()), look: async () => 'x', menu: () => log.push('menu') }); };
    let f = mk(false); f.press(1, true); f.hear(1, 'on', {}); await wait(5); f.hear(1, 'way', 0); f.press(1, false); const t1 = f.takes(1, {}); f.hear(1, 'end'); await wait(5); ok('Windows: a way was gone, no menu comes', t1 && log.join('|') === 'on,x|way,0|end,true', log);
    f = mk(false); f.press(1, true); f.hear(1, 'on', {}); await wait(5); f.hear(1, 'way', 2); f.press(1, false); f.hear(1, 'end'); await wait(5); ok('also when it is asked for a little later', f.takes(1, {}) && !log.includes('menu'), log);
    f = mk(false); f.press(1, true); f.hear(1, 'on', {}); await wait(5); f.press(1, false); const t2 = f.takes(1, {}); f.hear(1, 'end'); await wait(5); ok('Windows: let go in the middle, the menu comes once', t2 && log.join('|') === 'on,x|end,false|menu', log);
    f = mk(false); f.press(1, true); f.hear(1, 'on', {}); await wait(5); f.press(1, false); f.hear(1, 'end'); await wait(5); ok('or is let through', !f.takes(1, {}) && !log.includes('menu'), log);
    f = mk(false); f.press(1, true); f.press(1, false); ok('Windows: a short press is not touched', !f.takes(1, {}) && !log.length); f.press(1, true); f.hear(1, 'on', {}); f.hear(1, 'way', 1); f.hear(1, 'end'); await wait(5); ok('a fast flick works before anything is drawn', log.join('|') === 'on,x|way,1|end,true', log);
    f.press(1, true); f.hear(1, 'on', {}); await wait(5); f.stop(); ok('Esc: neither a button nor the menu', f.takes(1, {}) && log.at(-1) === 'end,false'); f.press(1, true); f.press(1, false); ok('and the next press is a new one', !f.takes(1, {})); }

  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const url = `http://localhost:${srv.address().port}/`;
  for (const late of [false, true]) { // the menu is asked for when the button goes down, and as on Windows, when it comes up
  process.env.HUMMINGBIRD_FLAGS = late ? '--blink-settings=showContextMenuOnMouseUp=true' : ''; if (late) console.log('-- the way Windows does it');
  const { app, bar, main, errors } = await launch(fresh());
  await main(({ B }, x) => { B.open(x); }, url); await until(() => main(({ B }, x) => B.page()?.url === x && !B.live.get(B.page().id).loading, url)); await wait(500);
  const page = app.windows().find((w) => w.url() === url), clip = () => app.evaluate(({ clipboard }) => clipboard.readText());
  const ring = () => bar.evaluate(() => { const g = document.querySelector('#ring'); return g.matches('.on.flick') ? { n: [...g.querySelectorAll('.fk')].map((e) => e.querySelector('i').dataset.act).join(), hit: g.querySelector('.hit i')?.dataset.act, at: [...g.querySelectorAll('.fk')].map((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]) } : null; });
  const menu = () => bar.evaluate(() => document.querySelector('#ctx').className.includes('on')), shut = async () => { await bar.keyboard.press('Escape'); await until(async () => !(await menu())); };
  const spot = async (s) => { const b = await page.locator(s).boundingBox(); return [b.x + Math.min(60, b.width / 2), b.y + Math.min(60, b.height / 2)]; };
  const hold = async (s, at) => { const p = at || await spot(s); await page.mouse.move(...p); await page.mouse.down({ button: 'right' }); return p; }, up = () => page.mouse.up({ button: 'right' }), away = ([x, y], dx, dy, steps = 4) => page.mouse.move(x + dx, y + dy, { steps });
  await app.evaluate(({ clipboard }) => clipboard.writeText('-'));

  await page.mouse.click(500, 150, { button: 'right' }); ok('a short press opens the menu', await until(menu) && !(await ring())); await shut();
  let p = await hold('', [500, 150]); await wait(120); ok('not at once', !(await ring()) && !(await menu())); ok('held, four buttons open', await until(ring, 1500)); let r = await ring(); ok('those of the menu, clockwise', r.n === 'Copy link,Notes,Pin,Phone' && !(await menu()), r);
  const o = await main(({ B, over }) => { const w = B.window.win.getContentBounds(), v = B.live.get(B.page().id).view.getBounds(), b = over.getBounds(); return [w.x + v.x - b.x, w.y + v.y - b.y]; });
  ok('around the pointer', Math.abs((r.at[1][0] + r.at[3][0]) / 2 - o[0] - 500) < 2 && Math.abs((r.at[0][1] + r.at[2][1]) / 2 - o[1] - 150) < 2, [r.at, o]); if (process.env.PICS) { await wait(300); await bar.screenshot({ path: `${process.env.PICS}/flick-page.png`, omitBackground: true }); }
  await away(p, 0, -40); ok('a little up is Copy link', await until(async () => (await ring())?.hit === 'Copy link'), await ring()); await away(p, 45, 5); ok('to the right is Notes', await until(async () => (await ring())?.hit === 'Notes')); await away(p, 5, 45); ok('down is Pin', await until(async () => (await ring())?.hit === 'Pin')); await away(p, -45, 0); ok('left is Phone', await until(async () => (await ring())?.hit === 'Phone'));
  await away(p, 3, -200); await until(async () => (await ring())?.hit === 'Copy link'); if (process.env.PICS) { await wait(250); await bar.screenshot({ path: `${process.env.PICS}/flick-up.png`, omitBackground: true }); } await up(); ok('let go, the link is copied', await until(async () => await clip() === url), await clip()); ok('they are gone and no menu comes', await until(async () => !(await ring())) && (await wait(300), !(await menu())));
  p = await hold('', [500, 150]); await until(ring); await up(); ok('let go in the middle, the menu opens', await until(menu) && !(await ring())); await shut();
  p = await hold('', [500, 150]); await until(ring); await page.keyboard.press('Escape'); ok('Esc puts them away', await until(async () => !(await ring()))); await up(); await wait(300); ok('and nothing opens', !(await menu()));
  p = await hold('', [500, 150]); await until(ring); await away(p, 0, 60); await until(async () => (await ring())?.hit); await away(p, 2, 2); ok('back in the middle nothing is chosen', await until(async () => (await ring()) && !(await ring()).hit)); await away(p, 0, 60); await until(async () => (await ring())?.hit === 'Pin'); await up(); ok('down pins it', await until(() => main(({ B }, x) => B.S.pins.some((q) => q.url === x), url)));
  p = await hold('', [500, 150]); await until(ring); ok('then it says Unpin', (await ring()).n.includes('Unpin')); await page.mouse.down(); ok('another button as well calls it off', await until(async () => !(await ring()))); await page.mouse.up(); await up(); await wait(250); ok('without a menu', !(await menu()));

  // what lies there
  await app.evaluate(({ clipboard }) => clipboard.writeText('-')); p = await hold('#a'); await away(p, 0, -60, 2); await up(); ok('a fast flick on a link copies that link', await until(async () => await clip() === `${url}other`), await clip()); await until(async () => !(await ring()));
  p = await hold('#i'); await until(ring); r = await ring(); ok('a picture has its own four, Copy up, Notes right, Download down', r?.n === 'Copy,Notes,Download,Clips', r); await away(p, 60, 0); await until(async () => (await ring())?.hit === 'Notes'); await up(); ok('Notes keeps the picture', await until(() => main(({ notes }) => notes.data.cards.some((c) => c.k === 'picture')), 8000));
  p = await hold('', [1, 1]); await until(ring); r = await ring(); ok('in a corner they all stay on the screen', r && r.at.every(([x, y]) => x > 20 && y > 20)); await up(); await until(menu); await shut();
  await hold('#fr'); ok('also in a frame', !!(await until(ring, 1500))); await up(); await until(menu); await shut();

  // a site with its own use for it
  for (const [s, t] of [['#c', 'on a drawing, as maps and games have, none open'], ['#grab', 'nor where it takes the pointer'], ['#f', 'nor in a box to type in']]) { await hold(s); await wait(600); ok(t, !(await ring()), await ring()); await up(); await wait(250); if (await menu()) await shut(); }
  await app.evaluate(({ clipboard }) => clipboard.writeText('-')); p = await hold('#mine'); await wait(500); await away(p, 0, -60); await up(); await wait(300); ok('a site with its own menu keeps the button', await page.evaluate(() => window.n) === 1 && await clip() === '-' && !(await ring()) && !(await menu()), [await clip(), await ring()]);
  await hold('#mine'); await wait(500); ok('and is known from then on', !(await ring())); await up(); await wait(200); ok('its own menu comes again', await page.evaluate(() => window.n) === 2);
  // on a page that is open as a phone
  await main(({ B }, x) => { B.phones.site(x); }, `${url}phone`); const small = await until(() => app.windows().find((w) => w.url() === `${url}phone`), 6000); await small.waitForLoadState(); await wait(700);
  await small.mouse.move(120, 150); await small.mouse.down({ button: 'right' }); await until(ring, 1500); r = await ring(); ok('on a phone the last one is Full page', r?.n === 'Copy link,Notes,Pin,Full page', r); await small.mouse.move(120, 90, { steps: 3 }); await small.mouse.up({ button: 'right' }); ok('and it copies the link of the phone', await until(async () => await clip() === `${url}phone`), await clip());
  ok('no errors', !errors.length, errors); await app.close(); }
  srv.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
