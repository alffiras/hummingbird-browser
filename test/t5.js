// The page pair, the way back to the circle, tools, colours, pop-outs and icons.
const { launch, fresh, ok, wait, until, sites, done, handle, topOf } = require('./kit');
(async () => {
  const port = await sites.start(), u = (n, p = '/') => `http://${n}.localhost:${port}${p}`;
  const { app, bar, errors, main } = await launch(fresh());
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); await wait(150); };
  const shut = async (s) => bar.evaluate((q) => !document.querySelector(q).classList.contains('on'), s);
  const R = () => main(({ B }) => { const r = B.room(); return { panes: r.panes.map((id) => r.pages.find((p) => p.id === id)?.title), split: r.split, n: r.pages.length, focus: B.page()?.title }; });
  const box = (s, p = bar) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom }; }, s);
  await open(u('uni')); await open(u('lms')); await open(u('video')); await wait(300);

  // 2, 3: two pages side by side
  await main(({ B }) => { const [a, b] = B.room().pages; B.show(a.id); B.put(b.id, 1); }); await wait(500);
  let r = await R(); ok('two pages side by side', r.panes.join() === 'University,LMS', r);
  const shell = topOf(app);
  const strip = () => shell.evaluate(() => ({ heads: document.querySelectorAll('.name').length, seen: [...document.querySelectorAll('#strip button')].filter((b) => b.offsetWidth && getComputedStyle(b).visibility === 'visible' && getComputedStyle(b).opacity !== '0').map((b) => b.dataset.do).sort().join(), back: getComputedStyle(document.querySelector('#under')).backgroundColor, tone: [...document.querySelectorAll('.name')].map((n) => n.style.background) }));
  let st = await strip(); ok('arrows and window buttons always show', st.heads === 2 && st.seen === 'back,back,close,close,forward,forward,large,shut,small,swap', st);
  ok('the gap between two pages is solid', /^rgb\(/.test(st.back), st.back);
  await wait(1700); st = await strip(); ok("the strip has the page's own colour", st.tone.every((t) => t && !/255, 255, 255/.test(t)), st.tone);
  ok('pages have round corners under a slim strip', await main(({ B }) => B.window.corner === 16 && B.window.rects().every((r) => r.y === 28)));
  ok('each page of the pair has its name above it', await shell.evaluate(() => [...document.querySelectorAll('.name')].map((n) => n.querySelector('.tab.on b').textContent).join() === 'University,LMS'));
  await open(u('article')); r = await R(); ok('a new page opens on its own', r.panes.join() === 'Why the sea keeps time' && r.n === 4, r); ok('the pair is marked in the strip', await shell.evaluate(() => document.querySelectorAll('.tab.duo').length === 2));
  await shell.click('.tab.duo >> nth=0'); await wait(400); r = await R(); ok('the pair comes back together', r.panes.join() === 'University,LMS', r);
  await bar.keyboard.press('Control+R'); await bar.waitForSelector('#goin'); await bar.fill('#goin', u('uni', '/two')); await bar.keyboard.press('Enter'); await until(async () => (await R()).n === 5); await wait(300); r = await R(); ok('so does a search', r.n === 5 && r.panes.length === 1 && r.split?.length === 2, r);
  await shell.click('.tab.duo >> nth=0'); await wait(500);
  await handle(app, main, 0, 'swap'); await wait(400); r = await R(); ok('the arrows between them swap the pages', r.panes.join() === 'LMS,University' && r.focus === 'University', r);
  await handle(app, main, await main(({ B }) => B.room().panes[0]), 'close'); await wait(500);
  r = await R(); ok('x closes one, the other stays', r.panes.length === 1 && r.n === 4 && (await strip()).heads === 1, r);

  // 5: tools, a switch and a pin
  await bar.click('#puck', { button: 'right' }); await wait(200);
  if (!(await bar.$('#ctx [data-row]'))) { await bar.click('#ctx >> text=Tools'); await wait(200); }
  await bar.screenshot({ path: '/tmp/k-tools.png' });
  await bar.click('#ctx [data-row=night]'); await wait(200);
  ok('the switch turns a tool on', await main(({ B }) => B.S.night) && (await bar.getAttribute('#ctx [data-row=night]', 'aria-checked')) === 'true' && await bar.evaluate(() => !document.querySelector('.sw') && /On/.test(document.querySelector('#ctx .tr.lit').textContent))); ok('without pinning it', await main(({ B }) => !B.S.tools.includes('night')));
  await bar.click('#ctx [data-row=night]'); await wait(150); ok('and off', await main(({ B }) => !B.S.night));
  await bar.click('#ctx [data-row=note]+.pb'); await wait(150); ok('the pin takes a tool off the bar', await main(({ B }) => !B.S.tools.includes('note'))); await bar.click('#ctx [data-row=note]+.pb'); await wait(150);
  await bar.click('#ctx [data-row=note]'); await wait(300); ok('switching on a panel opens it', await shut('#ctx') && !!(await bar.$('#panel textarea'))); await bar.screenshot({ path: '/tmp/k-note.png' }); await bar.keyboard.press('Escape'); await wait(300);

  // 11: order of tools
  const order = () => main(({ B }) => B.S.tools.join()); const o1 = await order(), T = await bar.$$('.tl [data-t]'), a = await T[0].boundingBox(), z = await T.at(-1).boundingBox();
  await bar.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await bar.mouse.down(); await bar.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 10 }); await bar.screenshot({ path: '/tmp/k-drag.png' }); await bar.mouse.up(); await wait(300);
  const o2 = await order(); ok('pinned tools change places', o2.split(',').at(-1) === o1.split(',')[0] && o2.length === o1.length, [o1, o2]); ok('and dragging does not press them', await shut('#pop') && !(await bar.$('#panel.on .drill')));
  ok('the bar shows the new order', (await bar.evaluate(() => [...document.querySelectorAll('.tl [data-t]')].map((x) => x.dataset.t).join())) === o2);

  // 13, 9: rooms, sites, adding
  await bar.click('[data-pop=room]'); await wait(300); ok('the rooms icon opens the whole window', await bar.evaluate(() => document.querySelectorAll('#pop [data-enter]').length === 3 && !!document.querySelector('#pop [data-add]') && !document.querySelector('#pop .pg'))); await bar.screenshot({ path: '/tmp/k-rooms.png' });
  await bar.click('#pop [data-enter=uni]'); await wait(900); await bar.screenshot({ path: '/tmp/k-uni.png' }); ok('the bar takes the colour of the room', /color-mix|rgb/.test(await bar.evaluate(() => document.querySelector('#bar').style.getPropertyValue('--new'))) && await bar.evaluate(async () => { const c = document.querySelector('#bar').style.getPropertyValue('--new'); return c.includes('f7c62f'); }));
  await bar.click('#pop [data-add]'); await wait(150); await bar.click('#pop [data-cancel]'); await wait(250); ok('Cancel closes it all', await shut('#pop'));
  await bar.click('[data-pop=room]'); await wait(200); await bar.click('#pop [data-enter=uni]'); await wait(200); await bar.click('#pop [data-add]'); await wait(150); await bar.mouse.click(700, 500); await wait(250); ok('so does a press outside', await shut('#pop'));
  await main(({ B }) => { B.enter('home'); }); await wait(1200); ok('home is clear glass', (await bar.evaluate(() => document.querySelector('#bar').style.getPropertyValue('--new'))).includes('0 0 0'));

  // holding the rooms icon
  const q = await box('[data-pop=room]'); await bar.mouse.move(q.x, q.y); await bar.mouse.down(); await wait(450); ok('holding it shows just the rooms', await bar.evaluate(() => document.querySelectorAll('#ring .rm').length === 3) && await shut('#pop'));
  const u2 = await bar.evaluate(() => { const c = document.querySelectorAll('#ring .rm')[1].getBoundingClientRect(); return [c.x + 25, c.y + 25]; }); await bar.mouse.move(...u2, { steps: 4 }); await wait(100); ok('its name shows', /University/.test(await bar.textContent('#ring>b'))); await bar.mouse.up(); await wait(400); ok('letting go enters it', await main(({ B }) => B.S.cur === 'uni') && await shut('#pop'));
  // colour and glass
  await bar.click('[data-pop=room]', { button: 'right' }); await bar.click('#ctx >> text=Edit room'); await wait(300); ok('a panel has one way back', await bar.evaluate(() => document.querySelector('#flip').classList.contains('off')));
  await bar.click('[data-mix]'); await wait(200); const pad = await (await bar.$('#pad')).boundingBox(); await bar.mouse.move(pad.x + pad.width / 2, pad.y + pad.height / 2); await bar.mouse.down(); await bar.mouse.move(pad.x + pad.width - 2, pad.y + 2, { steps: 5 }); await bar.mouse.up(); await wait(400);
  const c_ = await main(({ B }) => B.room().color); ok('the pad mixes a colour', c_ !== '#f7c62f' && /^#[0-9a-f]{6}$/.test(c_), c_); ok('and shows its code', (await bar.inputValue('#rhex')) === c_);
  await bar.fill('#rhex', '#2f9e6b'); await wait(300); ok('a code can be typed', await main(({ B }) => B.room().color === '#2f9e6b'));
  await bar.fill('#rsee', '60'); await wait(400); ok('transparency is kept for the room', await main(({ B }) => B.room().glass === 40 && B.S.rooms[0].glass === undefined)); await bar.keyboard.press('Escape'); await wait(300); ok('and the bar shows it', /40%/.test(await bar.evaluate(() => document.querySelector('#bar').style.getPropertyValue('--new'))));
  await main(({ B }) => { B.enter('home'); }); await wait(1000);

  ok('transparency stays between 30 and 70', await main(({ B }) => { const r = B.room(), a = r.glass; B.editRoom(r.id, { glass: 5 }); const lo = r.glass; B.editRoom(r.id, { glass: 99 }); const hi = r.glass; if (a === undefined) delete r.glass; else r.glass = a; return lo === 30 && hi === 70; }));
  // filling the screen
  const W = (f, v) => app.evaluate(({ screen }, [f_, v_]) => { const w = global.hummingbird.B.window; if (f_) w[f_](v_); const d = screen.getPrimaryDisplay(); return { b: w.win.getBounds(), corner: w.corner, max: w.max, d: d.bounds, a: d.workArea }; }, [f, v]);
  const w0 = await W(); await handle(app, main, await main(({ B }) => B.page().id), 'large'); await wait(500); let w1 = await W();
  ok('it fills the screen with square corners', w1.max && w1.corner === 0 && w1.b.width === w1.a.width && w1.b.height >= w1.a.height - 1, w1);
  await W('toggleMax'); await wait(500); w1 = await W(); ok('and goes back to its size and round corners', w1.corner === 16 && JSON.stringify(w1.b) === JSON.stringify(w0.b), w1);
  await W('toggleMax'); await wait(600); await main(({ B }) => { const b = B.window.win.getBounds(); B.window.win.setBounds({ ...b, y: b.y + 60 }); }); await wait(300); await W('dropped', { x: 700, y: 80 }); await wait(400); w1 = await W();
  ok('dragged off the top it takes its own size back', !w1.max && w1.b.width === w0.b.width && w1.b.height === w0.b.height, w1);
  await W('dropped', { x: 700, y: 0 }); await wait(400); ok('let go at the top it fills the screen', (await W()).max); await W('toggleMax'); await wait(400);
  await main(({ B }) => { B.fullScreen(B.page().id, true); }); await wait(500); w1 = await W(); ok('a film gets the whole screen', w1.b.x === w1.d.x && w1.d.width - w1.b.width <= 1 && w1.d.height - w1.b.height <= 1, w1); await main(({ B }) => { B.fullScreen(B.page().id, false); }); await wait(500); w1 = await W(); ok('and gives it back', w1.b.width === w0.b.width && w1.corner === 16, w1);

  // 10, 12: the bar with names
  for (const [e, p] of [['bottom', 0.4], ['right', 0.4]]) {
    await main(({ does }, [x, y]) => does.dock(x, y), [e, p]); await wait(500); await bar.click('#flip'); await wait(500);
    const s = await bar.$('#panel .t[data-url]'); await s.hover(); await wait(500); ok(`${e}: a pinned site says its name`, !(await shut('#tip')) && /YouTube|Gmail/.test(await bar.textContent('#tip'))); await bar.screenshot({ path: `/tmp/k-wide-${e}.png` });
    ok('its open pages are only in the strip', !(await bar.$('#panel .ops')));
    await main(({ B }) => { B.window.hide(); B.changed(); }); await wait(400); await (await bar.$('#panel .ops .pg')).hover(); ok('without a window the bar lists them, with a preview', await until(async () => !(await shut('#look')), 1000)); await bar.screenshot({ path: `/tmp/k-look-${e}.png` });
    const f = await box('#flip'), c = await box('#puck'); if (e === 'bottom') ok('the arrow is by the circle', Math.hypot(f.x - c.x, f.y - c.y) < 60, [f, c]);
    await main(({ B }) => B.present()); await bar.click('#flip'); await wait(500);
  }

  // 4: back to the circle
  const small = () => bar.evaluate(() => { const b = document.querySelector('#bar'); return b.offsetWidth < 80 && b.offsetHeight < 80; });
  await bar.mouse.move(400, 300); await wait(6000); ok('a bar that was never shrunk stays', !(await small()));
  await bar.click('#puck'); await wait(500); ok('a click shrinks it', await small()); await bar.click('#puck'); await wait(500); ok('and opens it', !(await small()));
  await bar.mouse.move(400, 300); ok('it goes back to the circle', await until(small, 7000));

  // 6: shake
  const n0 = (await R()).n, d0 = await main(({ B }) => JSON.stringify(B.S.dock)), c = await box('#puck'); await bar.mouse.move(c.x, c.y); await bar.mouse.down(); await bar.mouse.move(c.x - 200, c.y, { steps: 3 });
  for (let i = 0; i < 6; i++) await bar.mouse.move(c.x - 200 + (i % 2 ? -70 : 70), c.y, { steps: 3 });
  await wait(300); await bar.screenshot({ path: '/tmp/k-shake.png' }); await bar.mouse.up(); await wait(500);
  ok('a shake closes every page', n0 > 1 && (await R()).n === 0, await R()); ok('the circle is back in its place', d0 === await main(({ B }) => JSON.stringify(B.S.dock)));
  ok('with a way back', /Undo/.test(await bar.textContent('#tip') + await bar.evaluate(() => document.querySelector('#app')?.textContent || document.body.textContent)));
  await bar.click('text=Undo'); ok('Undo brings them back', await until(async () => (await R()).n === n0));
  await wait(1200); const c2 = await box('#puck'); await bar.mouse.move(c2.x, c2.y); await bar.mouse.down(); await bar.mouse.move(c2.x - 300, c2.y + 40, { steps: 12 }); await bar.mouse.move(c2.x - 250, c2.y + 90, { steps: 12 }); await bar.mouse.up(); await wait(400); ok('an ordinary drag closes nothing', (await R()).n === n0);
  await main(({ B }) => B.makeRoom({ name: 'Empty', icon: 'star', color: '#2f9e6b' })); await wait(1200); const all = () => main(({ B }) => B.S.rooms.reduce((n, r) => n + r.pages.length, 0)), n1 = await all(), c3 = await box('#puck');
  await bar.mouse.move(c3.x, c3.y); await bar.mouse.down(); for (let i = 0; i < 7; i++) await bar.mouse.move(c3.x - 200 + (i % 2 ? -70 : 70), c3.y, { steps: 3 }); await wait(200); const falling = await bar.evaluate(() => document.querySelectorAll('.fall').length); await bar.mouse.up(); await wait(300);
  ok('shaken in an empty room it closes the pages of the others, and they are seen to fall', n1 >= n0 && falling >= n0 && await all() === 0, [n1, falling, await all()]);
  await bar.click('text=Undo'); ok('and Undo brings those back too', await until(async () => await all() === n1)); await main(({ B }) => { const { id } = B.room(); B.enter('home'); B.deleteRoom(id); }); await wait(600);

  // 14: icons
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/ui/app.js'), 'utf8'), pick = (a, b) => { const i = src.indexOf(a); return src.slice(i, src.indexOf(b, i)); };
  await bar.evaluate(`${['const rgb =', 'const lum =', 'const toHex ='].map((k) => pick(k, '\n').replace(/^const (\w+)/, 'window.$1')).join('\n')};\n${pick('const N = 96', 'async function paintIcon').replace(/^const (\w+)/gm, 'window.$1')}window.paintIcon = ${pick('async function paintIcon', 'async function drawIcon')}; 0`);
  const kinds = await bar.evaluate(async () => {
    const svg = (b) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${b}</svg>`)}`, out = {};
    const edge = async (png) => { const i = new Image(); i.src = png; await i.decode(); const [c, g] = canvas(); g.drawImage(i, 0, 0); return [...g.getImageData(1, 1, 1, 1).data]; };
    for (const [k, b] of Object.entries({
      red: '<rect width="64" height="64" fill="#fff"/><circle cx="32" cy="32" r="18" fill="#d8262f"/>',
      black: '<rect width="64" height="64" rx="14" fill="#fff"/><path d="M14 50V14h36v10H26v8h20v8H26v10z" fill="#000"/>',
      tile: '<rect width="64" height="64" rx="14" fill="#0a4bb8"/><circle cx="32" cy="32" r="12" fill="#fff"/>',
      blackTile: '<rect width="64" height="64" rx="14" fill="#000"/><path d="M20 20h24v24H20z" fill="#fff"/>',
      ringed: '<rect width="64" height="64" fill="#fff"/><rect x="3" y="3" width="58" height="58" rx="10" fill="#000"/><path d="M20 20h24v24H20z" fill="#fff"/>',
      bare: '<circle cx="32" cy="32" r="30" fill="#2f9e6b"/>', white: '<circle cx="32" cy="32" r="26" fill="#fff"/>' })) { const p = await paintIcon(svg(b)); out[k] = [p?.kind, p && (await edge(p.png)).join(), p?.tint, p?.png]; }
    return out;
  });
  const kd = Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, v.slice(0, 3)]));
  ok('white paper is cut away', kd.red[0] === 'clear' && kd.red[1].endsWith(',0'), kd.red); ok('a black logo turns light', kd.black[0] === 'light', kd.black);
  ok('a coloured tile fills its place', kd.tile[0] === 'solid' && kd.tile[1] === '10,75,184,255', kd.tile); ok('a black tile too', kd.blackTile[0] === 'solid' && kd.blackTile[1] === '0,0,0,255', kd.blackTile); ok('and one with a white rim loses the rim', kd.ringed[0] === 'solid' && /^[0-9],[0-9],[0-9],255/.test(kd.ringed[1]), kd.ringed);
  ok('a bare logo stays bare', kd.bare[0] === 'clear' || kd.bare[0] === 'solid', kd.bare); ok('a white logo survives', kd.white[0] === 'light', kd.white);
  await bar.evaluate((L) => { const d = document.createElement('div'); d.id = 'icontest'; d.style.cssText = 'position:absolute;left:200px;top:200px;display:flex;gap:12px;padding:20px;background:#444;z-index:99'; d.innerHTML = Object.values(L).map((v) => `<i class="pin pict" style="width:64px;height:64px"><img class="${v[0]}" src="${v[3]}" style="width:100%"></i>`).join(''); document.body.append(d); }, kinds); await wait(200); await (await bar.$('#icontest')).screenshot({ path: '/tmp/k-icons.png' });
  ok('no errors', errors.length === 0, errors);
  await app.close(); done();
})().catch((e) => { console.log('STOPPED', e.message); process.exit(1); });
