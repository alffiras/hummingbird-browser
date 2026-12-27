// Protection from tracking: what is blocked, which cookies stay, and what a page can learn about the PC.
const https = require('https'), { execFileSync } = require('child_process'), os = require('os'), fs = require('fs'), path = require('path');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const seen = [];
const FP = `<canvas id=c width=300 height=80></canvas><script>
const g=c.getContext('2d');g.fillStyle='#f60';g.fillRect(10,10,150,50);g.fillStyle='#069';g.font='18px Arial';g.fillText('Cwm fjord, bank glyphs',4,30);
const w=document.createElement('canvas').getContext('webgl');const x=w&&w.getExtension('WEBGL_debug_renderer_info');
const f=document.createElement('iframe');document.body.append(f);
const q=f.contentWindow.document.createElement('canvas');q.width=300;q.height=80;q.getContext('2d').drawImage(c,0,0);
window.fp={canvas:c.toDataURL(),again:c.toDataURL(),frame:q.toDataURL(),frameCores:f.contentWindow.navigator.hardwareConcurrency,flat:[...g.getImageData(20,45,30,10).data].every((v,i)=>v===[255,102,0,255][i%4]),cores:navigator.hardwareConcurrency,mem:navigator.deviceMemory,screen:[screen.width,screen.height,screen.availHeight,screenX],ua:navigator.userAgent,shape:HTMLCanvasElement.prototype.toDataURL.toString()+HTMLCanvasElement.prototype.toDataURL.name,ts:Function.prototype.toString.toString(),gl:w?w.getParameter(37446):''};
const a=new OfflineAudioContext(1,44100,44100),o=a.createOscillator(),k=a.createDynamicsCompressor();o.type='triangle';o.frequency.value=10000;o.connect(k);k.connect(a.destination);o.start();a.startRendering().then(b=>{fp.audio=b.getChannelData(0).slice(4500,5000).reduce((s,v)=>s+Math.abs(v),0)});
</script>`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cert-')), file = (n) => path.join(dir, n);
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=test', '-keyout', file('k'), '-out', file('c')], { stdio: 'ignore' });
const server = https.createServer({ key: fs.readFileSync(file('k')), cert: fs.readFileSync(file('c')) }, (q, r) => {
  const host = q.headers.host.split(':')[0]; seen.push({ host, url: q.url, cookie: q.headers.cookie || '', ua: q.headers['user-agent'], gpc: q.headers['sec-gpc'] });
  if (q.url.startsWith('/fp')) { r.setHeader('content-type', 'text/html'); return r.end(FP); }
  if (q.url === '/login') { r.setHeader('content-type', 'text/html'); r.setHeader('set-cookie', 'in=1; Max-Age=9999; Path=/; Secure'); return r.end('<title>secret</title>in'); }
  if (q.url.startsWith('/go?to=')) { r.statusCode = 302; r.setHeader('set-cookie', 'trail=1; Max-Age=9999; Path=/; Secure'); r.setHeader('location', q.url.slice(7)); return r.end(); }
  if (q.url === '/set') { r.setHeader('set-cookie', ['who=1; Max-Age=9999; Path=/; SameSite=None; Secure', 'here=1; Max-Age=9999; Path=/; SameSite=None; Secure; Partitioned']); r.setHeader('access-control-allow-origin', '*'); return r.end(''); }
  if (q.url.startsWith('/in')) { r.setHeader('content-type', 'text/html'); return r.end('<script>document.cookie="js=1; SameSite=None; Secure";parent.postMessage({c:document.cookie,n:navigator.hardwareConcurrency},"*")</script>'); }
  if (q.url === '/ic.svg') { r.setHeader('content-type', 'image/svg+xml'); r.setHeader('set-cookie', 'icon=1; Max-Age=9999; Path=/; SameSite=None; Secure'); return r.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#0a4bb8"/></svg>'); }
  r.setHeader('content-type', 'text/html');
  const P = server.address().port;
  r.end(`<title>${host}</title><link rel="icon" href="https://friend.example:${P}/ic.svg"><link rel="icon" href="https://eviltracker.net:${P}/ic.svg"><body>hello<ins class="adsbygoogle" data-ad-client=x id=ad style="display:block;height:90px;background:red">ad</ins><div id=late></div>
  <img src="https://trackersimulator.org:${P}/?action=tracking_tally"><img src="https://eviltracker.net:${P}/x.gif"><img src="https://do-not-tracker.org:${P}/x.gif"><script src="https://www.google-analytics.com:${P}/analytics.js"></script>
  <img src="https://widget.example:${P}/set"><img src="https://friend.example:${P}/set"><img src="https://news.example:${P}/own.png">
  <iframe src="https://widget.example:${P}/in"></iframe><script>addEventListener('message',e=>window.told=e.data)</script>`);
});
server.listen(0, '127.0.0.1', async () => {
  const P = server.address().port, data = fresh();
  process.env.HUMMINGBIRD_RULES = 'MAP * 127.0.0.1';
  const go = async (L, url) => { await L.main((f, u) => f.does.go(u), url); return until(() => L.app.windows().find((w) => w.url() === url)); };
  let L = await launch(data);
  await L.app.evaluate(({ session }) => session.defaultSession.cookies.set({ url: 'https://friend.example/', name: 'known', value: '1', secure: true, sameSite: 'no_restriction', expirationDate: Date.now() / 1000 + 9999 }));
  await go(L, `https://friend.example:${P}/fp`);
  await wait(500);
  let w = await go(L, `https://news.example:${P}/`);
  await until(() => w.evaluate(() => window.told)); await wait(1200);
  const to = (h) => seen.filter((x) => x.host === h);
  ok('trackers get nothing', !to('trackersimulator.org').length && !to('eviltracker.net').length && !to('do-not-tracker.org').length && !to('www.google-analytics.com').length, seen);
  ok("the site's own pictures and widgets load", to('news.example').some((x) => x.url === '/own.png') && to('widget.example').length === 2);
  ok('ad gap is closed', await w.evaluate(() => getComputedStyle(document.querySelector('#ad')).display) === 'none');
  const drawn = to('friend.example').filter((x) => x.url === '/ic.svg');
  ok('a site\'s icon from another company is fetched without cookies', drawn.length > 0 && drawn.every((x) => !x.cookie) && !(await L.app.evaluate(async ({ session }) => (await session.defaultSession.cookies.get({ name: 'icon' })).length)), drawn);
  await w.evaluate(() => { late.innerHTML = '<div>x</div><div id="ad-affiliate">y</div>'; });
  ok('an ad that comes later is closed too', await until(() => w.evaluate(() => getComputedStyle(late.children[1]).display === 'none')));
  const cookies = await L.app.evaluate(async ({ session }) => (await session.defaultSession.cookies.get({})).map((c) => c.domain));
  await w.evaluate(() => Promise.all(['widget', 'friend'].map((h) => fetch(`https://${h}.example:${location.port}/again`, { credentials: 'include', mode: 'no-cors' }).catch(() => {}))));
  const sent = (h) => to(h).find((x) => x.url === '/again').cookie;
  ok('another company has no cookies, visited or not, but one for this site only may stay', sent('friend.example') === 'here=1' && sent('widget.example') === 'here=1', [sent('friend.example'), sent('widget.example')]); // a cookie that works on one site only may stay
  const told = await w.evaluate(() => window.told);
  ok('a frame from a stranger has no cookies', told.c === '' && told.n >= 6, told);

  const a = await go(L, `https://one.example:${P}/fp`); await until(() => a.evaluate(() => fp.audio)); const A = await a.evaluate(() => fp);
  const b = await go(L, `https://two.example:${P}/fp`); await until(() => b.evaluate(() => fp.audio)); const B_ = await b.evaluate(() => fp);
  console.log({ ...A, canvas: A.canvas.length, again: 0, frame: 0 }, B_.audio, to('one.example')[0]);
  ok('a picture reads the same twice on one site', A.canvas === A.again);
  ok('and differently on another site', A.canvas !== B_.canvas && A.audio !== B_.audio);
  ok('flat colours stay exact', A.flat);
  ok('an empty frame is no way around', A.frameCores === A.cores && A.frame !== B_.frame);
  ok('the browser gives only its main version', / Chrome\/\d+\.0\.0\.0 Safari/.test(A.ua) && to('one.example')[0].ua === A.ua, A.ua);
  ok('changed parts look like the originals', A.shape === 'function toDataURL() { [native code] }toDataURL' && A.ts === 'function toString() { [native code] }', [A.shape, A.ts]);
  ok('a common screen', A.screen.join() === '1920,1080,1032,0', A.screen);

  const fonts = await L.main((f) => f.B.S.fonts), odd = ['Caladea', 'Carlito', 'Inter', 'DejaVu Serif'].find((x) => fonts?.includes(x));
  const d = L.app.windows().find((x) => x.url().includes('two.example'));
  const W = await d.evaluate((f) => { const s = document.createElement('span'); s.style.fontSize = '72px'; s.textContent = 'mmMwWLliI0fi'; document.body.append(s); return [`"${f}", monospace`, 'monospace'].map((x) => { s.style.fontFamily = x; return s.offsetWidth; }); }, odd);
  ok('a font only this PC has is not seen', odd && W[0] === W[1], [odd, W, fonts?.length]);
  ok('but one that the site brings is', await d.evaluate(async (f) => { const s = document.createElement('style'); s.textContent = `@font-face{font-family:"${f}";src:local("FreeSerif")}`; document.head.append(s); await document.fonts.load(`72px "${f}"`); const e = document.querySelector('span'); e.style.fontFamily = `"${f}", monospace`; return e.offsetWidth; }, odd) !== W[1]);
  ok('pages can\'t list the fonts', await d.evaluate(() => queryLocalFonts().then((l) => l.length, () => 0)) === 0);

  const heardOf = () => d.evaluate(() => navigator.mediaDevices.enumerateDevices().then((l) => l.map((x) => [x.kind, x.label, x.deviceId, x instanceof MediaDeviceInfo, x.toJSON().kind].join())));
  ok('a page hears only that there are cameras and microphones', (await heardOf()).join(';') === 'audioinput,,,true,audioinput;videoinput,,,true,videoinput;audiooutput,,,true,audiooutput' && !(await L.app.evaluate(({ app }) => app.getAppMetrics().some((m) => /capture/i.test(m.name || m.serviceName || '')))), await heardOf());
  await L.main((f, o) => { f.B.S.allowed[`${o} camera`] = true; }, `https://two.example:${P}`);
  ok('and which ones once it may use them', (await heardOf()).some((x) => x.startsWith('videoinput,') && !x.startsWith('videoinput,,')), await heardOf());

  /* Google's sign-in */
  const door = await go(L, `https://accounts.google.com:${P}/fp`), heard = await door.evaluate(() => [navigator.userAgent, navigator.appVersion, navigator.hardwareConcurrency]);
  ok('Google\'s sign-in hears the browser\'s own full name, from the page and the request', / Electron\/\d/.test(heard[0]) && heard[0] === `Mozilla/${heard[1]}` && to('accounts.google.com').every((x) => x.ua === heard[0]), [heard, to('accounts.google.com').map((x) => x.ua)]);
  ok('no other site does', seen.filter((x) => x.host !== 'accounts.google.com' && x.ua).every((x) => !/Electron|floating|hummingbird/i.test(x.ua)));
  console.log('name', heard[0]);

  /* links */
  const gone = (h) => L.app.windows().map((x) => x.url()).find((u) => u.includes(h));
  await L.main((f, u) => f.does.go(u), `https://clean.example:${P}/fp?id=4&fbclid=abc&x=a%20b`);
  ok('codes that follow a click are taken out of links', await until(() => gone('clean.example') === `https://clean.example:${P}/fp?id=4&x=a%20b`), gone('clean.example'));
  await L.main((f, u) => f.does.go(u), `https://bounce.example:${P}/go?to=https://goal.example:${P}/fp`);
  await until(() => gone('goal.example'));
  ok('a site that only passes you on is noted', await L.main((f) => f.B.S.passed['bounce.example'] === 1 && !f.B.S.passed['goal.example']));
  ok('the wish not to be sold is sent', to('goal.example').every((x) => x.gpc === '1') && await L.app.windows().find((x) => x.url().includes('goal.example')).evaluate(() => navigator.globalPrivacyControl));

  /* the private room */
  await L.main((f, u) => { f.does.enter('private'); f.does.go(u); }, `https://secret.example:${P}/login`);
  let sw = await until(() => L.app.windows().find((x) => x.url().includes('secret.example')));
  await wait(400);
  ok('the private room signs in on its own', await sw.evaluate(() => document.cookie) === 'in=1');
  await L.main((f) => f.store?.flush?.()); await wait(700);
  const files = () => ['browser.json', 'history.json'].map((n) => { try { return fs.readFileSync(path.join(data, n), 'utf8'); } catch { return ''; } }).join();
  ok('nothing of it is written down', files().length > 500 && !files().includes('secret.example'), files().match(/.{80}secret.example.{40}/)?.[0]);
  const jar = (part) => L.app.evaluate(async ({ session }, x) => (await (x ? session.fromPartition(x) : session.defaultSession).cookies.get({})).filter((c) => c.name === 'in').length, part);
  ok('the other rooms do not know of it', await jar('') === 0 && await jar('private') === 1);
  await L.main((f) => f.does.enter('home')); await wait(600);
  ok('leaving it forgets everything', await jar('private') === 0 && await L.main((f) => f.B.S.rooms.find((r) => r.secret).pages.length) === 0 && !gone('secret.example'));

  await L.main(async (f, u) => { f.does.enter('private'); f.notes.does.noteLink(u, 'kept in there'); f.does.enter('home'); f.notes.inUse = true; await f.notes.lookBack(); f.notes.inUse = false; }, `https://kept.example:${P}/login`); await wait(300);
  ok('a link kept in there is not asked for from another room', !to('kept.example').length && await L.main((f) => f.notes.data.cards.some((c) => /kept/.test(c.url))), to('kept.example'));

  const yt = seen.length; w = await go(L, `https://www.youtube.com:${P}/`); await wait(800);
  ok('YouTube is left alone', seen.slice(yt).some((x) => x.host === 'trackersimulator.org'));
  await go(L, `https://news.example:${P}/`); await wait(300);
  const off = seen.length; await L.main((f) => f.does.trust()); await wait(1200);
  ok('protection can be turned off for one site', seen.slice(off).some((x) => x.host === 'eviltracker.net'));
  await L.app.evaluate(({ session }) => session.defaultSession.cookies.set({ url: 'https://friend.example/', name: 'mine', value: '1', expirationDate: Date.now() / 1000 + 9999 }));
  await L.app.evaluate(({ session }, u) => session.defaultSession.cookies.set({ url: u, name: 'old', value: '1', expirationDate: Date.now() / 1000 + 9999 }), 'https://tracker.example/');
  ok('no errors', !L.errors.length, L.errors);
  await wait(600); await L.app.close();

  L = await launch(data); await wait(800);
  await L.main((f) => { f.B.S.swept = false; return f.shield.sweep(process.mainModule.require('electron').session.defaultSession); });
  const left = await L.app.evaluate(async ({ session }) => (await session.defaultSession.cookies.get({})).map((c) => c.domain));
  ok('old tracker cookies are swept, the rest stay', left.includes('friend.example') && !left.includes('tracker.example') && !left.includes('bounce.example'), left);
  const text = `[Adblock Plus]\n||fresh.example^\n${'! filler line\n'.repeat(40000)}`;
  await L.main((f, t) => { const { session } = process.mainModule.require('electron'); session.fromPartition('lists').fetch = async () => new Response(t); return f.shield.renew(); }, text);
  ok('new lists are taken in while it runs', fs.existsSync(path.join(data, 'block.bin')) && await L.main((f) => !!f.shield.engine.match(f.shield.ask({ id: 1, url: 'https://fresh.example/x.js', resourceType: 'script' }, 'https://news.example/')).match));
  await L.app.close(); server.close(); done();
});
