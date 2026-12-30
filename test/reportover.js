// Report a bug or idea, where something lies over the bar: a clip being drawn on, Notes, the settings, What's new. And that it fits on every side.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const out = process.env.PICS;
let got = [], status = 201, hold = 0;
const server = http.createServer((q, r) => {
  if (q.method === 'POST') { let b = ''; q.on('data', (d) => { b += d; }); return q.on('end', async () => { got.push(JSON.parse(b)); await wait(hold); r.statusCode = status; r.setHeader('content-type', 'application/json'); r.end('{}'); }); }
  r.setHeader('content-type', 'text/html'); r.end('<title>Secret plans</title><body style="background:#2a6f4e;color:#fff;margin:0"><h1>Secret plans</h1><input id=i>');
});
server.listen(0, '127.0.0.1', async () => {
  const at = `http://127.0.0.1:${server.address().port}`; process.env.HUMMINGBIRD_REPORTS = `${at}/api/report`;
  const data = fresh(); fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, oneSeek: 2 }));
  const L = await launch(data), { bar: b, main } = L;
  b.setDefaultTimeout(6000);
  const pic = async (n) => { if (out) await b.screenshot({ path: path.join(out, `${n}.png`) }); };
  const row = '#ctx [aria-label="Report a bug or idea"]', sub = () => b.innerText('#ttl small');
  const report = async (where, o = {}) => { await b.click(where, { button: 'right', ...o }); await b.waitForSelector('#ctx.on'); await b.click(row); await b.waitForSelector('#post .rep'); await wait(450); };
  const away = async () => { await b.keyboard.press('Escape'); await until(async () => !(await b.$('#post'))); await wait(150); };
  /** The colours in a square of the picture that would go along, as how much they differ. */
  const rough = (sel) => b.evaluate(async (s) => { const i = document.querySelector('.rep figure img'); await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return s ? c.toDataURL().length : [c.width, c.height]; }, sel);

  /* ---------- a clip that is being drawn on ---------- */
  await main((f, u) => f.does.go(u), `${at}/plans`); await until(() => main(({ B }) => B.page() && !B.live.get(B.page().id)?.loading)); await wait(500);
  const r = await main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(), q = B.window.rects()[0]; return [w.x - o.x + q.x, w.y - o.y + q.y]; });
  await b.click('#track [data-t=clip]'); await b.waitForSelector('#cover.on'); await b.mouse.move(r[0] + 4, r[1] + 4); await b.mouse.down(); await b.mouse.move(r[0] + 504, r[1] + 304, { steps: 4 }); await b.mouse.up(); await b.waitForSelector('#snap'); const clip = await main(({ B }) => B.S.clips.at(-1).id); await wait(300);
  await b.click('#snap'); await b.waitForSelector('#draw canvas'); await wait(500); await pic('clip-tools');
  const board = await b.locator('#draw .board').boundingBox(), pull = async (x, y, X, Y) => { await b.mouse.move(board.x + x, board.y + y); await b.mouse.down(); await b.mouse.move(board.x + X, board.y + Y, { steps: 4 }); await b.mouse.up(); };
  await b.keyboard.press('b'); await pull(60, 120, 200, 200);
  await b.click('#draw [data-do=tell]'); await b.waitForSelector('#draw .under'); await wait(200); await pic('clip-report');
  ok('Report makes room for a line under the clip', !(await b.isVisible('#draw .kit')) && await b.evaluate(() => document.activeElement.matches('#draw .under textarea')));
  ok('which is right under it, and on the screen', await b.evaluate(() => { const c = document.querySelector('#draw .board').getBoundingClientRect(), u = document.querySelector('#draw .under').getBoundingClientRect(); return u.top - c.bottom > 8 && u.top - c.bottom < 24 && u.bottom <= innerHeight; }));
  await b.keyboard.type('Make the box bluer'); ok('letters are written, not tools', await b.inputValue('.under textarea') === 'Make the box bluer');
  await b.keyboard.press('Escape'); ok('Esc brings the tools back, nothing lost', await b.isVisible('#draw .kit') && !(await b.$('.under')));
  await b.click('#draw [data-do=tell]'); await b.waitForSelector('.under'); ok('the words too', await b.inputValue('.under textarea') === 'Make the box bluer');
  await pull(260, 120, 380, 200); // one more box, with the line open
  const looks = await b.evaluate(() => document.querySelector('#draw canvas').toDataURL()), n2 = got.length;
  status = 400; await b.click('.under [data-do=send]'); ok('what goes wrong is said there', await until(async () => /could not be taken/.test(await b.innerText('.under')))); await pic('clip-wrong');
  status = 201; await b.focus('.under textarea'); await b.keyboard.press('Enter');
  ok('Enter sends it and the clip is put away', await until(async () => !(await b.$('#draw'))) && got.length === n2 + 2);
  const same = await b.evaluate(async ([u, v]) => { const d = await Promise.all([u, v].map(async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: 500, height: 300 }), g = c.getContext('2d'); g.drawImage(i, 0, 0, 500, 300); return g.getImageData(0, 0, 500, 300).data; })); return d[0].reduce((m, x, k) => Math.max(m, Math.abs(x - d[1][k])), 0); }, [looks, got.at(-1).picture]);
  ok('the picture is the clip just as it looked, with the drawing', same < 60, same);
  ok('and nothing else of the page', got.at(-1).part === 'A clip' && got.at(-1).text === 'Make the box bluer' && !/plans|127\.0/.test(JSON.stringify({ ...got.at(-1), picture: '' })), { ...got.at(-1), picture: '' });
  ok('the drawing is kept with the clip', JSON.parse(fs.readFileSync(path.join(data, 'clips', `${clip}.json`), 'utf8')).marks.length === 2);
  await pic('clip-sent'); await wait(300);

  /* ---------- the windows over the bar ---------- */
  await b.click('#track [data-t=note]'); await b.waitForSelector('#notes'); await wait(700);
  await pic('notes-open');
  await b.click('#notes #col .find .ic', { button: 'right' }); await b.waitForSelector('#ctx.on'); await b.click(row); await b.waitForSelector('#post .rep'); await wait(400); await pic('notes');
  ok('Notes', await sub() === 'Notes' && !!(await b.$('.rep figure')), await sub()); await away();
  await b.click('#puck', { button: 'right' }); await b.click('#ctx >> text=Settings'); await b.waitForSelector('#st.on'); await wait(1100); await b.click('#st [data-tab=keys]'); await b.waitForSelector('.leaf.in'); await wait(600);
  await b.click('#st [data-hear=find]', { button: 'right' }); await b.waitForSelector('#ctx.on'); await wait(200); await pic('settings-menu');
  await b.keyboard.press('Escape'); await wait(100); ok('Escape closes only the menu over the settings', !(await b.$('#ctx.on')) && !!(await b.$('#st.on')));
  await b.click('#st [data-hear=find]', { button: 'right' }); await b.waitForSelector('#ctx.on'); await b.click(row); await b.waitForSelector('#post .rep', { timeout: 9000 }); await wait(400); await pic('settings');
  ok('the settings, with the page that was open', await sub() === 'Settings, Keys' && !(await b.$('#st')), await sub()); await away();
  await main((f) => { f.B.S.told = '1.10.0'; }); await b.click('#puck', { button: 'right' }); await b.click('#ctx >> text=Settings'); await b.waitForSelector('#st.on'); await wait(1100); await b.click('#st [data-tab=pc]'); await b.waitForSelector('.leaf.in'); await b.click('#st [data-news]'); await b.waitForSelector('#nw.on', { timeout: 9000 }); await wait(1200);
  await b.click('#nw .big', { button: 'right', position: { x: 300, y: 60 } }); await b.waitForSelector('#ctx.on'); await b.click(row); await b.waitForSelector('#post .rep', { timeout: 9000 }); await wait(400); await pic('news');
  ok('and what is new', await sub() === 'What’s new', await sub()); await away();

  /* ---------- on every side ---------- */
  const bad = [];
  for (const [e, p] of [['left', 0], ['left', 1], ['right', 0.5], ['top', 0], ['top', 1], ['bottom', 0.5]]) for (const size of [48, 84]) {
    await main((f, d) => { f.B.S.dock = { e: d[0], p: d[1] }; f.B.S.size = d[2]; f.B.changed(); }, [e, p, size]); await wait(500); await report('#puck'); if (size === 84) await pic(`at-${e}-${p}`);
    const r = await b.evaluate(() => { const k = document.querySelector('[data-do=send]').getBoundingClientRect(), o = document.querySelector('#bar').getBoundingClientRect(), P = document.querySelector('#panel'); const T = document.querySelector('.rep textarea').getBoundingClientRect(); return [T.bottom <= k.top + 1, o.left >= 0 && o.top >= 0 && o.right <= innerWidth && o.bottom <= innerHeight, k.top >= o.top && k.bottom <= o.bottom, P.scrollWidth <= P.clientWidth + 1]; });
    if (r.includes(false)) bad.push([e, p, size, r]); await away();
  }
  ok('it fits on every side and size, with the place to write and Send always seen', !bad.length, bad);
  ok('no errors', !L.errors.length, L.errors);
  await L.app.close(); server.close(); done();
}).on('error', (e) => { console.log(e); process.exit(1); });
