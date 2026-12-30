// Where parts meet: who has the keyboard after something else on the screen was used, or happened by itself. With real keys.
const { launch, fresh, ok, wait, until, sites, done, topOf } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String));
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, { app, bar, main, errors } = await launch(fresh());
  const open = async (y) => { await main(({ B }, z) => { B.open(z); }, y); await until(() => main(({ B }, z) => B.page().url === z && !B.live.get(B.page().id).loading, y)); };
  const web = (n) => app.windows().findLast((w) => !w.isClosed() && w.url().includes(`${n}.localhost`)), at = async (n, sel) => { const b = await web(n).evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel); return main(({ B }, [n_, X, Y]) => { const [id, r] = [...B.live].find(([, q]) => q.wc.getURL().includes(`${n_}.localhost`)), W = B.windowOf(id), c = W.win.getContentBounds(), p = W.rects().find((q) => q.id === id), z = r.wc.getZoomFactor(); return [Math.round(c.x + p.x + X * z), Math.round(c.y + p.y + Y * z)]; }, [n, ...b]); };
  const click = async (p) => { x('mousemove', ...p); await wait(120); x('click', 1); await wait(250); }, text = () => web('uni').evaluate(() => document.querySelector('#f').value);
  const drag = async (a, b) => { x('mousemove', ...a); await wait(120); x('mousedown', 1); for (let i = 1; i <= 10; i++) { x('mousemove', Math.round(a[0] + (b[0] - a[0]) * i / 10), Math.round(a[1] + (b[1] - a[1]) * i / 10)); await wait(25); } await wait(100); x('mouseup', 1); };
  const tab = async (n) => { const r = await topOf(app).evaluate((t) => { const b = [...document.querySelectorAll('.tab:not(.gone)')].find((e) => e.textContent.includes(t)).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, n), c = await main(({ B }) => B.window.win.getContentBounds()); return [Math.round(c.x + r[0]), Math.round(c.y + r[1])]; };

  await open(u('lms')); await open(u('uni')); await click(await at('uni', '#f')); x('key', 'ctrl+a'); x('type', 'a'); await wait(200);
  const [a, b] = [await tab('University'), await tab('LMS')]; await drag(a, [b[0] - 30, b[1]]); ok('a page changes places in the strip', await until(() => main(({ B }) => B.room().pages.map((p) => p.title).join() === 'University,LMS'))); await wait(300);
  x('type', 'b'); await wait(300); ok('and what is typed next still goes to the page', await text() === 'ab', await text());

  await main(({ B }) => B.put(B.room().pages.find((p) => p.title === 'LMS').id, 0)); await wait(600); await click(await at('uni', '#f')); x('key', 'End');
  for (const to of [u('lms', '/next'), u('video')]) {
    await web('lms').evaluate((y) => { setTimeout(() => { location.href = y; }, 100); }, to); await until(() => main(({ B }, y) => B.room().pages.some((p) => p.url === y && !B.live.get(p.id).loading), to)); await wait(300);
    x('type', 'c'); await wait(300);
  }
  ok('the page beside it goes on by itself and leaves the keyboard alone', await text() === 'abcc', await text());

  // a clip of the page beside it goes to Notes with one click, in the middle of writing
  const from = await at('video', '#h'); x('key', 'ctrl+shift+s'); await wait(500); await drag([from[0] - 60, from[1] - 60], [from[0] + 90, from[1] + 60]);
  const note = await until(() => bar.evaluate(() => { const r = document.querySelector('#snapnote')?.getBoundingClientRect(); return r?.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })); await wait(400);
  ok('the little picture has a way into Notes', !!note); if (note) { const o = await main(({ over }) => over.getContentBounds()); await click([Math.round(o.x + note[0]), Math.round(o.y + note[1])]); }
  await until(() => bar.evaluate(() => !!document.querySelector('#kept'))); await wait(500); x('type', '1'); await wait(400);
  ok('and the next letters go on in the page', await text() === 'abcc1', await text());

  // closing never asks, whatever a page holds: with the keys, with the x of the window, and out of sight
  await app.evaluate(({ dialog }) => { global.asked = []; for (const n of ['showMessageBoxSync', 'showMessageBox']) dialog[n] = (w, o) => { global.asked.push(o.message); return n.endsWith('Sync') ? 1 : { response: 1 }; }; }); const asked = () => app.evaluate(() => global.asked.length), left = () => main(({ B }) => B.room().pages.length), cross = () => topOf(app).evaluate(() => document.querySelector('.own [data-do=shut]').click());
  const holds = async (s, k) => { await web(s).evaluate(() => { addEventListener('beforeunload', (e) => e.preventDefault()); }); await click(await at(s, '#f')); x('type', k); await wait(200); };
  await main(({ B }) => B.put(B.room().pages.find((p) => p.title === 'University').id, 2)); await wait(500); await holds('uni', '2');
  x('key', 'ctrl+w'); ok('a page with something unsaved closes at once', await until(() => main(({ B }) => !B.S.rooms.some((r) => r.pages.some((p) => p.title === 'University'))), 700) && await asked() === 0); await wait(300);
  await open(u('uni')); await holds('uni', '3'); await open(u('lms')); await holds('lms', '4'); const n0 = await left(); await main(({ B }) => B.closeOthers(B.page().id)); ok('Close the others too', n0 > 1 && await until(async () => await left() === 1) && await asked() === 0, n0);
  await open(u('uni')); await holds('uni', '5'); await cross(); ok('and the x of the window', await until(async () => await left() === 0) && await until(() => main(({ B }) => !B.live.size)) && await asked() === 0); await wait(300);
  await open(u('uni')); await holds('uni', '6'); await main(({ B }) => { B.window.win.close(); }); ok('also when Windows closes it', await until(async () => await left() === 0) && await asked() === 0); await wait(300);

  // a page that slept has its own look again, not the colour kept for the moment it woke in
  await open(u('uni')); await wait(800); await open(u('lms')); await main(({ B }) => { B.naps.shared = () => false; B.naps.round(Date.now()); B.naps.round(Date.now() + 9e6); }); const slept = await until(() => main(({ B }) => !B.live.has(B.room().pages[0].id)), 4000);
  await main(({ B }) => B.show(B.room().pages[0].id)); await until(() => main(({ B }) => !B.live.get(B.page().id).loading)); await wait(600);
  const px = await main(async ({ B }) => { const b = (await B.live.get(B.page().id).wc.capturePage({ x: 600, y: 400, width: 4, height: 4 })).toBitmap(); return [...b.subarray(0, 3)].join(); }); ok('a page that slept stands on white again', slept && px === '255,255,255', [slept, px]);

  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
