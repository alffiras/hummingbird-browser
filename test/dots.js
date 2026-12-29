// The dots around the shrunk circle: black where the screen is light behind them, white where it is dark, and they follow when that changes.
// On Windows a small helper reads the screen (build/edge/edge.c). Here ffmpeg does, so what is looked at is the real picture of this small desktop.
const http = require('http'), { launch, fresh, ok, wait, until, done } = require('./kit');
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><title>Paper</title><body style="margin:0;height:100vh;background:#fff">'); }).listen(0, '127.0.0.1');

(async () => {
  await new Promise((r) => { if (server.listening) r(); else server.once('listening', r); });
  const { app, bar, errors, main } = await launch(fresh()), url = `http://127.0.0.1:${server.address().port}/`;
  await main(({ B }) => { B.S.hinted = true; });
  const inks = () => bar.evaluate(() => [...document.querySelectorAll('#dots i:not(.out)')].map((e) => +e.classList.contains('ink')).join('')), shot = (n) => bar.screenshot({ path: `/tmp/dots-${n}.png`, omitBackground: true });
  const mini = () => until(() => bar.evaluate(() => document.querySelector('#dots').classList.contains('on')));
  for (let i = 0; i < 5; i++) await main(({ B }, u) => { B.open(u); }, `${url}?${i}`);
  await until(() => main(({ B }) => !B.live.get(B.page().id).loading));

  /* where the screen can't be read */
  if (!(await bar.evaluate(() => document.querySelector('#dots').classList.contains('on')))) await bar.click('#puck');
  await mini(); await wait(1500); ok('where the screen can’t be read the dots stay white', await inks() === '00000', await inks());

  /* the same again with a screen that can */
  await main(({ behind }) => {
    const { execFileSync } = process.mainModule.require('child_process'), { screen } = process.mainModule.require('electron'), { width: W, height: H } = screen.getPrimaryDisplay().bounds;
    behind.asked = 0;
    behind.piece = (x, y, w, h) => { // Windows gives black for what is off the screen, and so does this
      const l = Math.max(0, x), t = Math.max(0, y), cw = Math.min(W, x + w) - l, ch = Math.min(H, y + h) - t, out = Buffer.alloc(w * h * 4);
      const px = execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'x11grab', '-draw_mouse', '0', '-video_size', `${cw}x${ch}`, '-i', `${process.env.DISPLAY}+${l},${t}`, '-frames:v', '1', '-pix_fmt', 'bgra', '-f', 'rawvideo', '-']);
      for (let row = 0; row < ch; row++) px.copy(out, ((row + t - y) * w + l - x) * 4, row * cw * 4, (row + 1) * cw * 4);
      behind.asked++; return out;
    };
  });
  const page = app.windows().filter((w) => w.url().startsWith(url)).at(-1), paint = (css) => page.evaluate((c) => { document.body.style.background = c; }, css);
  await main(({ B }) => { if (!B.window.max) B.window.toggleMax(); }); await bar.reload(); await bar.waitForSelector('#puck'); await wait(1200);
  if (!(await bar.evaluate(() => document.querySelector('#dots').classList.contains('on')))) await bar.click('#puck');
  await mini();
  ok('over a white page they are black', await until(async () => await inks() === '11111', 5000), await inks()); await wait(400); await shot('light');
  await paint('#121212'); ok('and white as soon as it is dark', await until(async () => await inks() === '00000', 5000), await inks()); await wait(400); await shot('dark');
  const mid = await bar.evaluate(() => { const c = document.querySelector('#puck').getBoundingClientRect(); return c.y + c.height / 2; }), top = await main(({ B, over }) => over.getBounds().y - B.window.win.getContentBounds().y - B.window.rects()[0].y);
  await paint(`linear-gradient(#fff ${mid + top}px, #121212 0)`);
  ok('each for itself, where a light and a dark part meet', await until(async () => /^(1+0+|0+1+)$/.test(await inks()), 5000), await inks()); await wait(400); await shot('both');
  await paint('#8c8c8c'); await wait(2500); const grey = await inks(); let same = true; for (let i = 0; i < 5; i++) { await wait(500); same &&= await inks() === grey; } ok('over a middle grey they don’t flicker', same, grey);

  /* it costs nothing while there are none to be seen */
  await bar.click('#puck'); await until(() => bar.evaluate(() => !document.querySelector('#dots').classList.contains('on'))); await wait(1300);
  const asked = await main(({ behind }) => behind.asked); await wait(2500); ok('with the bar open nobody looks', await main(({ behind }) => behind.asked) === asked);
  ok('no errors', !errors.length, errors);
  await app.close(); server.close(); done();
})().catch((e) => { console.log(e); process.exit(1); });
