// A clip dragged with the real pointer: into a page, into another program, and where nobody wants it. Run with desk.sh.
const { execFileSync, spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim(), shot = (f) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '1440x860', '-i', process.env.DISPLAY, '-frames:v', '1', f]);
process.env.HUMMINGBIRD_CLIP = path.join(__dirname, 'fakeclip.sh');
const says = process.env.FAKE_DROP = path.join(os.tmpdir(), `drop-${process.pid}`), taken = (v) => fs.writeFileSync(says, v ? 'taken' : 'kept');
const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
const TAKES = `<body style="margin:0;height:100vh;background:#cfe3d0;font:20px sans-serif"><script>got = []; addEventListener('dragover', (e) => { if (e.clientY > 120) e.preventDefault(); }); addEventListener('drop', async (e) => { e.preventDefault(); for (const f of e.dataTransfer.files) { const b = await createImageBitmap(f); got.push([f.name, b.width, b.height]); document.title = JSON.stringify(got); } })</script>`;
(async () => {
  const port = await sites.start(), data = fresh(), url = `http://uni.localhost:${port}/`, { app, bar, errors, main } = await launch(data);
  bar.setDefaultTimeout(6000);
  await main(({ B }, u) => { B.open(u); }, url);
  const page = await until(() => app.windows().find((w) => w.url() === url)); await page.waitForLoadState(); await until(() => main(({ B }) => !B.live.get(B.page().id).loading));
  await page.evaluate((h) => { document.open(); document.write(h); document.close(); }, TAKES); await wait(300);
  await main(({ B }) => { B.window.win.setBounds({ x: 420, y: 40, width: 560, height: 700 }); }); await wait(400);
  // another program, on the right
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'other-')), log = path.join(own, 'title');
  fs.writeFileSync(path.join(own, 'package.json'), '{"name":"other","main":"m.js"}');
  fs.writeFileSync(path.join(own, 'm.js'), `const { app, BrowserWindow } = require('electron'); app.setPath('userData', ${JSON.stringify(path.join(own, 'd'))}); app.whenReady().then(() => { const w = new BrowserWindow({ x: 1040, y: 80, width: 360, height: 600 }); w.on('page-title-updated', (e, t) => require('fs').writeFileSync(${JSON.stringify(log)}, t)); w.loadURL('data:text/html,' + encodeURIComponent(${JSON.stringify(TAKES)})); })`);
  const other = spawn(path.join(__dirname, '../node_modules/electron/dist/electron'), ['--no-sandbox', own], { stdio: 'ignore' }); await wait(2500);

  const take = () => main(({ clips: C, B }) => C.take(B.page().id, { x: 20, y: 130, width: 200, height: 120 }).then((c) => c.id)), count = () => main(({ B }) => B.S.clips.length), got = () => page.evaluate(() => got);
  const o = await main(({ over }) => over.getBounds()), mid = async (s) => { const r = await bar.locator(s).boundingBox(); return [Math.round(o.x + r.x + r.width / 2), Math.round(o.y + r.y + r.height / 2)]; };
  const drag = async (from, to, pic) => { x('mousemove', ...from); await wait(450); x('mousedown', 1); for (let i = 1; i <= 14; i++) { x('mousemove', Math.round(from[0] + (to[0] - from[0]) * i / 14), Math.round(from[1] + (to[1] - from[1]) * i / 14)); await wait(45); } await wait(350); if (pic) shot(pic); x('mouseup', 1); await wait(900); };

  taken(false); await take(); const two = await take(); ok('two clips', await count() === 2);
  await bar.click('#track [data-t=clip]'); await bar.waitForSelector('.tile'); await wait(400);
  await drag(await mid(`[data-pull="${two}"]`), [700, 90], '/tmp/pull-no.png'); ok('where nobody takes it, it stays', await count() === 2 && !(await got()).length, await got());
  taken(true); await drag(await mid(`[data-pull="${two}"]`), [700, 500], '/tmp/pull-page.png'); let g = await got(); ok('dropped in a page', g.length === 1 && /^Clip 20\d\d-\d\d-\d\d \d\d\.\d\d\.\d\d\.png$/.test(g[0][0]) && g[0][1] === 200 && g[0][2] === 120, g); ok('then it is gone from Clips', await until(async () => await count() === 1));
  if (!(await bar.$('.tile'))) await bar.click('#track [data-t=clip]'); await wait(300); const one = (await main(({ B }) => B.S.clips[0].id));
  await drag(await mid(`[data-pull="${one}"]`), [1220, 450], '/tmp/pull-app.png'); const there = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : ''); ok('dropped in another program', await until(() => /Clip 20.*200,120/.test(there()), 5000), there()); ok('gone too', await until(async () => await count() === 0));
  // the little picture
  await bar.keyboard.press('Escape'); if (!(await bar.$('#cover.on'))) await bar.click('#track [data-t=clip]'); await bar.waitForSelector('#cover.on'); const w = await main(({ B }) => B.window.win.getContentBounds()); x('mousemove', w.x + 60, w.y + 300); await wait(200); x('mousedown', 1); for (let i = 1; i < 9; i++) { x('mousemove', w.x + 60 + i * 30, w.y + 300 + i * 15); await wait(30); } x('mouseup', 1); await bar.waitForSelector('#snap'); await wait(700);
  await drag(await mid('#snap .pc'), [1220, 450], '/tmp/pull-snap.png'); ok('the little picture can be dragged too', await until(() => { try { return JSON.parse(fs.readFileSync(log, 'utf8')).length === 2; } catch { return false; } }, 5000), there()); ok('and leaves', await until(async () => await count() === 0 && !(await bar.$('#snap')), 3000)); ok('without opening the editor', !(await bar.$('#draw')));
  ok('the bar still works', await bar.click('#track [data-t=clip]').then(() => bar.waitForSelector('#cover.on')).then(() => true, () => false));
  ok('no errors', !errors.length, errors); other.kill(); fs.rmSync(says); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 900)); process.exit(2); });
