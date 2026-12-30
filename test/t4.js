// How the bar behaves: the circle's place, search, right-click, redrawing and staying on top.
const { launch, fresh, ok, wait, until, sites, done, topOf, tabAt } = require('./kit');
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`;
  const { app, bar, errors, main } = await launch(fresh());
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); const p = await until(() => app.windows().filter((w) => w.url() === x).at(-1)); await wait(150); return p; };
  const box = (s) => bar.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom }; }, s);
  const uni = await open(u('uni')); await open(u('lms')); await uni.waitForLoadState();
  const top = topOf(app); await until(() => top.evaluate(() => document.querySelectorAll('.tab img').length === 2)); await wait(500);

  // 4: no scroll bar, still scrolls
  await main(({ B }) => B.show(B.room().pages[0].id)); await wait(200);
  ok('no scroll bar takes any room', await uni.evaluate(() => innerWidth === document.documentElement.clientWidth && document.documentElement.scrollHeight > innerHeight));
  await main(({ B }) => B.live.get(B.page().id).wc.sendInputEvent({ type: 'mouseWheel', x: 300, y: 300, deltaX: 0, deltaY: -400, canScroll: true }));
  ok('the wheel still scrolls', await until(() => uni.evaluate(() => scrollY > 100)));

  // 5: a click only touches what changes
  await bar.evaluate(() => { window.gone = 0; window.kept = [...document.querySelectorAll('#track .t,#track img')]; new MutationObserver((l) => l.forEach((m) => { window.gone += [...m.removedNodes].filter((n) => n.nodeType === 1).length; })).observe(document.querySelector('#track'), { childList: true, subtree: true }); });
  const still = () => bar.evaluate(() => window.gone === 0 && window.kept.every((n) => n.isConnected));
  await bar.click('[data-pop=room]'); await wait(300); ok('opening rooms redraws nothing', await still(), await bar.evaluate(() => window.gone));
  await bar.click('[data-pop=room]');
  await top.evaluate(() => { window.gone = 0; window.kept = [...document.querySelectorAll('.tab,.tab img')]; }); await top.mouse.click(...await tabAt(app, 1)); await wait(400); ok('switching page redraws nothing', await still() && await top.evaluate(() => window.kept.length === 4 && window.kept.every((n) => n.isConnected)) && await main(({ B }) => B.page().title === 'LMS')); await top.mouse.click(...await tabAt(app, 0)); await wait(300);
  await bar.click('#track [data-t=note]'); await wait(300); await bar.keyboard.press('Escape'); await wait(300); ok('nor does a tool', await still(), await bar.evaluate(() => window.gone));
  ok('nothing in the bar is animating', await bar.evaluate(() => document.querySelector('#track').getAnimations({ subtree: true }).length === 0));

  // 2: the circle stays where it is, everywhere
  const at = async (e, p) => { await main(({ does }, [a, b]) => does.dock(a, b), [e, p]); await wait(500); };
  const size = await bar.evaluate(() => [innerWidth, innerHeight]);
  for (const [e, p, way] of [['top', 0.1, 'right'], ['top', 0.5, 'right'], ['bottom', 0.3, 'right'], ['bottom', 0.97, 'left'], ['left', 0.2, 'down'], ['left', 0.8, 'up'], ['right', 0.1, 'down'], ['right', 0.56, 'up'], ['left', 0.02, 'down'], ['right', 1, 'up'], ['top', 0, 'right']]) {
    await at(e, p);
    await bar.click('#puck'); await wait(450); const a = await box('#puck'); let far = 0;
    await bar.click('#puck'); for (let i = 0; i < 14; i++) { const c = await box('#puck'); far = Math.max(far, Math.hypot(c.x - a.x, c.y - a.y)); await wait(25); }
    const b = await box('#bar'), g = way === 'right' ? b.r - a.x > 200 && a.x - b.l < 32 : way === 'left' ? a.x - b.l > 200 && b.r - a.x < 32 : way === 'down' ? b.b - a.y > 150 && a.y - b.t < 32 : a.y - b.t > 150 && b.b - a.y < 32;
    ok(`${e} ${p}: opens ${way}, circle still`, g && far < 1 && b.l >= 0 && b.t >= 0 && b.r <= size[0] && b.b <= size[1], { a, b, far });
    await bar.screenshot({ path: `/tmp/g-${e}-${p}.png`, omitBackground: true });
    await bar.dblclick('#puck'); await wait(450); const c = await box('#puck'), d = await box('#bar'); ok('   and with names', Math.hypot(c.x - a.x, c.y - a.y) < 1 && d.l >= 0 && d.t >= 0 && d.r <= size[0] && d.b <= size[1], { a, c, d }); await bar.screenshot({ path: `/tmp/n-${e}-${p}.png`, omitBackground: true }); await bar.dblclick('#puck'); await wait(400);
  }
  // two clicks on the circle: the bar with names, from the circle or from the icons, and back to the icons
  const mode = () => bar.evaluate(() => document.querySelector('#bar').className.match(/mini|rail|menu/)?.[0] || document.querySelector('#bar').dataset.o), wide = async () => { const b = await box('#bar'); return b.r - b.l > 200 && b.b - b.t > 100; }, small = async () => { const b = await box('#bar'); return b.r - b.l < 70 && b.b - b.t < 70; };
  await at('left', 0.25); ok('two clicks fold it back to the icons', !(await wide()) && !(await small()), await mode());
  await bar.click('#puck'); await wait(700); ok('one click still shrinks it', await small()); await bar.dblclick('#puck'); await wait(500); ok('two clicks on the shrunk circle open the names', await wide());
  await bar.click('#puck'); await wait(500); ok('one click shrinks that too', await small()); await bar.click('#puck'); await wait(500); ok('and one opens the icons', !(await wide()) && !(await small()));
  await bar.focus('#puck'); await bar.keyboard.press('Shift+Enter'); await wait(500); ok('Shift and Enter does the same', await wide()); await bar.keyboard.press('Shift+Enter'); await wait(500); ok('both ways', !(await wide()) && !(await small()));
  const drift = () => bar.evaluate(async () => { const c = () => { const r = document.querySelector('#puck').getBoundingClientRect(); return [r.x, r.y]; }, a = c(); let m = 0; document.querySelector('#puck').click(); for (let i = 0; i < 30; i++) { const d = c(); m = Math.max(m, Math.hypot(d[0] - a[0], d[1] - a[1])); await new Promise(requestAnimationFrame); } return m; });
  for (const [e, p] of [['left', 0.8], ['right', 0.2], ['top', 0.97], ['bottom', 0.4], ['bottom', 0.97], ['left', 0.25]]) { await at(e, p); await bar.dblclick('#puck'); await wait(500); const d = await drift(); await bar.click('#puck'); await wait(500); const f = await drift(); await bar.click('#puck'); await wait(500); ok(`${e} ${p}: the circle is still while the bar shrinks`, d < 1 && f < 1, [d, f]); }
  // pinning by drag when the bar grows the other way
  await at('right', 0.9); await main(({ B }, x) => B.keep('pins', { url: x }), u('video')); await wait(400);
  const first = await box('#track .pz .t'), off = await main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(); return [w.x - o.x, w.y - o.y]; }); await top.mouse.move(...await tabAt(app, 0)); await top.mouse.down(); await top.mouse.move(500, 300, { steps: 3 }); await top.mouse.move(first.x - off[0], first.b - 4 - off[1], { steps: 5 }); await top.mouse.up(); await wait(300);
  ok('dropped nearest the circle, it becomes the first pin', await main(({ B }) => /uni\./.test(B.S.pins[0].url)), await main(({ B }) => B.S.pins.map((x) => x.url)));
  // many pages: everything still fits
  await main(({ B }, l) => { for (const x of l) B.open(x, { quiet: true }); }, [...Array(16)].map((_, i) => u('uni', `/p${i}`))); await wait(1200);
  for (const [e, p] of [['right', 0.56], ['left', 0.5], ['top', 0.6]]) { await at(e, p); const b = await box('#bar'); ok(`18 pages fit at ${e} ${p}`, b.l >= 0 && b.t >= 0 && b.r <= size[0] && b.b <= size[1], b); await bar.screenshot({ path: `/tmp/m-${e}.png`, omitBackground: true }); }
  ok('and all are in the strip', await top.evaluate(() => { const L = [...document.querySelectorAll('.tab:not(.gone)')]; return L.length === 18 && L.every((e) => e.offsetWidth >= 30) && document.querySelector('.tabs').getBoundingClientRect().right < document.querySelector('.own').getBoundingClientRect().left - 30; }));
  await main(({ B }) => B.closeOthers(B.room().pages[0].id)); await wait(300); await at('left', 0.25);

  // 8: no hint on the circle
  await bar.click('#puck'); await wait(300); await bar.mouse.move(600, 600); const m = await box('#puck'); await bar.mouse.move(m.x, m.y, { steps: 3 }); await wait(400);
  ok('no hint over the circle', !(await bar.evaluate(() => document.querySelector('#tip').classList.contains('on')))); await bar.click('#puck'); await wait(300);

  // a small white dot around the circle for each open page, in every room
  const dots = () => bar.evaluate(() => { const c = document.querySelector('#puck').getBoundingClientRect(), o = document.querySelector('#dots'), l = [...o.querySelectorAll('i:not(.out)')]; return { on: +getComputedStyle(o).opacity > 0.99, n: l.length, turns: l.map((e) => Math.round(parseFloat(e.style.rotate))), far: Math.hypot(o.getBoundingClientRect().x - c.x - c.width / 2, o.getBoundingClientRect().y - c.y - c.height / 2) }; });
  const other = await main(({ B }) => B.S.rooms.find((r) => r.id !== B.S.cur && !r.secret).id), add = (n, id) => main(({ B }, [k, r, x]) => { for (let i = 0; i < k; i++) B.add(`${x}${i}`, r ? B.S.rooms.find((o) => o.id === r) : B.room()); B.changed(); }, [n, id, u('uni', '/d')]);
  ok('no dots while the bar is open', !(await dots()).on); await bar.click('#puck'); await wait(700);
  let o = await dots(); ok('one page, one dot', o.on && o.n === 1 && o.far < 1, o);
  await add(2); await add(1, other); await wait(500); o = await dots(); ok('a page in another room counts too', o.n === 4 && o.turns.every((t, i) => !i || Math.abs(t - o.turns[i - 1] - 14) <= 1) && Math.abs(o.turns[0] + o.turns[3] - 180) <= 1, o); ok('and they stand side by side, towards the screen', o.turns[0] > 60 && o.turns[3] < 120, o.turns);
  ok('and it is said aloud', /4 pages open/.test(await bar.getAttribute('#puck', 'aria-label')), await bar.getAttribute('#puck', 'aria-label'));
  await bar.screenshot({ path: '/tmp/dots-4.png', omitBackground: true });
  for (const px of [44, 60, 84]) for (const [e, p] of [['left', 0], ['top', 0.5], ['right', 1], ['bottom', 0.3]]) {
    await main(({ B }, v) => { B.S.size = v; B.changed(); }, px); await at(e, p); o = await dots();
    const c = await box('#puck'), r = await bar.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#dots')).getPropertyValue('--r')) + 2.5);
    ok(`dots around it at ${e} ${p}, size ${px}`, o.on && o.far < 1 && r > px / 2 + 5 && c.x - r >= 0 && c.y - r >= 0 && c.x + r <= size[0] && c.y + r <= size[1], { o, c, r });
  }
  await main(({ B }) => { B.S.size = 60; B.changed(); }); await at('left', 0.25);
  const k = await box('#puck'); ok('they never catch the pointer', await bar.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === 'app', [k.x, k.y - 36.5]));
  await bar.mouse.move(k.x, k.y); await bar.mouse.down(); await wait(500); o = await dots(); ok('holding the circle shows the pages instead of the dots', !o.on && await bar.evaluate(() => document.querySelector('#ring').classList.contains('on')), o);
  await bar.mouse.move(k.x + 20, k.y); await bar.mouse.up(); await wait(700); ok('and letting go brings the dots back', (await dots()).on);
  await bar.mouse.move(k.x, k.y); await bar.mouse.down(); await bar.mouse.move(k.x + 300, k.y + 60, { steps: 6 }); await wait(250); o = await dots(); ok('they go along when it is dragged', o.on && o.far < 1, o); await bar.mouse.move(k.x, k.y, { steps: 6 }); await bar.mouse.up(); await wait(500);
  await add(8); await wait(500); o = await dots(); ok('twelve pages are twelve dots', o.n === 12, o); await bar.screenshot({ path: '/tmp/dots-12.png', omitBackground: true }); await add(18); await wait(500); o = await dots(); ok('with very many the ring is full, and none lie on each other', o.n === 25 && o.turns[24] - o.turns[0] <= 347, o); await bar.screenshot({ path: '/tmp/dots-30.png', omitBackground: true });
  await main(({ B }, [keep, id]) => { B.S.rooms.find((r) => r.id === id).pages = []; B.closeOthers(keep); }, [await main(({ B }) => B.room().pages[0].id), other]); await wait(600); ok('and closed pages take theirs along', (await dots()).n === 1 && await bar.evaluate(() => !document.querySelector('#dots .out')));
  await bar.click('#puck'); await wait(300); ok('they are gone when the bar opens', !(await dots()).on); await at('left', 0.25);

  // 6: right-click again closes
  const menu = () => bar.evaluate(() => document.querySelector('#ctx').classList.contains('on'));
  await bar.click('#track .pz .t', { button: 'right' }); ok('right-click opens', await menu()); await bar.click('#track .pz .t', { button: 'right' }); await wait(100); ok('again closes', !(await menu())); await bar.click('#track .pz .t', { button: 'right' }); ok('and a third time opens', await menu());
  const c = await box('#ctx'); await bar.mouse.click(c.x, c.y, { button: 'right' }); await wait(100); ok('right-click on the menu closes it too', !(await menu()));
  await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); ok('opens over a page', await until(menu)); await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); await wait(300); ok('again closes over a page', !(await menu())); await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); ok('then opens again', await until(menu)); await uni.click('#p'); await wait(200); ok('left click closes', !(await menu())); await uni.click('#p', { button: 'right', position: { x: 300, y: 4 } }); ok('and the next right-click opens', await until(menu)); await bar.keyboard.press('Escape'); await wait(400);

  // 3: suggestions
  const rows = () => bar.evaluate(() => [...document.querySelectorAll('#golist .li')].map((x) => `${x.querySelector('b').textContent}|${x.querySelector('small').textContent}|${x.querySelector('i img') ? 'icon' : ''}`));
  await bar.keyboard.press('Control+s'); await bar.waitForSelector('#goin'); await bar.keyboard.type('Book');
  ok('Book offers Booking.com with its icon', await until(async () => (await rows()).includes('Booking.com|booking.com|icon')), await rows());
  await until(async () => (await rows()).some((x) => /Book club/.test(x))); const l = await rows(); console.log('     ', l.join('\n      ')); await wait(300); await bar.screenshot({ path: '/tmp/s-book.png' });
  ok('and likely searches', l.includes('Book club|Search Google|icon') && l.some((x) => /^BookBub\|bookbub\.com/.test(x))); ok('sums and the like are left out', !l.some((x) => /2\+2/.test(x)));
  ok('Enter still searches for the word', /Search the web for “Book”/.test(await bar.textContent('#golist .sel')));
  await bar.keyboard.press('ArrowDown'); ok('one key down is Booking.com', /Booking\.com/.test(await bar.textContent('#golist .sel')));
  await bar.keyboard.type('ing'); await wait(500); ok('its whole name puts it first', /Booking\.com/.test(await bar.textContent('#golist .sel')), await rows());
  await main(({ does }) => { does.asked = does.suggest; does.suggest = async () => ({ sites: [], words: ['wiki how to draw', 'node.js', 'uni.edu'] }); }); const looked = []; for (const w of ['wiki how to draw', 'uni.edu']) { if (!(await bar.$('#goin'))) await bar.keyboard.press('Control+s'); await bar.waitForSelector('#goin'); await bar.fill('#goin', w.slice(0, 3)); await bar.click(`#golist .li:has-text("${w}")`); looked.push(await main(({ B }) => { const { id, url } = B.page(); B.close(id); return url; })); }
  ok('a suggested search is searched for, also when it begins with a short word or looks like an address', looked.join() === 'https://www.google.com/search?q=wiki%20how%20to%20draw,https://www.google.com/search?q=uni.edu', looked); await main(({ does }) => { does.suggest = does.asked; }); await bar.keyboard.press('Control+s'); await bar.waitForSelector('#goin');
  const reads = await main(({ does }) => ['node.js', 'index.html', 'C:\\Users\\F\\a.pdf', 'uni.edu/report.pdf', 'https://uni.edu/a b', 'https://uni.edu is down'].map((t) => does.lookUp(t).address)); ok('a file or a folder is searched for, an address is opened, also with a space in it', JSON.stringify(reads) === '[null,null,null,"https://uni.edu/report.pdf","https://uni.edu/a%20b",null]', reads);
  const n = sites.asked.length; for (const t of ['me@uni.edu', 'https://uni.edu/a?token=1', 'uni.edu/private', '192.168.1.1', 'x'.repeat(90)]) { await bar.fill('#goin', t); await wait(180); }
  ok('addresses, mail and long text are not sent', sites.asked.length === n, sites.asked.slice(n)); ok('nor any cookie', sites.asked.every(([, k]) => !k));
  await main(({ B }) => B.past.visit('https://www.booking.com/?chal_t=17&force_referer=', 'Booking.com | Official site')); await bar.fill('#goin', 'Book'); await wait(500);
  const twice = (await rows()).filter((x) => /booking/i.test(x)); ok('a site visited before is listed once, with its plain address', twice.length === 1 && /^Booking\.com\|booking\.com\|/.test(twice[0]), twice);
  await main(({ B }) => { for (const y of ['http://uni.edu/courses', 'https://www.uni.edu/courses/']) B.past.visit(y, 'Timetable'); }); await bar.fill('#goin', 'Timet'); await until(async () => (await rows()).some((x) => /^Timetable/.test(x))); const once = (await rows()).filter((x) => /^Timetable/.test(x)); ok('with and without www it is one place', once.length === 1, once);
  await main(({ does }) => { does.suggest = (t) => new Promise((r) => setTimeout(() => r({ sites: [], words: [`${t} later`] }), 700)); }); await bar.fill('#goin', 'Timeta'); await until(async () => (await rows()).some((x) => /^Timetable/.test(x))); const it = await bar.locator('#golist .li').last().boundingBox(); await bar.mouse.move(it.x + 50, it.y + 20); await bar.mouse.move(it.x + 54, it.y + 22); await wait(1100); const held = (await rows()).length; await bar.mouse.move(2, 400); ok('suggestions that come late wait while the pointer is on a result', held === 2 && await until(async () => (await rows()).some((x) => /later/.test(x))), [held, await rows()]); await main(({ does }) => { does.suggest = does.asked; });
  await bar.keyboard.press('Escape');

  // Arabic: names run from right to left, are cut off at their end, and are found without their marks
  const long = 'مُحَمَّد يكتب عن المدّ والجزر على سواحل الخليج العربي في كل الفصول';
  await main(({ B }, t) => { B.page().title = t; B.changed(); }, long); await wait(200);
  const begins = (s) => bar.evaluate((q) => { const e = document.querySelector(q), n = document.createTreeWalker(e, 4).nextNode(), g = document.createRange(), b = e.getBoundingClientRect(); g.setStart(n, 0); g.setEnd(n, 1); const r = g.getBoundingClientRect(); return e.scrollWidth > e.clientWidth && r.left >= b.left - 1 && r.right <= b.right + 1; }, s);
  await bar.dblclick('#puck'); await wait(600); ok('a long Arabic name in the bar begins at its beginning', await begins('#ttl b')); await bar.dblclick('#puck'); await wait(500);
  await bar.click('[data-pop=room]'); await wait(400); ok('and in the rooms window', await begins('#pop .pg .nm')); await bar.click('[data-pop=room]'); await wait(300);

  await main(({ B }, u_) => { B.keep('pins', { url: u_, name: 'مَكْتَبَةُ الجامعة' }); B.past.visit(`${u_}old/%D8%A3%D8%AE%D8%A8%D8%A7%D8%B1`, 'أخبار الرِّياض'); }, 'https://pinned.example/');
  await bar.keyboard.press('Control+s'); await bar.waitForSelector('#goin'); await bar.fill('#goin', 'مكتبه'); await wait(500); ok('Arabic is found without its marks, however it is written', (await rows()).some((x) => /pinned\.example/.test(x)), await rows());
  await bar.fill('#goin', 'اخبار الرياض'); ok('also what was visited before, with its address as it is read', await until(async () => (await rows()).some((x) => /pinned\.example\/old\/أخبار/.test(x)), 2000), await rows());
  await bar.fill('#goin', 'متى العيد!'); await wait(400); ok('and in an English line it keeps its own direction', /“\u2068متى العيد!\u2069”/.test(await bar.textContent('#golist .sel'))); await bar.keyboard.press('Escape'); await wait(300);

  // 1: on top, at the highest place
  ok('always on top', await main(({ over }) => over.isAlwaysOnTop()));
  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
