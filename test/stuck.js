// What a page can't tell by itself: that it no longer answers, and what its site asks while a film fills the screen.
const { launch, fresh, ok, wait, until, done } = require('./kit'), http = require('http'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim();
const site = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(`<!doctype html><title>${q.url === '/slow' ? 'A slow one' : 'Film'}</title><body style="margin:0"><div id=f style="background:#d8262f;height:300px"></div><p id=o></p>`); });
(async () => {
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const { app, bar, errors, main } = await launch(fresh()), u = (p) => `http://uni.localhost:${site.address().port}${p}`;
  const open = async (p) => { await main(({ B }, y) => { B.open(y); }, u(p)); await until(() => main(({ B }) => !B.live.get(B.page().id).loading)); await wait(300); return app.windows().filter((w) => w.url().endsWith(p)).at(-1); };
  const cards = () => bar.evaluate(() => [...document.querySelectorAll('.card')].map((c) => { const r = c.getBoundingClientRect(); return { text: c.querySelector('p').textContent, buttons: [...c.querySelectorAll('button')].map((b) => b.textContent), seen: r.width > 0 && r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, y: r.y }; }));
  const press = async (label) => { await wait(700); /* a site's question is deaf at first */ const [px, py] = await bar.evaluate((l) => { const r = [...document.querySelectorAll('.card button')].find((b) => b.textContent === l).getBoundingClientRect(); return [screenX + r.x + r.width / 2, screenY + r.y + r.height / 2].map(Math.round); }, label); x('mousemove', px - 4, py); await wait(120); x('mousemove', px, py); await wait(120); x('click', 1); await wait(400); };
  const film = () => main(({ B }) => !!B.window.full), pages = () => main(({ B }) => B.room().pages.map((p) => p.title));

  // a question from the site, while its film fills the screen
  const p = await open('/film'); await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript('f.requestFullscreen();0', true); }); ok('a film fills the screen', await until(film)); await wait(500);
  p.evaluate(() => navigator.geolocation.getCurrentPosition(() => { o.textContent = 'yes'; }, (e) => { o.textContent = `no ${e.code}`; })).catch(() => {});
  await until(async () => (await cards()).length); await wait(300); let c = (await cards())[0]; ok('the question of its site shows over it', c?.seen && /know where you are/.test(c.text), c);
  if (process.env.SHOTS) execFileSync('import', ['-window', 'root', `${process.env.SHOTS}/film.png`]);
  await main(({ over }) => over?.focus()); await press('Block'); ok('it can be answered there', await until(() => p.evaluate(() => o.textContent === 'no 1')), await cards()); ok('and the film goes on', await film());
  await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript('document.exitFullscreen();0', true); }); await until(async () => !(await film())); await wait(400);

  // a page that hangs: pressed once and again, as people do
  const tells = (what) => main(({ B }, w) => { B.live.get(B.page().id).wc.emit(w); }, what), asked = async () => (await cards()).filter((q) => /isn't answering/.test(q.text));
  await open('/slow'); await tells('unresponsive'); c = await until(async () => (await asked())[0]); ok('a page that hangs is told by its name', c?.seen && c.text === "A slow one isn't answering" && String(c.buttons) === 'Close it,Wait', c);
  if (process.env.SHOTS) { await main(({ over }) => over?.focus()); await wait(300); execFileSync('import', ['-window', 'root', `${process.env.SHOTS}/stuck.png`]); }
  await tells('responsive'); await until(async () => !(await asked()).length);
  { const b = await main(({ B }) => { const w = B.window.win.getContentBounds(); B.live.get(B.page().id).wc.mainFrame.executeJavaScript('{const t=Date.now();while(Date.now()-t<9500);}').catch(() => {}); return [w.x + 500, w.y + 500]; }), hit = async () => { x('mousemove', ...b); await wait(80); x('click', 1); };
    await wait(300); await hit(); await wait(3000); await hit(); await wait(300); ok('a slow answer is not called hanging', !(await asked()).length); await wait(2500); await hit(); ok('one that stays silent is', await until(async () => (await asked()).length === 1)); ok('until it is back', await until(async () => !(await asked()).length, 9000)); }
  await tells('unresponsive'); await tells('unresponsive'); await until(async () => (await asked()).length); ok('once', (await asked()).length === 1); await tells('responsive'); ok('and the message goes when it answers again', await until(async () => !(await asked()).length));
  await tells('unresponsive'); await until(async () => (await asked()).length); await press('Wait'); ok('Wait leaves it open', !(await asked()).length && (await pages()).includes('A slow one'));
  await tells('responsive'); await tells('unresponsive'); await until(async () => (await asked()).length); await press('Close it'); ok('Close it closes it', await until(async () => !(await pages()).includes('A slow one')) && !(await asked()).length, await pages());
  await open('/slow'); await tells('unresponsive'); await until(async () => (await asked()).length); await main(({ B }) => { B.close(B.page().id); }); ok('closed another way, the message goes with it', await until(async () => !(await asked()).length));
  const w = await open('/slow'); w.evaluate(() => { prompt('Name?'); }).catch(() => {}); await until(async () => (await cards()).length); await tells('unresponsive'); await wait(300); ok('one that waits for an answer to its own question does not hang', !(await asked()).length && (await cards()).length === 1, await cards()); await press('Cancel');
  ok('no errors', !errors.length, errors); await app.close().catch(() => {}); site.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
