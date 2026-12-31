// Pages out of sight that are heavy together go to sleep before their time, the one left longest ago first and no more than it takes.
const http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<title>${q.url}</title><textarea id=t></textarea>`); });
server.listen(0, async () => {
  const L = await launch(fresh()), { main, app } = L, at = (n) => `http://127.0.0.${n}:${server.address().port}/`; // each its own site and so its own process
  await main((f) => { f.B.naps.shared = () => false; f.B.S.auto = false; f.B.naps.anew = null; });
  for (const n of [1, 2, 3, 4, 5]) { await main((f, u) => f.does.go(u), at(n)); await until(() => app.windows().find((w) => w.url() === at(n))); await wait(200); await main((f) => { for (const [i, r] of f.B.live) if (f.B.onScreen(i)) r.seen = Date.now(); }); await wait(30); }
  const awake = () => main((f, l) => l.map((u) => +f.B.live.has(f.B.S.rooms.flatMap((r) => r.pages).find((p) => p.url === u).id)).join(''), [1, 2, 3, 4, 5].map(at));
  /** What happens `late` ms from now if each process took `mb`. */
  const round = async (mb, late) => { await main(async (f, [m, l]) => { const { app: a } = process.getBuiltinModule('module').createRequire(process.execPath)('electron'), was = a.getAppMetrics; a.getAppMetrics = () => was.call(a).map((x) => ({ ...x, memory: { workingSetSize: m * 1024 } })); f.B.naps.round(Date.now() + l); a.getAppMetrics = was; for (const [i, r] of f.B.live) if (f.B.onScreen(i)) r.seen = Date.now(); }, [mb, late]); await wait(600); return awake(); };
  let l = await round(400, 9000); ok('for a moment every page stays', l === '11111', l);
  l = await round(150, 30000); ok('light ones wait for their time', l === '11111', l);
  await main((f, u) => { f.B.S.awake[u] = true; }, new URL(at(1)).host);
  l = await round(250, 30000); ok('of heavy ones the first goes, but not one kept awake', l === '10111', l);
  l = await round(900, 30000); ok('the one left last and the one on screen always stay', l === '10011', l);
  ok('and it is written nowhere as closed', await main((f) => f.B.room().pages.length) === 5);
  await main((f) => { f.B.S.nap = 0; f.B.S.awake = {}; }); l = await round(900, 30000); ok('nothing sleeps when that is switched off', l === '10011', l);
  ok('no errors', !L.errors.length, L.errors); await app.close(); done();
});
