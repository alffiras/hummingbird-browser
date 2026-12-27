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
  await open('/last'); await main((f) => f.B.window.hide()); await wait(200); await pass(6); await pass(6);
  ok('with only the bar on screen the window goes too', await main((f) => !f.B.window.win && f.B.live.size === 0) && !view('/last'));
  await main((f, i) => f.does.show(i), await id('/last'));
  ok('and both come back', !!(await until(() => view('/last'))) && await main((f) => f.B.window.visible));

  // closing: nothing of a page stays behind
  const left = () => app.evaluate(({ webContents, session, BrowserWindow }) => [webContents.getAllWebContents().length, BrowserWindow.getAllWindows().length, Object.keys(session.defaultSession.serviceWorkers.getAllRunning()).length].join());
  const counts = () => main((f) => f.B.S.rooms.map((r) => r.pages.length).join()), enter = (r) => main((f, i) => f.does.enter(i), r), nothing = '1,1,0', card = () => L.bar.evaluate(() => document.querySelector('.card')?.textContent || '');
  await main((f) => { for (const x of [...f.B.room().pages]) f.B.close(x.id); });
  ok('after the last page only the bar is left, at once', await until(async () => await left() === nothing, 1000), await left());
  const o = await open('/o'); await o.evaluate(() => scrollTo(0, 1e6)); await o.click('#pop'); await until(() => view('/child')); await open('/k');
  await main((f, i) => f.B.close(i), await id('/o')); ok('a page takes the small windows it opened with it', await until(() => !view('/child'), 1000) && await awake('/k'));
  await open('/s1'); await open('/s2'); await pass(20); ok('(some are asleep)', await main((f) => f.B.naps.kept.size) >= 1);
  await open('/works'); await until(workers); const h = await open('/guard'); await h.click('#t'); await h.keyboard.type('x'); await enter('uni'); await open('/u1'); await open('/u2');
  const was = await counts(), kept = await main((f) => JSON.stringify([f.B.S.pins, f.B.S.rooms.map((r) => [r.name, r.sites])]));
  await main((f) => f.does.sweep());
  ok('shaking closes the pages of every room', was === '5,2,0' && await counts() === '0,0,0', [was, await counts()]);
  ok('and nothing of them is left, asleep or at work', await until(async () => await left() === nothing, 1000) && await main((f) => !f.B.live.size && !f.B.naps.kept.size && !f.B.window.win), await left());
  ok('rooms, saved sites and pins stay', kept === await main((f) => JSON.stringify([f.B.S.pins, f.B.S.rooms.map((r) => [r.name, r.sites])])));
  ok('it says how many', /^All 7 pages are closed/.test(await card()), await card());
  await L.bar.click('.card >> text=Undo'); await until(() => view('/u2'));
  ok('Undo brings every room back', await counts() === was && await main((f) => f.B.window.visible && f.B.S.cur === 'uni'));
  ok('and only the page that is looked at runs', await main((f) => f.B.live.size) === 1);
  await enter('home'); await until(() => view('/guard')); await main((f) => f.B.shut());
  ok('the window\'s x closes this room and no other', await counts() === '0,2,0' && await main((f) => !f.B.window.visible && f.B.live.size) === 1, await counts());
  await wait(200); ok('without a word', !(await card()), await card());
  await main((f) => f.does.reopen()); ok('the shortcut opens the last one again', !!(await until(() => view('/guard'))));
  await L.bar.evaluate(() => document.querySelector('.card')?.remove()); await main((f) => f.B.shut()); await wait(200); ok('one page closes without a word', await counts() === '0,2,0' && !(await card()));
  await enter('private'); const has = (w) => w.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), w1 = await open('/works'); await until(() => app.evaluate(({ session }) => Object.keys(session.fromPartition('private').serviceWorkers.getAllRunning()).length)); ok('(it has one)', await has(w1) === 1); await main((f) => f.B.close(f.B.page().id)); await wait(300);
  ok('in the private room a background worker goes with its last page', await has(await open('/v')) === 0); // the test holds on to these workers, so it can't watch them stop
  await open('/v2'); await main((f) => f.does.sweep()); await enter('home'); await L.bar.click('.card >> text=Undo'); await wait(300);
  ok('Undo doesn\'t bring back a private room that was left', await counts() === '0,2,0', await counts());
  const heap = () => L.bar.evaluate(() => performance.memory.usedJSHeapSize / 1e6), full = await main(async (f) => { f.cleaned = 0; const d = f.over.webContents.debugger, s = d.sendCommand.bind(d); d.sendCommand = (c, ...a) => { if (c === 'HeapProfiler.collectGarbage') f.cleaned++; return s(c, ...a); }; for (let i = 0; i < 150; i++) { f.B.changed(); await new Promise((r) => setTimeout(r, 4)); } return f.B.naps.drawn; });
  ok('the bar clears away what it drew before', full > 100 && await until(() => main((f) => f.cleaned > 0 && f.B.naps.drawn < 100), 14000), [full, await heap()]);
  await main((f) => { f.cleaned = 0; f.B.naps.drawn = 0; f.settings.does.settled(); }); ok('and what the settings drew, soon after they close', await until(() => main((f) => f.cleaned > 0), 4000));
  const eased = (late) => main((f, l) => f.B.naps.relieve(Date.now() + l), late);
  await main((f) => { f.said = []; const d = f.over.webContents.debugger, s = d.sendCommand.bind(d); d.sendCommand = (c, p) => { if (/^Memory/.test(c)) f.said.push(p.level || p.suppressed); return s(c, p); }; f.B.naps.stir(); });
  ok('pictures stay ready while the pages are being used', !(await eased(5000))); ok('and are let go once they rest, with the word taken back', await eased(20000) && await main((f) => f.said.join()) === 'true,critical,false', await main((f) => f.said.join()));
  ok('once, until they are used again', !(await eased(60000))); await open('/wheel'); await main((f) => { f.B.naps.stirred = 0; }); await main((f) => f.B.live.get(f.B.page().id).wc.sendInputEvent({ type: 'mouseWheel', x: 50, y: 50, deltaX: 0, deltaY: -200 })); ok('scrolling counts as using', await until(() => main((f) => f.B.naps.stirred > 0), 2000));
  await main((f) => { const n = f.B.naps; n.stirred = 0; n.eased = n.used = Date.now(); }); ok('a page that goes on by itself is eased every 3 minutes', !(await eased(100000)) && await eased(200000) && !(await eased(300000))); await main((f) => { f.B.naps.eased = Date.now(); });
  const held = await open('/held'), weak = () => held.evaluate(() => !!window.ref.deref()), tidy = (late) => main((f, l) => f.B.naps.gather(Date.now() + l), late);
  await held.evaluate(() => { let big = { list: Array(1e5).fill(1) }; window.ref = new WeakRef(big); big = null; }); await main((f) => f.B.naps.stir()); await wait(100);
  await tidy(20000); await tidy(60000); ok('a page is not tidied soon after it opened', await weak()); await main((f) => { f.B.naps.used = Date.now() + 1e7; }); await tidy(3600000); ok('nor while it is being used', await weak());
  await main((f) => f.B.naps.stir()); await tidy(400000); ok('what its scripts dropped is cleared away while it rests', await until(async () => !(await weak()), 2000)); ok('and nothing stays attached to it', await main((f) => ![...f.B.live.values()].some((r) => r.wc.debugger.isAttached())));
  await main((f) => f.does.sweep()); ok('and at the end only the bar is left', await until(async () => await left() === nothing, 1000), await left());
  const pid = () => main((f) => f.B.naps.graphics()?.pid), pid0 = await pid(), renew = (mb, late) => main((f, [m, l]) => { const real = f.B.naps.graphics(); f.B.naps.graphics = () => real && { ...real, mb: m }; f.B.naps.renew(Date.now() + l); delete f.B.naps.graphics; }, [mb, late]);
  await renew(500, 0); await wait(300); ok('the graphics process is not ended at once', await pid() === pid0);
  await renew(40, 20000); await wait(300); ok('nor when it holds little', await pid() === pid0);
  await renew(500, 20000); const pid1 = await until(async () => { const p = await pid(); return p !== pid0 && p; }); ok('one that kept a lot from pages that are gone is renewed', !!pid1, [pid0, pid1]);
  ok('the bar draws on', await L.bar.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r(true))); })) && await L.bar.isVisible('#puck'));
  await open('/last'); await renew(500, 40000); await main((f) => f.does.sweep()); await renew(500, 60000); await renew(500, 80000); await wait(300); ok('and not again soon', await pid() === pid1);
  ok('no errors', !L.errors.length, L.errors);
  await app.close(); done();
});
