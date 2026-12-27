// The Colours tool: the codes stand in line, the buttons keep to one line, and a circle shows the colour before it is taken.
const http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
/* every dot here is a dot of the screen, also when the screen is set to 125%: a white page with one green dot, a chequered piece of single dots, and a piece that changes its colour when told to */
const PAGE = `<!doctype html><title>dots</title><body style="margin:0;background:#fff;overflow:hidden"><canvas id=c style="display:block;width:2000px;height:1200px"></canvas><script>
const k=devicePixelRatio;c.width=2000*k;c.height=1200*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#12ab34';x.fillRect(701,303,1,1);
for(let j=0;j<40;j++)for(let i=0;i<40;i++){x.fillStyle=(i+j)%2?'#d8262f':'#1f6fb5';x.fillRect(800+i,300+j,1,1)}
window.turn=(v)=>{x.fillStyle=v;x.fillRect(900,300,60,60)};turn('#7cb200')</script>`;
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(q.url === '/' ? PAGE : ''); });
server.listen(0, '127.0.0.1', async () => {
  const { app, bar, main, errors } = await launch(fresh()), url = `http://127.0.0.1:${server.address().port}/`;
  bar.setDefaultTimeout(5000);
  const shot = (n) => bar.screenshot({ path: `/tmp/co-${n}.png` }), code = () => bar.evaluate(() => (document.querySelector('#lens.on') ? document.querySelector('#lens b').textContent : '')), picked = () => main(({ B }) => B.S.picked);
  await main(({ B }, u) => { B.S.tools = ['colour']; B.visit(u); }, url); await until(() => main(({ B }) => B.live.get(B.page()?.id)?.wc.getTitle() === 'dots')); await wait(700);
  await bar.click('[data-t=colour]'); await bar.waitForSelector('[data-keepcols]');

  const lines = () => bar.evaluate(() => [...document.querySelectorAll('.strips')].map((s) => [...s.children].map((d) => [...d.children].map((b) => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), q = b.getBoundingClientRect(); return { n: b.textContent, w: q.width, dx: t.x + t.width / 2 - q.x - q.width / 2, dy: t.y + t.height / 2 - q.y - q.height / 2, fits: t.width < q.width - 8, flat: t.height < 24 }; }))));
  for (const n of [1, 3, 4, 5, 6]) {
    await main(({ B }, k) => { B.S.picked = ['#ffffff', '#7cb200', '#a9d302', '#111111', '#d8262f', '#f7c62f', '#1f6fb5'].slice(0, k); B.changed(); }, n); await wait(250);
    const rows = (await lines()).at(-1), all = rows.flat();
    ok(`${n} picked: every code is upright, whole and in the middle of its colour`, all.length === n && all.every((b) => b.flat && b.fits && Math.abs(b.dx) < 1 && Math.abs(b.dy) < 1), all);
    ok(`${n} picked: the colours of a row are equally wide`, rows.length === (n > 4 ? 2 : 1) && rows.every((r) => r.every((b) => Math.abs(b.w - r[0].w) < 1)), rows); await shot(`strips-${n}`);
  }
  const btns = await bar.$$eval('#panel .btns .b', (l) => l.map((b) => { const r = document.createRange(), q = b.getBoundingClientRect(); r.selectNodeContents(b); return [Math.round(q.width), q.y, r.getClientRects().length, q.width - r.getBoundingClientRect().width]; }));
  ok('both buttons are equally wide, side by side, with their words on one line', btns.length === 2 && btns[0][0] === btns[1][0] && btns[0][1] === btns[1][1] && btns.every((b) => b[2] === 1 && b[3] > 16), btns);

  /* the codes are those of the page, and of the page as it is now */
  const got = () => bar.evaluate(() => [...document.querySelector('.strips').querySelectorAll('button')].map((b) => b.textContent)), over = (h) => main(({ B }, x) => B.live.get(B.page().id).wc.executeJavaScript(`document.querySelector('#over')?.remove();document.body.insertAdjacentHTML('beforeend',${JSON.stringify(x)});0`), h);
  await over('<div id=over style="position:fixed;inset:0;background:#f7f3ec"><div style="height:90px;background:#0b3d91"></div><p>Some words to read here</p><div style="width:160px;height:60px;background:#ff6600"></div></div>'); await wait(300);
  await bar.click('#bk'); await bar.click('[data-t=colour]'); ok('opened again, it shows the page as it is now, with its very codes', await until(async () => { const l = await got(); return ['#f7f3ec', '#0b3d91', '#ff6600'].every((c) => l.includes(c)); }), await got()); await over(''); await bar.click('#bk'); await bar.click('[data-t=colour]'); await wait(300);

  /* the circle */
  await main(({ B }) => { B.S.picked = []; B.changed(); }); await bar.click('[data-pick="1"]'); await bar.waitForSelector('#cover.on');
  const c0 = await bar.evaluate(() => { const r = document.querySelector('#cover').getBoundingClientRect(); return [r.x, r.y, r.width, r.height, devicePixelRatio]; }), at = (x, y) => [c0[0] + (x + 0.5) / c0[4], c0[1] + (y + 0.5) / c0[4]], to = (x, y) => bar.mouse.move(...at(x, y));
  ok('no circle before the pointer is over the page', !(await code()));
  await to(701, 303); ok('the circle shows the one dot under the pointer', await until(async () => (await code()) === '#12ab34'), await code()); await wait(250); await shot('dot');
  ok('it is around the pointer, and the cross makes room for it', await bar.evaluate(([x, y]) => { const r = document.querySelector('#lens').getBoundingClientRect(); return Math.abs(r.x + r.width / 2 - x) < 1 && Math.abs(r.y + r.height / 2 - y) < 1 && getComputedStyle(document.querySelector('#cover')).cursor === 'none'; }, at(701, 303)));
  await to(702, 303); ok('one dot further is the next colour', await until(async () => (await code()) === '#ffffff'), await code());
  await to(810, 310); await until(async () => (await code()) === '#1f6fb5'); await wait(250); await shot('dots'); const side = [await code()]; await to(811, 310); side.push(await code());
  ok('dots stay sharp, each with its own colour', side.join() === '#1f6fb5,#d8262f', side);
  await to(920, 320); await until(async () => (await code()) === '#7cb200'); await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript("turn('#a9d302')"); }); ok('a page that moves is shown as it is now', await until(async () => (await code()) === '#a9d302'), await code());
  await bar.mouse.move(c0[0] + c0[2] - 0.5, c0[1] + c0[3] - 0.5); ok('it reaches the last dot of the page', await until(async () => (await code()) === '#ffffff'), await code()); await wait(250); await shot('corner');
  ok('its code stays on the screen', await bar.evaluate(() => { const r = document.querySelector('#lens b').getBoundingClientRect(); return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
  await to(701, 303); await until(async () => (await code()) === '#12ab34'); await bar.mouse.down(); await bar.mouse.up();
  ok('a click takes what the circle shows', await until(async () => (await picked()).join() === '#12ab34'), await picked());
  ok('and copies it', await app.evaluate(({ clipboard }) => clipboard.readText()) === '#12ab34');
  await bar.waitForSelector('[data-pick="1"]'); ok('the circle goes away', !(await code()) && !(await bar.$('#cover.on, #cover.eyed'))); await wait(300); await shot('after');
  await bar.click('[data-pick="1"]'); await to(650, 200); await until(code); await bar.click('[data-pick="0"]'); ok('Cancel takes nothing', !(await code()) && (await picked()).length === 1);
  await bar.click('[data-pick="1"]'); await bar.waitForSelector('#cover.on'); await main(({ B }) => { B.close(B.page().id); }); ok('the page closes while one picks: the tool says there is none', await until(async () => /Open a page/.test(await bar.textContent('#ttl')) && !(await bar.$('#cover.on, [data-pick="0"]'))), await bar.textContent('#ttl'));
  ok('no errors', !errors.length, errors);
  await app.close(); server.close(); done();
});
