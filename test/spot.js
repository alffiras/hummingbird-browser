// The blur's own eyes: faces, things and text inside pictures, found on this computer (src/main/spotter.js, src/ui/seen.js).
// The pictures are free to use: astronaut (NASA) and coffee (CC0), as they come with scikit-image.
const fs = require('fs'), path = require('path');
process.env.HUMMINGBIRD_CLIP = path.join(__dirname, 'fakeclip.sh');
delete process.env.HUMMINGBIRD_SPOT;
const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
const pic = (n) => `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'spot', `${n}.jpg`)).toString('base64')}`;
const PAGE = `<style>body{margin:0;font:16px/1.4 sans-serif;background:#fff}.o{position:absolute}</style>
<img class=o id=a style="left:20px;top:20px;width:400px;height:400px" src="${pic('astronaut')}"><img class=o id=c style="left:440px;top:20px;width:420px;height:280px" src="${pic('coffee')}">
<canvas class=o id=m width=420 height=110 style="left:440px;top:310px"></canvas><p class=o id=p style="left:20px;top:425px;margin:0">Sent by <b>Sara Ahmed</b> on Monday, with two pictures</p>`;
(async () => {
  const port = await sites.start(), data = fresh(), url = `http://uni.localhost:${port}/`, { app, bar, errors, main } = await launch(data);
  await main(({ B }, u) => { B.open(u); }, url); bar.setDefaultTimeout(8000);
  const page = await until(() => app.windows().find((w) => w.url() === url)); await page.waitForLoadState(); await until(() => main(({ B }) => !B.live.get(B.page().id).loading));
  let S, box;
  const open = async (h, b) => { // a page, and a clip of a part of it in the editor
    box = b; await page.evaluate((t) => { document.body.innerHTML = t; const g = document.querySelector('#m')?.getContext('2d'); if (g) { g.fillStyle = '#20324a'; g.fillRect(0, 0, 420, 110); g.fillStyle = '#fff'; g.font = '20px sans-serif'; g.fillText('Omar Khalid', 20, 36); g.fillText('Room 214, Building C', 20, 90); } return Promise.all([...document.images].map((i) => i.decode())); }, h); await wait(300);
    const r = await main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(), q = B.window.rects()[0]; return { x: w.x - o.x + q.x, y: w.y - o.y + q.y }; });
    await bar.click('#track [data-t=clip]'); await bar.waitForSelector('#cover.on'); await bar.mouse.move(r.x + b[0], r.y + b[1]); await bar.mouse.down(); await bar.mouse.move(r.x + b[2], r.y + b[3], { steps: 5 }); await bar.mouse.up();
    await bar.waitForSelector('#snap'); await wait(700); await bar.click('#snap'); await bar.waitForSelector('#draw canvas'); await wait(500); await bar.evaluate(() => dispatchEvent(new Event('resize')));
    S = await bar.evaluate((w) => { const b = document.querySelector('#draw .board').getBoundingClientRect(); return { x: b.x, y: b.y, z: b.width / w }; }, b[2] - b[0]);
  };
  await open(PAGE, [5, 5, 880, 455]);
  await bar.evaluate(() => { const o = Draw.prototype.paint; Draw.prototype.paint = function (...a) { window.testDraw = this; return o.apply(this, a); }; }); await bar.keyboard.press('a'); await bar.keyboard.press('p'); await bar.evaluate(() => dispatchEvent(new Event('resize')));
  const ed = (f, a) => bar.evaluate(`((d, a) => (${f})(d, a))(window.testDraw, ${JSON.stringify(a)})`), runs = () => main(({ clips: C }) => !!C.spot.at);
  ok('drawing alone wakes nothing', !(await runs()));
  await bar.keyboard.press('u'); ok('the blur does', await until(runs));
  const at = (x, y) => [S.x + (x - box[0]) * S.z, S.y + (y - box[1]) * S.z];
  const t0 = Date.now(); ok('lines and faces are found', await until(() => ed('(d) => d.seen.lines.length > 1 && d.seen.faces.length > 0'), +process.env.WAIT || 20000), await ed('(d) => [d.seen.lines, d.seen.faces, d.seen.on, d.seen.over]')); console.log(`     after ${Date.now() - t0} ms`);
  ok('and every picture is looked at', await until(() => ed('(d) => d.seen.parts.length === 3 && d.seen.parts.every((p) => p.ready)'), +process.env.WAIT || 40000), await ed('(d) => d.seen.parts')); console.log(`     after ${Date.now() - t0} ms`);
  const hover = async (x, y) => { await bar.mouse.move(...at(x, y)); await wait(230); await until(() => ed('(d) => !d.seen.soon && !d.seen.busy'), 5000); return ed(`(d) => { const h = d.find(d.here); return h && { r: h.rects.map((q) => [q[0] + ${box[0]}, q[1] + ${box[1]}, q[2], q[3]].map(Math.round)), o: !!h.o, pic: h.pic, face: h.face, area: Math.round(h.area || 0) }; }`); };
  const shot = (n) => bar.screenshot({ path: `/tmp/spot-${n}.png`, omitBackground: true });
  const reopen = async (...a) => { await bar.keyboard.press('Escape'); await until(async () => !(await bar.$('#draw'))); await until(async () => !(await bar.$('#snap')), 9000); await open(...a); await until(() => ed('(d) => !d.closing && d.seen.faces.length + d.seen.lines.length && d.seen.parts.slice(0, 8).every((p) => p.ready)'), 40000); };
  global.T = { bar, ed, hover, shot, at, main, app, page, reopen };
  if (process.env.TRY) { await require(process.env.TRY)(global.T); await app.close(); return done(); }
  const is = (h, r, m = 12) => h && h.r.length === 1 && h.r[0].every((v, i) => Math.abs(v - r[i]) <= m);
  let h = await hover(200, 120); ok('a face', h?.face && is(h, [152, 56, 89, 112]), h); await shot('face');
  h = await hover(155, 322); ok('a badge on a sleeve, around its edge', h?.o && is(h, [125, 293, 57, 57]), h);
  h = await hover(330, 140); ok('a rocket', h?.o && is(h, [298, 82, 80, 159], 16), h); await shot('rocket');
  h = await hover(690, 215); ok('a spoon', h?.o && is(h, [668, 175, 55, 73], 16), h);
  h = await hover(520, 230); ok('a cup with its saucer', h?.o && is(h, [494, 33, 280, 262], 16), h); await shot('cup');
  h = await hover(490, 340); ok('a line of text in a picture', h && !h.o && is(h, [458, 325, 118, 26]), h);
  h = await hover(120, 436); ok('a name of the page as before', h && !h.pic && is(h, [86, 425, 104, 20]), h);
  const px = (x, y) => bar.evaluate(([X, Y]) => { const c = document.querySelector('#draw canvas'), k = c.width / 875; return [...c.getContext('2d').getImageData(Math.round(X * k), Math.round(Y * k), 1, 1).data].slice(0, 3); }, [x - 5, y - 5]), far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  const click = async (x, y) => { await hover(x, y); await bar.mouse.click(...at(x, y)); await wait(150); }, marks = () => ed('(d) => d.marks'), chips = () => bar.evaluate(() => [...document.querySelectorAll('#draw .same')].map((b) => b.textContent));
  const was = [await px(640, 60), await px(500, 40), await px(850, 290)], inner = async () => { const l = []; for (const p of [[690, 205], [600, 130], [640, 45], [575, 215], [560, 80]]) l.push(...await px(...p)); return l; }, rim = await inner(); await click(520, 230); let m = await marks();
  ok('a click blurs it by its outline', m.length === 1 && m[0].o?.length && far(rim, await inner()) > 40, m); ok('and nothing beside it', far(was[1], await px(500, 40)) < 3 && far(was[2], await px(850, 290)) < 3); await shot('blur');
  h = await hover(505, 40); ok('the corner beside it is not it', await ed('(d) => !d.find(d.here).back')); await click(520, 230); ok('one more click brings it back', (await marks()).length === 0 && far(rim, await inner()) === 0);
  await hover(200, 120); await bar.mouse.wheel(0, -100); await wait(150); h = await ed('(d) => { const g = d.find(d.here); return [!!g.o, !!g.face, Math.round(g.area)]; }'); ok('the wheel takes the whole person', h[0] && !h[1] && h[2] > 40000, h); await shot('person'); await bar.mouse.wheel(0, 100); await wait(100); ok('and back to the face', await ed('(d) => !!d.find(d.here).face'));
  ok('every face at once is offered', (await chips()).includes('Blur the face'), await chips()); await bar.click('#draw [data-do=faces]'); await wait(150); m = await marks(); ok('and done', m.length === 1 && !!m[0].o && !(await chips()).includes('Blur the face'), [m.length, await chips()]);
  await click(490, 340); await click(120, 436); const n = (await marks()).length; await bar.keyboard.press('Control+z'); await wait(80); ok('undo knows it', (await marks()).length === n - 1); await bar.keyboard.press('Control+y'); await wait(80);
  await bar.click('[data-do=copy]'); ok('closing ends the process', await until(async () => !(await runs()), 3000) && await until(() => main(async ({}) => { const { app } = process.mainModule.require('electron'); return !app.getAppMetrics().some((p) => p.serviceName === 'node.mojom.NodeService' && p.name === 'Hummingbird Blur'); }), 5000));
  let c = await main(({ B }) => B.S.clips[0]); ok('the blurred name is out of its text', /Sent by on Monday|Sent by\s+on/.test(c.words.replace(/\s+/g, ' ')), c.words);
  await main(({ clips: C }, id) => C.edit(id), c.id).then((e) => ok('it is kept with its outlines', e.marks.filter((q) => q.o).length === 1, e.marks.map((q) => !!q.o)));

  // a page like a video's: a glow behind everything, comments with small pictures and icons, two photos at the side
  const icon = '<svg width=16 height=16 viewBox="0 0 24 24" fill="none" stroke="#eee" stroke-width=2><path d="M7 11v9H3v-9zM7 11l4-8c2 0 3 1 3 3l-1 4h6c2 0 2 2 2 3l-2 6c0 1-1 1-2 1H7"/></svg>';
  const comment = (id, who, t, n) => `<div id=${id} style="display:flex;gap:14px;margin:0 0 20px"><img src="${pic('coffee')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover"><div style="flex:1;min-width:0"><div style="font-size:11px"><b>${who}</b> <span>10 months ago</span></div><div class=t style="font-size:12px;margin-top:3px">${t}</div><div style="display:flex;gap:10px;margin-top:8px;font-size:11px">${icon}<span>${n}</span>${icon}<b style="margin-left:14px">Reply</b></div><div style="margin-top:14px;font-size:12px"><b>${n % 7} replies</b></div></div></div>`;
  const VIDEO = `<style>body{margin:0;background:#0f0f0f;color:#f1f1f1;font:13px/1.45 sans-serif;height:900px;position:relative}</style><canvas width=90 height=60 style="position:absolute;left:0;top:0;width:900px;height:600px;pointer-events:none"></canvas><iframe sandbox src="data:text/html," style="position:absolute;inset:0;width:900px;height:600px;border:0;pointer-events:none"></iframe>
    <div style="position:absolute;left:80px;top:10px;width:760px"><h1 style="font-size:17px;margin:0 0 14px">I organized my life with printed boxes</h1><div id=about style="background:#272727;border-radius:10px;padding:9px;font-size:12px;margin-bottom:18px"><b>573k views 10 mo ago</b><br>A printer and more</div><b style="font-size:16px">228 Comments</b><div style="height:16px"></div>
    ${comment('c1', '@hellothere', 'I need you to do what you did to that drawer to my brain.', 191)}${comment('c2', '@program24', 'I actually enjoy making things out of trash and tape, so I made cardboard organisers for my pens out of old boxes, glue and paper, then painted them and they turned out really nice. It just takes a lot of time and effort. But as a hobby I enjoy it.', 220)}${comment('c3', '@dna37', 'showing this to my wife so she can finally approve me buying a printer. thanks!', 81)}</div>
    <img id=side style="position:absolute;left:860px;top:8px;width:260px;height:150px;object-fit:cover" src="${pic('coffee')}"><img style="position:absolute;left:860px;top:229px;width:260px;height:230px;object-fit:cover" src="${pic('astronaut')}">`;
  await reopen(VIDEO, [0, 0, 1130, 560]);
  const place = (q) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }, q), c1 = await place('#c1 .t'), c2 = await place('#c2 .t'), all1 = await place('#c1'), about = await place('#about');
  ok('the glow behind a page is no picture', await ed('(d) => d.clip.ground.length') === 2 && await ed('(d) => d.seen.parts.length') === 2, await ed('(d) => [d.clip.ground, d.seen.parts.map((p) => p.r)]'));
  h = await hover(40, 300); ok('nothing lights up on empty ground', h === null, h); h = await hover(700, all1[1] + 40); ok('nor beside a short comment', h === null, h);
  h = await hover(c2[0] + 200, c2[1] + 8); ok('a comment of two lines is one calm shape', h && !h.o && h.r.length === 2 && Math.abs(h.r[0][1] + h.r[0][3] - h.r[1][1]) <= 1 && h.r[0][0] === h.r[1][0], h);
  h = await hover(c1[0] + 180, c1[1] + 50); ok('the space inside a comment means the comment', is(h, [c1[0] - 4, all1[1] - 4, 310, all1[3] + 6], 16) && !h.o, h); h = await hover(about[0] + 500, about[1] + 30); ok('a panel is a panel', is(h, about, 4) && !h.o, h);
  const grid = await bar.evaluate(() => { const d = window.testDraw, out = []; for (let y = 6; y < 560; y += 12) for (let x = 6; x < 850; x += 12) { const g = d.find([x, y]); if (g && (g.o || g.rects.some((r) => r[2] * r[3] > 1130 * 560 * 0.25) || g.rects.every((r) => !Draw.has(r, [x, y], 19)))) out.push([x, y, g.rects]); } return out; }); ok('nowhere on it a loose outline, something huge or something far away', !grid.length, grid.slice(0, 4));
  let turns = 0, before = ''; await hover(985, 75); for (let i = 0; i < 40; i++) { await bar.mouse.move(...at(985 + 14 * Math.cos(i / 4), 72 + 7 * Math.sin(i / 4))); await wait(45); const now = await bar.evaluate(() => document.querySelector('#draw .hit').innerHTML); if (now !== before) turns++; before = now; } ok('what is lit stays calm while the pointer moves about on it', turns <= 2, turns);
  ok('nothing went wrong on the way', !errors.length, errors);
  await app.close(); done();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 600)); process.exit(1); });
