const { launch, fresh, ok, wait, until, sites, done } = require('./kit'), { handle, topOf, tabAt } = require('./kit');
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, data = fresh();
  const { app, bar, errors, main } = await launch(data);
  ok('opens with only the bar', await until(() => main(({ over }) => over.isVisible())) && await main(({ B }) => !B.window.visible && !B.window.win)); // the very first start on a new computer takes a moment
  ok('no page buttons yet', await bar.evaluate(() => !document.querySelector('[data-show],[data-h]')));
  await bar.screenshot({ path: '/tmp/s1.png', omitBackground: true });
  await bar.keyboard.press('Control+s'); await bar.waitForSelector('#goin');
  await bar.keyboard.type(`uni.localhost:${port}`); await wait(200);
  ok('address is recognised', /Go to/.test(await bar.textContent('#golist .sel')));
  await bar.screenshot({ path: '/tmp/s2.png' });
  await bar.keyboard.press('Enter');
  ok('page window appears', await until(() => main(({ B }) => B.window.visible && B.page()?.title === 'University')));
  const top = await until(() => topOf(app));
  ok('its icon and name are in the strip above it', await until(() => top.evaluate(() => !!document.querySelector('.tab.now img') && document.querySelector('.tab.now b').textContent === 'University')));
  await wait(600); await bar.screenshot({ path: '/tmp/s3.png' });
  await main(({ B }, x) => { B.keep('home', { url: x }); B.keep('pins', { url: x }); }, u('lms'));
  await until(() => bar.$(`#track [data-url="${u('lms')}"]`));
  await bar.click(`#track [data-url="${u('lms')}"]`);
  ok('a pin opens its site', await until(() => main(({ B }) => B.page().title === 'LMS' && B.room().pages.length === 2)));
  await wait(300); await bar.click(`#track [data-url="${u('lms')}"]`); await wait(300);
  ok('a pin goes to its open page', await main(({ B }) => B.room().pages.length === 2));
  await top.hover('.tab >> nth=0'); await wait(1000);
  ok('preview shows a picture', await bar.evaluate(() => document.querySelector('#look').classList.contains('on') && !!document.querySelector('#look .th>img')));
  await bar.screenshot({ path: '/tmp/s4.png' });
  await bar.click('#look [data-link]'); await wait(100);
  ok('copy link', (await app.evaluate(({ clipboard }) => clipboard.readText())) === u('uni'));
  // drag the first page to the right side, by its preview
  const size = await bar.evaluate(() => [innerWidth, innerHeight]), [ox, oy] = await main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(); return [w.x - o.x, w.y - o.y]; }), drag = (x, y) => top.mouse.move(x - ox, y - oy, { steps: 6 }); // the strip's window has the pointer all along
  await top.mouse.move(500, 400); await wait(700); await top.hover('.tab >> nth=0'); await until(() => bar.$('#look.on .th')); await wait(250); const g = await (await bar.$('#look .th')).boundingBox();
  await bar.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await bar.mouse.down(); await bar.mouse.move(400, 300, { steps: 6 }); await bar.mouse.move(size[0] - 120, 400, { steps: 6 }); await wait(150);
  ok('drop place says where', /University on the right/.test(await bar.textContent('#drop')), await bar.textContent('#drop'));
  await bar.screenshot({ path: '/tmp/s5.png' }); await bar.mouse.up(); await wait(500);
  ok('two pages side by side', await main(({ B }) => { const r = B.room(), k = B.window.win.contentView.children.length; return r.panes.length === 2 && r.pages.find((p) => p.id === r.panes[1]).title === 'University' && k === 2; }));
  // drag it to the pins
  await top.mouse.move(...await tabAt(app, 1)); await top.mouse.down(); await drag(400, 300); const z = await (await bar.$('.pz')).boundingBox(); await drag(z.x + 20, z.y + 20); await top.mouse.up(); await wait(300);
  ok('dragging onto the pins pins it', await main(({ B }) => B.S.pins.some((x) => x.url.includes('uni.localhost') && x.name === 'UNI')), await main(({ B }) => B.S.pins));
  // shortcuts from the page
  const page = app.windows().find((w) => w.url().includes('uni.localhost'));
  await main(({ B }) => { const p = B.room().pages.find((q) => q.title === 'University'); B.put(p.id, 2); });
  await wait(200); await page.click('#a'); await until(() => main(({ B }) => B.page().url.endsWith('/two')));
  await until(async () => handle(app, main, await main(({ B }) => B.page().id), 'back'));
  ok('back button', await until(() => main(({ B }) => !B.page().url.endsWith('/two'))));
  const key = (keyCode, modifiers = []) => main(({ B }, [k, m]) => { const w = B.live.get(B.page().id).wc; for (const type of ['keyDown', 'keyUp']) w.sendInputEvent({ type, keyCode: k, modifiers: m }); }, [keyCode, modifiers]);
  await key('Right', ['alt']); ok('Alt+Right goes forward', await until(() => main(({ B }) => B.page().url.endsWith('/two'))));
  await key('s', ['control']); ok('Ctrl+S in a page opens search', await until(() => bar.$('#goin'))); await bar.keyboard.press('Escape'); await wait(200);
  ok('Escape closes it', !(await bar.$('#goin')));
  await main(({ B }) => B.show(B.room().pages.find((p) => p.title === 'LMS').id)); await wait(200);
  // rooms
  await bar.click('[data-pop=room]'); await wait(400); await bar.screenshot({ path: '/tmp/s6.png' });
  await bar.click('#pop [data-enter=uni]'); await wait(300);
  ok('a room with nothing open leaves only the bar', await main(({ B }) => !B.window.visible && B.S.cur === 'uni'));
  ok('its pop-out stays for picking a site', await bar.evaluate(() => document.querySelector('#pop').classList.contains('on')));
  await bar.click('#pop [data-add]'); await bar.click('#ctx .mi'); await bar.fill('#sname', 'Course page'); await bar.fill('#surl', 'not an address'); await bar.click('#addsite .hot >> nth=-1'); await wait(200);
  ok('a wrong address is explained', /does not look right/.test(await bar.textContent('#pop')));
  await bar.fill('#surl', `article.localhost:${port}/`); await bar.click('#addsite button.hot >> nth=-1'); await wait(300);
  ok('site saved to the room', await main(({ B }) => B.room().sites[0]?.name === 'Course page'));
  ok('the pop-out closes after saving', await bar.evaluate(() => !document.querySelector('#pop').classList.contains('on')));
  await bar.click('[data-pop=room]'); await wait(300); await bar.click('#pop [data-enter=uni]'); await wait(300);
  await bar.click('#pop .app[data-url]'); ok('and opens', await until(() => main(({ B }) => B.window.visible && /sea/.test(B.page().title))));
  await bar.keyboard.press('Alt+1'); await wait(300); ok('Alt+1 goes back with pages as left', await main(({ B }) => B.S.cur === 'home' && B.window.visible && B.page().title === 'LMS'));
  // ring
  await bar.click('#puck'); await wait(500); const c = await (await bar.$('#puck')).boundingBox(); await bar.mouse.move(c.x + 24, c.y + 24); await bar.mouse.down(); await wait(500);
  ok('holding opens the ring', await bar.evaluate(() => document.querySelectorAll('#ring>span').length) === 6, await bar.evaluate(() => document.querySelectorAll('#ring>span').length));
  const t = await bar.evaluate(() => { const r = document.querySelector('#ring .page').getBoundingClientRect(); return [r.right - 12, r.y + r.height / 2]; }); ok('with names beside the icons', await bar.evaluate(() => [...document.querySelectorAll('#ring>span')].every((e) => e.querySelector('em').offsetWidth > 10))); await bar.mouse.move(...t, { steps: 4 }); await wait(150); await bar.screenshot({ path: '/tmp/s7.png' }); await bar.mouse.up();
  ok('letting go opens that page', await until(() => main(({ B }) => B.page().url.includes('uni.'))));
  await bar.click('#puck'); await wait(300);
  // closing the window closes the room's pages, without a word
  await main(({ B }) => B.window.win.close());
  ok('closing the window closes the pages of the room and leaves the bar', await until(() => main(({ B, over }) => !B.window.visible && over.isVisible() && B.room().pages.length === 0)));
  ok('the other room keeps its page', await main(({ B }) => B.S.rooms.find((r) => r.id === 'uni').pages.length === 1));
  await wait(200); ok('nothing is said about it', !(await bar.$('.card')));
  await main(({ does }) => { does.reopen(); does.reopen(); }); ok('the shortcut for a closed page brings them back', await until(() => main(({ B }) => B.window.visible && B.room().pages.length === 2)));
  await bar.screenshot({ path: '/tmp/s8.png' });
  await main(async ({ B }) => { for (const { id } of B.room().pages) { const { wc } = B.live.get(id); while (wc.isLoading()) await new Promise((r) => setTimeout(r, 50)); await wc.loadURL(`${wc.getURL().split('#')[0].split('?')[0]}?on`); } }); await wait(300); // so each has a way back
  ok('no errors', !errors.length, errors);
  // the setup asks every window to close at once: that is quitting, and the pages stay for next time
  const gone = new Promise((r) => app.process().once('exit', r));
  await main(({ B, over }) => { setTimeout(() => { B.window.win.close(); over.close(); }, 50); }); await gone;
  // second launch
  const two = await launch(data);
  ok('next launch: only the bar, pages remembered', await two.main(({ B }) => !B.window.win && B.room().pages.length === 2 && B.live.size === 0));
  const c2 = await (await two.bar.$('#puck')).boundingBox(); await two.bar.mouse.move(c2.x + 24, c2.y + 24); await two.bar.mouse.down(); await wait(600);
  const first = await two.bar.evaluate(() => { const r = document.querySelector('#ring .page').getBoundingClientRect(); return document.querySelectorAll('#ring .page img').length === 2 && document.querySelector('#bar').offsetHeight < 80 && [r.x + r.width / 2, r.y + r.height / 2]; }); ok('holding the circle of an open bar shows them', !!first);
  await two.bar.mouse.move(...first, { steps: 4 }); await two.bar.mouse.up(); ok('a remembered page opens with its history', await until(() => two.main(({ B }) => B.window.visible && B.live.get(B.page().id).wc.navigationHistory.canGoBack())));
  ok('and the bar is open again', await until(() => two.bar.evaluate(() => document.querySelector('#bar').offsetHeight > 200))); await wait(400); const top2 = topOf(two.app);
  await top2.mouse.click(...await tabAt(two.app, 0), { button: 'middle' }); await wait(400); ok('middle click closes', await two.main(({ B }) => B.room().pages.length === 1));
  await top2.mouse.click(...await tabAt(two.app, 0), { button: 'middle' }).catch(() => {}); /* the window goes with it */ await wait(300); ok('last page closed: only the bar', await two.main(({ B }) => !B.window.visible && B.room().pages.length === 0));
  ok('no errors after relaunch', !two.errors.length, two.errors);
  await two.app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
