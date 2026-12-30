// The volume of a phone, with a real pointer: its button, the line under it, the wheel, and that it is this phone's alone. What comes out is measured too.
const { execFileSync } = require('child_process'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const { launch, fresh, ok, wait, until, done } = require('./kit');
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'loud-')), 'v.webm');
execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=s=320x180:r=10:d=60', '-f', 'lavfi', '-i', 'sine=d=60', '-c:v', 'libvpx', '-deadline', 'realtime', '-b:v', '100k', '-c:a', 'libvorbis', file]);
const sh = (c) => { try { return execFileSync('sh', ['-c', c]).toString().trim(); } catch { return ''; } }, move = (x, y) => sh(`xdotool mousemove ${Math.round(x)} ${Math.round(y)}`);
const film = '<video id=v src="/v.webm" loop style="width:300px"></video>', port = () => server.address().port;
const server = http.createServer((q, r) => {
  if (q.url === '/v.webm') { r.setHeader('content-type', 'video/webm'); return r.end(fs.readFileSync(file)); }
  r.setHeader('content-type', 'text/html; charset=utf-8');
  r.end(`<!doctype html><meta name=viewport content="width=device-width"><title>${q.url}</title><body>${q.url === '/frame' ? film : q.url === '/both' ? `${film}<iframe id=f src="http://other.localhost:${port()}/frame" allow="autoplay" width=300 height=200></iframe><div id=host></div>` : q.url === '/film' ? film : 'Nothing here'}`);
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); const u = (n, p) => `http://${n}.localhost:${port()}${p}`, { app, main, errors } = await launch(fresh());
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); return main(({ B }) => B.page().id); };
  const js = (id, code, n = 0) => main(({ B }, [i, c, k]) => B.live.get(i).wc.mainFrame.framesInSubtree.at(k).executeJavaScript(c, true), [id, code, n]);
  const look = () => main(({ B }) => { const P = B.phones, [f] = P.all.values(); return f && { id: f.id, ...f.box, pill: P.shows ? P.at : null, mute: !!f.p.mute, loud: f.p.loud ?? 1, silent: f.run.wc.isAudioMuted(), view: P.pill?.getBounds() }; });
  const knob = (f) => Promise.any(app.windows().filter((w) => w.url().endsWith('knob.html')).map(async (w) => { if (!await w.evaluate(() => !document.querySelector('nav').hidden && document.body.classList.contains('on'))) throw 0; return w.evaluate(f); })).catch(() => null);
  const shot = async (n) => { if (process.env.PICS) sh(`import -window root ${process.env.PICS}/loud-${n}.png`); }, near = (a, b, by = 0.02) => Math.abs(a - b) <= by;
  const real = (id, n = 0, what = 'v') => js(id, `(() => { const i = document.createElement('iframe'); document.body.append(i); const g = Object.getOwnPropertyDescriptor(i.contentWindow.HTMLMediaElement.prototype, 'volume').get, r = Reflect.apply(g, ${what}, []); i.remove(); return r; })()`, n); // as the engine has it, not as the site is told

  const other = await open(u('one', '/film')); await js(other, 'v.volume = 0.8; v.play()');
  await open(u('two', '/both')); await main(({ B }) => { B.phones.take(B.page().id); }); let f = await until(look); const { id } = f; await until(() => main(({ B }, i) => !B.live.get(i).loading, id)); await wait(500);
  await js(id, 'v.volume = 0.5; v.play()'); await js(id, 'v.play()', -1); ok('a phone opens as loud as the site wants it', near(await real(id), 0.5) && near(await real(id, -1), 1), [await real(id), await real(id, -1)]);

  const over = async (dy) => { f = await look(); move(f.x + 60, f.y + 300); const p = await until(async () => (await look()).pill); move(p.x + 22, p.y + dy); await wait(450); return (await look()).pill; };
  const at = (k) => [f.pill.x + 22, f.pill.y + 6 + 4 * 41 - 3 + 12 + 84 * (1 - k)]; // the line: 84 px, 12 under the button
  let p = await over(20); ok('away from its button the pill is short', p.height === 173, p); await shot('short');
  p = await over(148); f = await look(); ok('pointed at, the line comes out under it', p.height === 277 && f.view.height === 301 && await knob(() => { const r = document.querySelector('#loud').getBoundingClientRect(); return r.height === 84 && +getComputedStyle(document.querySelector('#loud')).opacity > 0.9 && document.querySelector('#loud').ariaValueNow; }) === '100', p); await shot('line');
  { const r = await knob(() => { const b = document.querySelector('#loud').getBoundingClientRect(); return [b.top, b.bottom]; }); ok('where the test looks for it', near(r[0] - 12, at(1)[1] - f.pill.y, 1) && near(r[1] - 12, at(0)[1] - f.pill.y, 1), [r, at(1)[1] - f.pill.y]); }
  sh('xdotool click 1'); await until(async () => (await look()).silent); f = await look(); ok('its button makes it silent', f.silent && f.mute); ok('it says so', await until(() => knob(() => document.body.classList.contains('mute') && document.querySelector('[data-do=mute]').title === 'Unmute' && document.querySelector('#loud b').getBoundingClientRect().height === 0))); await shot('mute');
  ok('the other page is still heard', await main(({ B }, i) => !B.live.get(i).wc.isAudioMuted(), other)); sh('xdotool click 1'); await until(async () => !(await look()).silent); f = await look(); ok('a second time brings it back', !f.silent && !f.mute && f.loud === 1);

  // the line
  move(...at(0.9)); await wait(150); sh('xdotool mousedown 1'); await wait(80); for (let i = 1; i <= 8; i++) { move(at(0)[0] - 8 * i, at(0.9 - 0.05 * i)[1]); await wait(30); } await wait(100); f = await look(); ok('pulled along it turns down, also beside it', near(f.loud, 0.5, 0.03), f.loud); ok('the pill waits meanwhile', f.pill?.height === 277, f.pill); await shot('pulled'); sh('xdotool mouseup 1'); await wait(100);
  const k = f.loud; ok('what the site has set counts with it', near(await real(id), 0.5 * k) && near(await real(id, -1), k), [k, await real(id), await real(id, -1)]); ok('the site reads what it has set', await js(id, 'v.volume') === 0.5 && await js(id, 'v.volume', -1) === 1);
  await js(id, 'v.volume = 1'); ok('when the site changes it, too', near(await real(id), k) && await js(id, 'v.volume') === 1); ok('the other page is as loud as before', near(await real(other), 0.8), await real(other)); ok('a wrong number is still refused', await js(id, '(() => { try { v.volume = 7; } catch (e) { return e.name; } })()') === 'IndexSizeError');
  ok('a sound that comes later is as quiet', near(await js(id, "(async () => { window.a = new Audio('/v.webm'); await a.play(); return 1; })()") && await real(id, 0, 'a'), k)); ok('one in a hidden part too', near(await js(id, "(async () => { const r = host.attachShadow({ mode: 'open' }); r.innerHTML = '<video autoplay src=\"/v.webm\"></video>'; window.s = r.firstChild; await new Promise((d) => setTimeout(d, 600)); return !s.paused; })()") && await real(id, 0, 's'), k), await real(id, 0, 's'));
  await js(id, 'a.pause(); s.pause()');

  // the wheel
  await over(148); f = await look(); move(...at(0.7)); await wait(200); const was = (await look()).loud; sh('xdotool click 4'); await wait(150); f = await look(); ok('the wheel turns it up', near(f.loud, was + 0.05, 0.03) && f.loud > was, [was, f.loud]); for (let i = 0; i < 14; i++) { sh('xdotool click 5'); await wait(30); } await wait(150); f = await look(); ok('all the way down it is silent', f.silent && f.mute, f); sh('xdotool click 4'); await wait(150); f = await look(); ok('and up again it is heard', !f.silent && near(f.loud, 0.05, 0.01), f);
  move(...at(0.4)); await wait(150); sh('xdotool click 1'); await wait(150); f = await look(); ok('a press on the line goes there', near(f.loud, 0.4, 0.03) && !f.silent, f.loud);
  move(f.pill.x + 22, f.pill.y + 25); await wait(700); f = await look(); ok('away from it the line goes in again', f.pill?.height === 173 && f.view.height === 197, f);

  // it stays with this phone
  await main(({ B }, [i, y]) => { B.live.get(i).go(y); }, [id, u('three', '/film')]); await until(() => main(({ B }, [i, y]) => B.live.get(i).at === y && !B.live.get(i).loading, [id, u('three', '/film')])); await js(id, 'v.play()'); ok('on the next site it stays so', near(await real(id), f.loud), await real(id));

  // what comes out
  const heard = await main(async ({ B }, [i, y]) => {
    const { BrowserWindow, session } = process.mainModule.require('electron'), ses = session.fromPartition('ear'), run = B.live.get(i), w = new BrowserWindow({ show: false, webPreferences: { session: ses, backgroundThrottling: false } });
    ses.setDisplayMediaRequestHandler((q, done) => done({ video: run.wc.mainFrame, audio: run.wc.mainFrame }));
    await w.loadURL(y);
    const ask = (c) => Promise.race([w.webContents.executeJavaScript(c, true).catch((e) => String(e)), new Promise((r) => setTimeout(r, 8000, 'slow'))]);
    const got = await ask("(async () => { const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, autoGainControl: false, noiseSuppression: false } }), c = new AudioContext(), a = c.createAnalyser(); a.fftSize = 8192; c.createMediaStreamSource(s).connect(a); window.level = async () => { await new Promise((d) => setTimeout(d, 700)); const b = new Float32Array(8192); a.getFloatTimeDomainData(b); return Math.sqrt(b.reduce((n, x) => n + x * x, 0) / b.length); }; return s.getAudioTracks().length; })()");
    if (got !== 1) { w.destroy(); return got; }
    const [f] = B.phones.all.values(), page = (c) => run.wc.executeJavaScript(c, true), out = {};
    for (const v of [1, 0.25]) { B.phones.loud(f, v); out[`film ${v}`] = await ask('level()'); }
    await page("v.pause(); window.c = new AudioContext(); window.o = new OscillatorNode(c); o.connect(c.destination) === c.destination && o.start()");
    for (const v of [1, 0.25]) { B.phones.loud(f, v); out[`mixed ${v}`] = await ask('level()'); }
    await page('o.disconnect(c.destination)'); out.off = await ask('level()');
    await page('v.play(); c.createMediaElementSource(v).connect(c.destination)');
    for (const v of [1, 0.25]) { B.phones.loud(f, v); out[`both ${v}`] = await ask('level()'); }
    w.destroy(); return out;
  }, [id, u('ear', '/')]);
  ok('what comes out is a quarter as loud at a quarter', ['film', 'mixed', 'both'].every((n) => heard[`${n} 1`] > 0.01 && near(heard[`${n} 0.25`] / heard[`${n} 1`], 0.25, 0.04)) && heard.off < 0.001, heard);

  await over(66); sh('xdotool click 1'); await until(() => main(({ B }) => !B.phones.all.size)); const q = await main(({ B }) => B.page().id); await until(() => main(({ B }, i) => !B.live.get(i)?.loading, q)); await js(q, 'v.play()'); ok('as a full page it is as loud as any', near(await real(q), 1) && await main(({ B }, i) => !B.live.get(i).wc.isAudioMuted(), q));
  ok('no errors', !errors.length, errors);
  server.closeAllConnections?.(); server.close(); await done(app);
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
