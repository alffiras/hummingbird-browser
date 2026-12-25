// How the bar behaves: the circle's place, search, right-click, redrawing and staying on top.
const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`;
  const { app, bar, errors, main } = await launch(fresh());
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); const p = await until(() => app.windows().filter((w) => w.url() === x).at(-1)); await wait(150); return p; };
  const box = (s) => bar.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom }; }, s);
  const uni = await open(u('uni')); await open(u('lms')); await uni.waitForLoadState();
  await until(() => bar.evaluate(() => document.querySelectorAll('.pgb img').length === 2)); await wait(500);

  // 4: no scroll bar, still scrolls
  await main(({ B }) => B.show(B.room().pages[0].id)); await wait(200);
  ok('no scroll bar takes any room', await uni.evaluate(() => innerWidth === document.documentElement.clientWidth && document.documentElement.scrollHeight > innerHeight));
  await main(({ B }) => B.live.get(B.page().id).wc.sendInputEvent({ type: 'mouseWheel', x: 300, y: 300, deltaX: 0, deltaY: -400, canScroll: true }));
  ok('the wheel still scrolls', await until(() => uni.evaluate(() => scrollY > 100)));

  // 5: a click only touches what changes
  await bar.evaluate(() => { window.gone = 0; window.kept = [...document.querySelectorAll('#track .t,#track .pgb,#track img')]; new MutationObserver((l) => l.forEach((m) => { window.gone += [...m.removedNodes].filter((n) => n.nodeType === 1).length; })).observe(document.querySelector('#track'), { childList: true, subtree: true }); });
  const still = () => bar.evaluate(() => window.gone === 0 && window.kept.every((n) => n.isConnected));
  await bar.click('[data-pop=room]'); await wait(300); ok('opening rooms redraws nothing', await still(), await bar.evaluate(() => window.gone));
  await bar.click('[data-pop=room]'); await bar.click('.pgb >> nth=1'); await wait(400); ok('switching page redraws nothing', await still()); await bar.click('.pgb >> nth=0'); await wait(300);
  await bar.click('#track [data-t=note]'); await wait(300); await bar.keyboard.press('Escape'); await wait(300); ok('nor does a tool', await still(), await bar.evaluate(() => window.gone));
  ok('nothing in the bar is animating', await bar.evaluate(() => document.querySelector('#track').getAnimations({ subtree: true }).length === 0));

  // 2: the circle stays where it is, everywhere
  const at = async (e, p) => { await main(({ does }, [a, b]) => does.dock(a, b), [e, p]); await wait(500); };
  const size = await bar.evaluate(() => [innerWidth, innerHeight]);
  for (const [e, p, way] of [['top', 0.1, 'right'], ['top', 0.5, 'right'], ['bottom', 0.3, 'right'], ['bottom', 0.97, 'left'], ['left', 0.2, 'down'], ['left', 0.8, 'up'], ['right', 0.1, 'down'], ['right', 0.56, 'up'], ['left', 0.02, 'down'], ['right', 1, 'up'], ['top', 0, 'right']]) {
    await at(e, p);
    await bar.click('#puck'); await wait(450); const a = await box('#puck'); let far = 0;
    await bar.click('#puck'); for (let i = 0; i < 14; i++) { const c = await box('#puck'); far = Math.max(far, Math.hypot(c.x - a.x, c.y - a.y)); await wait(25); }
    const b0 = await box('#puck'), b = await box('#bar'), g = way === 'right' ? b.r - a.x > 200 && a.x - b.l < 32 : way === 'left' ? a.x - b.l > 200 && b.r - a.x < 32 : way === 'down' ? b.b - a.y > 150 && a.y - b.t < 32 : a.y - b.t > 150 && b.b - a.y < 32;
    ok(`${e} ${p}: opens ${way}, circle still`, g && far < 1 && b.l >= 0 && b.t >= 0 && b.r <= size[0] && b.b <= size[1], { a, b, far });
    const f = await box('#flip'); ok('   the round arrow is by the circle', Math.hypot(f.x - b0.x, f.y - b0.y) < 48 && f.l >= 0 && f.r <= size[0], [f, b0]);
    await bar.screenshot({ path: `/tmp/g-${e}-${p}.png`, omitBackground: true });
    await bar.click('#flip'); await wait(450); const c = await box('#puck'), d = await box('#bar'); ok('   and with names', Math.hypot(c.x - a.x, c.y - a.y) < 1 && d.l >= 0 && d.t >= 0 && d.r <= size[0] && d.b <= size[1], { a, c, d }); await bar.screenshot({ path: `/tmp/n-${e}-${p}.png`, omitBackground: true }); await bar.click('#flip'); await wait(400);
  }
  // pinning by drag when the bar grows the other way
  await at('right', 0.9); await main(({ B }, x) => B.keep('pins', { url: x }), u('video')); await wait(400);
  const from = await box('.pgb'), first = await box('#track .pz .t'); await bar.mouse.move(from.x, from.y); await bar.mouse.down(); await bar.mouse.move(from.x - 40, from.y, { steps: 3 }); await bar.mouse.move(first.x, first.b - 4, { steps: 5 }); await bar.mouse.up(); await wait(300);
  ok('dropped nearest the circle, it becomes the first pin', await main(({ B }) => /uni\./.test(B.S.pins[0].url)), await main(({ B }) => B.S.pins.map((x) => x.url)));
  // many pages: everything still fits
  await main(({ B }, l) => { for (const x of l) B.open(x, { quiet: true }); }, [...Array(16)].map((_, i) => u('uni', `/p${i}`))); await wait(1200);
  for (const [e, p] of [['right', 0.56], ['left', 0.5], ['top', 0.6]]) { await at(e, p); const b = await box('#bar'); ok(`18 pages fit at ${e} ${p}`, b.l >= 0 && b.t >= 0 && b.r <= size[0] && b.b <= size[1], b); await bar.screenshot({ path: `/tmp/m-${e}.png`, omitBackground: true }); }
  await main(({ B }) => B.closeOthers(B.room().pages[0].id)); await wait(300); await at('left', 0.25);

  // 8: no hint on the circle
  await bar.click('#puck'); await wait(300); await bar.mouse.move(600, 600); const m = await box('#puck'); await bar.mouse.move(m.x, m.y, { steps: 3 }); await wait(400);
  ok('no hint over the circle', !(await bar.evaluate(() => document.querySelector('#tip').classList.contains('on')))); await bar.click('#puck'); await wait(300);

  // 6: right-click again closes
  const menu = () => bar.evaluate(() => document.querySelector('#ctx').classList.contains('on'));
  await bar.click('#track .pz .t', { button: 'right' }); ok('right-click opens', await menu()); await bar.click('#track .pz .t', { button: 'right' }); await wait(100); ok('again closes', !(await menu())); await bar.click('#track .pz .t', { button: 'right' }); ok('and a third time opens', await menu());
  const c = await box('#ctx'); await bar.mouse.click(c.x, c.y, { button: 'right' }); await wait(100); ok('right-click on the menu closes it too', !(await menu()));
  await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); ok('opens over a page', await until(menu)); await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); await wait(300); ok('again closes over a page', !(await menu())); await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); ok('then opens again', await until(menu)); await uni.click('#p'); await wait(200); ok('left click closes', !(await menu())); await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); ok('and the next right-click opens', await until(menu)); await bar.keyboard.press('Escape'); await wait(400);

  // 3: suggestions
  const rows = () => bar.evaluate(() => [...document.querySelectorAll('#golist .li')].map((x) => `${x.querySelector('b').textContent}|${x.querySelector('small').textContent}|${x.querySelector('i img') ? 'icon' : ''}`));
  await bar.keyboard.press('Control+r'); await bar.waitForSelector('#goin'); await bar.keyboard.type('Book');
  ok('Book offers Booking.com with its icon', await until(async () => (await rows()).includes('Booking.com|booking.com|icon')), await rows());
  await until(async () => (await rows()).some((x) => /Book club/.test(x))); const l = await rows(); console.log('     ', l.join('\n      ')); await wait(300); await bar.screenshot({ path: '/tmp/s-book.png' });
  ok('and likely searches', l.includes('Book club|Search Google|') && l.some((x) => /^BookBub\|bookbub\.com/.test(x))); ok('sums and the like are left out', !l.some((x) => /2\+2/.test(x)));
  ok('Enter still searches for the word', /Search the web for “Book”/.test(await bar.textContent('#golist .sel')));
  await bar.keyboard.press('ArrowDown'); ok('one key down is Booking.com', /Booking\.com/.test(await bar.textContent('#golist .sel')));
  await bar.keyboard.type('ing'); await wait(500); ok('its whole name puts it first', /Booking\.com/.test(await bar.textContent('#golist .sel')), await rows());
  const n = sites.asked.length; for (const t of ['me@uni.edu', 'https://uni.edu/a?token=1', 'uni.edu/private', '192.168.1.1', 'x'.repeat(90)]) { await bar.fill('#goin', t); await wait(180); }
  ok('addresses, mail and long text are not sent', sites.asked.length === n, sites.asked.slice(n)); ok('nor any cookie', sites.asked.every(([, k]) => !k));
  await main(({ B }) => B.past.visit('https://www.booking.com/?chal_t=17&force_referer=', 'Booking.com | Official site')); await bar.fill('#goin', 'Book'); await wait(500);
  const twice = (await rows()).filter((x) => /booking/i.test(x)); ok('a site visited before is listed once, with its plain address', twice.length === 1 && /^Booking\.com\|booking\.com\|/.test(twice[0]), twice);
  await bar.keyboard.press('Escape');

  // 1: on top, at the highest place
  ok('always on top', await main(({ over }) => over.isAlwaysOnTop()));
  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
