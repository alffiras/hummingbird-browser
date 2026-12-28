// The window as Windows wants it for Snap, two pages in little room, and a page pulled out of the strip. With a window manager and the real pointer.
const { launch, fresh, ok, wait, until, sites, done, handle, topOf } = require('./kit'), { execFileSync } = require('child_process');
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
  /* a taskbar that hides itself: the engine leaves the window two pixels short below. Here there is no such taskbar, so the window only says so. */
  const hem = () => main(({ B }) => { const h = B.window.hem; return h && h.isVisible() ? { ...h.getBounds(), tone: h.getBackgroundColor().toLowerCase(), line: B.window.lined } : null; });
  const short = (n) => main(({ B }, n) => { const { win } = B.window, real = Object.getPrototypeOf(win).getContentBounds; win.getContentBounds = () => { const c = real.call(win); return { ...c, height: c.height - (win.isMaximized() ? n : 0) }; }; B.window.layout(); }, n);
  ok('no line where nothing is missing', await hem() === null); await short(2); await wait(400); const h = await hem(), d = (await W()).d;
  ok('a gap at a hidden taskbar is closed in the colour of the page', !!h && h.x === d.x && h.width === d.width && h.y + h.height === d.y + d.height && h.height <= 3 && h.tone === h.line, [h, d]);
  ok('and the page keeps the keyboard', await main(({ B }) => B.window.win.isFocused()));
  await main(({ B }) => { B.window.toggleAll(); }); ok('with F11 the line goes', await until(async () => await hem() === null)); await main(({ B }) => { B.window.toggleAll(); }); ok('and comes back', await until(async () => !!(await hem())));
  await main(({ B }) => { B.window.win.minimize(); }); ok('it goes down with the window', await until(async () => await hem() === null)); await main(({ B }) => { B.window.win.restore(); }); ok('and up again', await until(async () => !!(await hem())));
  await main(({ B }) => { B.window.win.unmaximize(); }); ok('a smaller window has none', await until(async () => await hem() === null)); await main(({ B }) => { delete B.window.win.getContentBounds; B.window.win.maximize(); }); await until(async () => (await W()).max); await wait(400);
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
  await main(({ B }) => { B.setRatio(78); }); await wait(500); const slim = await topOf(app).evaluate(() => { const t = document.querySelector('.name.end .tabs'), r = t.querySelector('.tab').getBoundingClientRect(), b = t.getBoundingClientRect(); return { tab: Math.round(r.width), room: Math.round(b.width) }; }); ok('and a narrow right page can still be seen, dragged and closed in the strip', slim.tab >= 30 && slim.room >= slim.tab, slim);
  await main(({ B }) => { B.window.win.setBounds({ x: 60, y: 60, width: 1300, height: 740 }); }); await wait(300); await main(({ B }) => { B.setRatio(23); }); const { ratio: kept } = await main(({ B }) => B.room()); await main(({ B }) => { B.window.win.setBounds({ x: 60, y: 60, width: 760, height: 740 }); }); await wait(300); ok('nor when the window is made smaller', await main(({ B }) => B.window.rects().every((r) => r.width >= 255)), await main(({ B }) => B.window.rects())); ok('which does not forget the width it had', await main(({ B }) => B.room().ratio) === kept); await main(({ B }) => { B.window.win.setBounds({ x: 60, y: 60, width: 1056, height: 740 }); }); await wait(300);
  await main(({ B, tools }) => { B.setRatio(50); B.S.zoom = {}; tools?.zoom(0.1); }); await wait(300);
  const texts = await main(({ B }) => B.room().pages.filter((p) => B.live.has(p.id)).map((p) => [p.title, B.live.get(p.id).text])); ok('a text size chosen for a site is there in all its pages', texts.filter(([t]) => t !== 'LMS' && t !== 'University').every(([, t]) => t === texts.find(([n]) => n === 'Grows')[1]), texts);

  ok('one of the two is closed while the divider is held: letting go at the edge does nothing', await main(({ B }) => { const { ratio } = B.room(), was = [...B.room().panes]; B.close(was[0]); B.setRatio(5); return B.page()?.id === was[1] && B.room().ratio === ratio; }));

  // a page pulled out of the strip
  await main(({ B }) => { for (const p of B.room().pages.filter((q) => !['University', 'LMS'].includes(q.title))) B.close(p.id); B.put(B.room().pages.find((p) => p.title === 'LMS').id, 2); B.window.win.setBounds({ x: 40, y: 40, width: 700, height: 560 }); }); await is('two pages, one of them on screen', 'University,[LMS]'); await wait(600);
  const pageOf = (n) => app.windows().find((q) => q.url() === u(n)); await pageOf('uni').evaluate(() => { window.mark = 7; }); await pageOf('lms').evaluate(() => { window.mark = 8; });
  const tab = async (t) => { for (const s of app.windows().filter((q) => q.url().endsWith('shell/index.html'))) { const r = await s.evaluate((n) => { const e = [...document.querySelectorAll('.tab:not(.gone)')].find((q) => q.textContent.includes(n)); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x + 14, b.y + b.height / 2]; }, t).catch(() => null); if (r) { const o = await main(({ B }, i) => B.windowOf(i).win.getContentBounds(), await id(t)); return [Math.round(o.x + r[0]), Math.round(o.y + r[1])]; } } };
  const seen = () => bar.evaluate(() => ['#drop', '#carry'].map((q) => getComputedStyle(document.querySelector(q)).display !== 'none')), clean = async () => String(await seen()) === 'false,false';
  const pull = async (t, to) => { const at = await tab(t); x('mousemove', ...at); await wait(120); x('mousedown', 1); for (let i = 1; i <= 8; i++) { x('mousemove', ...[0, 1].map((k) => Math.round(at[k] + (to[k] - at[k]) * i / 8))); await wait(40); } await wait(350); };
  const drag = async (t, to, mid) => { await pull(t, to); const said = await bar.evaluate(() => [getComputedStyle(document.querySelector('#drop')).display === 'none' ? '' : 'a frame', document.querySelector('#tip.on')?.textContent || '', getComputedStyle(document.querySelector('#carry')).display === 'none' ? 'not carried' : ''].join('')); if (mid) shot(mid); x('mouseup', 1); await wait(500); return said; };
  let said = await drag('University', [1000, 500], '/tmp/s-pull.png'); await is('let go beside the window, the page has a window of its own', '[University] | [LMS]'); ok('with no frame, words or preview on the way', said === '', said); shot('/tmp/s-own.png');
  ok('it was not loaded again', await pageOf('uni').evaluate(() => window.mark) === 7); w = await W(); ok('it stands where it was let go', w.b.x < 1000 && w.b.x + w.b.width > 1000 && Math.abs(w.b.y - 486) < 40 || w.b.y + w.b.height <= w.a.y + w.a.height + 1 && w.b.x > 600, w.b);
  const right = () => main(({ B }) => { B.window.win.setBounds({ x: 860, y: 300, width: 500, height: 420 }); });
  await right(); await wait(500);
  said = await drag('University', [560, 760]); w = await W(); ok('its only page takes the window along', await now() === '[University] | [LMS]' && said === '' && w.b.x < 700, [await now(), said, w.b]); ok('still the same page', await pageOf('uni').evaluate(() => window.mark) === 7); await wait(300);
  await right(); await wait(500); const strip = await tab('LMS'); said = await drag('University', [strip[0] + 200, strip[1]]); await is('on the strip of another window it joins that one', '[University],LMS'); ok('without a frame too', said === '', said);
  const again = async () => { await main(({ B }) => { const r = B.room(); for (const v of [...r.behind]) for (const p of B.pagesIn(r, v.w)) B.join(p.id, r.w); B.window.win.setBounds({ x: 40, y: 40, width: 700, height: 560 }); }); await wait(500); };
  // over its own window it goes to a side of it, or shows alone, and is told so; nothing opens a window there
  const drawn = () => bar.evaluate(() => { const d = document.querySelector('#drop'); return getComputedStyle(d).display === 'none' ? '' : d.textContent.trim(); }), panes = () => main(({ B }) => B.room().panes.map((i) => B.find(i).p.title).join());
  const front = async () => { await again(); await main(({ B }) => B.put(B.room().pages.find((q) => q.title === 'LMS').id, 2)); await wait(400); };
  for (const [at, words, want] of [[[140, 400], 'University on the left', 'University,LMS'], [[660, 400], 'University on the right', 'LMS,University'], [[390, 420], 'Show only University', 'University']]) {
    await front(); await pull('University', at); const said_ = await drawn(); shot(`/tmp/s-${want}.png`); x('mouseup', 1); await wait(600);
    ok(`over its own window: ${words}`, said_ === words && await panes() === want && !(await now()).includes('|') && await clean() && await pageOf('uni').evaluate(() => window.mark) === 7, [said_, await panes(), await now()]);
  }
  await front(); await pull('University', [140, 400]); x('mousemove', 1000, 500); await wait(200); ok('taken on out of the window, the frame goes', await drawn() === ''); x('mouseup', 1); await wait(500); ok('and it gets its own window', /^\[University\] \| \[LMS\]$/.test(await now()), await now());
  await pull('University', [1000, 560]); ok('the only page of a window, over that window: nothing to say', await drawn() === ''); x('mouseup', 1); await wait(400); ok('and nothing happens', /^\[University\] \| \[LMS\]$/.test(await now()), await now());

  // whatever takes the pointer away ends the drag, and nothing stays at the pointer
  await again(); const before = await now(), names = before.replace(/[[\]]/g, '').split(',').sort().join();
  const shellOf = async () => { const i = await id('University'); for (const s of app.windows().filter((q) => q.url().endsWith('shell/index.html'))) if (await s.evaluate((k) => !!document.querySelector(`.tab:not(.gone)[data-id="${k}"]`), i).catch(() => false)) return s; };
  const clicks = () => bar.evaluate(() => { const e = new MouseEvent('click', { bubbles: true, cancelable: true }); document.querySelector('#app').dispatchEvent(e); return !e.defaultPrevented; }); // while a page is carried the bar takes no clicks
  const ends = async (name, how, after) => {
    await pull('University', [1000, 500]); const held = (await seen())[1];
    await how(); await wait(250); const free = await until(clean, 2500); x('mousemove', 1010, 520); await wait(150); x('mouseup', 1); await wait(300); if (after) await after(); await wait(300);
    x('mousemove', 1100, 600); await wait(150); const calm = await clean() && await clicks(), n = await now();
    ok(`${name}: the page is let go`, held && free && calm && n.replace(/[[\]]/g, '').split(',').sort().join() === names, [held, free, calm, n, before]);
  };
  const deaf = async (kinds) => (await shellOf()).evaluate((ks) => { window.deaf = (e) => { if (ks.includes(e.type)) e.stopImmediatePropagation(); }; for (const k of ks) addEventListener(k, window.deaf, true); }, kinds), hears = async () => (await shellOf()).evaluate(() => { for (const k of ['pointermove', 'pointerup', 'lostpointercapture', 'pointercancel']) removeEventListener(k, window.deaf, true); });
  await ends('Escape, with the keyboard in the page', async () => { x('key', 'Escape'); });
  await ends('Escape, with the keyboard in the bar', async () => { await main(({ B }) => { B.live.get(B.page().id).wc.blur?.(); }); x('key', 'Escape'); });
  await ends('another window comes to the front', () => main(({ BrowserWindow, over }) => { over.focus(); }));
  await ends('the window is minimised', () => main(({ B }) => { B.window.win.minimize(); }), () => main(({ B }) => { B.window.win.restore(); }));
  await ends('another program takes the pointer', async () => { await (await shellOf()).evaluate(() => { const s = document.querySelector('#tabs') || document.querySelector('.tab').parentElement; for (let n = s; n; n = n.parentElement) for (let i = 0; i < 9; i++) try { if (n.hasPointerCapture(i)) n.releasePointerCapture(i); } catch {} }); x('mousemove', 1002, 503); });
  await ends('the pointer moves and the strip hears nothing', async () => { await deaf(['pointermove']); for (let i = 0; i < 12; i++) { x('mousemove', 900 + i * 9, 500); await wait(100); } }, hears);
  await ends('the button is let go and nobody says so', async () => { await deaf(['pointerup', 'lostpointercapture', 'pointercancel']); x('mouseup', 1); await wait(100); x('mousemove', 980, 520); }, hears);
  await main(({ B }) => { const { cur } = B.S; global.was = cur; }); await ends('another room is entered', () => main(({ B }) => { B.enter(B.S.rooms.find((r) => r.id !== B.S.cur).id); }), () => main(({ B }) => { B.enter(global.was); }));
  await wait(500); said = await drag('University', [1000, 500]); ok('and after all that it can be pulled out as before', said === '' && /^\[University\] \| \[LMS\]$/.test(await now()), [said, await now()]);
  const [spot, next] = await main(async ({ B }) => { const at = { x: 1439, y: 859 }, q = B.window.landing(at); B.windowAt(B.room().behind[0].w).win.setBounds(q); await new Promise((r) => setTimeout(r, 400)); return [q, B.window.landing(at)]; }); ok('let go where another window stands already, it does not hide that one', Math.abs(spot.x - next.x) >= 20 && Math.abs(spot.y - next.y) >= 20, [spot, next]);
  await again(); await pull('University', [1000, 500]); await main(({ B }, i) => { B.close(i); }, await id('University')); ok('closed while it was carried: nothing stays at the pointer', await until(clean, 2500) && await until(clicks, 500)); x('mouseup', 1); await wait(300);
  const c = await bar.evaluate(() => { const r = document.querySelector('#puck').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), o = await main(({ over }) => over.getBounds()); x('mousemove', Math.round(o.x + c[0]), Math.round(o.y + c[1])); await wait(300); ok('and the circle catches the pointer again', await bar.evaluate(() => document.querySelector('#puck').matches(':hover')));
  ok('no errors', !errors.length, errors);
  await app.close().catch(() => {}); done();
})();
