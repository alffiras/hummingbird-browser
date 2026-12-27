// The bar and its circle: it always answers, nothing in it moves while it opens, and icons keep their own shape.
const http = require('http'), { launch, fresh, ok, wait, until, sites, done } = require('./kit');
const svg = (b) => `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">${b}</svg>`, four = '<path fill="#f25022" d="M0 0h23v23H0z"/><path fill="#7fba00" d="M25 0h23v23H25z"/><path fill="#00a4ef" d="M0 25h23v23H0z"/><path fill="#ffb900" d="M25 25h23v23H25z"/>';
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, data = fresh();
  const { app, bar, errors, main } = await launch(data);
  bar.setDefaultTimeout(4000);
  const box = async (s) => { const b = await bar.locator(s).first().boundingBox(); return { ...b, X: b.x + b.width / 2, Y: b.y + b.height / 2 }; }, st = () => bar.evaluate(() => document.querySelector('#bar').className.match(/mini|rail|menu/)[0]);
  const put = (e, p, size = 68) => main(({ B }, [e_, p_, s]) => { B.S.hinted = true; B.S.size = s; B.S.mode = 'rail'; B.S.dock = { ...B.S.dock, e: e_, p: p_ }; B.changed(); }, [e, p, size]).then(() => wait(600));
  const small = async () => { if (await st() !== 'mini') { await bar.click('#puck'); await until(async () => await st() === 'mini'); await wait(500); } };
  const answers = async (name) => { const a = await st(); await bar.click('#puck').catch(() => {}); ok(name, await until(async () => await st() !== a, 2000), a); await wait(500); };
  await put('right', 0.3);
  await main(({ B }, x) => { B.keep('home', { url: x[0], name: 'Lms' }); B.keep('home', { url: x[1], name: 'Video' }); B.open(x[2]); }, [u('lms'), u('video'), u('uni')]); await until(() => main(({ B }) => B.page()?.title === 'University')); await wait(400);

  // the circle always answers
  await answers('a click on the circle opens and shuts the bar'); await answers('and again');
  await small(); await bar.click('#puck'); await wait(500);
  const q = await box('#track [data-pop=room]');
  await bar.mouse.move(q.X, q.Y); await bar.mouse.down(); await until(() => bar.evaluate(() => document.querySelector('#ring').className === 'on')); await bar.keyboard.press('Escape'); await wait(150); await bar.mouse.up(); await wait(200);
  await answers('also after Escape during a long press on the rooms');
  await main(({ over }, x) => over.webContents.send('bar', 'link-drag', { url: x, name: 'Lost', image: '', id: 999 }), u('lms', '/lost')); await wait(200);
  await answers('after a link that was dragged and never let go'); await wait(200);
  await main(({ over }) => over.webContents.send('bar', 'link-off')); await wait(200); await answers('and after one whose page went away');

  // nothing moves while it opens
  for (const [e, p] of [['right', 0.3], ['left', 0.8], ['top', 0.4]]) {
    await put(e, p); await small();
    const c = await box('#puck');
    await bar.evaluate(() => { window.seen = []; const at = (s) => { const n = document.querySelector(s); if (!n?.offsetParent) return null; const r = n.getBoundingClientRect(); return [r.x, r.y]; }; window.on = true; (function f() { if (!window.on) return; const m = document.querySelector('#bar').className.match(/mini|rail|menu/)[0]; window.seen.push([m, at('#puck'), at(m === 'menu' ? '#panel .rooms .rm' : '#track .t')]); requestAnimationFrame(f); })(); });
    await bar.mouse.move(c.X, c.Y); await bar.mouse.down(); await bar.mouse.up(); await wait(120); await bar.mouse.down({ clickCount: 2 }); await bar.mouse.up({ clickCount: 2 }); await wait(800);
    const seen = await bar.evaluate(() => { window.on = false; return window.seen; }), off = (i, m) => { const v = seen.filter((o) => o[i] && (!m || o[0] === m)).map((o) => o[i]); return Math.max(...[0, 1].map((k) => Math.max(...v.map((a) => a[k])) - Math.min(...v.map((a) => a[k])))); };
    ok(`two clicks open the names, ${e} edge`, await st() === 'menu', await st());
    ok('the circle, the icons and the rooms stay exactly where they are meanwhile', off(1) < 0.5 && off(2, 'menu') < 0.5 && off(2, 'rail') < 0.5, [off(1), off(2, 'rail'), off(2, 'menu')]);
  }

  // a saved site dragged to the pins moves
  await put('right', 0.3); if (await st() !== 'menu') { await small(); await bar.dblclick('#puck'); await wait(700); }
  const kept = () => main(({ B }) => ({ pins: B.S.pins.map((x) => x.name), home: B.S.rooms.find((r) => r.id === 'home').sites.map((x) => x.name) }));
  const from = await box('#panel .t[data-url*="//lms."]'), to = await box('#panel .pins .pin');
  await bar.mouse.move(from.X, from.Y); await bar.mouse.down(); await bar.mouse.move(from.X + 12, from.Y - 12, { steps: 4 }); await bar.mouse.move(to.X, to.Y, { steps: 10 }); await wait(150); await bar.screenshot({ path: '/tmp/b-move.png' }); await bar.mouse.up(); await wait(400);
  const now = await kept(); ok('a saved site dragged to the pins moves there', now.pins.includes('Lms') && !now.home.includes('Lms') && now.home.includes('Video'), now);

  // the rooms ring over the rooms window
  await bar.click('#puck'); await until(async () => await st() === 'mini'); await wait(500); await bar.click('#puck'); await wait(600);
  await bar.click('#track [data-pop=room]'); ok('a click on the rooms opens their window', await until(() => bar.evaluate(() => document.querySelector('#pop')?.offsetWidth > 200)));
  const r = await box('#track [data-pop=room]'); await bar.mouse.move(r.X, r.Y); await bar.mouse.down(); await until(() => bar.evaluate(() => document.querySelector('#ring').className === 'on')); await wait(400); await bar.screenshot({ path: '/tmp/b-ring.png' });
  const over = await bar.evaluate(() => [...document.querySelectorAll('#ring>span')].map((n) => { const b = n.getBoundingClientRect(); return document.elementsFromPoint(b.x + b.width / 2, b.y + b.height / 2).some((x) => x.closest('#pop') && getComputedStyle(x.closest('#pop')).opacity > 0.1); }));
  ok('a long press then shows them with no window over them', over.length > 1 && !over.includes(true), over); await bar.mouse.up(); await wait(300); await answers('and the circle still answers');

  // icons
  const pics = { small: svg('<circle cx="24" cy="24" r="20" fill="#d8262f"/>'), four: svg(four), tile: svg('<rect width="48" height="48" fill="#0f6cbd"/><circle cx="24" cy="24" r="9" fill="#fff"/>') };
  const s = http.createServer((q_, a) => { const k = q_.url.match(/^\/(\w+)\.svg/)?.[1]; if (pics[k]) { a.setHeader('content-type', 'image/svg+xml'); return a.end(pics[k]); } if (q_.url !== '/') { a.statusCode = 404; return a.end(); } a.setHeader('content-type', 'text/html'); a.end('<title>Shapes</title><link rel="apple-touch-icon" sizes="180x180" href="/tile.svg"><link rel="shortcut icon" href="/four.svg">'); });
  await new Promise((y) => { s.listen(0, '127.0.0.1', y); }); const at = `http://shapes.localhost:${s.address().port}/`, icon = () => main(({ B }, x) => B.S.icons[B.S.hosts[new URL(x).host]], at);
  await main(({ B }, x) => { B.keep('pins', { url: x, name: 'Shapes' }); B.open(x); }, at); const i = await until(icon);
  ok('of a square tile and the logo itself, the logo is taken', i?.kind === 'clear' && i.v === 2 && i.px >= 48, i && { ...i, png: 0 });
  const see = await bar.evaluate(async (png) => { const m = new Image(); m.src = png; await m.decode(); const c = document.createElement('canvas'), W = c.width = c.height = m.naturalWidth, g = c.getContext('2d'); g.drawImage(m, 0, 0); const a = (x, y) => g.getImageData(Math.round(x * W), Math.round(y * W), 1, 1).data[3]; return [a(0.05, 0.05), a(0.5, 0.25), a(0.94, 0.94)]; }, i.png);
  ok('its corners stay sharp and its gaps open', see[0] > 200 && see[1] < 60 && see[2] > 200, see);
  await main(({ B, icons }, x) => { const h = new URL(x).host, k = 'old1'; B.S.icons[k] = { ...B.S.icons[B.S.hosts[h]], kind: 'solid' }; delete B.S.icons[k].v; B.S.hosts[h] = k; for (const p of B.S.pins) if (p.url === x) p.icon = k; icons.tried.clear(); return icons.renew(); }, at);
  ok('an icon kept by an older version is renewed', await until(() => main(({ B }, x) => { const p = B.S.pins.find((o) => o.url === x), n = B.S.icons[p.icon]; return p.icon !== 'old1' && n.v === 2 && n.kind === 'clear'; }, at))); s.close(); s.closeAllConnections();
  ok('no errors', errors.length === 0, errors);
  await app.close(); sites.stop(); done();
})().catch((e) => { console.log('STOPPED', e.message); process.exit(1); });
