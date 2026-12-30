// The button beside the circle that tells of a new version, and then of what is new in it: where it stands, and when it goes.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const from = (o) => { const d = fresh(); fs.writeFileSync(path.join(d, 'browser.json'), JSON.stringify(o)); return d; };
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>A page with quite a long name that does not fit</title><h1>Page</h1>'); });

server.listen(0, '127.0.0.1', async () => {
  const now = process.env.HUMMINGBIRD_AS || require('../package.json').version, data = from({ version: '1.10.0', hinted: true, oneSeek: 2, shown: now }); // the screen opened by itself before, and was closed too early
  let L = await launch(data), { bar: b, main } = L;
  b.setDefaultTimeout(5000);
  const box = (s) => b.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, s);
  const on = () => b.evaluate(() => { const e = document.querySelector('#tell.on'); return !!e && getComputedStyle(e).visibility === 'visible'; });
  const set = (o) => main((f, x) => { Object.assign(f.B.S, x); f.B.changed(); }, o);
  const ready = () => main((f) => { f.runs = []; f.update.run = (file, args) => f.runs.push(args); f.update.ready = { version: '99.0.0', file: 'x' }; f.update.told = true; f.B.changed(); });
  const over = (a, c) => a.x < c.r && c.x < a.r && a.y < c.b && c.y < a.b;

  /* ---------- in every place and shape ---------- */
  await ready();
  ok('a new version shows a button that says Update', await until(on) && await b.innerText('#tell') === 'Update');
  const bad = [];
  const places = [['left', 0], ['left', 0.5], ['left', 1], ['right', 0], ['right', 1], ['top', 0], ['top', 0.5], ['top', 1], ['bottom', 0], ['bottom', 1]];
  for (const shape of ['menu', 'rail', 'mini']) { // the circle comes last: a bar opened from it goes back to it by itself
    if (shape === 'mini') await b.click('#puck');
    for (const size of [48, 60, 84]) for (const [e, p] of places) {
      await set({ dock: { e, p }, size, ...(shape === 'mini' ? {} : { mode: shape }) }); await wait(620);
      const t = await box('#tell'), bar = await box('#bar'), circle = await box('#puck'), name = await box('#ttl'), at = `${size} ${e} ${p} ${shape}`, [W, H, is, room] = await b.evaluate(() => { const c = getComputedStyle(document.querySelector('#ttl')); return [innerWidth, innerHeight, document.querySelector('#bar').className, [parseFloat(c.paddingLeft), parseFloat(c.paddingRight)]]; }), K = size / 60;
      if (!is.includes(shape)) bad.push(`${at} is ${is}`);
      if (!(await on()) || t.x < 4 || t.y < 4 || t.r > W - 4 || t.b > H - 4) bad.push(`${at} off the screen`);
      if (shape === 'menu' ? t.x < bar.x || t.r > bar.r || t.y < bar.y || t.b > bar.b || over(t, circle) || over(t, { ...name, x: name.x + room[0] * K, r: name.r - room[1] * K }) : over(t, bar)) bad.push(`${at} covers something`);
      if (shape !== 'menu' && Math.hypot(Math.max(circle.x - t.r, t.x - circle.r, 0), Math.max(circle.y - t.b, t.y - circle.b, 0)) > 40) bad.push(`${at} is far from the circle`);
    }
  }
  await b.click('#puck');
  ok('at the circle, beside the bar and in the open bar it has its own place, on every side and size', !bad.length, bad);
  await set({ dock: { e: 'left', p: 0.3 }, size: 60, mode: 'rail' });

  /* ---------- quiet ---------- */
  const wide = async () => (await box('#tell')).w;
  ok('after a while only its small round face stays', await until(async () => (await wide()) < 40, 12000), await wide());
  await b.hover('#tell'); ok('pointed at, it says its word again', await until(async () => (await wide()) > 80, 2000)); await b.mouse.move(700, 700);
  await b.click('#track [data-pop=room]'); ok('it makes room for the rooms window', await until(async () => !(await on())));
  await b.keyboard.press('Escape'); await b.mouse.click(700, 700).catch(() => {}); await main((f) => f.B.emit('page-down')); ok('and comes back', await until(on));
  await main((f) => f.over.webContents.send('bar', 'state', { ...f.does.ready(), full: true })); ok('nothing shows over a film', await until(async () => !(await b.isVisible('#tell'))));
  await main((f) => { f.B.changed(); }); await until(() => b.isVisible('#tell'));
  await main((f) => f.B.emit('say', 'A word beside the bar')); await wait(350);
  ok('a message stands clear of it', !over(await box('#tell'), await box('#tip')), [await box('#tell'), await box('#tip')]);
  await b.waitForSelector('#tip.on', { state: 'hidden', timeout: 9000 }).catch(() => {});
  await set({ dock: { e: 'top', p: 0.5 } }); await main((f) => f.over.webContents.send('bar', 'card', { id: 'x', text: 'A question under the bar', buttons: ['Fine'] })); await wait(700); await main((f) => f.B.changed()); await wait(200);
  ok('so does a question under a bar at the top', !over(await box('#tell'), await box('#cards')) && !over(await box('#bar'), await box('#cards')), [await box('#tell'), await box('#bar'), await box('#cards')]);
  await b.click('#track [data-pop=room]'); await b.waitForSelector('#pop.on'); await wait(400); ok('and it keeps off the rooms window', !over(await box('#pop'), await box('#cards')), [await box('#pop'), await box('#cards')]); await b.keyboard.press('Escape'); await b.mouse.click(700, 700).catch(() => {}); await wait(300);
  if (await b.$('#bar.mini')) { await b.click('#puck'); await wait(500); } await b.click('#track [data-pop=room]', { button: 'right' }); await b.waitForSelector('#ctx.on'); await wait(250); ok('and a right-click menu', !over(await box('#ctx'), await box('#cards')), [await box('#ctx'), await box('#cards')]); await b.keyboard.press('Escape'); await wait(200);
  await b.evaluate(() => document.querySelector('.card[data-id=x]').remove());
  await until(async () => (await wide()) < 40, 12000); await set({ dock: { e: 'right', p: 0.5 } }); await wait(500); await b.mouse.move(700, 700); if (!(await b.$('#bar.menu'))) await b.dblclick('#puck'); await b.waitForSelector('#bar.menu', { timeout: 4000 }).catch(() => {}); await wait(900);
  const t = await box('#tell'), n = await box('#ttl'), pad = await b.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#ttl')).paddingLeft));
  ok('in the bar with names the name of the page is clear of it, also when it was small before', t.r <= n.x + pad, [t, n, pad]);
  await set({ dock: { e: 'left', p: 0.3 }, mode: 'rail' }); await wait(500);

  /* ---------- pressed ---------- */
  await b.click('#tell'); await wait(200);
  ok('a press starts the update, once', (await main((f) => f.runs.length)) === 1 && await b.innerText('#tell') === 'Updating' && await b.isDisabled('#tell'));
  await main((f) => { f.update.started = f.update.told = false; f.update.ready = null; f.B.changed(); });
  ok('if it can not start, the button does not stay in the way', await until(async () => await b.innerText('#tell') === 'What’s new'));

  /* ---------- what is new ---------- */
  ok('after an update the same button offers what is new', await on() && !(await b.$('#nw')));
  await main((f, u) => f.does.go(u), `http://127.0.0.1:${server.address().port}/`); await wait(900);
  await b.focus('#puck'); await b.keyboard.press('Shift+Enter'); await wait(700);
  ok('beside a long page name too', await b.evaluate(() => { const t = document.querySelector('#tell').getBoundingClientRect(), n = document.querySelector('#ttl b').getBoundingClientRect(); return n.right <= t.left && n.width > 50; }), [await box('#tell'), await box('#ttl b')]);
  await b.click('#tell'); ok('a press opens the screen', !!(await b.waitForSelector('#nw.on').catch(() => null)));
  ok('the button is not over it', !(await on()));
  await wait(900); await b.click('#nw .line button:last-child'); await wait(700); await b.keyboard.press('Escape'); await until(() => b.evaluate(() => !document.querySelector('#nw')));
  await wait(500); ok('and once the guide was seen it is gone', !(await on()) && await main((f) => f.B.S.told) === now);
  ok('no errors', !L.errors.length, L.errors);
  await L.app.close();
  L = await launch(data); await wait(900);
  ok('also after the next start', !(await L.bar.$('#tell'))); // not even loaded
  await L.app.close(); server.close(); done();
}).on('error', (e) => { console.log(e); process.exit(1); });
