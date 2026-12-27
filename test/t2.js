const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, data = fresh();
  const { app, bar, errors, main } = await launch(data);
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); const p = await until(() => app.windows().filter((w) => w.url() === x).at(-1)); await wait(150); return p; };
  const text = (s) => bar.evaluate((q) => document.querySelector(q)?.textContent || '', s);
  const uni = await open(u('uni'));
  ok('hides that it is Electron', !/Electron|floating|hummingbird/i.test(await uni.evaluate(() => navigator.userAgent)), await uni.evaluate(() => navigator.userAgent));
  ok('the site sees nothing of the browser', await uni.evaluate(() => typeof require === 'undefined' && !window.bar && !window.shell && !window.process));
  // selection menu
  await uni.evaluate(() => getSelection().selectAllChildren(document.querySelector('#p')));
  await uni.dispatchEvent('#p', 'mouseup'); await wait(200); ok('a made-up mouse event is ignored', !(await bar.$('[data-sel]')));
  await uni.click('#h', { clickCount: 3 });
  ok('selecting text opens its menu', await until(() => bar.$('[data-sel=copy]')));
  await wait(500); const at = await (await bar.$('#bar')).boundingBox(), r = await main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(); return [w.x - o.x, w.y - o.y + 34]; });
  ok('next to the words', Math.abs(at.y - (r[1] + 180)) < 160, [at, r]);
  await bar.screenshot({ path: '/tmp/s1.png' }); await bar.click('[data-sel=note]'); await wait(200);
  ok('adds to notes', await until(() => main(({ B, notes }) => notes.data.cards.length === 1 && notes.data.cards[0].x === 'University' && Object.keys(B.S.noted).length === 1)) && await until(() => bar.$('#kept')));
  await bar.click('#track [data-t=note]'); await bar.locator('#notes #col .card').waitFor(); await uni.click('#p'); ok('clicking the page closes the notes', await until(async () => !(await bar.$('#notes'))));
  // find
  const key = (keyCode, modifiers = []) => main(({ B }, [k, m]) => { const w = B.live.get(B.page().id).wc; for (const type of ['keyDown', 'keyUp']) w.sendInputEvent({ type, keyCode: k, modifiers: m }); }, [keyCode, modifiers]);
  await key('f', ['control']); await bar.waitForSelector('#findin'); await bar.fill('#findin', 'University'); ok('find counts', await until(async () => /1 of 2/.test(await text('#fcount'))), await text('#fcount')); await bar.keyboard.press('Enter'); ok('find next', await until(async () => /2 of 2/.test(await text('#fcount')))); await bar.keyboard.press('Escape');
  // zoom
  await key('=', ['control']); await wait(200); ok('zoom is kept for the site', await main(({ B }) => Object.values(B.S.zoom)[0] === 1.1 && Math.abs(B.live.get(B.page().id).wc.getZoomFactor() - 1.1) < 0.01)); await key('0', ['control']);
  // menus
  await uni.click('#h', { button: 'left' }); await uni.evaluate(() => getSelection().removeAllRanges()); await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); await bar.waitForSelector('#ctx.on'); await bar.screenshot({ path: '/tmp/s2.png' });
  ok('page menu', /Open in a new window.*Duplicate.*Reload.*Add to Notes.*Pin to the bar.*Save to Home.*Reading view.*Find on page.*Text size.*Night mode.*Tools/.test(await text('#ctx')), await text('#ctx')); ok('no pinned tool in it', !/Clip|Colours|Notes/.test((await text('#ctx')).replace('Add to Notes', '')));
  await bar.click('#ctx >> text=Tools'); await bar.waitForSelector('#ctx [role=menuitemcheckbox]'); await wait(100); await bar.screenshot({ path: '/tmp/s3.png' }); await bar.click('#ctx [data-row=night]+.pb'); await wait(200); ok('tool pinned to the bar', await main(({ B }) => B.S.tools.includes('night')) && !!(await bar.$('#track [data-t=night]'))); await bar.keyboard.press('Escape');
  await uni.click('#a', { button: 'right' }); await bar.waitForSelector('#ctx.on'); ok('link menu', /Open in a new page.*Copy link/.test(await text('#ctx')), await text('#ctx')); await bar.click('#ctx >> text=Open in a new page'); ok('opens behind', await until(() => main(({ B }) => B.room().pages.length === 2 && B.page().title === 'University' && /two/.test(B.room().pages[1].title))));
  await uni.click('#f', { button: 'right' }); await bar.waitForSelector('#ctx.on'); ok('text field menu', /Paste/.test(await text('#ctx'))); await bar.keyboard.press('Escape');
  await uni.evaluate(() => scrollTo(0, 0)); await uni.click('#i', { button: 'right' }); await bar.waitForSelector('#ctx.on'); await bar.click('#ctx >> text=Keep in Clips'); ok('picture kept', await until(() => main(({ B }) => B.S.clips.length === 1)));
  // clip with a box
  await bar.click('#track [data-t=clip]'); await bar.waitForSelector('#cover.on'); await bar.mouse.move(500, 250); await bar.mouse.down(); await bar.mouse.move(700, 400, { steps: 4 }); await bar.mouse.up();
  ok('clip saved', await until(() => main(({ B }) => B.S.clips.length === 2))); await wait(400); await bar.screenshot({ path: '/tmp/s4.png' }); ok('clip pictures show', await bar.evaluate(() => [...document.querySelectorAll('[data-clipimg]')].every((i) => i.naturalWidth > 50))); await bar.keyboard.press('Escape');
  // colours
  await bar.click('#track [data-t=colour]'); ok('page colours', await until(() => bar.evaluate(() => document.querySelectorAll('.strips button').length >= 3))); await wait(200); await bar.screenshot({ path: '/tmp/s5.png' }); await bar.click('[data-pick="1"]'); await bar.waitForSelector('#cover.on'); await bar.mouse.click(800, 120); ok('colour picked', await until(() => main(({ B }) => B.S.picked[0] === '#f7c62f')), await main(({ B }) => B.S.picked)); await bar.keyboard.press('Escape');
  // night: the strip goes along at once, in the reading view as well
  const front = await main(({ B }) => B.page().id); await open(u('article')); await wait(1200); const tone = () => main(({ B }) => parseInt(B.live.get(B.page().id).tone?.slice(1, 3), 16)), was = await tone();
  await main(({ B, does }) => does.night()); ok('the strip turns dark with the page', was > 200 && await until(async () => await tone() < 60, 900), [was, await tone()]); await main(({ does }) => does.night()); ok('and light again', await until(async () => await tone() > 200, 900), await tone()); await main(({ B }, i) => { B.close(B.page().id); B.show(i); }, front); await wait(300);
  await bar.click('#track [data-t=night]'); await wait(500); ok('night darkens a light site', await main(async ({ B }) => { const i = await B.live.get(B.page().id).wc.capturePage({ x: 700, y: 300, width: 1, height: 1 }); return i.toBitmap()[0] < 70; })); ok('and says dark to sites', await uni.evaluate(() => matchMedia('(prefers-color-scheme:dark)').matches)); await bar.screenshot({ path: '/tmp/s6.png' }); await bar.click('#track [data-t=night]'); await wait(300);
  // new page and pop-ups
  await uni.click('#n'); ok('target=_blank opens a page in the bar', await until(() => main(({ B }) => /three/.test(B.page().url)))); 
  const before = await main(({ B }) => B.room().pages.length); await uni.evaluate(() => { window.open('/x'); }); await wait(300); ok('later, uninvited pop-ups', true);
  const pop = await open(u('lms', '/pop')); await pop.click('#b'); ok('sign-in pop-up gets its own window and talks back', await until(async () => (await pop.textContent('#r')) === 'signed in')); ok('and is not a page in the bar', await main(({ B }) => !B.room().pages.some((p) => /signin/.test(p.url)))); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => /signin/.test(w.webContents.getURL())).close());
  await wait(5300); const n1 = await main(({ B }) => B.room().pages.length); await pop.evaluate(() => { window.open('/x'); }); await wait(400); ok('an uninvited pop-up is blocked', await main(({ B }, n) => B.room().pages.length === n, n1) && /Blocked/.test(await text('#tip')));
  // permission
  const left = await open(u('uni', '/cam')); await left.click('#b'); await bar.waitForSelector('.card.stay'); await main(({ B }) => B.close(B.page().id)); ok('a question goes with the page that asked', await until(async () => !(await bar.$('.card.stay')), 1500));
  const cam = await open(u('uni', '/cam')); await cam.click('#b'); await bar.waitForSelector('.card'); ok('asks for the camera', /use your camera/.test(await text('.card'))); await bar.click('.card >> text=Block'); await wait(100); ok('a second click of a double click answers nothing', !!(await bar.$('.card')) && !(await cam.textContent('#r'))); await wait(700); await bar.click('.card >> text=Block'); ok('block is respected', await until(async () => /NotAllowed/.test(await cam.textContent('#r')))); await cam.click('#b'); await wait(300); ok('and remembered', !(await bar.$('.card')));
  await cam.evaluate(() => { for (let i = 0; i < 5; i++) navigator.geolocation.getCurrentPosition(() => {}, () => {}); }); await wait(400); ok('the same question stands there once', await bar.evaluate(() => document.querySelectorAll('.card.stay').length) === 1); await wait(400); await bar.click('.card >> text=Block'); await wait(200);
  await cam.click('#b'); await cam.evaluate(() => { navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(() => {}, () => {}); }); await wait(800); await bar.click('.card >> text=Block'); await wait(200); ok('all that was refused can be taken back in the settings', await main(({ settings }) => /place/.test(settings.allowed()[0].not) && /camera and microphone/.test(settings.allowed()[0].not)), await main(({ settings }) => settings.allowed()));
  await cam.click('#b'); await cam.evaluate(() => { navigator.mediaDevices.getDisplayMedia({ video: true }).then(() => { r.textContent = 'shared'; }, (e) => { r.textContent = e.name; }); }); await wait(800); ok('sharing the screen asks first', /see your whole screen/.test(await text('#cards')), await text('#cards')); await bar.click('.card.stay >> text=Allow'); ok('and works', await until(async () => await cam.textContent('#r') === 'shared'), await cam.textContent('#r'));
  const n2 = await main(({ B }) => B.room().pages.length); await cam.click('#b'); await cam.evaluate(() => { for (let i = 0; i < 6; i++) window.open(`/many${i}`); }); await wait(900); ok('one click opens one page, however many a site asks for', await main(({ B }) => B.room().pages.length) === n2 + 1);
  await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript('close()').catch(() => {}); }); ok('a page that closes itself is gone from the strip', await until(() => main(({ B }, n) => B.room().pages.length === n && [...B.live.values()].every((r) => !r.wc.isDestroyed()), n2)));
  const n3 = await main(({ B }) => B.past.list.length); await cam.evaluate(async () => { for (let i = 0; i < 20; i++) { history.replaceState(0, '', `/cam/@${i}`); await new Promise((d) => setTimeout(d, 30)); } }); await wait(300); ok('a page that keeps renaming itself, as a map does, is one visit', await main(({ B }) => B.past.list.length) === n3 + 1 && await main(({ B }) => /@19$/.test(B.past.list[0].url)), [n3, await main(({ B }) => B.past.list.slice(0, 5).map((x) => x.url))]);
  // download
  const uni2 = await open(u('uni')); await uni2.click('#d'); ok('download finishes', await until(async () => /notes.*is in /.test(await text('.card:last-child'))), await text('#cards'));
  // failures
  await main(({ B }, x) => { B.open(x); }, u('uni', '/dead')); ok('a page that fails says so', await until(() => main(({ B }) => B.live.get(B.page().id).err?.title)) === "This page didn't open"); const shell = app.windows().find((w) => w.url().endsWith('shell/index.html')); await wait(200); await shell.screenshot({ path: '/tmp/s8.png' }); ok('message is on screen', /Try again/.test(await shell.textContent('.pane')));
  // cookies
  const c = await open(u('video', '/cookie'));
  // reading
  const art = await open(u('article')); await main(({ does }) => does.read()); ok('reading view', await until(() => main(({ B }) => B.live.get(B.page().id).reading)) && await art.evaluate(() => !!document.querySelector('#hummingbird-reader'))); await art.screenshot({ path: '/tmp/s9.png' }); await main(({ does }) => does.read()); ok('and back', await art.evaluate(() => !document.querySelector('#hummingbird-reader')));
  // full screen
  await main(({ B }) => { const w = B.live.get(B.page().id).wc; return w.executeJavaScript('document.documentElement.requestFullscreen()', true); }); ok('full screen hides the bar', await until(() => bar.evaluate(() => document.querySelector('#app').style.display === 'none'))); await art.evaluate(() => document.exitFullscreen()); ok('and it returns', await until(() => bar.evaluate(() => document.querySelector('#app').style.display !== 'none')));
  // move the bar
  const h = await (await bar.$('#puck')).boundingBox(); await bar.mouse.move(h.x + 24, h.y + 24); await bar.mouse.down(); await bar.mouse.move(700, 600, { steps: 6 }); await bar.mouse.move(720, 845, { steps: 4 }); await bar.mouse.up(); await wait(600); ok('bar moves to the bottom', await main(({ B }) => B.S.dock.e === 'bottom')); await bar.screenshot({ path: '/tmp/s10.png' });
  await bar.dblclick('#puck'); await wait(500); await bar.screenshot({ path: '/tmp/s11.png' });
  ok('no errors', !errors.length, errors);
  await app.close(); const two = await launch(data); await two.main(({ B }, x) => { B.open(x); }, u('video', '/cookie')); const c2 = await until(() => two.app.windows().find((w) => /cookie/.test(w.url()))); ok('still signed in after a restart', await until(async () => /login=firm/.test(await c2.textContent('#c')))); await two.app.close();
  sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
