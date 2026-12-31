// Auto: the browser learns which pages are gone back to and weighs that against the memory they take.
const fs = require('fs'), path = require('path'), http = require('http');
const { Habits } = require('../src/main/habits');
const { launch, fresh, ok, until, wait, done } = require('./kit');
{
  const h = new Habits(), stay = (k, ...a) => { for (let t = 0.34; t < 240; t += 0.1) if (!k.worth(t, ...a)) return t; return 240; };
  ok('heavy pages go sooner', stay(h, 0, 0, 400, 3) < stay(h, 0, 0, 60, 2), [stay(h, 0, 0, 400, 3), stay(h, 0, 0, 60, 2)]);
  ok('also when the PC runs short of memory', stay(h, 0, 0, 150, 2, 4) < stay(h, 0, 0, 150, 2, 1)); ok('those gone back to often stay longer', stay(h, 0, 2, 150, 2) > stay(h, 0, 0, 150, 2)); ok('as does the one left last', stay(h, 0, 1, 150, 2) > stay(h, 3, 1, 150, 2));
  const yes = new Habits(), no = new Habits(); for (let i = 0; i < 40; i++) { for (let t = 0; t < 3; t += 0.2) yes.stayed(t, 0, 1, 0.2); yes.returned(3, 0, 1); for (let t = 0; t < 30; t += 0.2) no.stayed(t, 0, 1, 0.2); }
  ok('it learns from what is done', stay(yes, 0, 1, 150, 2) > 3 && stay(no, 0, 1, 150, 2) < 0.5, [stay(yes, 0, 1, 150, 2), stay(no, 0, 1, 150, 2)]);
  ok('it goes on from last time', stay(new Habits(JSON.parse(JSON.stringify(yes.kept))), 0, 1, 150, 2) === stay(yes, 0, 1, 150, 2)); ok('and starts again when that is damaged', ['x', [1], yes.kept.map(() => 0), yes.kept.map(() => null)].every((k) => stay(new Habits(k), 0, 0, 100, 2) === stay(h, 0, 0, 100, 2)));
}
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<title>${q.url}</title><textarea id=t></textarea>`); });
server.listen(0, async () => {
  const data = fresh(), L = await launch(data), { main, app } = L, at = (n) => `http://127.0.0.${n}:${server.address().port}/`;
  ok('it is on from the start', await main((f) => f.B.S.auto) === true);
  await main((f) => { f.B.S.hinted = true; const n = f.B.naps; n.shared = () => false; f.late = 0; n.sizes = (l) => new Map(l.map(([id]) => [id, f.mb || 150])); const os = process.getBuiltinModule('os'); os.freemem = () => os.totalmem() * (f.free ?? 0.6); });
  const show = async (n) => { await main((f, u) => { const p = f.B.room().pages.find((q) => q.url === u); return p ? f.does.show(p.id) : f.does.go(u); }, at(n)); await until(() => main((f, u) => { const r = f.B.live.get(f.B.page().id); return f.B.page().url === u && r && !r.loading && f.B.onScreen(f.B.page().id); }, at(n))); await pass(1); };
  /** `s` seconds go by, 10 at a time. */
  const pass = async (s) => { await main((f, k) => { for (let i = 0; i < k; i += 10) { f.late += Math.min(10, k) * 1000; f.B.naps.round(Date.now() + f.late); } for (const [i, r] of f.B.live) if (f.B.onScreen(i)) r.seen = Date.now() + f.late; }, s); await wait(250); };
  const awake = () => main((f, l) => l.map((u) => +f.B.live.has(f.B.room().pages.find((p) => p.url === u)?.id)).join(''), [1, 2, 3].map(at));
  await show(1); await pass(30); await show(2); await pass(10); let l = await awake(); ok('a page just left stays', l === '110', l);
  await pass(1800); l = await awake(); ok('after half an hour it sleeps', l === '010', l);
  ok('that was learned', await main((f) => f.B.S.habits.length === 108 && f.B.S.habits.some((v, i) => i % 2 === 0 && v > 10)));
  const n = await main((f) => f.B.S.habits.filter((v, i) => i % 2).reduce((a, v) => a + v, 0)); await show(1); ok('and that it was gone back to', Math.abs(await main((f) => f.B.S.habits.filter((v, i) => i % 2).reduce((a, v) => a + v, 0)) - n - 1) < 1e-6);
  await main((f, u) => { f.B.S.awake[u] = true; }, new URL(at(2)).host); await pass(1800); l = await awake(); ok('one that is kept awake stays all the same', l === '110', l);
  await main((f) => { f.B.S.awake = {}; f.mb = 900; f.free = 0.05; }); await show(3); await pass(30); l = await awake(); ok('heavy ones on a full PC go after half a minute', l === '001', l);
  await main((f) => { f.mb = 20; f.free = 0.6; for (const r of f.B.live.values()) r.seen = Date.now(); f.B.window.win.minimize(); }); await until(() => main((f) => f.B.naps.down)); await main((f) => f.B.naps.round(f.B.naps.down + 21000)); await wait(500); l = await awake(); ok('everything minimised, all sleep after 20 seconds', l === '000', l);
  await main((f) => f.B.window.win.restore()); await main((f) => f.settings.set('low', 60)); ok('who chooses a time, in search too, chooses for themselves', await main((f) => f.B.S.auto === false && f.B.S.low === 60 && f.B.naps.low === 60000)); await main((f) => f.settings.set('auto', true)); ok('and Auto can come back', await main((f) => f.B.naps.low) === 20000);
  ok('the bar is not sent what was learned', await main(async (f) => { const wc = f.over.webContents, was = wc.send; let got = null; wc.send = (...a) => { const x = a.flat(3).find((v) => v && typeof v === 'object' && 'auto' in v); if (x) got = x; return was.apply(wc, a); }; f.B.changed(); await new Promise((r) => setTimeout(r, 400)); wc.send = was; return !!got && got.auto === true && got.habits === undefined; }));
  ok('no errors', !L.errors.length, L.errors); await app.close(); await wait(300);
  ok('it is kept for the next start', JSON.parse(fs.readFileSync(path.join(data, 'browser.json'), 'utf8')).habits?.length === 108); done();
});
