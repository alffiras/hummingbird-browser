// Clips are as sharp as the page they were taken from, on screens of every scale, and the editor fits on small ones.
process.env.HUMMINGBIRD_CLIP = require('path').join(__dirname, 'fakeclip.sh');
const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
const fs = require('fs');
const LINES = '<div style="position:fixed;inset:0;background:repeating-linear-gradient(90deg,#000 0 1px,#fff 1px 3px)"></div><p style="position:fixed;left:60px;top:60px;margin:0;font:14px sans-serif;background:#fff">Small words to look at closely</p>';

async function at(scale) {
  process.env.HUMMINGBIRD_FLAGS = `--force-device-scale-factor=${scale}`;
  const port = await sites.start(), url = `http://uni.localhost:${port}/`, { app, bar, errors, main } = await launch(fresh()), say = (t, v, more) => ok(`${scale * 100} %: ${t}`, v, more);
  await main(({ B }, u) => { B.open(u); }, url);
  const page = await until(() => app.windows().find((w) => w.url() === url));
  await page.waitForLoadState(); await wait(600);
  await page.evaluate((h) => { document.body.innerHTML = h; }, LINES); await wait(400);
  await main(({ B }) => { global.near = async (png, r) => { // how far a picture is from the very same place on the screen, at the best fit within a pixel
    const run = B.live.get(B.page().id), full = process.mainModule.require('electron').nativeImage.createFromBuffer((await run.wc.capturePage()).toPNG()), F = full.toBitmap(), W = full.getSize().width, D = W / run.view.getBounds().width, b = png.toBitmap(), s = png.getSize();
    let best = 1e9;
    for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) { let e = 0, n = 0; const X = Math.round(r.x * D) + ox, Y = Math.round(r.y * D) + oy; for (let y = 1; y < s.height - 1; y += 3) for (let x = 1; x < s.width - 1; x++, n++) e += Math.abs(b[(y * s.width + x) * 4] - F[((y + Y) * W + x + X) * 4]); best = Math.min(best, e / n); }
    return best;
  }; });

  // taken from places that begin in the middle of a pixel
  const far = [];
  for (const r of [{ x: 41, y: 43, width: 257, height: 163 }, { x: 42, y: 41, width: 333, height: 77 }, { x: 43, y: 45, width: 335, height: 79 }]) far.push(await main(async ({ B, clips: C }, q) => { const c = await C.take(B.page().id, q), png = process.mainModule.require('electron').nativeImage.createFromPath(C.file(c.id)); return global.near(png, q); }, r).catch((e) => e.message));
  say('a clip has exactly the pixels of the page', far.every((v) => v < 1.5), far);

  // the editor
  const ids = await main(({ B }) => B.S.clips.map((c) => c.id)), look = () => bar.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), b = q('#draw .board'), c = document.querySelector('#draw canvas'), k = q('#draw .kit'), w = q('#draw .with'), x = q('[data-do=leave]'), D = devicePixelRatio, whole = (v) => Math.abs(v * D - Math.round(v * D)) < 0.02; return { b: [b.x, b.y, b.width, b.height], c: [c.width, c.height], one: Math.abs(c.width - b.width * D) < 0.05 && Math.abs(c.height - b.height * D) < 0.05, grid: whole(b.x) && whole(b.y), fits: [k, w, x].every((r) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight), inner: [innerWidth, innerHeight] }; });
  await main(({ B }) => B.changed()); await bar.click('#track [data-t=clip]');
  const open = async (id) => { if (!(await bar.$('.clips'))) await bar.click('#track [data-t=clip]'); await bar.click(`[data-clip="${id}"]`, { button: 'right', position: { x: 20, y: 20 } }); await bar.click('#ctx >> text=Draw, write or blur'); await bar.waitForSelector('#draw canvas'); await wait(500); };
  await open(ids[0]);
  let v = await look(); const raw = await main(({ clips: C }, id) => { const s = process.mainModule.require('electron').nativeImage.createFromPath(C.file(id)).getSize(); return [s.width, s.height]; }, ids[0]);
  say('in the editor one pixel of it is one of the screen', v.one && v.grid && v.c.join() === raw.join(), [v, raw]); say('all of the tools fit on the screen', v.fits, v);
  const to = (x, y) => [v.b[0] + x, v.b[1] + y];
  await bar.keyboard.press('b'); await bar.click('[data-shape=rect]'); await bar.mouse.move(...to(20, 90)); await bar.mouse.down(); await bar.mouse.move(...to(90, 140), { steps: 3 }); await bar.mouse.up();
  await bar.keyboard.press('a'); await bar.mouse.move(...to(120, 140)); await bar.mouse.down(); await bar.mouse.move(...to(190, 95), { steps: 3 }); await bar.mouse.up();
  await bar.keyboard.press('t'); await bar.mouse.click(...to(150, 60)); await wait(80); await bar.keyboard.type('test 5'); await bar.keyboard.press('Escape'); await bar.mouse.move(5, 5); await wait(100);
  await bar.screenshot({ path: `/tmp/sharp-${scale}.png`, omitBackground: true });
  const seen = await bar.evaluate(() => document.querySelector('#draw canvas').toDataURL()); await bar.click('[data-do=copy]'); await until(async () => !(await bar.$('#draw')));
  const file = await main(({ clips: C }, id) => C.now(id), ids[0]); fs.copyFileSync(file, `/tmp/sharp-${scale}-saved.png`);
  say('the finished picture is what the editor showed', /-done/.test(file) && await bar.evaluate(async ([a, b]) => { const px = async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; }, [A, B] = [await px(a), await px(b)]; return A.length === B.length && A.every((n, i) => n === B[i]); }, [seen, `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`]));

  // a very small one, and one as large as the page
  const more = await main(async ({ B, clips: C }) => { const b = B.live.get(B.page().id).view.getBounds(), l = []; for (const r of [{ x: 60, y: 60, width: 48, height: 16 }, { x: 0, y: 0, width: b.width, height: b.height }]) { l.push((await C.take(B.page().id, r)).id); await new Promise((d) => setTimeout(d, 5)); } return l; }); await wait(300);
  await open(more[0]); v = await look(); say('a very small clip is larger, by a whole number', v.one && v.b[2] >= 140 && v.c[0] % Math.round(48 * scale) === 0 && v.fits, v); await bar.keyboard.press('d'); await bar.mouse.move(...to(5, 5)); await bar.mouse.down(); await bar.mouse.move(...to(60, 20), { steps: 3 }); await bar.mouse.up(); await bar.click('[data-do=copy]'); await until(async () => !(await bar.$('#draw')));
  say('and stays so when it was drawn on', (await main(({ clips: C }, id) => process.mainModule.require('electron').nativeImage.createFromPath(C.now(id)).getSize().width, more[0])) === v.c[0]);
  await open(more[1]); v = await look(); say('one as large as the page fits with all the tools', v.one && v.grid && v.fits && v.b[0] >= 0 && v.b[1] >= 0 && v.b[0] + v.b[2] <= v.inner[0], v);
  await bar.keyboard.press('u'); await wait(60); v = await look(); say('with the choices for the blur too', v.fits, v); await bar.keyboard.press('Escape'); await until(async () => !(await bar.$('#draw')));
  say('no errors', !errors.length, errors);
  await app.close(); sites.stop();
}
(async () => { for (const s of [1, 1.25, 1.5, 1.75]) await at(s); done(); })().catch((e) => { console.error('STOPPED', e.message.slice(0, 700)); process.exit(2); });
