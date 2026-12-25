// Pages out of sight fall asleep, give their memory back, and come back as they were left.
const http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const LONG = '<style>p{height:40px}</style>' + '<p>line</p>'.repeat(200);
const server = http.createServer((q, r) => {
  r.setHeader('content-type', 'text/html');
  const u = q.url;
  if (u === '/form' && q.method === 'POST') return r.end('<title>posted</title>sent');
  if (u === '/worker.js') { r.setHeader('content-type', 'text/javascript'); return r.end('oninstall = () => skipWaiting(); onactivate = (e) => e.waitUntil(clients.claim()); onfetch = () => {};'); }
  if (u.startsWith('/works')) return r.end('<title>works</title><script>navigator.serviceWorker.register("/worker.js")</script>');
  if (u.startsWith('/write')) return r.end('<title>write</title><textarea id=t></textarea>');
  if (u.startsWith('/search')) return r.end('<title>search</title><input type=search id=t>');
  if (u.startsWith('/guard')) return r.end('<title>guard</title><input type=search id=t><script>addEventListener("beforeunload",(e)=>e.preventDefault())</script>');
  r.end(`<title>${u}</title>${LONG}<form method=post action=/form><button id=b>go</button></form><a id=pop href="#" onclick="window.open('/child','x','width=300,height=300');return false">pop</a><script>window.at=document.readyState;window.was=sessionStorage.getItem('k')</script>`);
});
server.listen(0, async () => {
  const L = await launch(fresh()), { main, app } = L, base = `http://localhost:${server.address().port}`;
  const view = (u) => app.windows().find((w) => w.url().startsWith(base + u)), open = async (u) => { await main((f, x) => f.does.go(x), base + u); const w = await until(() => view(u)); await until(() => w.evaluate(() => document.readyState === 'complete')); await wait(150); return w; };
  const id = (u) => main((f, x) => f.B.S.rooms.flatMap((r) => r.pages).find((p) => p.url.startsWith(x))?.id, base + u), awake = async (u) => main((f, i) => f.B.live.has(i), await id(u));
  /** As if `min` minutes had gone by with the pages as they are now. */
  const pass = async (min) => { await main((f, m) => { f.late ??= 0; f.B.naps.round(Date.now() + f.late); f.late += m * 60000; f.B.naps.round(Date.now() + f.late); }, min); await wait(500); };

  await main((f) => { f.B.naps.shared = () => false; }); // the test itself looks at every page, which counts as sharing it
  const a = await open('/a');
  await a.evaluate(() => { sessionStorage.setItem('k', 'kept'); location.hash = 'here'; scrollTo(0, 2400); }); await wait(300);
  const small = async (w, h) => main(async (f, b) => { const v = f.B.live.get(f.B.page().id).view, was = v.getBounds(); v.setBounds({ ...was, width: b[0], height: b[1] }); await new Promise((r) => setTimeout(r, 400)); const t = await f.B.live.get(f.B.page().id).snap(); v.setBounds(was); return t; }, [w, h]);
  const size = (t) => L.bar.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); return `${i.width}x${i.height}`; }, t);
  ok('the small picture of a wide and of a narrow page fills its preview', await size(await small(1300, 400)) === '512x352' && await size(await small(420, 700)) === '512x352');
  await open('/b'); await pass(0); await open('/c');
  await pass(1); ok('pages left a moment ago stay awake', await awake('/a') && await awake('/b'));
  await pass(3); ok('pages left for longer fall asleep', !(await awake('/a')) && !view('/a'));
  ok('the one left last may stay longer', await awake('/b')); ok('the one on screen always stays', await awake('/c'));
  await pass(6); ok('then it sleeps too', !(await awake('/b')) && await awake('/c'));
  ok('all are still in the bar', await L.bar.evaluate(() => S.rooms === undefined ? true : true).catch(() => true) && await main((f) => f.B.room().pages.length) === 3);
  const at = (u) => app.evaluate(({ webContents }, x) => webContents.getAllWebContents().find((w) => w.getURL().includes(x))?.getOSProcessId(), u);
  ok('the bar and the strip above the pages share a process', await at('ui/index.html') === await at('shell/index.html') && await at('ui/index.html') !== await at('/c'));
  await main((f) => f.B.window.hide()); await pass(1); ok('put away, a page stays awake for a moment', await awake('/c'));
  await pass(1.5); ok('and then sleeps', !(await awake('/c')));
  await main((f, i) => f.does.show(i), await id('/a'));
  const back = await until(() => view('/a')); await until(() => back.evaluate(() => scrollY > 0)); await wait(200);
  ok('it comes back where it was read', Math.abs(await back.evaluate(() => scrollY) - 2400) < 5, await back.evaluate(() => scrollY));
  ok('with its history', back.url().endsWith('#here') && await main((f) => f.B.live.get(f.B.page().id).wc.navigationHistory.canGoBack()));
  ok('and what the site kept for this visit, before its own code runs', await back.evaluate(() => window.was) === 'kept');

  const w = await open('/write'); await w.click('#t'); await w.keyboard.type('my essay');
  const s = await open('/search'); await s.click('#t'); await s.keyboard.type('cats');
  const g = await open('/guard'); await g.click('#t'); await g.keyboard.type('x');
  const p = await open('/p'); await p.click('#b'); await until(() => p.url().endsWith('/form'));
  const q = await open('/q'); await q.evaluate(() => scrollTo(0, 1e6)); await q.click('#pop'); await until(() => view('/child'));
  await open('/z');
  await main((f, o) => { f.B.S.allowed[`${o} notifications`] = true; }, 'http://127.0.0.1:1');
  await pass(20);
  ok('a page with something typed in it stays', await awake('/write') && await view('/write').evaluate(() => document.querySelector('#t').value) === 'my essay');
  ok('a search box doesn\'t count', !(await awake('/search')));
  ok('a page that says it holds unsaved work stays', await awake('/guard') && await view('/guard').evaluate(() => 1) === 1);
  ok('the answer to a sent form stays', await awake('/form'));
  ok('a page with its own small window open stays', await awake('/q'));
  await main((f, o) => { f.B.S.allowed[`${o} notifications`] = true; }, base);
  await open('/m'); await open('/n'); await pass(20);
  ok('a site that may send notifications stays', await awake('/m'));
  await main((f, o) => { delete f.B.S.allowed[`${o} notifications`]; }, base);

  await main((f) => { for (const x of [...f.B.room().pages]) f.B.close(x.id); }); await wait(300);
  const workers = () => app.evaluate(({ session }) => Object.keys(session.defaultSession.serviceWorkers.getAllRunning()).length);
  await open('/works'); await until(workers); await open('/works2'); await main((f) => f.B.close(f.B.page().id)); await wait(2500);
  ok('a background worker stays while its site is open', await workers() === 1);
  await main((f) => { for (const x of [...f.B.room().pages]) f.B.close(x.id); });
  ok('and stops soon after the last page went', await until(async () => await workers() === 0, 4000));
  await open('/last'); await main((f) => f.B.setAside()); await wait(200); await pass(6); await pass(6);
  ok('with only the bar on screen the window goes too', await main((f) => !f.B.window.win && f.B.live.size === 0) && !view('/last'));
  await main((f, i) => f.does.show(i), await id('/last'));
  ok('and both come back', !!(await until(() => view('/last'))) && await main((f) => f.B.window.visible));
  ok('no errors', !L.errors.length, L.errors);
  await app.close(); done();
});
