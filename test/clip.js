// Clips: ready to paste at once, gone when pasted or when their time is up, the little picture at the circle, and drawing on them.
const fs = require('fs'), path = require('path');
process.env.HUMMINGBIRD_CLIP = path.join(__dirname, 'fakeclip.sh');
const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
const PAGE = `<style>body{margin:0;font:18px/1.5 sans-serif;background:#fff}.o{position:absolute}</style>
<h1 class=o id=h style="left:40px;top:20px;margin:0">Order number</h1>
<p class=o id=p style="left:40px;top:90px;width:420px;margin:0">Dear <b id=b>Sara Ahmed</b>, your parcel is at the shop. Write to sara@mail.example or call +973 3333 4444 before Friday so that we can keep it for you.</p>
<img class=o id=i style="left:500px;top:30px;width:160px;height:120px" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='120'%3E%3Crect width='160' height='120' fill='%23c33'/%3E%3Ccircle cx='80' cy='60' r='40' fill='%2338c'/%3E%3C/svg%3E">
<div class=o id=u style="left:500px;top:170px;pointer-events:none"></div><input class=o id=f style="left:40px;top:230px;width:200px" value="secret plan">
<div class=o style="left:300px;top:225px;width:150px;height:40px"><span style="position:absolute;left:0">hidden words</span><div style="position:absolute;inset:0;background:#dde"></div></div>
<canvas class=o id=c width=200 height=40 style="left:500px;top:200px"></canvas><div style="height:3000px"></div>`;
(async () => {
  const port = await sites.start(), data = fresh(), url = `http://uni.localhost:${port}/`;
  let { app, bar, errors, main } = await launch(data);
  await main(({ B }, u) => { B.open(u); }, url);
  bar.setDefaultTimeout(6000);
  const page = await until(() => app.windows().find((w) => w.url() === url)); await page.waitForLoadState(); await until(() => main(({ B }) => !B.live.get(B.page().id).loading));
  await page.evaluate((h) => { document.body.innerHTML = h; const g = document.querySelector('#c').getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 40); }, PAGE); await wait(300);
  const rect = () => bar.evaluate(() => 0).then(() => main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(), r = B.window.rects()[0]; return { x: w.x - o.x + r.x, y: w.y - o.y + r.y, w: r.width, h: r.height }; }));
  const clips = () => main(({ B }) => B.S.clips.map(({ thumb, ...c }) => c)), file = (n) => path.join(data, 'clips', n), shows = (s) => bar.evaluate((q) => !!document.querySelector(q), s);
  const clip = async (x, y, w, h) => { const r = await rect(); if (!(await shows('#cover.on'))) await bar.click('#track [data-t=clip]'); await bar.waitForSelector('#cover.on'); await bar.mouse.move(r.x + x, r.y + y); await bar.mouse.down(); await bar.mouse.move(r.x + x + w, r.y + y + h, { steps: 4 }); await bar.mouse.up(); await bar.waitForSelector('#snap'); return (await clips()).at(-1); };

  // taking one
  await bar.click('#track [data-t=clip]'); await wait(300); await bar.screenshot({ path: '/tmp/clip-empty.png' });
  let c = await clip(20, 10, 680, 270);
  ok('the tool puts itself away', !(await shows('#cover.on')) && !(await shows('#bar.drill')));
  ok('it is on the clipboard at once', await main(({ clips: C }, id) => C.paste.now?.id === id, c.id));
  ok('it knows its place in the page', c.url === url && c.box.x === 20 && c.box.y === 10 && c.box.w === 680 && c.box.h === 270 && c.box.W > 700, c);
  ok('and the words in it, without covered ones', /Order number Dear Sara Ahmed , your parcel/.test(c.words) && /secret plan/.test(c.words) && !/hidden/.test(c.words), c.words);
  const dibs = fs.readdirSync(file('')).filter((f) => /^out-.*dib$/.test(f)), head = fs.readFileSync(file(dibs[0])); ok('the picture for other programs is whole', dibs.length === 1 && head.readInt32LE(4) === 680 && head.readInt32LE(8) === 270 && head.length === 40 + 2040 * 270, dibs);
  await wait(700); await bar.screenshot({ path: '/tmp/clip-snap.png', omitBackground: true });
  const near = await bar.evaluate(() => { const s = document.querySelector('#snap').getBoundingClientRect(), p = document.querySelector('#puck').getBoundingClientRect(); return [s.left - p.right, Math.abs(s.top + s.height / 2 - p.top - p.height / 2)]; }); ok('its little picture is at the circle', near[0] > 5 && near[0] < 60 && near[1] < 30, near);

  // it finds room whichever way the bar lies
  const free = () => bar.evaluate(() => { const s = document.querySelector('#snap').getBoundingClientRect(), b = document.querySelector('#bar').getBoundingClientRect(); return s.left >= 0 && s.top >= 0 && s.right <= innerWidth && s.bottom <= innerHeight && (s.left >= b.right || s.right <= b.left || s.top >= b.bottom || s.bottom <= b.top); });
  for (const [e, p, mode] of [['right', 0.5, 'rail'], ['top', 0.5, 'rail'], ['bottom', 0.9, 'rail'], ['left', 0.25, 'menu']]) { await main(({ does }, [a, b, m]) => { does.dock(a, b); does.set('mode', m); }, [e, p, mode]); await wait(500); const r = await rect(); if (mode === 'menu') await bar.click('.two [data-run=clip]'); await clip(100, 100, 200, 120); await wait(650); ok(`beside the bar at ${e}, ${mode}`, await free()); await bar.screenshot({ path: `/tmp/snap-${e}-${mode}.png`, omitBackground: true }); }
  await main(({ does, B, clips: C }, id) => { does.set('mode', 'rail'); for (const x of [...B.S.clips]) if (x.id !== id) C.drop(x.id); }, c.id); await main(({ clips: C }, id) => C.copy(id), c.id); await wait(300);

  // pasting
  fs.writeFileSync(file('paste'), ''); ok('pasted, it is gone', await until(async () => (await clips()).length === 0)); 
  ok('with its files', await until(() => !fs.readdirSync(file('')).some((f) => f.startsWith(c.id)))); ok('the little picture leaves', await until(async () => !(await shows('#snap')), 3000));

  c = await clip(20, 10, 300, 200); fs.writeFileSync(file('paste'), ''); ok('while its picture still shows, that says so', await until(async () => /Pasted/.test(await bar.textContent('#snap em'))));

  // drawing
  c = await clip(20, 10, 680, 270); await wait(600); await bar.click('#snap'); await bar.waitForSelector('#draw canvas'); await wait(500);
  ok('a click opens it', await shows('#draw')); await bar.screenshot({ path: '/tmp/draw-open.png', omitBackground: true });
  const S = await bar.evaluate(() => { const r = document.querySelector('#draw .board').getBoundingClientRect(); return { x: r.x, y: r.y, z: r.width / 680 }; }), at = (x, y) => [S.x + (x - 20) * S.z, S.y + (y - 10) * S.z]; // places as on the page
  const click = (x, y) => bar.mouse.click(...at(x, y)), drag = async (a, b, n = 6) => { await bar.mouse.move(...at(...a)); await bar.mouse.down(); await bar.mouse.move(...at(...b), { steps: n }); await bar.mouse.up(); };
  const ed = (f) => bar.evaluate(`(() => { const d = window.testDraw; return (${f})(d); })()`);
  await bar.evaluate(() => { const o = Draw.prototype.paint; Draw.prototype.paint = function (...a) { window.testDraw = this; return o.apply(this, a); }; }); await bar.keyboard.press('u'); await bar.mouse.move(5, 5);
  const marks = () => ed('(d) => d.marks'), lit = async (x, y) => { await bar.mouse.move(...at(x, y)); await wait(30); return bar.evaluate(([X, Y, z]) => [...document.querySelectorAll('#draw .hit i')].map((i) => { const r = i.getBoundingClientRect(); return [(r.x + 3 - X) / z + 20, (r.y + 3 - Y) / z + 10, (r.width - 6) / z, (r.height - 6) / z].map(Math.round); }), [S.x, S.y, S.z]); };
  const spotOf = (s) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }, s), like = (a, b, m = 4) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= m);
  let l = await lit(60, 40); ok('a heading lights up', l.length === 1 && like(l[0], await spotOf('#h'), 8), l);
  l = await lit(100, 104); ok('a name in bold is found by itself', l.length === 1 && like(l[0], await spotOf('#b'), 6), [l, await spotOf('#b')]);
  l = await lit(300, 104); ok('elsewhere in it the whole text, line by line', l.length >= 3 && l.every((r) => r[0] >= 37 && r[0] + r[2] <= 465), l); await bar.screenshot({ path: '/tmp/draw-hover.png', omitBackground: true });
  const word = (w) => page.evaluate((t) => { const n = [...document.querySelector('#p').childNodes].find((x) => x.data?.includes(t)), r = document.createRange(); r.setStart(n, n.data.indexOf(t)); r.setEnd(n, n.data.indexOf(t) + t.length); const b = r.getClientRects()[0]; return [b.x, b.y, b.width, b.height].map(Math.round); }, w);
  const m = await word('sara@mail.example'); l = await lit(m[0] + 30, m[1] + 8); ok('an address goes alone', l.length === 1 && like(l[0], m, 5), [l, m]);
  const n = await word('3333'); l = await lit(n[0] + 10, n[1] + 8); ok('a phone number goes whole', l.reduce((a, r) => a + r[2], 0) > n[2] * 2.2 && l.reduce((a, r) => a + r[2], 0) < 200, [l, n]);
  l = await lit(580, 90); ok('a picture lights up', l.length === 1 && like(l[0], [500, 30, 160, 120]), l);
  l = await lit(100, 240); ok('and a field', l.length === 1 && like(l[0], await spotOf('#f'), 5), l);
  const px = (x, y, w, h) => bar.evaluate(([X, Y, W, H]) => { const v = document.querySelector('#draw canvas'), d = v.getContext('2d').getImageData(X, Y, W, H).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { lo = Math.min(lo, d[i + 1]); hi = Math.max(hi, d[i + 1]); } return hi - lo; }, [x - 20, y - 10, w, h].map(Math.round));
  const sharp = await px(m[0] + 4, m[1] + 4, m[2] - 8, m[3] - 8); await click(m[0] + 30, m[1] + 8); ok('one click blurs it', (await marks()).length === 1 && sharp > 150 && await px(m[0] + 4, m[1] + 4, m[2] - 8, m[3] - 8) < 110, [sharp, await px(m[0] + 4, m[1] + 4, m[2] - 8, m[3] - 8)]);
  await click(m[0] + 30, m[1] + 8); ok('a second click brings it back', (await marks()).length === 0 && await px(m[0] + 4, m[1] + 4, m[2] - 8, m[3] - 8) === sharp); await click(m[0] + 30, m[1] + 8);
  await click(580, 90); ok('a picture is blurred whole', (await marks()).length === 2 && await px(505, 35, 4, 4) < 60);
  await drag([46, 45], [90, 47]); l = (await marks())[2]; ok('a stroke over words takes the whole words', l?.r[0][0] + 20 <= 41 && l.r[0][2] > 60, l);
  await bar.keyboard.press('Control+z'); ok('undo', (await marks()).length === 2); await bar.keyboard.press('Control+y'); ok('redo', (await marks()).length === 3); await bar.keyboard.press('Control+z');
  await bar.keyboard.press('a'); await drag([300, 260], [420, 180]); await bar.keyboard.press('b'); await bar.click('[data-hue="#0a84ff"]'); await drag([490, 20], [670, 160]); await bar.keyboard.press('d'); await drag([60, 270], [200, 272], 12);
  let k = await marks(); ok('arrow, box and pen', k.slice(2).map((x) => x.t).join() === 'arrow,box,pen' && k[3].c === '#0a84ff' && k[2].c === '#ff3b30', k.slice(2));
  await bar.keyboard.press('t'); await click(300, 200); await bar.waitForSelector('#draw textarea'); await wait(60); await bar.keyboard.type('Look here'); await bar.screenshot({ path: '/tmp/draw-type.png', omitBackground: true }); await bar.keyboard.press('Escape'); k = await marks(); ok('text', k.at(-1).t === 'text' && k.at(-1).v === 'Look here' && await shows('#draw'), k.at(-1));
  await drag([320, 202], [350, 222]); let k2 = await marks(); ok('it can be moved', k2.length === k.length && Math.abs(k2.at(-1).x - k.at(-1).x - 30) < 2 && Math.abs(k2.at(-1).y - k.at(-1).y - 20) < 2, k2.at(-1));
  await click(360, 224); await bar.waitForSelector('#draw textarea'); await wait(60); await bar.keyboard.press('End'); await bar.keyboard.type('!'); await bar.keyboard.press('Escape'); ok('and changed', (await marks()).at(-1).v === 'Look here!' && (await marks()).length === k.length);
  await click(100, 200); await bar.waitForSelector('#draw textarea'); await wait(60); await bar.keyboard.type('مرحبا بك'); await bar.keyboard.press('Escape'); ok('Arabic too', (await marks()).at(-1).v === 'مرحبا بك');
  await bar.mouse.move(5, 5); await wait(80); await bar.screenshot({ path: '/tmp/draw-marks.png', omitBackground: true });
  await bar.click('[data-do=copy]'); ok('Copy closes it', await until(async () => !(await shows('#draw')))); await bar.waitForSelector('#snap'); await wait(400); await bar.screenshot({ path: '/tmp/draw-done.png', omitBackground: true });
  c = (await clips())[0]; ok('the drawn picture is the one to paste', fs.existsSync(file(`${c.id}-done.png`)) && await main(({ clips: C }, id) => C.paste.now?.id === id && C.now(id).endsWith('-done.png'), c.id)); fs.copyFileSync(file(`${c.id}-done.png`), '/tmp/draw-result.png');
  ok('blurred words are out of its text', !/sara@mail/.test(c.words) && /parcel/.test(c.words), c.words);
  const outs = fs.readdirSync(file('')).filter((f) => /^out-.*png$/.test(f)); ok('and nothing without the blur is on the clipboard', await until(() => { const o = fs.readdirSync(file('')).filter((f) => /^out-.*png$/.test(f)); return o.length === 1 && fs.readFileSync(file(o[0])).equals(fs.readFileSync(file(`${c.id}-done.png`))); }), outs);

  // again, later
  ok('the little picture goes by itself', await until(async () => !(await shows('#snap')), 9000)); await bar.click('#track [data-t=clip]'); await bar.waitForSelector('.tile'); await wait(300); ok('the panel says how long it stays', /24 hours left/.test(await bar.textContent('.tile small')), await bar.textContent('.tile'));
  await bar.click('#stay'); await wait(250); await bar.screenshot({ path: '/tmp/clip-stay.png', omitBackground: true }); ok('the settings open in place of the clips', !(await shows('.tile')) && !(await shows('#cover.on')) && (await bar.$$('.hours [data-stay]')).length === 3 && /Clip settings/.test(await bar.textContent('#ttl')));
  await bar.click('#bk'); await wait(150); ok('back goes to the clips', await shows('.tile') && !(await shows('.hours')) && await shows('#cover.on')); await bar.click('#stay'); await bar.click('[data-stay="5"]'); await wait(200); ok('hours can be chosen', await main(({ B }) => B.S.clipStay) === 5 && /5 hours left/.test(await bar.textContent('.tile small')) && !(await shows('.hours')));
  // copying one again
  await main(({ clips: C }) => { C.paste.leave(C.paste.now?.id); }); await until(() => main(({ clips: C }) => !C.paste.now)); await bar.screenshot({ path: '/tmp/clip-panel.png', omitBackground: true }); await bar.click('[data-copyclip]'); ok('Copy puts it on the clipboard again', await until(() => main(({ clips: C }, id) => C.paste.now?.id === id, c.id))); ok('and says so for a moment', /Copied/.test(await bar.textContent('.cp')) && await until(async () => /^Copy$/.test((await bar.textContent('.cp')).trim()), 3000)); ok('Clips stays open for that', await shows('.tile'));
  await bar.click('.tile .go', { button: 'right', position: { x: 20, y: 30 } }); await bar.click('#ctx >> text=Draw, write or blur'); await bar.waitForSelector('#draw canvas'); await wait(500); k2 = await ed('(d) => d.marks.length').catch(() => -1); ok('it opens again with everything still movable', k2 === 7, k2);
  await bar.keyboard.press('Escape'); await until(async () => !(await shows('#draw'))); ok('Esc closes it, nothing lost', (await clips()).length === 1);
  // saving from the editor
  const down = fresh(); await main(({ B }, d) => { B.S.folder = d; }, down); await wait(300); await bar.keyboard.press('Escape'); if (!(await shows('.tile'))) await bar.click('#track [data-t=clip]'); await bar.click('.tile .go', { button: 'right', position: { x: 20, y: 30 } }); await bar.click('#ctx >> text=Draw, write or blur'); await bar.waitForSelector('#draw canvas'); await wait(500); await bar.keyboard.press('d'); { const b = await bar.locator('#draw .board').boundingBox(); await bar.mouse.move(b.x + 30, b.y + 30); await bar.mouse.down(); await bar.mouse.move(b.x + 90, b.y + 60, { steps: 4 }); await bar.mouse.up(); } await bar.screenshot({ path: '/tmp/draw-end.png', omitBackground: true }); await bar.keyboard.press('Control+s');
  ok('Save closes it', await until(async () => !(await shows('#draw')))); ok('the drawn picture is in the folder', await until(() => fs.existsSync(path.join(down, 'Clip.png')) && fs.readFileSync(path.join(down, 'Clip.png')).equals(fs.readFileSync(file(`${c.id}-done.png`))))); ok('it says where, and stays in Clips', /Clip\.png is in/.test(await bar.waitForSelector('.card').then((x) => x.textContent())) && (await clips()).length === 1 && !(await shows('#snap')));

  // what the page cannot tell is seen in the picture
  await page.evaluate(() => { const g = document.querySelector('#c').getContext('2d'); g.fillStyle = '#111'; g.font = '20px sans-serif'; g.fillText('drawn words', 30, 26); }); await wait(150);
  const plain = await main(({ clips: C, B }, u) => { const f = C.file('9'); return C.take(B.page().id, { x: 480, y: 190, width: 240, height: 60 }).then((x) => { const fs_ = process.getBuiltinModule('fs'); fs_.rmSync(C.file(x.id, '.json')); return x; }); });
  await bar.evaluate(() => 0); await bar.click('#track [data-t=clip]').catch(() => {}); await bar.waitForSelector(`[data-clip="${plain.id}"]`); await bar.click(`[data-clip="${plain.id}"]`, { button: 'right', position: { x: 20, y: 30 } }); await bar.click('#ctx >> text=Draw, write or blur'); await bar.waitForSelector('#draw canvas'); await wait(500); await bar.keyboard.press('u');
  l = await bar.evaluate(async () => { const r = document.querySelector('#draw .board').getBoundingClientRect(), d = window.testDraw || null; return [r.x, r.y, r.width / 240]; }); await bar.mouse.move(l[0] + 90 * l[2], l[1] + 30 * l[2]); await wait(60); const q = await bar.evaluate(([X, Y, z]) => [...document.querySelectorAll('#draw .hit i')].map((i) => { const r = i.getBoundingClientRect(); return [(r.x - X) / z, (r.y - Y) / z, r.width / z, r.height / z].map(Math.round); }), l); ok('words in a drawing are found by looking', q.length === 1 && q[0][2] > 80 && q[0][2] < 140 && q[0][3] < 40, q); await bar.screenshot({ path: '/tmp/draw-look.png', omitBackground: true });
  await bar.keyboard.press('Escape'); await until(async () => !(await shows('#draw')));

  // the shortcut
  await bar.keyboard.press('Escape'); await page.bringToFront().catch(() => {}); await page.focus('body').catch(() => {}); const n0 = (await clips()).length;
  await main(({ B }) => { const w = B.live.get(B.page().id).wc; w.focus(); w.sendInputEvent({ type: 'keyDown', keyCode: 'S', modifiers: ['control', 'shift'] }); w.sendInputEvent({ type: 'keyUp', keyCode: 'S', modifiers: ['control', 'shift'] }); }); ok('Ctrl+Shift+S in a page: ready for a box, Clips stays shut', await until(async () => await shows('#cover.quick') && !(await shows('#bar.drill')))); await bar.screenshot({ path: '/tmp/clip-key.png', omitBackground: true });
  await main(({ does, B }) => B.emit('key', 'clip')); ok('again puts it away', await until(async () => !(await shows('#cover.on')))); await main(({ B }) => B.emit('key', 'clip')); await bar.waitForSelector('#cover.quick'); await main(({ B }) => B.emit('key', 'esc')); ok('Esc too', await until(async () => !(await shows('#cover.on')))); await main(({ B }) => B.emit('key', 'clip')); await clip(60, 60, 200, 100); ok('the box is a clip', (await clips()).length === n0 + 1 && !(await shows('#cover.on'))); await main(({ clips: C }, id) => C.drop(C.B.S.clips.at(-1).id), 0);

  // time
  await main(({ B }, id) => { B.S.clips.find((x) => x.id === id).at -= 5.1 * 36e5; }, c.id); await main(({ clips: C }) => C.tidy()); l = await clips(); ok('time is up: gone, the newer one stays', l.length === 1 && l[0].id === plain.id, l); ok('and its files', await until(() => !fs.readdirSync(file('')).some((f) => f.startsWith(c.id))));
  // the private room keeps no text
  await main(({ B }, u) => { B.enter(B.S.rooms.find((r) => r.secret).id); B.open(u); }, url); await wait(1200); const s = await main(({ clips: C, B }) => C.take(B.page().id, { x: 0, y: 150, width: 400, height: 150 }).then((x) => C.get(x.id).words)); ok('no words are kept from the private room', s === '', s);
  ok('no errors', !errors.length, errors); await app.close();

  // clips from before
  const f = path.join(data, 'browser.json'), j = JSON.parse(fs.readFileSync(f)); j.clips = j.clips.map(({ at, ...x }) => ({ ...x, id: '1000' })); delete j.clipStay; fs.writeFileSync(f, JSON.stringify(j)); fs.writeFileSync(file('out-1.png'), 'x');
  process.env.HUMMINGBIRD_CLIP = '';
  ({ app, bar, errors, main } = await launch(data)); l = await main(({ B }) => [B.S.clipStay, B.S.clips.length, B.S.clips.every((x) => Date.now() - x.at < 60000)]); ok('older clips get the full time from now', l[0] === 24 && l[1] > 0 && l[2], l); ok('leftovers are cleared', !fs.existsSync(file('out-1.png')));
  // without the small program, which only Windows has, a clip is still copied
  const big = await main(async ({ clips: C }) => { const id = C.B.S.clips[0].id; process.getBuiltinModule('fs').copyFileSync('/tmp/draw-result.png', C.file(id)); return C.copy(id); }), has = await app.evaluate(async ({ clipboard }) => (await clipboard.read()).flatMap((x) => x.types)); ok('copied the ordinary way too', big === true && has.includes('image/png'), [big, has]);
  ok('no errors there', !errors.length, errors); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 900)); process.exit(2); });
