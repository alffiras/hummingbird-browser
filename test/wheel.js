// The real mouse wheel on the shrunk circle: up brings the last page and then the next ones, down goes back and minimises everything.
const { launch, fresh, ok, wait, until, sites, done } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String));
(async () => {
  const port = await sites.start(), u = (n) => `http://${n}.localhost:${port}/`, L = await launch(fresh()), { app, bar, main, errors } = L;
  await main(({ B }) => { B.S.hinted = true; });
  for (const n of ['uni', 'lms', 'article', 'video']) { await main(({ B }, y) => { B.open(y); }, u(n)); await until(() => main(({ B }) => !B.live.get(B.page().id).loading && B.page().title)); await wait(300); }
  const ids = await main(({ B }) => B.room().pages.map((p) => p.id)), [a, b, c, d] = ids;
  const on = () => main(({ B }) => (B.window.visible ? B.page().id : 0)), show = async (id) => { await main(({ B }, i) => B.show(i), id); await until(async () => await on() === id); await wait(250); };
  const see = () => bar.evaluate(() => { const l = document.querySelector('#look'), D = [...document.querySelectorAll('#dots i:not(.out)')], box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom]; }, f = document.querySelector('#puck i'); return { card: l.classList.contains('on') ? l.querySelector('b').textContent : '', site: l.querySelector('small span')?.textContent, pic: !!l.querySelector('.th img'), dots: D.length, at: D.findIndex((e) => e.classList.contains('at')), bird: f.classList.contains('mark'), face: f.innerHTML, box: box(l), c: box(document.querySelector('#puck')) }; });
  const mini = () => bar.evaluate(() => document.querySelector('#bar').classList.contains('mini'));
  if (!(await mini())) await bar.click('#puck'); await until(mini); await wait(600);
  const circle = async () => { const r = (await see()).c, o = await main(({ over }) => over.getBounds()); return [(r[0] + r[2]) / 2 + o.x, (r[1] + r[3]) / 2 + o.y].map(Math.round); };
  const go = async () => { x('mousemove', ...await circle()); await wait(200); }, off = async () => { x('mousemove', 900, 840); await wait(300); };
  const up = (n = 1) => { for (let i = 0; i < n; i++) x('click', 4); }, down = (n = 1) => { for (let i = 0; i < n; i++) x('click', 5); };
  const shot = async (n) => { if (process.env.PICS) { await wait(120); execFileSync('import', ['-window', 'root', `${process.env.PICS}/wheel-${n}.png`]); } };
  const names = await main(({ B }) => Object.fromEntries(B.room().pages.map((p) => [p.id, p.title])));
  const card = (id) => until(async () => { const s = await see(); return s.card && names[id].startsWith(s.card.slice(0, 6)) && s; }, 1500), open = (id) => until(async () => await on() === id, 3000);

  /* minimised, on the second page */
  await show(b); await main(({ B }) => B.window.win.minimize()); await until(async () => await on() === 0); await wait(400); await go();
  let s = await see(); ok('minimised, the circle has the bird and a dot for each page', s.bird && s.dots === 4 && s.at < 0, s); await shot('0');
  up(); s = await card(b); ok('up shows the page from before, beside the circle', !!s && s.site.includes('lms') && s.box[0] > s.c[2] + 12, s || await see());
  ok('with its picture', await until(async () => (await see()).pic)); ok('the circle has its icon at once, before the page is there', !!s && !s.bird && await on() === 0); ok('and its dot is the lowest one', s.at === 3, s.at); const f1 = s.face; await shot('1');
  up(); s = await card(c); ok('further up is the next page, and nothing opened yet', !!s && await on() === 0); ok('the icon changes with it, and the dot climbs', s.face !== f1 && s.at === 2, s.at); await shot('2');
  ok('when the wheel rests that page opens', await open(c)); ok('and the card goes', await until(async () => !(await see()).card)); s = await see(); ok('the bar stays a circle with the dot of that page', await mini() && s.at === 2 && !s.bird, s); await shot('3');
  ok('the page has the keyboard', await until(() => main(({ B }) => B.live.get(B.page().id).wc.isFocused())));

  /* back the same way */
  down(); ok('down goes back to the page before', !!(await card(b)) && await open(b)); await wait(300);
  down(); s = await until(async () => { const v = await see(); return v.bird && v; }); ok('before the first page the bird is back and no card shows', !!s && !s.card && s.at < 0, s); ok('and everything is minimised', await until(async () => await on() === 0)); await wait(400); await shot('4');
  down(3); await wait(700); ok('further down nothing happens', await on() === 0 && await mini());
  up(); ok('up again brings the page that was there last', await open(b)); await wait(300);

  /* a quick turn, and the ends */
  await main(({ B }) => { global.shown_ = []; const f = B.show; B.show = function (i) { global.shown_.push(i); return f.call(this, i); }; });
  up(9); ok('a quick turn ends at the last one', await open(a)); await wait(500); ok('and opens only that', (await app.evaluate(() => global.shown_)).join() === String(a), await app.evaluate(() => global.shown_));
  down(9); ok('all the way down minimises, whatever was on the way', await until(async () => await on() === 0) && (await app.evaluate(() => global.shown_)).length === 1); await wait(400);
  up(); ok('then the page seen last comes first', await open(a)); await wait(300);

  /* another page was opened in between: the way begins there */
  await show(d); await go(); down(); ok('a page opened otherwise is a new beginning', await until(async () => await on() === 0)); await wait(400); up(); ok('and it comes back', await open(d)); await wait(300);
  await off(); s = await see(); ok('away from the circle all dots are alike again', s.at < 0 && s.dots === 4, s);

  /* the page lies behind another program */
  await go(); await app.evaluate(({ BrowserWindow }) => { const w = global.other = new BrowserWindow({ width: 300, height: 200 }); w.focus(); }); await until(() => app.evaluate(() => global.other.isFocused())); await wait(300);
  up(); ok('from another program the open page itself comes first', !!(await card(d))); ok('to the front', await until(() => main(({ B }) => B.window.win.isFocused())) && await on() === d); await app.evaluate(() => global.other.destroy()); await wait(400);

  /* a click in the middle of it */
  up(); await card(a); x('click', 1); await until(async () => !(await mini())); await wait(700); ok('a click on the circle opens the bar, and no page', !(await mini()) && await on() === d && !(await see()).card);
  up(2); await wait(700); ok('the wheel on the open bar turns no pages', await on() === d); await bar.click('#puck'); await until(mini); await wait(500);

  /* a page that closes meanwhile */
  await go(); up(); await card(a); await main(({ B }, i) => B.close(i), a); await wait(800); ok('a page closed under the wheel opens nothing', await on() === d && !(await see()).card && (await see()).dots === 3, await see());

  /* several windows, and another room */
  await main(({ B }, i) => B.apart(i), c); await until(async () => await on() === c); await wait(700); await go();
  down(); ok('with two windows both are minimised', await until(() => main(({ B }) => [...B.windows.values()].every((W) => !W.visible)))); await wait(500); ok('and the one in front stays the one in front', await main(({ B }) => B.page().id) === c);
  up(); ok('up brings both back, the last one in front', await until(() => main(({ B }) => B.windows.size > 1 && [...B.windows.values()].filter((W) => W.win).every((W) => W.visible))) && await open(c)); await wait(600); ok('where it stays', await on() === c);
  await main(({ B }, y) => { B.makeRoom({ name: 'Other', icon: 'star', color: '#3060a0' }); B.open(y); }, u('uni')); await wait(1200); await go(); s = await see(); const all = s.dots;
  up(2); await wait(150); s = await see(); ok('only the pages of this room are on the way, and have a dot meanwhile', all === 4 && s.dots === 1, [all, s.dots]); await wait(700); ok('the room stays', await main(({ B }) => B.room().name) === 'Other');
  await off(); ok('afterwards every page has its dot', (await see()).dots === 4);

  /* on each edge */
  await main(({ B }) => { const r = B.S.rooms.find((o) => o.pages.length === 3); B.enter(r.id); }); await wait(600);
  for (const [e, first] of [['right', 0], ['top', 2], ['bottom', 0]]) {
    await main(({ B }, v) => { B.S.dock = { ...B.S.dock, e: v, p: 0.5 }; B.changed(); }, e); await wait(700); await main(({ B }) => B.sink()); await until(async () => await on() === 0); await wait(400); await go(); up(); await wait(200); s = await see();
    const [l, t, r, o] = s.box, k = s.c, clear = { right: r < k[0] - 12, top: t > k[3] + 12, bottom: o < k[1] - 12 }[e]; ok(`${e}: the picture stands clear of the circle, and the way begins at the lowest or the left dot`, s.card && clear && s.at === first, [s.box, s.c, s.at]); await shot(e); await until(async () => await on()); await wait(500);
  }
  await main(({ B }) => { for (const r of B.S.rooms) for (const p of [...r.pages]) B.close(p.id); }); await wait(700); await go(); up(2); down(); await wait(600); ok('without pages the wheel does nothing', await mini() && !(await see()).card && (await see()).bird);
  ok('no errors', !errors.length, errors);
  await app.close(); await sites.stop?.(); done();
})().catch((e) => { console.log('STOPPED', e.stack.slice(0, 700)); process.exit(2); });
