// “Try it” on the cards of What's new: each is done with the real mouse, from the button to the tick; nothing of it stays, and what was open before is there again.
process.env.HUMMINGBIRD_AS ||= '1.13.0'; // the guide of 1.12 as it came out last, whatever the number of this version
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process'), { launch, fresh, ok, wait, until, done } = require('./kit');
const x = (...a) => execFileSync('xdotool', a.map(String));
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<title>Mine ${q.url.slice(1)}</title><body style="background:#ace"><h1>Mine</h1>`); });
const KINDS = (process.env.KINDS || 'folders,answers,text,keep,paste,rest,flick,scroll,phone,video,plus,files,hide,tags').split(',');
const start = async (d, more = {}) => { if (d) fs.writeFileSync(path.join(d, 'browser.json'), JSON.stringify({ version: '1.11.4', told: '1.11.4', hinted: true, ...more })); return launch(d); };
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const own = (n) => `http://localhost:${srv.address().port}/${n}`;
  const dir = fresh(), { app, bar, main, errors } = await start(dir);
  const wid = await app.evaluate(() => global.hummingbird.over.getNativeWindowHandle().readUInt32LE(0)), top = () => x('windowraise', wid); // Windows keeps the bar on top; a bare screen doesn't
  let px = 1439, py = 859;
  const go = async (tx, ty) => { top(); const n = 14, sx = px, sy = py; for (let i = 1; i <= n; i++) { x('mousemove', Math.round(sx + (tx - sx) * i / n), Math.round(sy + (ty - sy) * i / n)); await wait(12); } px = tx; py = ty; await wait(200); top(); };
  const says = () => bar.evaluate(() => document.querySelector('#coach .hint.on')?.innerText || ''), has = async (t, ms = 6000) => { top(); return until(async () => (await says()).includes(t), ms); };
  const mid = (s) => bar.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2 + screenX, r.y + r.height / 2 + screenY]; }, s), aim = async () => { await until(() => bar.evaluate(() => document.querySelector('#coach .aim').classList.contains('on'))); await wait(250); await go(...await mid('#coach .aim')); };
  const begin = async (k) => { await bar.waitForSelector('#nw.on'); await bar.evaluate((q) => document.querySelector(`#nw .guide [data-try=${q}]`).click(), k); await bar.waitForSelector('#coach'); await until(says); await wait(300); top(); };
  const over = (ms = 5000) => until(() => bar.evaluate(() => !!document.querySelector('#coach.done')), ms), back = async () => { await bar.evaluate(() => document.querySelector('#coach .back').click()); await bar.waitForSelector('#nw.on'); await wait(900); };
  const stays = () => main(({ B, notes, practice }) => { const { S } = B, o = (y) => /practice/.test(y?.url || ''); return [...S.rooms.flatMap((r) => [...r.pages, ...r.closed, ...r.sites]), ...S.folders.flatMap((f) => [{ url: 'practice' }, ...f.sites]), ...S.phones, ...S.pins, ...S.clips, ...notes.data.cards, ...B.past.list].filter(o).length + Object.keys(S.hosts).filter((h) => /practice/.test(h)).length + (B.film.on ? 1 : 0) + (S.practising ? 1 : 0) + (practice.server ? 1 : 0); });
  const DO = {
    async flick() { await go(700, 400); x('mousedown', 3); await has('Move up'); await go(700, 340); x('mouseup', 3); },
    async scroll() { await go(700, 400); await aim(); await has('wheel'); x('click', 4); },
    async phone() { await go(700, 300); x('click', 3); await has('Choose'); await aim(); x('click', 1); },
    async video() { await aim(); x('mousedown', 1); await has('Move to'); await aim(); x('mouseup', 1); },
    async plus() { await aim(); x('click', 1); await has('Esc'); x('key', 'Escape'); await has('Double'); await aim(); x('click', '--repeat', 2, '--delay', 60, 1); },
    async files() { await aim(); x('click', 3); await has('Choose'); await aim(); x('click', 1); },
    async hide() { if ((await says()).includes('Press Clip')) { await aim(); x('click', 1); await has('draw'); } await go(400, 250); await wait(300); x('mousedown', 1); await go(1250, 720); x('mouseup', 1); await has('Press your'); await wait(500); await aim(); x('click', 1); await until(async () => /Blur|face/.test(await says()), 6000); await wait(500); if ((await says()).includes('Blur')) { await aim(); x('click', 1); } /* the editor remembers it from the last time */ await has('face'); await until(() => bar.evaluate(() => !!document.querySelector('#draw .kit,#draw')), 3000); const [cx, cy] = await mid('#draw .board'); await wait(3500); await go(cx, cy - 30); x('click', 1); },
    async tags() { await go(700, 400); x('click', 3); await has('Choose'); await aim(); x('click', 1); },
    async folders() { await aim(); x('click', 1); await has('Hold'); await wait(500); await aim(); x('mousedown', 1); await go(px + 20, py + 10); await wait(250); await aim(); await wait(400); x('mouseup', 1); await has('Type'); x('type', '--delay', 40, 'Trip to Rome'); await has('sticker'); await wait(700); await aim(); x('click', 1); },
    async answers() { if ((await says()).includes('Press Ctrl')) x('key', 'ctrl+s'); await has('Type'); await wait(300); x('type', '--delay', 60, '1+1'); await has('Copy'); await wait(200); x('key', 'Return'); },
    async text() { const w = app.windows().find((q) => /practice/.test(q.url())), b = await w.locator('.t').boundingBox(), o = await main(({ B }) => { const c = B.window.win.getContentBounds(), r = B.window.rects()[0]; return [c.x + r.x, c.y + r.y]; }), y = o[1] + b.y + b.height / 2; await go(o[0] + b.x + 4, y); x('mousedown', 1); await go(o[0] + b.x + b.width / 2, y); await go(o[0] + b.x + b.width - 60, y); x('mouseup', 1); await has('folder'); await wait(300); await aim(); x('click', 1); },
    async keep() { if ((await says()).includes('Press Clip')) { await aim(); x('click', 1); await has('draw'); } await go(500, 300); await wait(300); x('mousedown', 1); await go(1100, 640); x('mouseup', 1); await has('folder', 9000); await wait(600); await aim(); x('click', 1); },
    async paste() { await aim(); x('click', 1); await has('Press this'); await wait(500); await aim(); x('click', 1); await has('Practice'); await wait(500); await aim(); x('click', 1); await has('Ctrl'); await wait(200); x('key', 'ctrl+v'); },
    async rest() { await aim(); x('click', 1); },
  };

  await bar.waitForSelector('#nw.on'); await wait(600);
  // from the films of the intro: afterwards it is at the same film again, and waits for the person
  const trial = () => bar.evaluate(() => { const b = document.querySelector('#nw .go .try'); return b.hidden || b.closest('[inert]') ? '' : b.textContent; }), film = () => bar.evaluate(() => document.querySelector('#nw .line button[aria-current]')?.textContent);
  ok('the hello has nothing to try', await trial() === '', await trial());
  const FILMS = [['folders', 'Folders'], ['answers', 'Search'], ['text', 'Selected text'], ['keep', 'Clips'], ['paste', 'Paste'], ['rest', 'Memory'], ['flick', 'Right-click'], ['scroll', 'Circle'], ['phone', 'Phone'], ['video', 'Video'], ['plus', 'New page'], ['files', 'Downloads'], ['hide', 'Blur'], ['tags', 'Notes']]; for (const [n, [k, name]] of FILMS.entries()) { if (!KINDS.includes(k)) continue;
    if (n > 5 && !(await bar.$('#nw .line.two'))) { await bar.click('#nw .line button:has-text("8 more")'); await wait(900); if (k === 'flick') ok('  the page between has the eight from before', (await bar.$$('#nw .tl_ button')).length === 8); await bar.click('#nw .tl_ button:first-child'); }
    await bar.click(`#nw .line button:has-text("${name}")`); await wait(500); ok(`intro, ${name}: it can be tried`, await trial() === 'Try it', await trial());
    if (process.env.PICS) await bar.screenshot({ path: `${process.env.PICS}/intro-${k}.png`, omitBackground: true });
    await bar.click('#nw .go .try'); await bar.waitForSelector('#coach'); await until(says); await wait(300); top(); await DO[k](); ok('  done', await over(k === 'tags' ? 25000 : 8000), await says()); await back();
    const next = k === 'rest' ? '8 more' : FILMS[n + 1]?.[1], tall = () => bar.evaluate(() => document.querySelector('#nw').matches('.tall') && document.querySelector('#nw .roll').scrollTop < 5); ok(next ? '  on to the next film' : '  after the last one, the details from their top', next ? await film() === next : await tall(), [await film(), next]); ok('  nothing of it stays', await stays() === 0);
    if (process.env.PICS) await bar.screenshot({ path: `${process.env.PICS}/intro-${k}-back.png`, omitBackground: true });
  }
  if (!(await bar.$('#nw.tall'))) await bar.click('#nw .line button:last-child'); await wait(900); ok('the guide has the button on its cards only', await trial() === '', await trial());
  const can = await bar.$$eval('#nw .guide [data-try]', (l) => l.map((e) => e.dataset.try).join()); ok('every new thing can be tried', can === 'folders,answers,text,keep,paste,rest,flick,scroll,phone,video,plus,files,hide,tags', can);
  await app.evaluate(({ clipboard }) => clipboard.writeText('mine'));
  for (const k of KINDS) { // with nothing open
    await begin(k); await DO[k](); ok(`${k}: done, with nothing open`, await over(k === 'tags' ? 25000 : 8000), await says());
    if (process.env.PICS) { await wait(400); await bar.screenshot({ path: `${process.env.PICS}/try-${k}.png`, omitBackground: true }); }
    await back(); const at = await bar.evaluate((q) => { const b = document.querySelector(`#nw .guide [data-try=${q}]`), L = [...document.querySelectorAll('#nw section')], c = L[L.indexOf(b.closest('section')) + 1], w = document.querySelector('#nw .roll').getBoundingClientRect(), y = c.getBoundingClientRect().top - w.top; return { did: b.textContent, y: Math.round(y), tall: document.querySelector('#nw').matches('.tall') }; }, k);
    ok('  on to the next card, its own is ticked', at.did === 'Try again' && Math.abs(at.y - 28) < 6 && at.tall, at); const s = await stays(); ok('  nothing of it stays, and no window', s === 0 && !(await main(({ B }) => B.shows || B.S.rooms.some((r) => r.pages.length))), s);
  }
  ok('what was copied before is still there', await app.evaluate(({ clipboard }) => clipboard.readText()) === 'mine');

  if (!process.env.KINDS || process.env.KINDS === 'files') {
    // with pages of one's own
    await main(({ B }, l) => { for (const u of l) B.open(u); }, [own('a'), own('b')]); await until(() => main(({ B }) => /\/b$/.test(B.page()?.url) && !B.live.get(B.page().id).loading)); await wait(400);
    const mine = () => main(({ B }) => ({ on: B.page()?.url.slice(-1), n: B.room().pages.length, shows: B.shows })), news = async () => { if (await bar.$('#nw')) { await wait(1500); if (await bar.$('#nw.on')) return; } /* it may just be closing */ await bar.click('#puck', { button: 'right' }); await bar.waitForSelector('#ctx.on'); await bar.click('#ctx >> text=Settings'); await bar.waitForSelector('#st.on'); await wait(900); await bar.click('#st [data-tab=pc]'); await bar.waitForSelector('.leaf.in .r-pc'); await wait(300); await bar.click('.leaf.in [data-news]'); await bar.waitForSelector('#nw.on'); await wait(700); };
    await news(); await begin('scroll'); ok('scrolling goes through one’s own pages', (await mine()).n === 2); await DO.scroll(); ok('  done', await over()); await wait(300); ok('  another page is there', (await mine()).on === 'a', await mine()); await back(); ok('  afterwards the first one again', JSON.stringify(await mine()) === '{"on":"b","n":2,"shows":true}', await mine());
    // what goes wrong
    await begin('flick'); await go(700, 420); x('click', 3); ok('a quick click: it says to hold it longer', await has('longer')); x('mousedown', 3); await has('Move up'); await wait(200); x('mouseup', 3); ok('let go in the middle: once more', await has('Once more')); await wait(400); await DO.flick(); ok('  then it works', await over()); await back(); ok('  the own page is there again', JSON.stringify(await mine()) === '{"on":"b","n":2,"shows":true}', await mine());
    await begin('phone'); await main(({ B }) => { B.close(B.page().id); }); await bar.waitForSelector('#nw.on'); ok('the practice page closed: back to What’s new', !(await bar.$('#coach')) && await stays() === 0); await wait(900);
    await begin('hide'); await wait(500); await bar.evaluate(() => document.querySelector('#coach .back').click()); await bar.waitForSelector('#nw.on'); ok('back in the middle of it', await stays() === 0 && !(await bar.evaluate(() => document.querySelector('#cover').matches('.on')))); await wait(900);
    await begin('video'); await bar.evaluate(() => document.querySelector('#coach .stop').click()); await until(async () => !(await bar.$('#coach'))); await wait(500); ok('the x ends it, without What’s new', !(await bar.$('#nw')) && (await mine()).on === 'b' && await stays() === 0);
    await main(({ B }) => B.sink()); await until(async () => !(await mine()).shows); await news(); await begin('plus'); ok('from minimised windows', (await mine()).shows); await back(); ok('  they are minimised again', await until(async () => !(await mine()).shows), await mine()); await bar.keyboard.press('Escape'); await until(async () => !(await bar.$('#nw')));
    // closed in the middle of it
    await news(); await begin('flick'); await go(700, 400); await wait(600); ok('no errors', !errors.length, errors); await app.evaluate(() => { global.hummingbird.B.store.flush?.(); }); await wait(900);
    const file = fs.readFileSync(path.join(dir, 'browser.json'), 'utf8'), d2 = fresh(); ok('it is on record while it lasts', /practising/.test(file)); await app.close(); fs.writeFileSync(path.join(d2, 'browser.json'), file);
    const b2 = await launch(d2), left = await b2.main(({ B }) => [B.S.rooms.flatMap((r) => r.pages).map((p) => p.url).join(), B.S.practising]); ok('the next start has none of it', !/practice/.test(left[0]) && /\/b/.test(left[0]) && !left[1], left); await b2.app.close();
  } else { ok('no errors', !errors.length, errors); await app.close(); }
  srv.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
