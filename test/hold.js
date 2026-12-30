// A page's name at the top, held still: round icons for that page in a curve around the pointer. Dragging and pressing a name twice go on as before.
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const { launch, fresh, ok, wait, until, sites, done, topOf, tabAt } = require('./kit');
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hold-')), 'v.webm');
execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=s=640x360:r=10:d=40', '-f', 'lavfi', '-i', 'sine=d=40', '-c:v', 'libvpx', '-deadline', 'realtime', '-b:v', '80k', '-c:a', 'libvorbis', file]);
const film = `data:video/webm;base64,${fs.readFileSync(file).toString('base64')}`, sh = (c) => { try { return execFileSync('sh', ['-c', c]).toString().trim(); } catch { return ''; } };
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, { app, bar, main, errors } = await launch(fresh());
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); };
  await open(u('uni')); await open(u('lms')); await open(u('article')); await wait(400);
  const top = topOf(app), ids = await main(({ B }) => B.room().pages.map((p) => p.id)), order = () => main(({ B }) => B.room().pages.map((p) => p.id).join()), now = () => main(({ B }) => B.page().id), at = (n) => tabAt(app, n), NOTE = 'Add to Notes';
  const ring = () => bar.evaluate(() => { const g = document.querySelector('#ring'), b = g.querySelector(':scope>b'); return g.classList.contains('on') ? { n: [...g.querySelectorAll('[data-act]')].map((e) => e.dataset.act).join(), at: [...g.querySelectorAll(':scope>span')].map((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]), hit: g.querySelector('.hit [data-act]')?.dataset.act || '', says: b.hidden ? '' : b.textContent } : null; }), off = () => until(async () => !(await ring()));
  const by = () => main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(); return { x: w.x - o.x, y: w.y - o.y }; }); // from the strip's window to the bar's
  const grab = async (n) => { const a = await at(n); await top.mouse.move(...a); await top.mouse.down(); await until(ring); await wait(300); return a; };
  const to = async (n, steps = 6) => { const r = await ring(), o = await by(), [x, y] = r.at[r.n.split(',').indexOf(n)]; await top.mouse.move(x - o.x, y - o.y, { steps }); await until(async () => (await ring())?.hit === n, 1500); return ring(); };
  const take = async (n, what) => { await grab(n); const r = await to(what); await top.mouse.up(); await off(); return r; };
  const clip = () => app.evaluate(({ clipboard }) => clipboard.readText()), dull = (i) => main(({ B }, x) => [!!B.find(x).p.mute, B.live.get(x).wc.isAudioMuted()].join(), ids[i]);
  const mark = (i) => top.evaluate((id) => { const t = document.querySelector(`.tab[data-id="${id}"]`); return [t.classList.contains('sound'), /, muted/.test(t.ariaLabel), t.querySelector('.note path').getAttribute('d').includes('l5 5')].join(); }, ids[i]);
  const shot = async (n) => { if (process.env.PICS) sh(`import -window root ${process.env.PICS}/hold-${n}.png`); };

  // the curve
  let a = await grab(0), r = await ring(), o = await by();
  ok('a held name brings its icons', r?.n === `Copy link,${NOTE}`, r); ok('below it, each as far from the pointer, left to right', r.at.every(([x, y]) => y - o.y > 40 && Math.abs(Math.hypot(x - o.x - a[0], y - o.y - a[1]) - 104) < 1.5) && r.at[0][0] < r.at[1][0], [r, a, o]);
  await top.mouse.up(); ok('let go where it was, nothing happens', await off() && await now() === ids[2] && await order() === ids.join()); ok('and the page has the keyboard', await until(() => main(({ B }) => B.live.get(B.page().id).wc.isFocused())));
  await app.evaluate(({ clipboard }) => clipboard.writeText('-')); r = await take(1, 'Copy link'); ok('an icon that is reached says its name', r.says === 'Copy link', r); ok('and let go there it copies the address of that page', await until(async () => await clip() === u('lms'))); ok('which stays where it is', await order() === ids.join() && await now() === ids[2] && await main(({ B }) => B.windows.size) === 1);
  await take(0, NOTE); ok('Add to Notes keeps that page', await until(() => main(({ notes }, x) => notes.data.cards.some((c) => c.url === x), u('uni')), 15000), await main(({ notes }) => notes.data.cards));
  await grab(0); await top.keyboard.press('Escape'); ok('Escape puts them away', await off()); await top.mouse.up(); await wait(200); ok('and opens nothing', await now() === ids[2]);
  await wait(500); await top.mouse.click(...await at(1)); await wait(400); ok('a short press opens the page as ever', !(await ring()) && await now() === ids[1]); await main(({ B }, id) => B.show(id), ids[2]);

  // sound
  await main(({ B }, id) => B.live.get(id).wc.executeJavaScript('window.x=new AudioContext();const o=x.createOscillator();o.connect(x.destination);o.start();x.resume();0', true), ids[2]);
  ok('a page plays', await until(() => main(({ B }, id) => !!B.live.get(id).sound, ids[2]), 8000)); r = await take(2, 'Mute'); ok('then Mute stands first', r.n === `Mute,Copy link,${NOTE}`, r); ok('it silences the page', await until(async () => await dull(2) === 'true,true'), await dull(2)); ok('and the strip shows it, also on screen', await until(async () => await mark(2) === 'true,true,true'), await mark(2));
  await main(({ B }, id) => { const run = B.live.get(id); run.go(run.wc.getURL().replace(/\/$/, '/next')); }, ids[2]); await wait(900); ok('it stays so on the next page', await dull(2) === 'true,true');
  await main(({ B }, id) => B.show(id), ids[0]); await main(({ B }, id) => { B.naps.shared = () => false; return B.naps.sleep(id, true); }, ids[2]); const slept = await until(() => main(({ B }, id) => !B.live.has(id), ids[2])); await main(({ B }, id) => B.show(id), ids[2]); await wait(500); ok('and after it slept', slept && await dull(2) === 'true,true', [slept, await dull(2)]);
  r = await take(2, 'Unmute'); ok('silent as it is, it can be heard again', await until(async () => await dull(2) === 'false,false') && /^false,false/.test(await mark(2)), [r, await dull(2), await mark(2)]);
  const quiet = await main(({ B }, x) => { const p = B.open(x, { quiet: true }); B.mute(p.id); B.mute(p.id); return B.live.get(p.id).wc.isAudioMuted(); }, u('video')); ok('a page that was never opened stays silent whatever is pressed', quiet); await main(({ B }) => B.close(B.room().pages.at(-1).id)); await wait(400);

  // the film in a small window
  const js = (code) => main(({ B }, [id, c]) => B.live.get(id).wc.executeJavaScript(c, true), [ids[1], code]), small = () => js('!!document.pictureInPictureElement'), win = () => { const id = sh('xdotool search --onlyvisible --name "Picture in picture" 2>/dev/null').split('\n')[0]; return id && Object.fromEntries(sh(`xdotool getwindowgeometry --shell ${id} 2>/dev/null`).split('\n').map((x) => x.split('=')).map(([k, v]) => [k, +v])); };
  const press = async (dx) => { const w = await until(async () => win()); sh(`xdotool mousemove ${w.X + 150} ${w.Y + 100}`); await wait(500); sh(`xdotool mousemove ${w.X + w.WIDTH - dx} ${w.Y + 17}`); await wait(300); sh('xdotool click 1'); await wait(500); sh('xdotool mousemove 1439 859'); };
  await main(({ B }, id) => B.show(id), ids[1]); await js(`new Promise((r) => { document.body.innerHTML = '<video id=v loop disablepictureinpicture style="width:640px">'; v.onplaying = () => r(1); v.src = '${film}'; v.play(); })`); await until(() => main(({ B }, id) => !!B.live.get(id).sound, ids[1]), 8000);
  await grab(1); r = await to('Small window'); ok('a page with a film has all four', r.n === `Mute,Copy link,Small window,${NOTE}`, r); await shot('four'); await top.mouse.up(); ok('the film goes into a small window', await until(small) && !!(await until(async () => win())), win());
  await main(({ B }, id) => B.show(id), ids[0]); await wait(600); ok('and plays on while another page is used', await small() && !(await js('v.paused'))); ok('nothing is said about it', !(await bar.evaluate(() => /can.t leave/.test(document.querySelector('#tip').textContent)))); await shot('small');
  ok('its page stays awake', await main(({ B }, id) => B.naps.sleep(id, true).then((x) => !x && B.naps.why), ids[1])); await js('v.pause()'); await wait(2500); ok('also while it is paused', await main(({ B }, id) => B.naps.sleep(id, true).then((x) => !x && B.naps.why), ids[1]) === 'Its film is in the small window', await main(({ B }) => B.naps.why)); await js('v.play()');
  await press(16); ok('its cross stops the film and changes nothing else', !(await small()) && await js('v.paused') && await now() === ids[0], [await small(), await now()]);
  await js('v.play()'); await take(1, 'Small window'); await until(small); await wait(400); await press(40); ok('its other button leads back to the page', !(await small()) && !(await js('v.paused')) && await until(async () => await now() === ids[1]), [await small(), await now()]);
  await take(1, 'Small window'); await until(small); await main(({ B }, id) => B.show(id), ids[0]); await wait(400); r = await take(1, 'Back to the page'); ok('so does holding its name', await until(async () => !(await small()) && await now() === ids[1]) && !(await js('v.paused')), r);
  await take(1, 'Small window'); await until(small); await main(({ B }, id) => B.show(id), ids[0]); await main(({ B }, id) => B.close(id), ids[1]); ok('closing the page closes it', await until(async () => !win())); await main(({ B }) => B.reopen()); await wait(800);

  // dragging and pressing twice
  ids[1] = (await order()).split(',').map(Number).find((x) => !ids.includes(x)) || ids[1]; let was = (await order()).split(',');
  a = await grab(0); await top.mouse.move(a[0] + 40, a[1], { steps: 3 }); await top.mouse.move((await at(2))[0] + 30, a[1], { steps: 12 }); ok('moved along the strip instead, they go', await off()); await top.mouse.up(); ok('and the page changes places', await until(async () => await order() === [was[1], was[2], was[0]].join()), [was, await order()]); was = await order();
  a = await grab(0); await top.mouse.move(a[0], a[1] + 260, { steps: 14 }); await wait(250); ok('pulled on past them the page is carried off', await off() && await bar.evaluate(() => document.querySelector('#carry').classList.contains('on') || getComputedStyle(document.querySelector('#carry')).display !== 'none')); await top.mouse.move(...a, { steps: 6 }); await top.mouse.up(); await wait(400); ok('and brought back it is where it was', await main(({ B }) => B.windows.size) === 1 && await order() === was, await order());
  a = await at(1); await top.mouse.move(...a); await top.mouse.down(); await top.mouse.move((await at(2))[0] + 30, a[1], { steps: 10 }); await wait(600); ok('a page on its way brings none', !(await ring())); await top.mouse.up(); await wait(300);
  await top.mouse.dblclick(...await at(1)); ok('a double click still edits the address', await until(() => top.$('.tab input')) && !(await ring())); await top.keyboard.press('Escape'); await wait(300);

  // when the page goes, a page that is stuck, and near the edge
  await grab(0); await main(({ B }) => B.close(B.room().pages[0].id)); ok('they go with their page', await off()); await top.mouse.up(); await wait(400);
  await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript('for (const t = Date.now(); Date.now() - t < 2500;);0').catch(() => {}); }); await wait(100); await top.mouse.move(...await at(0)); const t0 = Date.now(); await top.mouse.down(); ok('a page that hangs does not hold them up', await until(ring, 2000) && Date.now() - t0 < 1500, Date.now() - t0); await top.mouse.up(); await off(); await wait(2500);
  await main(({ B }) => { const b = B.window.win.getBounds(); B.window.win.setBounds({ ...b, x: -40, y: 0 }); }); await wait(500); await grab(0); r = await ring(); ok('near the edge they stay on the screen', r && r.at.every(([x, y]) => x >= 31 && y >= 31), r); await top.mouse.up();
  ok('no errors', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
