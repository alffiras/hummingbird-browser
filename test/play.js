// A page opened behind the one on screen plays nothing until it is opened; one that plays already is left alone.
const https = require('https'), { execFileSync } = require('child_process'), os = require('os'), fs = require('fs'), path = require('path');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'play-')), file = (n) => path.join(dir, n);
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=test', '-keyout', file('k'), '-out', file('c')], { stdio: 'ignore' });
execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=s=160x90:r=10:d=60', '-f', 'lavfi', '-i', 'sine=d=60', '-c:v', 'libvpx', '-deadline', 'realtime', '-auto-alt-ref', '0', '-lag-in-frames', '0', '-b:v', '40k', '-g', '20', '-c:a', 'libvorbis', file('v.webm')]);
const film = fs.readFileSync(file('v.webm'));
/* Every page keeps its players in `all` and writes down in `log` what it gets to hear of them. */
const START = `<script>window.all=[];window.log=[];window.real=[HTMLMediaElement.prototype.play,AudioContext,Element.prototype.attachShadow].map(String);
const note=(m,n)=>{all.push(m);for(const t of ['play','playing','pause'])m.addEventListener(t,()=>log.push(n+' '+t));return m},go=(m,n)=>m.play().then(()=>log.push(n+' yes'),(e)=>log.push(n+' '+e.name))</script>`;
const PAGES = {
  // as YouTube does it: the film is handed over in pieces, and play() is called straight away
  '/watch': `<video id=v></video><script>const v=note(document.querySelector('#v'),'v'),ms=new MediaSource();v.src=URL.createObjectURL(ms);ms.onsourceopen=async()=>{const b=ms.addSourceBuffer('video/webm; codecs="vp8,vorbis"');b.appendBuffer(await(await fetch('/v.webm')).arrayBuffer())};go(v,'v')</script>`,
  '/auto': '<video id=v autoplay src=/v.webm></video><video id=w autoplay muted loop src=/v.webm></video><script>note(v,"v");note(w,"w")</script>',
  '/hidden': `<div id=d></div><script>const s=d.attachShadow({mode:'closed'});s.innerHTML='<video autoplay src=/v.webm></video>';note(s.firstChild,'shadow');const a=new Audio();a.autoplay=true;a.src='/v.webm';note(a,'loose');go(note(new Audio('/v.webm'),'sound'),'sound')</script>`,
  '/notes': `<script>window.x=new AudioContext();const o=x.createOscillator();o.connect(x.destination);o.start();x.resume().then(()=>log.push('x yes'))</script>`,
  '/changed': `<script>const a=note(new Audio('/v.webm'),'a');go(a,'a');a.pause();note(new Audio('/v.webm'),'never')</script>`,
  '/embed': '<iframe id=i src="https://film.example/watch"></iframe>',
  '/list': '<a id=l href="/watch?from=list">a film</a><div style="height:900px"></div>',
  '/plain': 'nothing here',
};
const server = https.createServer({ key: fs.readFileSync(file('k')), cert: fs.readFileSync(file('c')) }, (q, r) => {
  if (q.url === '/v.webm') { r.setHeader('content-type', 'video/webm'); r.setHeader('accept-ranges', 'bytes'); const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''); if (!m) return r.end(film); const to = m[2] ? +m[2] : film.length - 1; r.statusCode = 206; r.setHeader('content-range', `bytes ${m[1]}-${to}/${film.length}`); return r.end(film.subarray(+m[1], to + 1)); }
  r.setHeader('content-type', 'text/html');
  const u = q.url.split('?')[0];
  r.end(`<!doctype html><title>${q.url}</title>${START}${PAGES[u] || ''}`);
});
server.listen(0, '127.0.0.1', async () => {
  process.env.HUMMINGBIRD_RULES = `MAP *:443 127.0.0.1:${server.address().port}`;
  const L = await launch(fresh()), { main, app } = L, YT = 'https://www.youtube.com', S = 'https://film.example';
  await main((f) => { f.B.naps.shared = () => false; }); // the test itself looks at every page, which counts as sharing it
  const view = (u) => until(() => app.windows().find((w) => w.url() === u)), id = (u) => main((f, x) => f.B.S.rooms.flatMap((r) => r.pages).find((p) => p.url === x)?.id, u);
  const go = async (u) => { await main((f, x) => f.does.go(x), u); return view(u); }, quiet = async (u) => { await main((f, x) => f.does.quiet(x), u); const w = await view(u); await wait(1500); return w; };
  const show = async (u) => main((f, i) => f.does.show(i), await id(u)), muted = async (u) => main((f, i) => f.B.live.get(i).wc.isAudioMuted(), await id(u)), audible = async (u) => main((f, i) => f.B.live.get(i).wc.isCurrentlyAudible(), await id(u));
  const at = (w) => w.evaluate(() => all.map((m) => m.currentTime)), log = (w) => w.evaluate(() => log.join()), plays = (w) => until(() => w.evaluate(() => all.length && all.every((m) => m.currentTime > 0.3 && !m.paused)));

  const list = await go(`${YT}/list`);
  for (const [name, site] of [['YouTube', YT], ['another site', S]]) {
    const u = `${site}/watch?n=1`, w = await quiet(u);
    ok(`${name}: a film opened behind waits at its start, loaded and silent`, (await at(w)).join() === '0' && await w.evaluate(() => v.readyState > 2) && await muted(u) && !(await audible(u)), [await at(w), await log(w)]);
    ok(`${name}: to the page it is still starting`, await log(w) === '' && await w.evaluate(() => !v.paused), await log(w));
    await show(u);
    ok(`${name}: it plays from the start once the page is opened`, await plays(w) && (await at(w))[0] < 4 && !(await muted(u)), [await at(w), await log(w)]);
    ok(`${name}: the page hears it as usual`, await log(w) === 'v play,v playing,v yes' , await log(w));
    ok(`${name}: with sound`, await until(() => audible(u)));
    ok(`${name}: the page has its own parts back`, await w.evaluate(() => { v.pause(); const a = v.paused; v.play(); return a && !v.paused && !Object.hasOwn(v, 'paused') && HTMLMediaElement.prototype.play.name === 'play' && real.every((x) => x.includes('[native code]')); }));
    await show(`${YT}/list`); const [t] = await at(w); await wait(1200);
    ok(`${name}: it plays on when the person goes to another page`, (await at(w))[0] > t + 0.6, [t, await at(w)]);
    await main((f, i) => f.does.close(i), await id(u));
  }

  await show(`${YT}/list`);
  await list.click('#l', { button: 'middle' });
  let u = `${YT}/watch?from=list`, w = await view(u); await wait(1500);
  ok('a link clicked with the wheel waits too', w && (await at(w)).join() === '0' && await muted(u), w && await at(w));
  await w.reload(); await wait(1200);
  ok('also after it loads again', (await at(w)).join() === '0' && await muted(u), await at(w));
  await show(u); ok('and plays when opened', await plays(w) && !(await muted(u)), await log(w));
  await main((f, i) => f.does.close(i), await id(u));

  u = `${S}/auto`; w = await quiet(u);
  ok('films that start by themselves wait', (await at(w)).every((t) => t < 0.2) && !(await log(w)).includes('pause'), [await at(w), await log(w)]);
  await show(u); ok('and start when opened', await plays(w), [await at(w), await log(w)]);

  u = `${S}/hidden`; w = await quiet(u);
  ok('so do players a page keeps out of sight', (await at(w)).length === 3 && (await at(w)).every((t) => t < 0.2), [await at(w), await log(w)]);
  await show(u); ok('and they start when opened', await plays(w), [await at(w), await log(w)]);

  u = `${S}/notes`; w = await quiet(u);
  const clock = await w.evaluate(() => x.currentTime); await wait(500);
  ok('sound a page makes itself waits', await w.evaluate(() => x.state) === 'suspended' && await w.evaluate(() => x.currentTime) === clock && await log(w) === '', clock);
  await show(u); ok('and starts when opened', await until(() => w.evaluate((c) => x.state === 'running' && x.currentTime > c + 0.2 && log.join() === 'x yes', clock)));

  u = `${S}/changed`; w = await quiet(u); await show(u); await wait(1200);
  ok('what the page stopped again, or never started, stays still', (await at(w)).join() === '0,0' && await log(w) === 'a AbortError', [await at(w), await log(w)]);

  u = `${S}/embed`.replace('film', 'news'); w = await quiet(u);
  const f = () => w.frames().find((x) => x.url().includes('film.example'));
  ok('a film inside another page waits', (await at(f())).join() === '0', await at(f()));
  await show(u); ok('and plays when that page is opened', await plays(f()), await log(f()));

  /* asleep before it was ever opened */
  const pass = (min) => main((h, m) => { h.late ??= 0; h.B.naps.round(Date.now() + h.late); h.late += m * 60000; h.B.naps.round(Date.now() + h.late); }, min);
  u = `${S}/watch?n=nap`; w = await quiet(u); await pass(6); await pass(6);
  ok('one that waits long falls asleep', await until(async () => !(await main((h, i) => h.B.live.has(i), await id(u)))));
  await main((h, i) => h.settings.nap(i), await id(u)); w = await view(u); await wait(1200);
  ok('woken behind, it still waits', (await at(w)).join() === '0' && await muted(u), await at(w));
  await main((h, i) => h.settings.nap(i), await id(u)); await until(async () => !(await main((h, i) => h.B.live.has(i), await id(u))));
  await show(u); w = await view(u);
  ok('and it plays the first time it is opened', await plays(w) && !(await muted(u)), await log(w));
  await w.evaluate(() => v.pause()); await show(`${YT}/list`); await until(async () => !(await audible(u))); await pass(6); await pass(6);
  ok('and falls asleep like any other', await until(async () => !(await main((h, i) => h.B.live.has(i), await id(u))))); await show(u); w = await view(u); await wait(1200);
  ok('after that, waking it does not start it', (await at(w)).join() === '0', await at(w));

  u = `${S}/watch?n=now`; w = await go(u); ok('a page opened on screen plays at once', await plays(w) && !(await muted(u)), await log(w));
  ok('no errors', !L.errors.length, L.errors);
  await app.close(); server.close(); done();
});
