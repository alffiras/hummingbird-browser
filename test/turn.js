// Ctrl+S with real keys: search with the open pages under it, and going through them while Ctrl stays down.
const { launch, fresh, ok, wait, until, sites, done } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String));
(async () => {
  const port = await sites.start(), u = (n) => `http://${n}.localhost:${port}/`, L = await launch(fresh()), { app, bar, main } = L;
  x('mousemove', 1438, 858);
  for (const n of ['uni', 'lms', 'uni']) { await main(({ B }, y) => { B.open(y); }, u(n)); await until(() => main(({ B }) => !B.live.get(B.page().id).loading && B.page().title)); await wait(300); }
  const ids = await main(({ B }) => B.room().pages.map((p) => p.id)), [a, b, c] = ids; // c is on screen, b was before it, a before that
  const cards = () => bar.$$eval('.deck .cd', (l) => l.map((e) => +e.dataset.show)), sel = () => bar.$$eval('.deck .cd.sel', (l) => l.map((e) => +e.dataset.show).join()), on = () => main(({ B }) => B.page().id), open = () => bar.$('#goin').then(Boolean), dialled = () => main((h) => h.settings.dialled);
  const pressed = async (id) => until(async () => await sel() === String(id));

  x('keydown', 'ctrl'); x('key', 's'); await until(open);
  ok('the first press opens search with a card for each page, the last used in front', (await cards()).join() === [c, b, a].join(), await cards());
  ok('with nothing chosen yet, and the keyboard in the search box', await sel() === '' && await bar.evaluate(() => document.activeElement.id === 'goin'));
  const look = (q, k) => bar.$eval(q, (e, n) => getComputedStyle(e)[n], k), solid = async (q) => !/rgba|\/ 0?\.\d/.test(await look(q, 'backgroundColor'));
  ok('the search box is one clean piece without a ring around it', await look('#goin', 'outlineStyle') === 'none' && await look('#goin', 'boxShadow') === 'none' && await solid('#goin') && await solid('.cd'), [await look('#goin', 'backgroundColor'), await look('.cd', 'backgroundColor')]);
  ok('its corners run along with those of the glass and the cards', await bar.evaluate(() => { const r = (q) => parseFloat(getComputedStyle(document.querySelector(q)).borderTopLeftRadius); return r('#goin') === r('#bar') - parseFloat(getComputedStyle(document.querySelector('#inn')).paddingLeft) && r('#goin') === r('.cd'); }));
  ok('every card has its picture', await until(() => bar.$$eval('.deck .th>img', (l) => l.length === 3)));
  ok('the keys are the bar’s own while search is open', await until(async () => await dialled() === '') && await main((h) => h.settings.held()) === '');
  x('key', 's'); ok('S again chooses the page before this one', await pressed(b), await sel());
  x('key', 's'); ok('and once more the one before that', await pressed(a), await sel());
  x('keydown', 'shift'); x('key', 's'); x('keyup', 'shift'); ok('Shift goes back', await pressed(b), await sel());
  ok('nothing opens as long as Ctrl is held', await on() === c && await open());
  x('keyup', 'ctrl'); ok('letting go of Ctrl opens it', await until(async () => await on() === b && !(await open())) && await until(() => main(({ B }) => B.window.win.isFocused())));
  ok('and the keys work in every app again', await until(async () => await dialled() === 'Ctrl+S'), await dialled());
  x('keydown', 'ctrl'); x('key', 's'); x('key', 's'); x('keyup', 'ctrl');
  ok('pressed twice at once it goes to the last page', await until(async () => await on() === c && !(await open())), await on());

  x('key', 'ctrl+s'); await until(open); await wait(400); ok('let go after one press, search stays', await open() && await on() === c);
  x('key', 'Right'); await pressed(b); x('key', 'Right'); await pressed(a); x('key', 'ctrl'); await wait(200); ok('arrows choose too, and Ctrl by itself opens nothing then', await open() && await sel() === String(a), await sel());
  x('key', 'Return'); ok('Enter opens the chosen one', await until(async () => await on() === a && !(await open())));
  x('keydown', 'ctrl'); x('keydown', 's'); await wait(1300); ok('S kept down does not run through them', await open() && await sel() === '', await sel()); x('keyup', 's'); x('keyup', 'ctrl'); await wait(200);
  x('type', 'lms'); ok('typing brings the usual list', await until(async () => !(await bar.$('.deck')) && !!(await bar.$('#golist .li'))));
  x('keydown', 'ctrl'); x('key', 's'); ok('S with Ctrl brings the cards back', await until(async () => await sel() !== '' && await bar.evaluate(() => document.querySelector('#goin').value === ''))); x('key', 'Escape'); await until(async () => !(await open())); x('keyup', 'ctrl'); await wait(300);
  ok('Escape leaves everything as it was', !(await open()) && await on() === a);
  await app.evaluate(({ BrowserWindow }) => { const w = global.other = new BrowserWindow({ width: 300, height: 200 }); w.focus(); }); await until(() => app.evaluate(() => global.other.isFocused())); await wait(300); const away = await main(({ over, B }) => !over.isFocused() && !B.window.win.isFocused()); // stands for another app
  x('keydown', 'ctrl'); x('key', 's'); await until(open); x('key', 's'); ok('from another app the page left last comes first', away && await pressed(a), [away, await sel()]); x('key', 'Escape'); x('keyup', 'ctrl'); await wait(300); await app.evaluate(() => global.other.destroy()); await wait(300);
  await main((h) => h.settings.set('keys', { seek: 'Alt W' })); await wait(200); x('keydown', 'alt'); x('key', 'w'); await until(open); x('key', 'w'); const other = await until(sel); x('keyup', 'alt'); ok('other keys do the same', !!other && await until(async () => String(await on()) === other && !(await open())), other); await main((h) => h.settings.set('keys', {}));
  // the pointer lying where a card comes up, and more pages than fit
  await main(({ B }, y) => { for (let i = 0; i < 24; i++) B.open(`${y}?${i}`); }, u('lms')); await wait(1200); x('mousemove', 720, 330); x('key', 'ctrl+s'); await until(open); await wait(400);
  const ring = () => bar.$$eval('.cd:hover', (l) => l.map((e) => getComputedStyle(e).boxShadow).join()); x('mousemove', 721, 330); await wait(150);
  ok('a card that came up under the pointer is not marked', await ring() === 'none', await ring()); x('mousemove', 735, 335); await wait(150); ok('until the pointer moves', /inset/.test(await ring()), await ring());
  for (let i = 0; i < 4; i++) x('key', 'Down'); await wait(300); x('key', 'Down'); x('key', 'Down'); await wait(300);
  ok('the search box stays while the cards go by', await bar.evaluate(() => { const a = document.querySelector('#goin').getBoundingClientRect(), c = document.querySelector('.cd.sel').getBoundingClientRect(), l = document.querySelector('#golist'); return l.scrollTop > 0 && a.top > 0 && c.top >= a.bottom && c.bottom <= innerHeight; })); x('key', 'Escape'); await until(async () => !(await open())); await wait(300); x('mousemove', 1438, 858);
  await main(({ B }) => { for (const p of [...B.room().pages]) B.close(p.id); }); await wait(500); x('key', 'ctrl+s'); await until(open); ok('without pages there is only search', await open() && !(await bar.$('.deck')) && !!(await bar.$('#golist'))); x('key', 'ctrl+s'); ok('and the same keys close it', await until(async () => !(await open())));
  ok('no errors', !L.errors.length, L.errors);
  await app.close(); await sites.stop?.(); done();
})().catch((e) => { console.log('STOPPED', e.stack.slice(0, 700)); process.exit(2); });
