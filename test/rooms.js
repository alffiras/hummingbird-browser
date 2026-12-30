// The rooms window with the real pointer: it stays after a room is chosen, shows its pages, and goes a moment after the pointer has left it.
const { topOf, launch, fresh, ok, wait, until, sites, done } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim(), shot = (f) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '1440x860', '-i', process.env.DISPLAY, '-frames:v', '1', f]);
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`;
  const { app, bar, errors, main } = await launch(fresh());
  const open = async (y) => { await main(({ B }, z) => { B.open(z); }, y); await until(() => main(({ B }, z) => B.page()?.url === z && !B.live.get(B.page().id).loading, y)); };
  await open(u('uni')); await open(u('lms'));
  await main(({ B }) => B.enter('uni')); for (const n of ['article', 'video', 'uni', 'lms']) await open(u(n));
  await main(({ B }) => B.enter('home')); await wait(600);
  const on = () => bar.evaluate(() => document.querySelector('#pop').classList.contains('on')), rows = () => bar.evaluate(() => document.querySelectorAll('#pop .pg').length), strip = () => topOf(app).evaluate(() => document.querySelectorAll('.tab:not(.gone)').length);
  const box = async (s) => { const o = await main(({ over }) => over.getBounds()), b = await bar.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, s); return { x: Math.round(o.x + b.x + b.w / 2), y: Math.round(o.y + b.y + b.h / 2), l: Math.round(o.x + b.x), t: Math.round(o.y + b.y), r: Math.round(o.x + b.x + b.w), b: Math.round(o.y + b.y + b.h) }; };
  const go = async (s) => { const b = await box(s); x('mousemove', b.x, b.y); await wait(150); return b; }, press = async (s) => { const b = await go(s); x('click', 1); await wait(500); return b; };
  const room = (id) => `#pop [data-enter=${id}]`, ICON = '#track [data-pop=room]', away = [1200, 500];

  await press(ICON); ok('a click on the icon opens it, with the pages that are open, as in the strip', await on() && await rows() === 2 && await strip() === 2);
  x('mousemove', 300, 830); await wait(900); ok('it waits for a pointer that has not been in it yet', await on());
  let a = await go(room('uni')); x('click', 1); await wait(700); shot('/tmp/r1.png');
  ok('it stays after a room is chosen', await on() && await main(({ B }) => B.S.cur === 'uni' && B.window.visible));
  ok("and shows that room's pages", await strip() === 4 && await rows() === 4 && /University/.test(await bar.textContent('#pop header')));
  ok('the bar keeps the keyboard meanwhile', await main(({ over }) => over.isFocused()));
  let b = await box(room('uni')); ok('the rooms stay under the pointer', b.x === a.x && b.y === a.y, [a, b]);
  a = await press(room('home')); b = await box(room('home')); ok('another room can be tried', await on() && await strip() === 2 && await rows() === 2 && b.x === a.x && b.y === a.y);
  await press(room('uni'));

  const w = await box('#pop'), away2 = [w.r + 60, w.y];
  x('mousemove', w.r + 5, w.y); await wait(800); ok('the very edge still counts as inside', await on());
  x('mousemove', ...away2); await wait(200); ok('it does not go at once', await on());
  await go(room('home')); await wait(700); ok('coming back keeps it open', await on());
  await go(ICON); await wait(800); ok('so does resting on its icon', await on());
  await go(room('home')); x('mousemove', ...away); await wait(1000); ok('it goes when the pointer has left', !(await on())); shot('/tmp/r2.png');
  ok('and the page has the keyboard', await until(() => main(({ B }) => B.window.win.isFocused() && B.live.get(B.page().id).wc.isFocused())) && await main(({ B }) => B.S.cur === 'uni'));

  await main(({ B }) => { B.window.win.minimize(); B.changed(); }); await wait(500);
  await press(ICON); ok('with no window on screen it lists the pages', await rows() === 4, await rows()); await press('#pop .pg [data-show]'); ok('a page chosen in it opens, and it stays', await on() && await main(({ B }) => B.window.visible && B.page().id === B.room().pages[0].id));
  await main(({ B }, y) => B.keep('uni', { url: y, name: 'Maps', icon: '' }), u('maps')); await wait(300); a = await box(room('uni'));
  await press('#pop .app[data-url]'); await until(async () => (await rows()) === 5); await wait(500); shot('/tmp/r3.png'); b = await box(room('uni'));
  ok('so does a saved site', await on() && await main(({ B }, y) => B.page().url === y && B.window.visible, u('maps'))); ok('and its page joins the list, marked', await rows() === 5 && /Other/.test(await bar.textContent('#pop .pg [aria-current=true]')), await bar.textContent('#pop')); ok('while the rooms keep their place', a.x === b.x && a.y === b.y, [a, b]);
  await press('#pop .app[data-url]'); ok('again it goes to the same page', await on() && await rows() === 5);
  x('mousemove', ...away); await wait(1000); ok('then it goes with the pointer', !(await on())); ok('and typing reaches the page', await main(({ B }) => B.window.win.isFocused() && B.live.get(B.page().id).wc.isFocused())); await main(({ B }) => B.close(B.page().id)); await wait(400);
  await main(({ B }) => { B.window.win.minimize(); B.changed(); }); await wait(500);
  await press(ICON); const n = await box('#pop .pg:last-child [data-close]'); x('mousemove', n.x, n.y); await wait(150); x('click', 1); await until(async () => (await rows()) === 3); await wait(200); x('mousemove', n.x + 1, n.y); await wait(900);
  ok('closing a page makes it smaller, not closed', await on() && await rows() === 3 && n.b > (await box('#pop')).b - 12, [await on(), n, await box('#pop')]);
  await go(room('uni')); x('click', 3); await wait(400); const c = await box('#ctx'); x('mousemove', c.r - 8, c.b - 8); await wait(900); ok('its right-click menu does not close it', await on() && await bar.evaluate(() => document.querySelector('#ctx').classList.contains('on'))); x('key', 'Escape'); await wait(200);
  await press('#pop [data-add]'); await press('#ctx .mi'); x('mousemove', ...away); await wait(1000); ok('nor does it go while a site is being added', !!(await bar.$('#addsite'))); await press('#pop [data-cancel]'); ok('Cancel closes it', !(await on()));

  await main(({ B }) => B.enter('home')); await wait(300); if (await on()) { x('key', 'Escape'); await wait(300); }
  for (const e of ['bottom', 'top', 'right']) {
    await main(({ B }, s) => { B.S.dock = { ...B.S.dock, e: s, p: 0.5 }; B.enter('home'); B.changed(); }, e); await wait(900);
    await press(ICON); a = await press(room('uni')); b = await box(room('uni')); const p = await box('#pop'), k = await box('#bar'); shot(`/tmp/r-${e}.png`);
    ok(`the rooms stay under the pointer with the bar at the ${e}`, await on() && b.x === a.x && b.y === a.y, [a, b]);
    ok('and the window beside the bar', p.b <= k.t || p.t >= k.b || p.r <= k.l || p.l >= k.r, [p, k]);
    await press(room('private')); const m = await box('#tip'), q = await box('#pop'); ok('what is said about the private room is not hidden by it', await bar.evaluate(() => document.querySelector('#tip.on')?.textContent === 'Nothing in here is remembered') && (m.b <= q.t || m.t >= q.b || m.r <= q.l || m.l >= q.r), [m, q]);
    x('mousemove', 300, 300); await wait(1000); ok('and it goes', !(await on()));
  }
  await main(({ B }) => { B.S.dock = { ...B.S.dock, e: 'left', p: 0.25 }; B.enter('home'); B.changed(); }); await wait(900);
  await main(({ B }) => { B.window.win.minimize(); B.changed(); }); await wait(500); await press(ICON); await press(room('home')); ok('a click on the room one is in brings its minimised pages back', await main(({ B }) => B.window.visible && B.S.cur === 'home')); x('mousemove', ...away); await wait(1000);
  await main(({ B }) => { B.window.win.minimize(); B.changed(); }); await wait(500); a = await go(ICON); x('mousedown', 1); await wait(600); b = await box('#ring>span:first-child'); x('mousemove', b.x, b.y); await wait(200); x('mouseup', 1); await wait(600); ok('and so does sliding onto it', await main(({ B }) => B.window.visible));

  const type = async (name, url) => { await press(ICON); await press('#pop [data-add]'); await press('#ctx .mi'); await press('#sname'); x('type', name); await press('#surl'); x('type', url); x('key', 'Return'); await wait(500); };
  await type('Maps', u('maps')); await type('My maps', u('maps')); ok('a site saved again takes the name given now', await main(({ B }) => B.room().sites.map((s) => s.name).join()) === 'My maps', await main(({ B }) => B.room().sites));
  await main(({ B }, y) => { B.keep('home', { url: y, name: `${'x'.repeat(39)}\u{1f600}` }); B.editRoom('uni', { name: 'غرفة الدراسة والعمل في المنزل' }); }, u('video')); await wait(300); ok('a long name is not cut in the middle of an emoji', await main(({ B }) => B.room().sites.at(-1).name) === 'x'.repeat(39));
  await press(ICON); ok('an Arabic name reads from its beginning', await bar.evaluate((q) => getComputedStyle(document.querySelector(q).lastElementChild).direction, room('uni')) === 'rtl');

  const edit = async (id) => { await go(room(id)); x('click', 3); await wait(300); await press('#ctx [data-a="1"]'); }, list = () => main(({ B }) => B.S.rooms.map((r) => r.id).join());
  await edit('uni'); await go('#panel [data-roomdel]'); x('click', '--repeat', 2, '--delay', 80, 1); await wait(600); ok('a double click on Delete room only asks', await list() === 'home,uni,private' && /and its pages/.test(await bar.textContent('[data-roomdel]')));
  await press('#panel [data-roomdel]'); ok('the next click deletes it', await list() === 'home,private', await list());
  await main(({ does }) => does.makeRoom({ name: 'Travel', icon: 'plane', color: '#2f9e6b', sites: [] })); await wait(300); const trip = (await list()).split(',').at(-1);
  await press(ICON); ok('Home keeps its own colour in every room', await bar.evaluate((q) => getComputedStyle(document.querySelector(`${q} .rm`)).backgroundColor, room('home')) === 'rgb(14, 15, 16)');
  await go(room(trip)); x('click', 3); await wait(300); await go('#ctx [data-a="2"]'); x('click', '--repeat', 2, '--delay', 80, 1); await wait(300); ok('Delete room in the menu asks first, also on a double click', (await list()).includes(trip) && /Delete it and its pages/.test(await bar.textContent('#ctx')));
  await wait(400); await press('#ctx [data-a="0"]'); ok('and then deletes it', !(await list()).includes(trip), await list()); await main(({ does }) => does.enter('home')); await wait(300);
  await press(ICON); await edit('home'); ok('the last room beside the private one stays', !(await bar.$('[data-roomdel]')) && await main(({ B }) => { B.deleteRoom('home'); return B.S.rooms.length; }) === 2); x('key', 'Escape'); await wait(300);
  await press(ICON); await go(room('home')); x('click', 3); await wait(300); ok('nor does the menu offer to delete it', !/Delete/.test(await bar.textContent('#ctx'))); x('key', 'Escape'); await wait(300);
  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
