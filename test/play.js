// A page opened behind the one on screen plays nothing until it is opened; one that plays already is left alone.
const https = require('https'), { execFileSync } = require('child_process'), os = require('os'), fs = require('fs'), path = require('path');
const { launch, fresh, ok, until, wait, topOf, done } = require('./kit');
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
  '/later': `<body style="margin:0;background:#00f"><div id=d style="height:2000px"></div><script>new IntersectionObserver(([e])=>{if(e.isIntersecting)d.style.background='#0f0'}).observe(d)</script>`, // blue until it is drawn
  '/type': '<input id=i autofocus>',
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
  await main((f) => { f.B.naps.shared = () => false; f.B.S.auto = false; }); // the test itself looks at every page, which counts as sharing it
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

  /* the preview of a page that was never opened */
  const kids = () => main((h) => h.B.window.win.contentView.children.length), thumb = async (u) => main((h, i) => h.does.thumb(i), await id(u));
  const dot = (t, x = 0.5, y = 0.5) => L.bar.evaluate(async ([t, x, y]) => { const i = new Image(); i.src = t; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [...g.getImageData(i.width * x, i.height * y, 1, 1).data].slice(0, 3); }, [t, x, y]);
  const typing = await go(`${S}/type`); await wait(600);
  u = `${S}/later`; await main((h, x) => h.does.quiet(x), u); await until(() => main((h) => !!h.B.peeks.run));
  ok('a page opened behind is drawn under the one on screen', await main((h) => { const { win, shown } = h.B.window, [a, b] = win.contentView.children, r = b?.getBounds(), q = a?.getBounds(); return a === h.B.peeks.run.view && b === h.B.live.get(shown[0]).view && q.x > r.x && q.y > r.y && q.x + q.width < r.x + r.width && q.y + q.height < r.y + r.height; }));
  await typing.keyboard.type('abc');
  const [, green, blue] = await dot(await thumb(u));
  ok('its preview shows it as it looks once drawn', green > 240 && blue < 20, [green, blue]);
  ok('and it is taken away again, while the keyboard stays with the page on screen', await until(async () => await kids() === 1) && await typing.evaluate(() => i.value === 'abc') && !(await main((h, i) => h.B.onScreen(i), await id(u))));
  u = `${S}/watch?n=look`; w = await quiet(u); const film_ = await dot(await thumb(u), 0.03, 0.1);
  ok('a film is seen in the preview, and has not played', film_.some((v) => v < 200) && (await at(w)).join() === '0' && await muted(u) && await log(w) === '', [film_, await at(w)]);
  u = `${S}/later?2`; await main((h, x) => h.does.quiet(x), u); await until(() => main((h) => !!h.B.peeks.run)); await show(`${YT}/list`); await wait(200);
  ok('going to another page meanwhile leaves only that one in the window', await main((h) => { const { win, shown } = h.B.window, l = win.contentView.children; return l.at(-1) === h.B.live.get(shown[0]).view && (l.length === 1 || l[0] === h.B.peeks.run?.view); }));
  ok('and the picture is taken after that', (await dot(await thumb(u)))[1] > 240 && await until(async () => await kids() === 1));
  u = `${S}/later?3`; await main((h, x) => h.does.quiet(x), u); await until(() => main((h) => !!h.B.peeks.run)); await show(u); await wait(400);
  ok('one that is opened while it is drawn just shows', await main((h, i) => { const { win } = h.B.window, l = win.contentView.children, r = h.B.window.rects()[0], v = h.B.live.get(i).view, b = v.getBounds(); return l.length === 1 && l[0] === v && b.x === r.x && b.width === r.width && !h.B.peeks.run; }, await id(u)));
  u = `${S}/later?4`; await main((h) => h.B.window.hide()); await main((h, x) => h.does.quiet(x), u); await wait(1500);
  const none = await thumb(u); await show(`${YT}/list`);
  ok('without a window there is none, and it follows when the window is back', none === '' && await until(async () => (await main((h, i) => h.B.live.get(i).thumb, await id(u))).length > 100, 8000), none.length);

  /* where the sound comes from */
  const mark = async (u) => topOf(app).evaluate((i) => { const t = document.querySelector(`.tab[data-id="${i}"]`); return [t.classList.contains('sound'), getComputedStyle(t.querySelector('u')).display !== 'none', t.getAttribute('aria-label').includes('playing sound')].join(); }, await id(u));
  const OFF = 'false,false,false', ON = 'true,true,true';
  await main((h) => { for (const r of h.B.S.rooms) for (const p of [...r.pages]) if (!p.url.endsWith('/list')) h.B.close(p.id); });
  u = `${S}/watch?n=loud`; w = await quiet(u); ok('a page that waits has no sound icon', await mark(u) === OFF, await mark(u));
  await show(u); await until(() => audible(u)); await wait(500); ok('nor has the one on screen while it plays', await mark(u) === OFF, await mark(u));
  await show(`${YT}/list`); ok('playing out of sight it has one in the strip', await until(async () => await mark(u) === ON), await mark(u));
  const { bar } = L, marks = (css) => bar.$$eval(css, (l) => l.map((e) => !!e.querySelector('.snd')).join());
  await topOf(app).evaluate((i) => window.shell.tab('hover', i, 300, 28), await id(u));
  ok('in its preview', await until(() => bar.$('#look.on .th .snd')));
  await topOf(app).evaluate(() => window.shell.tab('leave', 0, 0, 0, true));
  const b = await (await bar.$('#puck')).boundingBox(); await bar.mouse.move(b.x + 24, b.y + 24); await bar.mouse.down();
  ok('around the held circle', await until(async () => await marks('#ring .page') === 'false,true'), await marks('#ring .page')); await bar.mouse.up();
  await main((h) => h.does.enter('uni')); await wait(400); await bar.click('[data-pop=room]');
  ok('on its room, when that is another one', await until(async () => await marks('#pop [data-enter]') === 'true,false,false'), await marks('#pop [data-enter]'));
  await bar.keyboard.press('Escape'); await main((h) => { h.does.enter('home'); h.B.window.hide(); h.B.changed(); h.does.set('mode', 'menu'); });
  ok('and in the bar when no window shows', await until(async () => await marks('#panel .pg') === 'false,true'), await marks('#panel .pg'));
  await main((h) => h.does.set('mode', 'rail'));
  await w.evaluate(() => v.pause()); await show(`${YT}/list`);
  ok('it goes when the sound stops', await until(async () => await mark(u) === OFF, 8000), await mark(u));

  u = `${S}/watch?n=now`; w = await go(u); ok('a page opened on screen plays at once', await plays(w) && !(await muted(u)), await log(w));

  /* a copy, and a window of its own */
  await main((h) => { h.B.closeOthers(h.B.page().id); }); await until(() => main((h) => h.B.live.size === 1)); const same = () => app.windows().filter((o) => o.url() === u), other = () => same().find((o) => o !== w);
  await main((h) => h.does.copyPage(h.B.page().id)); await until(other); await wait(1500); const c = other(), t0 = (await at(w))[0];
  ok('a copy waits, silent', (await at(c)).join() === '0' && await main((h) => h.B.live.get(h.B.room().pages[1].id).wc.isAudioMuted()), await at(c)); await wait(600); ok('while the first plays on', (await at(w))[0] > t0 + 0.3);
  await main((h) => h.does.show(h.B.room().pages[1].id)); ok('and it plays once it is opened', await plays(c), await log(c));
  const t1 = (await at(c))[0]; await main((h) => h.does.apart(h.B.page().id)); await wait(900); ok('taken to a window of its own, a film plays on without a break', (await at(c))[0] > t1 + 0.5 && !(await log(c)).includes('pause') && await main((h) => h.B.windows.size === 2), [t1, await at(c), await log(c)]);
  await main((h) => h.does.close(h.B.page().id)); await until(() => same().length === 1); await main((h) => h.does.apart(h.B.page().id)); await until(other); await wait(1500);
  ok('the only page of a window opens once more, and does not play twice', (await at(other())).join() === '0' && (await at(w))[0] > 0.3, await at(other()));
  ok('no errors', !L.errors.length, L.errors);
  await app.close(); server.close(); done();
});
