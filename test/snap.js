// The window as Windows wants it for Snap, two pages in little room, and a page pulled out of the strip. With a window manager and the real pointer.
const { launch, fresh, ok, wait, until, sites, done, handle } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim(), shot = (f) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '1440x860', '-i', process.env.DISPLAY, '-frames:v', '1', f]);
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`;
  const { app, bar, errors, main } = await launch(fresh());
  const open = async (y) => { await main(({ B }, z) => { B.open(z); }, y); await until(() => main(({ B }, z) => B.page()?.url === z && !B.live.get(B.page().id).loading, y)); };
  const id = (n) => main(({ B }, t) => B.S.rooms.flatMap((r) => r.pages).find((p) => p.title === t)?.id, n);
  const now = () => main(({ B }) => { const r = B.room(); return [r, ...r.behind].map((v) => B.pagesIn(r, v.w).map((p) => (v.panes.includes(p.id) ? `[${p.title}]` : p.title)).join()).join(' | '); });
  const is = async (name, want) => ok(name, await until(async () => (await now()) === want, 3000), [await now(), want]);
  const W = () => app.evaluate(({ screen }) => { const w = global.hummingbird.B.window, d = screen.getPrimaryDisplay(); return { b: w.win.getBounds(), n: w.win.getNormalBounds(), max: w.max, isMax: w.win.isMaximized(), full: w.win.isFullScreen(), d: d.bounds, a: d.workArea, kept: global.hummingbird.B.S.win }; });
  const near = (a, b, m = 4) => ['x', 'y', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) <= m);

  // the size of the window is the system's business
  await open(u('uni')); await wait(500); const w0 = await W();
  ok('Windows may resize, maximise and snap it', await main(({ B }) => { const { win } = B.window; return win.isResizable() && win.isMaximizable() && win.isMinimizable() && win.getMinimumSize()[0] <= 500; }));
  await handle(app, main, await id('University'), 'large'); await until(async () => (await W()).isMax); await wait(400); let w = await W();
  ok('its button maximises it', w.isMax && w.max && near(w.b, w.a), w); ok('the size to go back to is remembered', w.kept.max && near(w.kept.b, w0.b), w.kept);
  await handle(app, main, await id('University'), 'large'); await until(async () => !(await W()).isMax); await wait(400); w = await W(); ok('and gives its own size back', !w.max && near(w.b, w0.b), w);
  await main(({ B }) => { B.window.win.maximize(); }); await until(async () => (await W()).max); ok('maximised by Windows itself it knows', (await W()).max && await until(() => main(({ B }) => B.S.win.max)));
  await main(({ B }) => { B.fullScreen(B.page().id, true); }); await until(async () => (await W()).full); await wait(400); w = await W(); ok('a film gets the whole screen', w.full && near(w.b, w.d, 0), w);
  await main(({ B }) => { B.fullScreen(B.page().id, false); }); await until(async () => !(await W()).full); await wait(500); w = await W(); ok('then it is maximised as before', !w.full && w.isMax && w.max && near(w.b, w.a), w);
  await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript('document.querySelector("#h").requestFullscreen();0', true); }); await until(async () => (await W()).full); await wait(400); w = await W(); ok('also when the page asks for it', w.full && near(w.b, w.d, 0) && await main(({ B }) => B.window.full === B.page().id), w);
  await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript('document.exitFullscreen();0'); }); await until(async () => !(await W()).full); await wait(500); w = await W(); ok('and it ends as it began', !w.full && w.isMax && w.max && near(w.b, w.a) && await main(({ B }) => !B.window.full), w);
  await main(({ B }) => { B.window.win.unmaximize(); }); await until(async () => !(await W()).max); await wait(400); w = await W(); ok('back by Windows itself too', !w.max && !w.isMax && near(w.b, w0.b), w);
  await main(({ B }) => { B.window.toggleAll(); }); await until(async () => (await W()).full); await wait(300); await main(({ B }) => { B.window.toggleAll(); }); await until(async () => !(await W()).full); await wait(500); w = await W(); ok('F11 and back', !w.full && !w.max && near(w.b, w0.b), w);
  await main(({ B }) => { B.window.toggleMax(); }); await until(async () => (await W()).isMax); await main(({ B }) => { B.window.win.minimize(); }); await wait(500); await main(({ B }) => { B.window.win.restore(); }); await wait(600); w = await W(); ok('minimised and back it is still maximised', w.isMax && w.max, w);
  await main(({ B }) => { B.window.toggleMax(); }); await until(async () => !(await W()).isMax); await wait(400);
  await main(({ B }) => { B.window.win.setBounds({ x: 0, y: 0, width: 720, height: 860 }); }); await wait(500); await main(({ B }) => { B.window.stretch(); B.window.reveal(); }); await wait(300); ok('snapped to a half of the screen it stays there', near((await W()).b, { x: 0, y: 0, width: 720, height: 860 }, 2), await W());

  // little room: nothing is cut off
  const see = (n) => main(({ B }, t) => { const p = B.S.rooms.flatMap((r) => r.pages).find((q) => q.title === t), r = B.live.get(p.id); return r.wc.executeJavaScript('[innerWidth,document.scrollingElement.scrollWidth,document.scrollingElement.clientWidth]').then((v) => ({ inner: v[0], needs: v[1], has: v[2], zoom: r.wc.getZoomFactor(), text: r.text, wide: r.view.getBounds().width })); }, n);
  const whole = (v) => v.needs <= v.has + 1;
  await main(({ B }) => { B.window.win.setBounds({ x: 60, y: 60, width: 1056, height: 740 }); }); await open(u('wide', '/player')); await open(u('lms')); await main(({ B }, i) => { B.put(i, 0); B.setRatio(38); }, await id('Player')); await wait(900); shot('/tmp/s-two.png');
  let v = await see('Player'); ok('a site that needs 474 px is whole in 398', v.wide < 410 && whole(v) && v.inner >= 498 && v.zoom < 1, v); v = await see('LMS'); ok('its neighbour has room enough and keeps its size', v.zoom === 1 && whole(v), v);
  await main(({ B }) => { B.setRatio(60); }); await wait(700); v = await see('Player'); ok('with more room it has its usual size again', v.zoom === 1 && whole(v), v);
  await open(u('wide', '/fixed')); await main(({ B }, i) => { B.put(i, 0); B.setRatio(50); }, await id('Fixed')); v = await until(async () => { const q = await see('Fixed'); return whole(q) && q; }) || await see('Fixed'); ok('one that is always 900 px wide is shown whole', whole(v) && v.zoom > 0.5 && v.zoom < 0.7, v);
  await open(u('wide', '/huge')); await main(({ B }, i) => { B.put(i, 0); }, await id('Huge')); await wait(1200); v = await see('Huge'); ok('one that would get too small to read is left as it is', v.zoom === 1, v);
  await open(u('wide', '/grows')); await main(({ B }, i) => { B.put(i, 0); }, await id('Grows')); await wait(1800); v = await see('Grows'); ok('one that grows with its room does not shrink for ever', v.zoom >= 0.5, v);
  await main(({ B }) => { B.setRatio(23); }); await wait(300); ok('no page gets narrower than 260 px', await main(({ B }) => B.window.rects().every((r) => r.width >= 255)), await main(({ B }) => B.window.rects()));
  await main(({ B, tools }) => { B.setRatio(50); B.S.zoom = {}; tools?.zoom(0.1); }); await wait(300);
  const texts = await main(({ B }) => B.room().pages.filter((p) => B.live.has(p.id)).map((p) => [p.title, B.live.get(p.id).text])); ok('a text size chosen for a site is there in all its pages', texts.filter(([t]) => t !== 'LMS' && t !== 'University').every(([, t]) => t === texts.find(([n]) => n === 'Grows')[1]), texts);

  // a page pulled out of the strip
  await main(({ B }) => { for (const p of B.room().pages.filter((q) => !['University', 'LMS'].includes(q.title))) B.close(p.id); B.put(B.room().pages.find((p) => p.title === 'LMS').id, 2); B.window.win.setBounds({ x: 40, y: 40, width: 700, height: 560 }); }); await is('two pages, one of them on screen', 'University,[LMS]'); await wait(600);
  const pageOf = (n) => app.windows().find((q) => q.url() === u(n)); await pageOf('uni').evaluate(() => { window.mark = 7; }); await pageOf('lms').evaluate(() => { window.mark = 8; });
  const tab = async (t) => { for (const s of app.windows().filter((q) => q.url().endsWith('shell/index.html'))) { const r = await s.evaluate((n) => { const e = [...document.querySelectorAll('.tab:not(.gone)')].find((q) => q.textContent.includes(n)); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x + 14, b.y + b.height / 2]; }, t).catch(() => null); if (r) { const o = await main(({ B }, i) => B.windowOf(i).win.getContentBounds(), await id(t)); return [Math.round(o.x + r[0]), Math.round(o.y + r[1])]; } } };
  const drag = async (t, to, mid) => { const at = await tab(t); x('mousemove', ...at); await wait(120); x('mousedown', 1); for (let i = 1; i <= 8; i++) { x('mousemove', ...[0, 1].map((k) => Math.round(at[k] + (to[k] - at[k]) * i / 8))); await wait(40); } await wait(350); const said = await bar.evaluate(() => { const d = document.querySelector('#drop'); return getComputedStyle(d).display === 'none' ? '' : d.textContent.trim(); }); if (mid) shot(mid); x('mouseup', 1); await wait(500); return said; };
  let said = await drag('University', [1000, 500], '/tmp/s-pull.png'); await is('let go beside the window, the page has a window of its own', '[University] | [LMS]'); ok('which was said before', /University in its own window/.test(said), said); shot('/tmp/s-own.png');
  ok('it was not loaded again', await pageOf('uni').evaluate(() => window.mark) === 7); w = await W(); ok('it stands where it was let go', w.b.x < 1000 && w.b.x + w.b.width > 1000 && Math.abs(w.b.y - 486) < 40 || w.b.y + w.b.height <= w.a.y + w.a.height + 1 && w.b.x > 600, w.b);
  await main(({ B }) => { B.window.win.setBounds({ x: 860, y: 300, width: 500, height: 420 }); }); await wait(500);
  said = await drag('University', [560, 760]); ok('its only page takes the window along', await now() === '[University] | [LMS]' && /Move the window here/.test(said), [await now(), said]); ok('still the same page', await pageOf('uni').evaluate(() => window.mark) === 7); await wait(300);
  await main(({ B }) => { B.window.win.setBounds({ x: 860, y: 300, width: 500, height: 420 }); }); await wait(500); said = await drag('University', [400, 400]); await is('over another window it joins that one', '[University],LMS'); ok('with the words for it', /Move University here/.test(said), said);
  said = await drag('LMS', [390, 420]); await is('in the middle of its own window it gets one too', '[LMS] | [University]'); ok('and was not loaded again', await pageOf('lms').evaluate(() => window.mark) === 8);
  await main(({ B }) => { const v = B.room().behind[0].w; B.join(B.page().id, v); }); await is('together again', 'University,[LMS]'); await wait(400);
  said = await drag('University', [90, 400]); await is('at a side of its window it stands beside the other', '[University],[LMS]'); ok('as was said', /on the left/.test(said), said);
  { const at = await tab('LMS'); x('mousemove', ...at); x('mousedown', 1); for (const p of [[600, 300], [900, 500], [1000, 600]]) { x('mousemove', ...p); await wait(60); } x('key', 'Escape'); await wait(150); x('mouseup', 1); await wait(400); await is('Escape leaves everything as it was', '[University],[LMS]'); }
  ok('no errors', !errors.length, errors);
  await app.close().catch(() => {}); done();
})();
