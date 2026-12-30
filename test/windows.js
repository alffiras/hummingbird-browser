// Several windows in one room: a page gets its own window, or a copy; closing, minimising, rooms, sleep and the next start.
const { launch, fresh, ok, wait, until, sites, done } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim(), shot = (f) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '1440x860', '-i', process.env.DISPLAY, '-frames:v', '1', f]);
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, data = fresh();
  let L = await launch(data), { app, bar, main } = L;
  const errors = () => ok('no errors', !L.errors.length, L.errors);
  const open = async (y) => { await main(({ B }, z) => { B.open(z); }, y); await until(() => main(({ B }, z) => B.page().url === z && !B.live.get(B.page().id).loading, y)); };
  const id = (n) => main(({ B }, t) => B.S.rooms.flatMap((r) => r.pages).find((p) => p.title === t)?.id, n);
  /* what each window of the room on screen shows, front first: its pages, the ones on screen in brackets */
  const now = () => main(({ B }) => { const r = B.room(); return [r, ...r.behind].map((v) => (B.windowAt(v.w).visible ? '' : '-') + B.pagesIn(r, v.w).map((p) => (v.panes.includes(p.id) ? `[${p.title}]` : p.title)).join()).join(' | '); });
  const is = async (name, want) => ok(name, await until(async () => (await now()) === want, 3000), [await now(), want]);
  const menu = (sel) => bar.click(`#ctx.on >> text="${sel}"`), rows = () => bar.$$eval('#ctx .mi', (l) => l.map((b) => b.textContent.trim()));
  const tops = () => app.windows().filter((w) => w.url().endsWith('shell/index.html')), stripOf = async (t) => { for (const w of tops()) if (await w.evaluate((n) => [...document.querySelectorAll('.tab')].some((e) => e.textContent === n), t).catch(() => false)) return w; };
  const right = async (t) => { const w = await until(() => stripOf(t)), b = await w.locator('.tab', { hasText: t }).boundingBox(); await w.mouse.click(b.x + 12, b.y + 12, { button: 'right' }); await bar.waitForSelector('#ctx.on'); };
  const wins = () => main(({ B }) => [...B.windows.values()].filter((W) => W.win).length);

  await open(u('uni')); await open(u('lms')); await open(u('video'));
  const lms = app.windows().find((w) => w.url() === u('lms')); await lms.evaluate(() => { window.mark = 7; });

  // from the page's name, and from the page itself
  await right('LMS'); let l = await rows(); ok('the menu of a page has both, once each', l.filter((t) => t === 'Open in a new window').length === 1 && l.filter((t) => t === 'Duplicate').length === 1, l); await bar.screenshot({ path: '/tmp/w-menu.png' });
  await menu('Open in a new window'); await is('the page stands in a window of its own, the others stay where they were', '[LMS] | University,[Video]');
  await wait(700); shot('/tmp/w1.png'); ok('it went over as it was, without loading again', await lms.evaluate(() => window.mark) === 7);
  const b = () => main(({ B }) => { const r = B.room(); return [r, ...r.behind].map((v) => B.windowAt(v.w).win.getBounds()); });
  let [n, o] = await b(); ok('both windows can be seen', Math.abs(n.x - o.x) >= 30 && Math.abs(n.y - o.y) >= 30 || n.x >= o.x + o.width || n.x + n.width <= o.x, [n, o]);
  ok('the new one has the keyboard', await until(() => main(({ B }) => B.window.win.isFocused())));
  await (await until(() => stripOf('Video'))).locator('.tab', { hasText: 'University' }).click(); await is('a click in the other window acts there, and it comes to the front', '[University],Video | [LMS]');
  ok('each page is painted in its own window', await until(() => main(({ B }) => [...B.windows.values()].every((W) => W.win.contentView.children.length === 1), null), 2000));

  await until(() => app.windows().find((w) => w.url() === u('uni'))); await main(({ B }, i) => { B.live.get(i).wc.emit('context-menu', {}, { x: 300, y: 300, selectionText: '', linkText: '', linkURL: '', srcURL: '', mediaType: 'none', editFlags: {}, dictionarySuggestions: [] }); }, await id('University'));
  await bar.waitForSelector('#ctx.on'); l = await rows(); ok('right-click in the page has them too', l.includes('Open in a new window') && l.includes('Duplicate'), l);
  await menu('Duplicate'); await is('the copy waits right after the page', '[University],University,Video | [LMS]');
  ok('silent until it is opened', await main(({ B }) => B.live.get(B.room().pages[1].id).wc.isAudioMuted() && !!B.live.get(B.room().pages[1].id).held));
  await main(({ B }) => B.show(B.room().pages[1].id)); await until(() => main(({ B }) => !B.live.get(B.page().id).loading)); ok('opened, it is the same page', await main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).held && !B.live.get(B.page().id).wc.isAudioMuted(), u('uni')));
  await main(({ B }) => B.close(B.page().id)); await is('closing it leaves the first', '[University],Video | [LMS]');

  // a copy keeps the way back and the place in the page
  await main(({ B }, y) => { B.live.get(B.page().id).wc.loadURL(y); }, u('article', '/long')); await until(() => main(({ B }) => /long/.test(B.page().url) && !B.live.get(B.page().id).loading)); const first = await main(({ B }) => B.page().id);
  await main(({ B }) => B.live.get(B.page().id).wc.executeJavaScript('document.body.style.height="6000px";scrollTo(0,900);new Promise((r)=>setTimeout(r,1200))'));
  await main(({ B }) => { B.copy(B.page().id); }); await until(() => main(({ B }) => B.room().pages.length === 4)); await main(({ B }, i) => B.show(B.room().pages[B.room().pages.findIndex((p) => p.id === i) + 1].id), first);
  ok('a copy keeps the way back', await until(() => main(({ B }) => B.live.get(B.page().id).wc.navigationHistory.canGoBack()))); await main(({ B }) => B.close(B.page().id)); await main(({ B }) => { B.show(B.room().pages.find((p) => /long/.test(p.url)).id); B.history(-1); }); await is('and going back in the first still works', '[University],Video | [LMS]');

  // links and typed addresses open in the window they came from
  await main(({ B }, i) => B.show(i), await id('LMS')); await main(({ does }, y) => { does.go(y); }, u('maps')); await is('what is typed opens in the window in front', 'LMS,[Other] | [University],Video');
  await main(({ B }) => { const p = B.room().pages.find((q) => q.title === 'University'); B.live.get(p.id).input = Date.now(); B.live.get(p.id).wc.executeJavaScript('window.open("/two","_blank");0', true).catch(() => {}); }); await until(async () => (await now()).split(' | ').length === 2 && (await main(({ B }) => B.room().pages.length)) === 5);
  ok('a link opens in the window of its page', await main(({ B }) => { const l2 = B.room().pages, a = l2.find((p) => p.title === 'University'), z = l2.find((p) => /two/.test(p.url)); return z && a.w === z.w; }), await now()); await main(({ B }) => B.close(B.room().pages.find((p) => /two/.test(p.url)).id)); await wait(300);

  // two side by side, one of them taken out
  await main(({ B }, i) => B.show(i), await id('LMS')); await main(({ B }, i) => B.put(i, 1), await id('Other')); await is('two side by side in the second window', '[LMS],[Other] | [University],Video');
  await main(({ B }, i) => { B.put(i, 0); }, await id('Video')); await is('a page from another window can stand beside this one', 'LMS,[Video],[Other] | [University]'); await main(({ B }) => { const v = B.room().behind[0].w; B.join(B.room().pages.find((p) => p.title === 'Video').id, v); }); await is('a page joins another window', 'University,[Video] | LMS,[Other]');

  // rooms
  await main(({ B }) => B.enter('uni')); await is('another room has its own', '-'); ok('and none of the first room is in sight', await main(({ B }) => !B.shows)); await open(u('article')); ok('one window there', await main(({ B }) => [...B.windows.values()].filter((W) => W.visible).length) === 1);
  await main(({ B }) => B.enter('home')); await is('back in the first both are there again', 'University,[Video] | LMS,[Other]'); ok('and only those two', await main(({ B }) => [...B.windows.values()].filter((W) => W.visible).length) === 2);

  // minimising
  await wait(400); await main(({ B }) => { B.window.win.minimize(); }); await is('minimised, the other window is in front', 'LMS,[Other] | -University,[Video]'); ok('the bar goes by that one', await until(() => bar.evaluate(() => document.querySelector('#bar').classList.contains('rail')) ) && await main(({ B }) => B.window.visible));
  await main(({ B }, i) => B.show(i), await id('LMS')); await wait(400); await is('it stays minimised while the other is used', '[LMS],Other | -University,[Video]');
  await main(({ B }) => B.enter('uni')); await wait(400); await main(({ B }) => B.enter('home')); await wait(500); await is('and when its room was left meanwhile', '[LMS],Other | -University,[Video]');
  await main(({ B, over }) => { const late = Date.now() + 3e6; B.naps.shared = () => false; B.S.nap = 5; B.naps.round(Date.now()); B.naps.round(late); }); const vid = await id('Video'); ok('its pages may fall asleep', await until(() => main(({ B }, i) => !B.live.has(i), vid)));
  await main(({ B }) => B.windowAt(B.room().behind[0].w).win.restore()); ok('and wake when it comes back', await until(() => main(({ B }, i) => B.live.has(i) && B.onScreen(i), vid)));

  // closing
  await main(({ B }, i) => B.show(i), await id('LMS')); await is('two windows', '[LMS],Other | University,[Video]'); await wait(300);
  ok('its x says what it closes', /this window/.test(await (await stripOf('LMS')).getAttribute('.shut', 'title'))); await (await stripOf('LMS')).click('.shut'); await is('the x closes the pages of that window only', 'University,[Video]'); ok('and the window is gone', await until(async () => await wins() === 1));
  await wait(200); ok('without a word', !(await bar.textContent('#cards')), await bar.textContent('#cards'));
  await main(({ B }) => { B.reopen(); B.reopen(); }); await main(({ B }, i) => B.apart(i), await id('LMS')); await main(({ B }, [i, to]) => B.join(i, B.find(to).p.w), [await id('Other'), await id('LMS')]); await main(({ B }, i) => B.show(i), await id('LMS')); await is('two windows again', 'Other,[LMS] | University,[Video]');
  await main(({ B }, i) => B.close(i), await id('Other')); await main(({ B }, i) => B.close(i), await id('LMS')); await is('the last page takes its window along', 'University,[Video]'); ok('nothing of it stays', await until(async () => await wins() === 1 && await main(({ B }) => B.room().pages.length === 2 && [...B.live.keys()].every((i) => B.find(i)) && B.windows.size === 1)), await main(({ B }) => [B.live.size, B.windows.size]));
  ok('one window: its x is for the room again', await until(async () => /in this room/.test(await tops()[0].getAttribute('.shut', 'title'))));

  // a third window doesn't hide the second
  await main(({ B }) => { B.window.win.setBounds({ x: 760, y: 40, width: 660, height: 600 }); }); await open(u('lms')); await open(u('article')); for (const t of ['LMS', 'Why the sea keeps time']) { await main(({ B }, i) => B.apart(i), await id(t)); await until(() => main(({ B }) => B.window.win.isFocused())); await wait(300); await main(({ B }, i) => B.show(i), await id('Video')); await wait(400); }
  const spots = await main(({ B }) => [...B.windows.values()].filter((W) => W.visible).map((W) => W.win.getBounds())); ok('three windows, none right on another', spots.length === 3 && spots.every((a, i) => spots.every((c, k) => i === k || Math.abs(a.x - c.x) >= 20 || Math.abs(a.y - c.y) >= 20)), spots);
  await main(({ B }) => { global.turns = 0; const l = [...B.windows.values()].filter((W) => W.visible); for (const { win } of l) win.on('focus', () => { global.turns++; }); for (const { win } of l) win.focus(); }); await wait(600); await main(() => { global.turns = 0; }); await wait(400); const turns = await main(() => global.turns); ok('called one right after the other, they do not go on fighting for the keyboard', !turns, turns); await main(({ B }, i) => B.show(i), await id('Video')); await wait(300);
  await main(({ B }) => { for (const v of [...B.room().behind]) B.shut(v.w); }); await wait(300);

  // the only page of a window
  await main(({ B }, i) => B.close(i), await id('University')); await right('Video'); await menu('Open in a new window'); await is('the only page of a window stays, and a copy opens beside it', '[Video] | [Video]'); ok('what plays does not start twice', await main(({ B }) => !B.live.get(B.page().id).fresh)); await wait(300);
  await main(({ B }) => { B.window.toggleMax(); }); await wait(300);

  // shaking the circle, with windows in every room
  await main(({ does }) => does.sweep()); ok('shaking closes every window and page', await until(async () => await wins() === 0 && await main(({ B }) => B.live.size === 0 && B.S.rooms.every((r) => !r.pages.length && !r.behind.length))), await main(({ B }) => [B.live.size, B.S.rooms.map((r) => r.behind)]));
  ok('and forgets the extra windows', await until(() => main(({ B }) => [...B.windows.keys()].every((k) => !k))));
  await bar.click('.card button'); await is('Undo brings both windows back', '[Video] | [Video]'); ok('and the other room its page', await main(({ B }) => B.S.rooms[1].pages.length === 1));

  // the next start
  const large = (yes) => until(() => main(({ B }, y) => B.window.win.isMaximized() === y, yes)); await large(true); await wait(200); await main(({ B }) => B.window.toggleMax()); await large(false); await wait(200); // the desktop here takes a moment over each
  const at = await main(({ B }) => { B.window.win.setBounds({ x: 200, y: 90, width: 700, height: 500 }); return B.window.w; }); await wait(500); await main(({ B }, y) => { B.open(y); }, u('lms')); await until(() => id('LMS')); await wait(300); await main(({ B }) => { B.put(B.page().id, 2); });
  errors(); await app.close(); L = await launch(data); ({ app, bar, main } = L); ok('at the next start only the bar shows', await main(({ B }) => !B.shows && B.live.size === 0));
  await main(({ B }, i) => B.show(i), await id('LMS')); await is('opening a page brings the room back as it was left', 'Video,[LMS] | [Video]'); ok('with its windows in their places', await until(() => main(({ B }, w) => { const q = B.windowAt(w).win.getBounds(); return w > 0 && Math.abs(q.x - 200) < 30 && q.width === 700 && q.height === 500; }, at)), await main(({ B }, w) => B.windowAt(w).win.getBounds(), at));

  // with the real pointer: a page pulled out of one window and let go on the strip of the other
  await main(({ B }) => { const [f, g] = [B.window, B.windowAt(B.room().behind[0].w)]; if (g.max) g.toggleMax(); g.win.setBounds({ x: 760, y: 60, width: 600, height: 700 }); f.win.setBounds({ x: 120, y: 160, width: 600, height: 700 }); }); await wait(700);
  const tab = await stripOf('LMS'), t = await tab.locator('.tab', { hasText: 'LMS' }).boundingBox(), o_ = await main(({ B }) => B.window.win.getContentBounds()), from = [Math.round(o_.x + t.x + 14), Math.round(o_.y + t.y + 12)];
  x('mousemove', ...from); await wait(200); x('mousedown', 1); for (let i = 1; i <= 10; i++) { x('mousemove', Math.round(from[0] + (1060 - from[0]) * i / 10), Math.round(from[1] + (74 - from[1]) * i / 10)); await wait(40); } await wait(250); shot('/tmp/w2.png');
  ok('on the way there is no frame', await bar.evaluate(() => getComputedStyle(document.querySelector('#drop')).display === 'none' && getComputedStyle(document.querySelector('#carry')).display !== 'none')); x('mouseup', 1); await is('let go there, it joins that window', 'Video,[LMS] | [Video]'); ok('that is the other one now', await until(() => main(({ B }, w) => B.room().w !== w, at))); await wait(300); shot('/tmp/w3.png');
  x('mousemove', 500, 690); await wait(150); x('click', 1); await is('a real click in a window brings it to the front', '[Video] | Video,[LMS]');

  // the private room forgets its windows too
  await main(({ B }) => B.enter('private')); await open(u('maps')); await open(u('uni')); await main(({ B }) => B.apart(B.page().id)); await is('the private room can have two as well', '[University] | [Other]'); await main(({ B }) => B.enter('home')); ok('leaving it closes both', await until(() => main(({ B }) => { const r = B.S.rooms.find((q) => q.secret); return !r.pages.length && !r.behind.length && B.live.size === 3; })));
  errors(); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.stack.slice(0, 900)); process.exit(2); });
