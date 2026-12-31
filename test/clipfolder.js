/* A clip goes to a folder as a note: from beside its little picture, and from the window one draws on it in. */
const fs = require('fs'), path = require('path');
process.env.HUMMINGBIRD_CLIP = path.join(__dirname, 'fakeclip.sh'); process.env.HUMMINGBIRD_SPOT = 'off';
const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
(async () => {
  const port = await sites.start(), data = fresh(), url = `http://uni.localhost:${port}/`, { app, bar, errors, main } = await launch(data);
  bar.setDefaultTimeout(6000);
  await main(({ B }, u) => { B.S.hinted = true; B.open(u); }, url);
  const page = await until(() => app.windows().find((w) => w.url() === url)); await page.waitForLoadState(); await until(() => main(({ B }) => !B.live.get(B.page().id).loading));
  const shows = (s) => bar.evaluate((q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0; }, s), gone = (s, ms) => until(async () => !(await shows(s)), ms);
  const box = (s) => bar.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, s);
  const rect = () => main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(), r = B.window.rects()[0]; return { x: w.x - o.x + r.x, y: w.y - o.y + r.y }; });
  const clip = async (x = 60, y = 40, w = 400, h = 240) => { const r = await rect(); if (!(await shows('#cover.on'))) await bar.click('#track [data-t=clip]'); await bar.waitForSelector('#cover.on'); await bar.mouse.move(r.x + x, r.y + y); await bar.mouse.down(); await bar.mouse.move(r.x + x + w, r.y + y + h, { steps: 4 }); await bar.mouse.up(); await bar.waitForSelector('#snap'); await wait(900); return main(({ B }) => B.S.clips.at(-1).id); };
  const notesOf = (name) => main(({ folders, notes }, n) => { const f = folders.list.find((x) => x.name === n); return f && notes.data.cards.filter((c) => !c.gone && folders.col(f.id).ids.includes(c.id)).map((c) => ({ clip: c.clip, file: c.file })); }, name);
  const pics = (s) => bar.evaluate((q) => [...document.querySelectorAll(`${q} [data-into]`)].map((b) => b.getAttribute('aria-label')), s), tip = () => bar.evaluate(() => { const t = document.querySelector('#tip'); return t.classList.contains('on') ? t.textContent : ''; });
  const make = (n, c, e) => main(({ folders }, o) => folders.make({ ...o, in: 'home' }), { name: n, c, e }), drop = () => main(({ B, clips }) => { for (const x of [...B.S.clips]) clips.drop(x.id); });

  // no folder yet: the + makes one
  let id = await clip();
  ok('without a folder there is only the +', (await pics('#snapfold')).join() === 'Keep it in a new folder');
  await bar.click('#snapfold .nf'); await bar.waitForSelector('#fname'); await wait(300); await bar.keyboard.type('Trip'); await bar.click('.mk .b.hot');
  ok('and the clip is in the one just made', await until(async () => (await notesOf('Trip'))?.[0]?.clip === id), await notesOf('Trip'));
  await wait(400); await bar.keyboard.press('Escape'); await make('Uni', 'yellow', '🎓'); await make('gaming', 'red', '🎮'); await wait(400);

  // one click beside the little picture
  id = await clip();
  ok('the three folders stand there, and a +', (await pics('#snapfold')).length === 4 && (await pics('#snapfold')).includes('Keep it in gaming'), await pics('#snapfold'));
  const [s, n, g] = [await box('#snap'), await box('#snapnote'), await box('#snapfold')];
  ok('Notes is a button of its own, between the picture and the folders', n.l >= s.r && g.l - n.r >= 8 && Math.abs((n.t + n.b) / 2 - (g.t + g.b) / 2) < 1.5, [s, n, g]);
  await bar.click('#snapfold [aria-label="Keep it in gaming"]');
  ok('one click, and it is a note in that folder', await until(async () => (await notesOf('gaming')).some((c) => c.clip === id)), await notesOf('gaming'));
  ok('its little picture leaves, with the buttons', await gone('#snap') && !(await shows('#snapfold')) && !(await shows('#snapnote')));
  ok('the clip can still be pasted', await main(({ B }, i) => B.S.clips.some((c) => c.id === i), id));
  await bar.click('text=Undo'); ok('Undo takes it out again', await until(async () => !(await notesOf('gaming')).length), await notesOf('gaming'));

  // it finds room wherever the bar lies
  const bad = [];
  for (const [e, p] of [['right', 0.5], ['top', 0.5], ['bottom', 1], ['bottom', 0], ['right', 0], ['top', 1], ['left', 0.5]]) {
    await main(({ does }, [a, b]) => does.dock(a, b), [e, p]); await wait(500); await drop(); await clip();
    const k = await bar.evaluate(() => { const q = (x) => document.querySelector(x).getBoundingClientRect(), f = q('#snapfold'), hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; return { in: f.left >= 0 && f.top >= 0 && f.right <= innerWidth && f.bottom <= innerHeight, over: ['#bar', '#snap .pc', '#snapnote', '#snapshut'].filter((x) => hit(f, q(x))), f: [f.left, f.top, f.right, f.bottom].map(Math.round) }; });
    if (!k.in || k.over.length) bad.push([e, p, k]);
    await bar.click('#snapshut'); if (await shows('#snapfold')) bad.push([e, p, 'stays']);
  }
  ok('the folders fit on every side, over nothing', !bad.length, JSON.stringify(bad));

  // the window one draws in
  const edit = async () => { await bar.click('#snap'); await bar.waitForSelector('#draw canvas'); await wait(500); };
  id = await clip(); await edit();
  const order = await bar.evaluate(() => [...document.querySelectorAll('#draw .kit button')].filter((b) => b.dataset.into !== undefined || b.dataset.do).map((b) => (b.dataset.into !== undefined ? 'folder' : b.getAttribute('aria-label') || b.textContent)).join());
  ok('folders, then Add to Notes, Download and Copy', order.endsWith('folder,folder,folder,folder,Add to Notes,Download,Copy'), order);
  const [b, r, x] = [await box('#draw .board'), await box('#draw [data-do=tell]'), await box('#draw [data-do=leave]')];
  ok('Report is above the upper left corner, the cross above the right one', r.b <= b.t && Math.abs(r.l - b.l) < 3 && x.b <= b.t && Math.abs(x.r - b.r) < 3 && Math.abs(r.t - x.t) < 1, [b, r, x]);
  ok('nothing has a second name from Windows', await bar.evaluate(() => !document.querySelector('#draw [title],#snapnote[title],#snapshut[title],#snapfold [title]')));
  const names = []; for (const q of ['[data-do=save]', '[data-do=copy]', '.fds button', '[data-do=tell]', '[data-do=leave]']) { await bar.hover(`#draw ${q}`); await wait(120); const [a, t] = [await box(`#draw ${q}`), await box('#tip')]; names.push([await tip(), t.b <= a.t && Math.abs((t.l + t.r - a.l - a.r) / 2) < 60]); }
  ok('one name at a time, always above', names.map((k) => k[0]).join() === `Download,Copy,${(await pics('#draw .fds'))[0]},Report,Leave without keeping this` && names.every((k) => k[1]), names);
  await bar.mouse.move(b.l + b.w / 2, b.t + b.h / 2); await wait(100); ok('and none away from them', await tip() === '', await tip());
  await bar.keyboard.press('b'); await bar.mouse.move(b.l + 40, b.t + 40); await bar.mouse.down(); await bar.mouse.move(b.l + 160, b.t + 120, { steps: 4 }); await bar.mouse.up();
  await bar.click('#draw .fds [aria-label="Keep it in Uni"]');
  ok('a click on a folder closes it', await gone('#draw'));
  ok('and the clip is a note there, with what was drawn', await until(async () => { const c = (await notesOf('Uni'))[0]; return c?.clip === id && c.file && fs.existsSync(path.join(data, 'clips', `${id}-done.png`)); }), await notesOf('Uni'));
  const same = await main(async ({ notes, clips }, i) => { const { nativeImage } = process.getBuiltinModule('module').createRequire(process.cwd() + '/')('electron'), c = notes.data.cards.find((o) => o.clip === i), a = nativeImage.createFromPath(notes.file(c.file)), d = nativeImage.createFromPath(clips.now(i)), q = a.toBitmap(), w = d.toBitmap(); let most = 0; for (let j = 0; j < Math.min(q.length, w.length); j++) most = Math.max(most, Math.abs(q[j] - w[j])); return [a.getSize(), d.getSize(), most]; }, id).catch((e) => e.message);
  ok('it is the drawn picture itself', Array.isArray(same) && same[0].width === same[1].width && same[2] < 40, same);

  // more than three: the + has the others
  await make('Recipes', 'green', '🍝'); await make('Car', 'blue', '🚗'); await wait(1200); await bar.keyboard.press('Escape'); await drop(); await wait(300);
  id = await clip(); await edit(); await bar.click('#draw .fds .nf'); await bar.waitForSelector('#ctx.on');
  ok('the + opens the list of all, over the window', await bar.evaluate(() => { const m = document.querySelector('#ctx').getBoundingClientRect(); return /Trip[^]*New folder/.test(document.querySelector('#ctx').innerText) && document.elementFromPoint(m.x + m.width / 2, m.y + m.height / 2).closest('#ctx') !== null && m.top >= 0 && m.bottom <= innerHeight; }));
  await bar.keyboard.press('Escape'); await wait(200); ok('Escape closes only the list', !(await shows('#ctx.on')) && await shows('#draw'));
  await bar.click('#draw .fds .nf'); await bar.click('#ctx >> text=Trip'); ok('one of the others takes it', await gone('#draw') && await until(async () => (await notesOf('Trip')).some((c) => c.clip === id)), await notesOf('Trip'));
  await wait(900); await drop(); id = await clip(); await edit(); await bar.click('#draw .fds .nf'); await bar.click('#ctx >> text=New folder'); await bar.waitForSelector('#fname'); await wait(300);
  ok('a new one is asked for its name, the window is closed', !(await shows('#draw'))); await bar.keyboard.type('Dinner'); await bar.click('.mk .b.hot'); ok('and has the clip', await until(async () => (await notesOf('Dinner'))?.[0]?.clip === id), await notesOf('Dinner'));
  await bar.keyboard.press('Escape'); await wait(300); await drop(); id = await clip(); await bar.click('#snapfold .nf'); await bar.click('#ctx >> text=Trip'); ok('the same from beside the little picture', await until(async () => (await notesOf('Trip')).some((c) => c.clip === id)), await notesOf('Trip'));

  // a report
  await wait(900); await drop(); await clip(); await edit(); await bar.click('#draw [data-do=tell]'); await bar.waitForSelector('#draw .under');
  ok('while one writes a report, its button and the tools are away', !(await shows('#draw [data-do=tell]')) && !(await shows('#draw .kit')) && await shows('#draw [data-do=leave]'));
  await bar.keyboard.press('Escape'); await wait(150); ok('and come back', await shows('#draw [data-do=tell]') && await shows('#draw .kit'));
  ok('no errors', !errors.length, errors);
  await app.close(); done();
})().catch((e) => { console.log(e); process.exit(1); });
