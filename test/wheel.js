// The real mouse wheel on the shrunk circle: up brings the last page and then the next ones, down the ones before it, and at last minimises everything. The dots stand as the pages do in the strip.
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
  ok('the circle has its icon at once, before the page is there', !!s && !s.bird && await on() === 0); ok('and its dot stands where the page does in the strip, the second from below', s.at === 2, s.at); const f1 = s.face; await shot('1');
  up(); s = await card(c); ok('further up is the next page, and nothing opened yet', !!s && await on() === 0); ok('with its picture', await until(async () => (await see()).pic)); ok('the icon changes with it, and the dot climbs', s.face !== f1 && s.at === 1, s.at); await shot('2');
  ok('when the wheel rests that page opens', await open(c)); ok('and the card goes', await until(async () => !(await see()).card)); s = await see(); ok('the bar stays a circle with the dot of that page', await mini() && s.at === 1 && !s.bird, s); await shot('3');
  ok('the page has the keyboard', await until(() => main(({ B }) => B.live.get(B.page().id).wc.isFocused())));

  /* the other way */
  down(); ok('down goes to the page before it in the strip', !!(await card(b)) && await open(b)); await wait(300);
  down(); ok('and on to the first, the lowest dot', !!(await card(a)) && (await see()).at === 3 && await open(a)); await wait(300);
  down(); s = await until(async () => { const v = await see(); return v.bird && v; }); ok('before the first page the bird is back and no card shows', !!s && !s.card && s.at < 0, s); ok('and everything is minimised', await until(async () => await on() === 0)); await wait(400); await shot('4');
  down(3); await wait(700); ok('further down nothing happens', await on() === 0 && await mini());
  up(); ok('up again brings the page that was there last', await open(a)); await wait(300);
  const way = []; for (let i = 0; i < 4; i++) { up(); await wait(120); way.push((await see()).at); } ok('up goes through them in the order of the strip, and after the last comes the first', way.join() === '2,1,0,3', way); await wait(700);

  /* a quick turn, and the ends */
  await main(({ B }) => { global.shown_ = []; const f = B.show; B.show = function (i) { global.shown_.push(i); return f.call(this, i); }; });
  up(6); ok('a quick turn goes around', await open(c)); await wait(500); ok('and opens only that', (await app.evaluate(() => global.shown_)).join() === String(c), await app.evaluate(() => global.shown_));
  down(9); ok('all the way down minimises, whatever was on the way', await until(async () => await on() === 0) && (await app.evaluate(() => global.shown_)).length === 1); await wait(400);
  up(); ok('then the page seen last comes first', await open(c)); ok('with its own dot', await until(async () => (await see()).at === 1)); await wait(300);

  /* another page was opened in between: the way begins there */
  await show(d); await go(); down(); ok('a page opened otherwise is a new beginning', await open(c)); await wait(300); await show(d);
  await off(); s = await see(); ok('away from the circle all dots are alike again', s.at < 0 && s.dots === 4, s);

  /* the page lies behind another program */
  await go(); await app.evaluate(({ BrowserWindow }) => { const w = global.other = new BrowserWindow({ width: 300, height: 200 }); w.focus(); }); await until(() => app.evaluate(() => global.other.isFocused())); await wait(300);
  up(); ok('from another program the open page itself comes first', !!(await card(d))); ok('to the front', await until(() => main(({ B }) => B.window.win.isFocused())) && await on() === d); await app.evaluate(() => global.other.destroy()); await wait(400);

  /* Windows doesn't give the front to a program that only heard the wheel: asking for the keyboard does nothing then, and the page stayed behind the other program */
  const top = () => main(({ B }) => { const n = (w) => w.getNativeWindowHandle().readUInt32LE(0); return [n(B.window.win), n(global.other)]; }).then(([p, o]) => { const l = execFileSync('xprop', ['-root', '_NET_CLIENT_LIST_STACKING']).toString().match(/0x[0-9a-f]+/g).map(Number); return l.indexOf(p) > l.indexOf(o); });
  await app.evaluate(({ BrowserWindow }) => { const w = global.other = new BrowserWindow({ width: 1300, height: 800 }); w.focus(); }); await until(() => app.evaluate(() => global.other.isFocused())); await wait(300);
  await main(({ B }) => { const w = B.window.win; for (const k of ['focus', 'show', 'restore']) w[k] = () => {}; for (const r of B.live.values()) r.wc.focus = () => {}; }); ok('another program covers the page', !(await top())); await go();
  up(); await card(d); ok('the page still comes on top of it when it may not take the front', await until(top, 3000)); ok('and doesn\'t stay above everything for ever', !(await main(({ B }) => B.window.win.isAlwaysOnTop())));
  await main(({ B }) => { const w = B.window.win; for (const k of ['focus', 'show', 'restore']) delete w[k]; for (const r of B.live.values()) delete r.wc.focus; }); await app.evaluate(() => global.other.destroy()); await wait(400); await show(d); await go();

  /* a click in the middle of it */
  up(); await card(a); x('click', 1); await until(async () => !(await mini())); await wait(700); ok('a click on the circle opens the bar, and no page', !(await mini()) && await on() === d && !(await see()).card);
  up(2); await wait(700); ok('the wheel on the open bar turns no pages', await on() === d); await bar.click('#puck'); await until(mini); await wait(500);

  /* a page that closes meanwhile */
  await go(); up(); await card(a); await main(({ B }, i) => B.close(i), a); await wait(800); ok('a page closed under the wheel opens nothing', await on() === d && !(await see()).card && (await see()).dots === 3, await see());

  /* several windows, and another room */
  await main(({ B }, i) => B.apart(i), c); await until(async () => await on() === c); await wait(700); await go();
  down(3); ok('with two windows both are minimised', await until(() => main(({ B }) => [...B.windows.values()].every((W) => !W.visible)))); await wait(500); ok('and the one in front stays the one in front', await main(({ B }) => B.page().id) === c);
  up(); ok('up brings both back, the last one in front', await until(() => main(({ B }) => B.windows.size > 1 && [...B.windows.values()].filter((W) => W.win).every((W) => W.visible))) && await open(c)); await wait(600); ok('where it stays', await on() === c);
  await main(({ B }, y) => { B.makeRoom({ name: 'Other', icon: 'star', color: '#3060a0' }); B.open(y); }, u('uni')); await wait(1200); await go(); s = await see(); const all = s.dots;
  up(2); await wait(150); s = await see(); ok('only the pages of this room are on the way, and have a dot meanwhile', all === 4 && s.dots === 1, [all, s.dots]); await wait(700); ok('the room stays', await main(({ B }) => B.room().name) === 'Other');
  await off(); ok('afterwards every page has its dot', (await see()).dots === 4);

  /* on each edge */
  const last_ = (e) => bar.evaluate((v) => { const D = [...document.querySelectorAll('#dots i:not(.out)')].map((q) => { const g = parseFloat(q.style.rotate) / 180 * Math.PI; return { x: Math.sin(g), y: -Math.cos(g), at: q.classList.contains('at') }; }), m = D.find((q) => q.at); return D.length === 3 && D.every((q) => q === m || (v === 'right' ? q.y > m.y : q.x < m.x)); }, e);
  await main(({ B }) => { const r = B.S.rooms.find((o) => o.pages.length === 3); B.enter(r.id); }); await wait(600);
  for (const [e, first] of [['right', 2], ['top', 0], ['bottom', 2]]) {
    await main(({ B }, v) => { B.S.dock = { ...B.S.dock, e: v, p: 0.5 }; B.changed(); }, e); await wait(700); await main(({ B }) => B.sink()); await until(async () => await on() === 0); await wait(400); await go(); up(); await wait(200); s = await see();
    const [l, t, r, o] = s.box, k = s.c, clear = { right: r < k[0] - 12, top: t > k[3] + 12, bottom: o < k[1] - 12 }[e]; ok(`${e}: the picture stands clear of the circle, and the dot of its page is the larger one`, s.card && clear && s.at === first, [s.box, s.c, s.at]); await shot(e); await until(async () => await on()); await wait(500); ok(`${e}: the first page has the lowest dot or the left one, the last one the other end`, await last_(e));
  }
  /* the picture of a page on a very wide screen shows the part where something is */
  const words = 'Words of an ordinary page, one after the other, from its left to its right. '.repeat(160), tiles = '<i></i>'.repeat(24), dark = (dir, at) => `<html dir=${dir}><style>body{margin:0;background:#000;color:#ddd;font:16px sans-serif}nav{position:fixed;inset-inline-start:20px;top:40px;line-height:50px}main{width:900px;margin:${at};display:grid;grid-template-columns:repeat(4,1fr);gap:4px}i{height:220px;background:repeating-linear-gradient(45deg,#e33 0 30px,#3ae 30px 60px,#fe8 60px 90px)}</style><nav>Home<br>Search<br>Reels</nav><main>${tiles}</main>`;
  const seen = async (html, right) => main(async ({}, [h, r, p]) => { const { BrowserWindow, nativeImage } = process.mainModule.require('electron'), { small } = process.mainModule.require(p), w = new BrowserWindow({ show: false, width: 1200, height: 400, webPreferences: { offscreen: { deviceScaleFactor: 2.5 }, zoomFactor: 0.4 } });
    let img; w.webContents.on('paint', (e, d, i) => { img = i; }); await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(h)); await new Promise((d) => setTimeout(d, 400)); w.webContents.invalidate(); await new Promise((d) => setTimeout(d, 200));
    const s = nativeImage.createFromDataURL(small(img, r)), Z = s.getSize(), b = s.toBitmap(), H = img.getSize().height, cut = H * 16 / 11, full = img.toBitmap(); w.destroy(); let lit = 0; for (let k = 0; k < b.length; k += 4) if (b[k] + b[k + 1] + b[k + 2] > 150) lit++;
    let at = -1, best = 1e12; for (let x = 0; x + cut <= 3000; x += 10) { let e = 0; for (let py = 4; py < Z.height; py += 16) for (let q = 4; q < Z.width; q += 8) { const i = (Math.floor((py + 0.5) * H / Z.height) * 3000 + Math.floor(x + (q + 0.5) * cut / Z.width)) * 4, j = (py * Z.width + q) * 4; e += Math.abs(full[i] - b[j]) + Math.abs(full[i + 1] - b[j + 1]) + Math.abs(full[i + 2] - b[j + 2]); } if (e < best) { best = e; at = x; } }
    return { size: [Z.width, Z.height], lit: lit / (Z.width * Z.height), at }; }, [html, right, require.resolve('../src/main/page')]);
  let v = await seen(dark('ltr', '0 auto')); ok('of a site in the middle of a very wide window the preview shows the middle', v.lit > 0.5 && Math.abs(v.at - 773) < 120 && v.size.join() === '512,352', v);
  v = await seen(dark('ltr', '0 0 0 300px')); ok('of one at the left its left part, as ever', v.at < 20, v); v = await seen(`<body style="font:16px sans-serif">${words}`); ok('so also of a page that is full of words', v.at < 20, v);
  v = await seen(dark('rtl', '0 300px 0 0'), true); ok('of one read from the right its right part', v.at > 1520, v); v = await seen('<body style="background:#fff">'); ok('and an empty page is no trouble', v.at === 0, v);

  await main(({ B }) => { for (const r of B.S.rooms) for (const p of [...r.pages]) B.close(p.id); }); await wait(700); await go(); up(2); down(); await wait(600); ok('without pages the wheel does nothing', await mini() && !(await see()).card && (await see()).bird);
  ok('no errors', !errors.length, errors);
  await app.close(); await sites.stop?.(); done();
})().catch((e) => { console.log('STOPPED', e.stack.slice(0, 700)); process.exit(2); });
