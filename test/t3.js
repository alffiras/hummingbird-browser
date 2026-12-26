// The real pointer on a real desktop: does everything outside the bar fall through to what is behind it?
const { launch, fresh, ok, wait, until, sites, done, topOf, tabAt } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim(), shot = (f) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '1440x860', '-i', process.env.DISPLAY, '-frames:v', '1', f]);
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`;
  const { app, bar, errors, main } = await launch(fresh());
  await wait(500); shot('/tmp/d1.png');
  await main(({ B }, y) => { B.open(y); }, u('uni')); await until(() => main(({ B }) => B.page()?.title === 'University')); await wait(1200); shot('/tmp/d2.png');
  const uni = app.windows().find((w) => w.url() === u('uni')), pos = await main(({ B }) => B.window.win.getContentBounds());
  await uni.evaluate(() => { window.hits = 0; addEventListener('mousedown', () => { window.hits++; }); });
  const dot = (a, b) => execFileSync('ffmpeg', ['-loglevel', 'error', '-i', '/tmp/d2.png', '-vf', `crop=1:1:${a}:${b}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).toString('hex'), { x: l, y: t, width: w_, height: h_ } = pos, corners = [[l + 1, t + 1], [l + w_ - 2, t + 1], [l + 1, t + h_ - 2], [l + w_ - 2, t + h_ - 2]].map((c) => dot(...c));
  ok('the desktop shows in the corners of the window', corners.every((c) => c === dot(l - 4, t - 4)), corners);
  x('mousemove', 900, 500); await wait(200); x('click', 1); await wait(200);
  ok('a real click goes through to the page', (await uni.evaluate(() => window.hits)) === 1, pos);
  const box = async (s) => { const o = await main(({ over }) => over.getBounds()), b = await (await bar.$(s)).boundingBox(); return [Math.round(o.x + b.x + b.width / 2), Math.round(o.y + b.y + b.height / 2)]; };
  const tab = async (n) => { const w = await main(({ B }) => B.window.win.getContentBounds()), [a, b] = await tabAt(app, n); return [Math.round(w.x + a), Math.round(w.y + b)]; };
  x('mousemove', ...(await tab(0))); await wait(1000); ok('a real pointer on a page in the strip shows its preview', await bar.evaluate(() => document.querySelector('#look').classList.contains('on'))); shot('/tmp/d3.png');
  x('mousemove', 900, 600); await wait(500); ok('and leaving hides it', !(await bar.evaluate(() => document.querySelector('#look').classList.contains('on'))));
  x('mousemove', ...(await box('[data-pop=room]'))); await wait(200); x('click', 1); await wait(500); ok('a real click on the bar works', await bar.evaluate(() => document.querySelector('#pop').classList.contains('on'))); ok('and stays off the page', (await uni.evaluate(() => window.hits)) === 1); shot('/tmp/d4.png');
  x('mousemove', 900, 600); await wait(200); x('click', 1); await wait(300); ok('clicking elsewhere closes the pop-out', !(await bar.evaluate(() => document.querySelector('#pop').classList.contains('on'))));
  await main(({ over }) => over.blur()); await wait(300); const away = await main(({ over }) => !over.isFocused()); x('key', 'ctrl+s'); await wait(500); ok('Ctrl+S opens search while another app is in front', away && await main(({ over }) => over.isFocused()) && !!(await bar.$('#goin')), away); x('type', 'lms.localhost:' + port); await wait(300); shot('/tmp/d5.png'); x('key', 'Return'); ok('typing with a real keyboard opens a page', await until(() => main(({ B }) => B.page().title === 'LMS')));
  await wait(400); x('mousemove', ...(await tab(0))); x('click', 1); ok('one real click on its name shows a page', await until(() => main(({ B }) => B.page().title === 'University'))); await wait(300);
  const p0 = await tab(0), p1 = await tab(1); x('mousemove', ...p0); x('mousedown', 1); for (let i = 1; i <= 8; i++) { x('mousemove', Math.round(p0[0] + (p1[0] + 30 - p0[0]) * i / 8), p0[1]); await wait(30); } x('mouseup', 1); ok('dragged along the strip it changes places', await until(() => main(({ B }) => B.room().pages.map((p) => p.title).join() === 'LMS,University'))); await wait(300);
  x('mousemove', 700, 700); await wait(150); x('click', 3); await wait(500); ok('right-click menu over the page', await bar.evaluate(() => document.querySelector('#ctx').classList.contains('on'))); shot('/tmp/d6.png'); x('key', 'Escape');
  await main(({ B }) => { B.put(B.room().pages.find((p) => p.title === 'University').id, 0); }); await wait(700); shot('/tmp/d7.png');
  // the handle between the pages, dragged with the real pointer
  const g = await main(({ B }) => { const w = B.window.win.getContentBounds(), r = B.window.rects(); return [w.x + r[0].width + 4, w.y + 400]; }); x('mousemove', ...g); x('mousedown', 1); await wait(100); x('mousemove', g[0] + 100, g[1]); await wait(100); x('mousemove', g[0] + 220, g[1]); await wait(200); x('mouseup', 1); await wait(300);
  const ratio = await main(({ B }) => B.room().ratio); ok('the two pages can be resized', ratio > 60 && ratio < 72, ratio);
  // drag a link from a page onto the pins
  await main(({ B }) => B.put(B.page().id, 2)); await wait(500); const a = await app.windows().find((w) => w.url() === await0(u('uni'))).locator('#a').boundingBox(); const w = await main(({ B }) => B.window.win.getContentBounds());
  x('mousemove', Math.round(w.x + a.x + 20), Math.round(w.y + 28 + a.y + 8)); x('mousedown', 1); await wait(100); const z = await box('.pz'); for (let i = 1; i <= 12; i++) { x('mousemove', Math.round(w.x + a.x + 20 + (z[0] - w.x - a.x - 20) * i / 12), Math.round(w.y + 36 + a.y + (z[1] - w.y - 36 - a.y) * i / 12)); await wait(60); } await wait(300); shot('/tmp/d8.png'); x('mouseup', 1); await wait(500);
  ok('a link dragged from a page onto the pins is pinned', await main(({ B }) => B.S.pins.some((p) => /two/.test(p.url))));
  // minimised pages wait; the x in the corner closes them all
  const open = () => main(({ B }) => B.room().pages.length), n = await open(), press = async (what) => { const b = await app.windows().find((v) => v.url().endsWith('shell/index.html')).locator(`.own [data-do=${what}]`).boundingBox(), o = await main(({ B }) => B.window.win.getContentBounds()); x('mousemove', Math.round(o.x + b.x + b.width / 2), Math.round(o.y + b.y + b.height / 2)); await wait(200); x('click', 1); await wait(500); };
  await press('small'); ok('minimising keeps the pages', n > 1 && await open() === n && await main(({ B }) => B.window.win.isMinimized() && B.live.size > 0));
  await main(({ B }) => B.show(B.page().id)); await wait(600); await press('shut'); shot('/tmp/d9.png');
  ok('the x closes them, and the window with them', await open() === 0 && await main(({ B }) => !B.live.size && !B.window.win));
  x('mousemove', ...(await box('.card button'))); await wait(200); x('click', 1); ok('Undo brings them back', await until(async () => await open() === n && main(({ B }) => B.window.visible))); await wait(500);
  await press('small'); await main(({ B }) => { for (const p of [...B.room().pages]) B.close(p.id); }); ok('closed while minimised, no empty window stays in the taskbar', await until(() => main(({ B }) => !B.window.win), 1000));
  // short messages go away by themselves, wherever the pointer went meanwhile; a button's name stays until the pointer leaves it
  const says = () => bar.evaluate(() => (document.querySelector('#tip').classList.contains('on') ? document.querySelector('#tip').textContent : '')), leave = () => x('mousemove', 900, 600);
  leave(); await wait(2600); await main(({ B }) => { for (const r of B.S.rooms) B.emptyRoom(r.id); }); await wait(300);
  const [px, py] = await box('#puck'); x('mousemove', px, py); await wait(200); x('click', 1); await wait(900); x('mousedown', 1); for (let i = 0; i < 9; i++) { x('mousemove', px + 220 + (i % 2 ? -90 : 90), py + 30); await wait(45); } await wait(100);
  ok('a shake with nothing open says so', /No pages are open/.test(await says()), await says()); x('mouseup', 1); await wait(150); leave(); await wait(150);
  ok('it is still there right after letting go', !!(await says())); await wait(2200); ok('and goes by itself', !(await says()), await says());
  x('mousemove', px, py); await wait(200); x('click', 1); await wait(700); x('mousemove', ...(await box('#track .pz .t'))); await wait(2600); ok('the name of a button stays as long as the pointer is on it', /YouTube/.test(await says()), await says());
  leave(); await wait(400); ok('and goes with it', !(await says()), await says());
  x('mousemove', px, py); await wait(200); await main(({ B }) => B.emit('say', 'Opened in the bar')); leave(); await wait(300); ok('news outlasts the pointer leaving the bar', !!(await says())); await wait(2600); ok('and then goes too', !(await says()), await says());
  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
function await0(v) { return v; }
