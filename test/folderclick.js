/* Folders under a real pointer, while the page has the keyboard: every click opens one, also a quick one that slips a little, and so does letting go of the circle on one.
   The keyboard went back to the page after the click, which closed the folder that was still on its way. Then the + in an empty folder. */
const { launch, fresh, wait, ok, until, sites, done } = require('./kit'), { execSync } = require('child_process');
const x = (...a) => execSync(`xdotool ${a.join(' ')}`);
(async () => {
  const port = await sites.start(), url = (h) => `http://${h}.localhost:${port}/`, { app, bar, main, errors } = await launch(fresh());
  const ids = await main(async ({ B, folders }, l) => { B.S.hinted = true; const a = await folders.make({ name: 'gaming', in: 'pins' }), b = await folders.make({ name: 'Work', in: 'pins' }); await folders.put(b, l.map((u) => ({ site: { url: u, name: u.slice(7, 11) } })), true); B.open(l[0]); return [a, b]; }, [url('news'), url('mail')]);
  await until(() => main(({ B }) => !B.live.get(B.page().id).loading)); await wait(900);
  const shot = process.env.SHOTS ? (n) => bar.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : () => {};
  const at = (q) => bar.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && [Math.round(screenX + r.x + r.width / 2), Math.round(screenY + r.y + r.height / 2)]; }, q), open = () => bar.evaluate(() => document.querySelector('#pop.folder.on .fh b')?.textContent || ''), mini = () => bar.evaluate(() => document.querySelector('#bar').classList.contains('mini'));
  const page = await at('#bar').then(([a, b]) => [a + 700, b]), onPage = async () => { x('mousemove', ...page); await wait(80); x('click', 1); await wait(500); };
  const ring = async (n) => {
    x('mousemove', ...await at('#puck')); await wait(150); x('mousedown', 1); await wait(500);
    const s = await bar.evaluate((n) => { const e = [...document.querySelectorAll('#ring>span')].find((o) => o.textContent.includes(n)); return e && [Math.round(screenX + parseFloat(e.style.left)), Math.round(screenY + parseFloat(e.style.top))]; }, n);
    if (s) { x('mousemove', ...s); await wait(200); } x('mouseup', 1); await wait(700); return s ? open() : 'not there';
  };
  await onPage(); ok('the circle held and let go on a folder opens it', await ring('gaming') === 'gaming', await open());
  await onPage(); ok('on another one too', await ring('Work') === 'Work', await open());
  await onPage(); if (!await mini()) { x('mousemove', ...await at('#puck')); await wait(100); x('click', 1); await wait(600); }
  ok('and from the closed circle', await mini() && await ring('gaming') === 'gaming', await open());

  const wide = async () => { if (await mini()) { x('mousemove', ...await at('#puck')); await wait(80); x('click', 1); await wait(500); } };
  const wrong = []; let n = 0;
  for (const [k, slip, away] of [[1, 0, 1], [0, 0, 0], [0, 0, 0], [1, 15, 1], [0, 13, 0], [1, 0, 0], [0, 18, 1], [1, 6, 0], [1, 14, 0], [0, 0, 1]]) {
    if (away) await onPage(); await wide();
    const name = ['gaming', 'Work'][k], want = await open() === name ? '' : name, p = await at(`#track [data-folder="${ids[k]}"]`); n++;
    x('mousemove', ...p); await wait(120); x('mousedown', 1); await wait(40); if (slip) { x('mousemove', p[0] + slip, p[1]); await wait(20); } x('mouseup', 1); await wait(500);
    if (await open() !== want) wrong.push([n, name, slip, want, await open()]);
  }
  ok('every click on a folder in the bar opens it, or closes it again', !wrong.length, wrong);

  const not = []; for (let i = 0; i < 6; i++) { await onPage(); await wide(); x('mousemove', ...await at(`#track [data-folder="${ids[i % 2]}"]`)); await wait(150); x('click', 3); await bar.waitForSelector('#ctx .rw button'); await wait(200); x('mousemove', ...await at('#ctx .rw button')); await wait(80); x('click', 1); await wait(700); if (!await bar.evaluate(() => document.activeElement?.id === 'fname')) not.push(i); x('key', 'Escape'); await wait(250); }
  ok('Edit in its menu opens the window for the name every time', !not.length, not);

  /* ---------- the + in an empty one ---------- */
  await onPage(); await wide(); x('mousemove', ...await at(`#track [data-folder="${ids[0]}"]`)); await wait(120); x('click', 1); await wait(600); await shot('empty');
  ok('an empty folder has an Add', await bar.evaluate(() => document.querySelector('#pop.folder [data-add]')?.innerText.trim()) === 'Add');
  const add = async () => { x('mousemove', ...await at('#pop [data-add]')); await wait(100); x('click', 1); await wait(400); };
  await add(); await shot('form'); ok('it asks for a site, and stays the window of the folder', await bar.evaluate(() => document.querySelector('#pop.folder .fh b')?.textContent === 'gaming' && !!document.querySelector('[data-savehere]') && document.querySelector('#addsite').innerText.includes('Save to folder')));
  x('mousemove', ...await at('[data-cancel]')); await wait(100); x('click', 1); await wait(400); ok('the arrow goes back to the folder', await bar.evaluate(() => !document.querySelector('#addsite') && !!document.querySelector('#pop.folder #fnote')));
  const inside = () => main(({ folders }, id) => folders.get(id).sites.map((o) => o.name || o.url), ids[0]);
  await add(); x('mousemove', ...await at('[data-savehere]')); await wait(100); x('click', 1); await wait(600); ok('the page one is on goes in, and the folder is there with it', (await inside()).length === 1 && await bar.evaluate(() => document.querySelectorAll('#pop.folder [data-list] [data-url]').length) === 1, await inside());
  await add(); ok('a page that is in it already is not offered again', !await bar.$('[data-savehere]')); await bar.waitForFunction(() => document.activeElement?.id === 'sname');
  x('type', 'Chess'); x('key', 'Tab'); x('type', '"not an address"'); x('key', 'Return'); await wait(500); ok('a wrong address is said', await bar.evaluate(() => !!document.querySelector('#pop.folder #addsite .err') && document.querySelector('#sname').value === 'Chess'));
  await bar.fill('#surl', 'chess.example'); x('key', 'Return'); await wait(700); ok('a typed site goes in too', (await inside()).at(-1) === 'Chess' && await open() === 'gaming', await inside()); await shot('added');
  ok('and nowhere else', await main(({ B }) => !B.S.rooms.some((r) => r.sites.some((o) => o.name === 'Chess'))));
  x('key', 'Escape'); await wait(300); ok('Escape closes it', await open() === '');
  ok('nothing went wrong on the way', errors.filter((e) => !/ERR_|net::/.test(e)).length === 0, errors);
  await app.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
