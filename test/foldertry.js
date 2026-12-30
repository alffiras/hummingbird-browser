// What's new in 1.13, folders: it opens by itself with its film, and “Try it” is done with the real mouse; nothing of it stays, and one's own folders do.
process.env.HUMMINGBIRD_AS = '1.13.0-test.1';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { launch, fresh, ok, wait, until, done } = require('./kit');
const x = (...a) => execFileSync('xdotool', a.map(String));
(async () => {
  const dir = fresh(); fs.writeFileSync(path.join(dir, 'browser.json'), JSON.stringify({ version: '1.12.2', told: '1.12.2', shown: '1.12.2', hinted: true }));
  const { app, bar, main, errors } = await launch(dir), wid = await app.evaluate(() => global.hummingbird.over.getNativeWindowHandle().readUInt32LE(0)), top = () => x('windowraise', wid);
  let px = 1439, py = 859;
  const go = async (tx, ty) => { top(); const n = 16, sx = px, sy = py; for (let i = 1; i <= n; i++) { x('mousemove', Math.round(sx + (tx - sx) * i / n), Math.round(sy + (ty - sy) * i / n)); await wait(12); } px = tx; py = ty; await wait(200); };
  const says = () => bar.evaluate(() => document.querySelector('#coach .hint.on')?.innerText || ''), has = (t, ms = 6000) => until(async () => (await says()).includes(t), ms), pic = async (n) => { if (process.env.PICS) { fs.mkdirSync(process.env.PICS, { recursive: true }); await bar.screenshot({ path: `${process.env.PICS}/${n}.png`, omitBackground: true }); } };
  const aim = async () => { await until(() => bar.evaluate(() => document.querySelector('#coach .aim').classList.contains('on'))); await wait(300); await go(...await bar.evaluate(() => { const r = document.querySelector('#coach .aim').getBoundingClientRect(); return [r.x + r.width / 2 + screenX, r.y + r.height / 2 + screenY]; })); };
  const clear = () => bar.evaluate(() => { const h = document.querySelector('#coach .hint.on')?.getBoundingClientRect(), p = document.querySelector('#coach .aim.on')?.getBoundingClientRect(); return !h || !p || h.right < p.left || h.left > p.right || h.bottom < p.top || h.top > p.bottom; });
  const left = () => main(({ B, notes, practice }) => ({ folders: B.S.folders.map((f) => f.name).join(), cols: notes.data.cols.map((k) => k.t).join(), sites: [...B.S.pins, ...B.S.rooms.flatMap((r) => r.sites), ...B.S.folders.flatMap((f) => f.sites)].filter((s) => /practice/.test(s.url)).length, on: !!(B.S.practising || practice.server) }));
  await main(({ B, folders }) => (folders || B.folders)?.make({ name: 'Mine', in: B.room().id }));
  await bar.waitForSelector('#nw.on'); await wait(700);
  ok('it opens by itself, with the folders', await bar.evaluate(() => /1\.13/.test(document.querySelector('#nw h1').textContent) && [...document.querySelectorAll('#nw .line button')].map((e) => e.textContent).join() === 'Folders,All details'));
  await bar.click('#nw .line button:first-child'); await wait(500); await bar.click('#nw .go .try'); await bar.waitForSelector('#coach'); top();
  ok('first the button of the room', await has('button of your room')); await aim(); await pic('1'); x('click', 1);
  ok('then one site on the other', await has('drop it on')); await wait(300); await pic('2'); ok('  the hint lies on neither', await clear()); await aim(); x('mousedown', 1); await go(px + 20, py + 10); await wait(200); await aim(); await wait(200); await pic('3'); ok('  it is said what will happen', await bar.evaluate(() => /folder with both/.test(document.body.innerText))); x('mouseup', 1);
  ok('then the name', await has('Type a name')); await wait(300); await pic('4'); ok('  the hint does not lie on it', await clear()); x('type', '--delay', 40, 'Trip to Japan');
  ok('then a sticker', await has('Choose a sticker')); await wait(500); await pic('5'); await bar.click('.mk [data-em]:nth-child(2)'); await aim(); x('click', 1);
  ok('and it is done', await until(() => bar.evaluate(() => !!document.querySelector('#coach.done')), 6000), await says()); await wait(500); await pic('6');
  ok('  a real folder, with both in it', await main(({ B }) => B.S.folders.some((f) => f.name === 'Trip to Japan' && f.sites.length === 2)));
  await bar.evaluate(() => document.querySelector('#coach .back').click()); await bar.waitForSelector('#nw.on'); await wait(900);
  const l = await left(); ok('nothing of it stays, one’s own folder does', JSON.stringify(l) === '{"folders":"Mine","cols":"Mine","sites":0,"on":false}', l);
  // the browser is closed in the middle of it
  await until(() => bar.$('#nw .guide [data-try=folders]')); await bar.evaluate(() => document.querySelector('#nw .guide [data-try=folders]').click()); await bar.waitForSelector('#coach'); await has('button of your room');
  await main(({ B, folders }) => { const l_ = B.room().sites.filter((s) => /practice/.test(s.url)); return (folders || B.folders).make({ name: 'Half', in: B.room().id, what: l_.map((site) => ({ site, from: B.room().id })) }); });
  await app.evaluate(() => { global.hummingbird.B.store.flush?.(); global.hummingbird.notes.store.flush?.(); }); await wait(1000);
  const d2 = fresh(); fs.cpSync(dir, d2, { recursive: true, filter: (f) => f === dir || /(browser|notes)[^/]*\.json|\/notes/.test(f) }); ok('no errors', !errors.length, errors); await app.close();
  const b2 = await launch(d2), again = await b2.main(({ B, notes }) => [B.S.folders.map((f) => f.name).join(), notes.data.cols.map((k) => k.t).join(), JSON.stringify(B.S).includes('practice'), !!B.S.practising]);
  ok('the next start has none of it', again.join() === 'Mine,Mine,false,false', again); ok('no errors there', !b2.errors.length, b2.errors);
  // the private room keeps no folders
  ok('in the private room it says that it can’t be tried', await b2.main(async ({ B, practice }) => { const r = B.S.rooms.find((o) => o.secret); if (!r) return 'no private room'; B.enter(r.id, false); return (await practice.start('folders')) === false; }));
  await b2.app.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
