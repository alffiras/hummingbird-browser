// Everything is minimised: every page sleeps after the time chosen for that, also the last one, and then the bar and the
// graphics get new processes as when nothing is open. The window stays minimised, and comes back whole.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<title>${q.url}</title><textarea id=t></textarea>`); });
server.listen(0, async () => {
  const data = fresh(); fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, oneSeek: 2, nap: 0 }));
  const L = await launch(data), { main, app } = L, at = (n) => `http://127.0.0.${n}:${server.address().port}/`;
  ok('who never let pages sleep keeps it so', await main((f) => f.B.S.low) === 0);
  await main((f) => { f.B.naps.shared = () => false; }); ok('the time can be chosen', await main(async (f) => { await f.settings.set('low', 7); const no = f.B.S.low; await f.settings.set('low', 20); return no === 0 && f.B.S.low === 20; }));
  const open = async (l) => { for (const n of l) { await main((f, u) => f.does.go(u), at(n)); await until(() => app.windows().find((w) => w.url() === at(n))); await wait(250); } };
  await open([1, 2, 3, 4]);
  const awake = () => main((f, l) => l.map((u) => +f.B.live.has(f.B.S.rooms.flatMap((r) => r.pages).find((p) => p.url === u)?.id)).join(''), [1, 2, 3, 4].map(at));
  const down = () => main((f) => { f.B.window.win.minimize(); }).then(() => until(() => main((f) => f.B.window.win.isMinimized() && f.B.naps.down))), up = () => main((f) => { f.B.window.win.restore(); }).then(() => until(() => main((f) => f.B.shows && !f.B.naps.down)));
  const round = async (late) => { await main((f, l) => { f.B.naps.round(Date.now() + l); for (const r of f.B.live.values()) r.seen = Math.min(r.seen, Date.now()); }, late); await wait(700); return awake(); };
  let l = await round(9e6); ok('while a page shows only the other time counts, which is never here', l === '1111', l);
  await down(); l = await round(15000); ok('minimised, they stay for a moment', l === '1111', l);
  await up(); await wait(200); await down(); l = await round(15000); ok('and the time starts anew when it was up meanwhile', l === '1111', l);
  await main((f, u) => { f.B.S.awake[u] = true; }, new URL(at(1)).host);
  await main((f, u) => { const r = f.B.live.get(f.B.room().pages.find((p) => p.url === u).id); r.wrote = true; return r.wc.executeJavaScript("document.querySelector('#t').value = 'essay'"); }, at(2));
  l = await round(21000); ok('then every page sleeps, the last one too, but not one kept awake or written in', l === '1100', l);
  ok('the window is still there for them', await main((f) => f.B.window.win?.isMinimized() && f.B.room().pages.length === 4));
  await main((f, u) => { f.B.S.awake = {}; return f.B.live.get(f.B.room().pages.find((p) => p.url === u).id).wc.executeJavaScript("document.querySelector('#t').value = ''"); }, at(2)); l = await round(21000); ok('they follow once nothing holds them', l === '0000', l);
  /* the processes that stay */
  await main((f) => { const n = f.B.naps, p = n.process.bind(n); n.anew = n.afresh; n.process = (is) => { const o = p(is); return o && { ...o, mb: 500 }; }; });
  const its = () => main((f) => [f.over.webContents.getOSProcessId(), f.B.naps.graphics()?.pid].join()), [bar, gpu] = (await its()).split(',');
  await main((f) => { let t = Date.now(); f.tick = setInterval(() => f.B.naps.renew(t += 9000).catch(() => {}), 500); });
  ok('the bar and the graphics start anew', await until(async () => { const [b, g] = (await its()).split(','); return b !== bar && g && g !== gpu; }, 15000)); await main((f) => clearInterval(f.tick)); await wait(900);
  ok('the window did not come up by that', await main((f) => f.B.window.win.isMinimized() && !f.B.shows));
  await up(); ok('it comes back with the page that was in front', await until(async () => await awake() === '0001', 5000), await awake());
  ok('  and its strip is drawn', await until(() => main((f) => !f.B.window.win.webContents.isCrashed() && f.B.window.win.webContents.executeJavaScript("document.querySelectorAll('button').length > 3"))));
  await main((f) => f.settings.set('low', 0)); await down(); l = await round(9e6); ok('with Never it stays awake', l === '0001', l);
  ok('no errors', !L.errors.length, L.errors); await app.close(); done();
});
