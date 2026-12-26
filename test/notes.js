// Notes: cards that stay, from a sheet, a clip, a picture, words or a whole page; found again by filters; and back to the very place they came from.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
process.env.HUMMINGBIRD_CLIP = path.join(__dirname, 'fakeclip.sh');
const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
/* a plain PNG of one colour, made here so that nothing has to be fetched */
const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
const png = (w, h, c) => { const head = Buffer.alloc(13), row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, Buffer.from(c))]); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), part('IEND', Buffer.alloc(0))]); };
const RED = `data:image/png;base64,${png(320, 200, [216, 38, 47]).toString('base64')}`;
const LONG = 'You should feel the landing before you see it, and the light has to come from the side. '.repeat(9);
const PAGE = (top) => `<style>body{margin:0;font:18px/1.5 sans-serif;background:#fff}</style><meta property="og:title" content="A house on a hill"><div style="height:${top}px"></div><article><h1 id=h>A house on a hill</h1><p>${LONG}</p><p id=p style="width:420px">The long window looks at the trees we did not cut.</p><img id=i alt="Red wall" style="display:block" width=320 height=200 src="${RED}"><p>${LONG}</p></article><div style="height:2600px"></div>`;
const watch = {};
(async () => {
  const port = await sites.start(), data = fresh(), url = `http://uni.localhost:${port}/house`;
  /* from before there were cards, each site had one text */
  fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, notes: { 'old.example': 'Ask about the stair', 'empty.example': '  ' } }));
  let { app, bar, errors, main } = await launch(data);
  bar.setDefaultTimeout(6000); watch.errors = errors;
  const cards = () => main(({ notes }) => notes.data.cards), newest = async () => (await cards()).at(-1), file = (n) => path.join(data, 'notes', n);
  const at = (s) => bar.locator(`#notes ${s}`), all = (s) => at(s).count(), icon = '#track [data-t=note]', shot = (n) => process.env.SHOTS && bar.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
  const shown = () => bar.evaluate(() => [...document.querySelector('#notes').shadowRoot.querySelectorAll('#grid>.card:not(.off)')].map((e) => e.innerText.trim().split('\n')[0]));

  let c = (await cards())[0];
  ok('the text a site had is a card now', (await cards()).length === 1 && c.k === 'note' && c.x === 'Ask about the stair' && c.site === 'old.example' && c.url === 'https://old.example/', await cards());
  ok('and is gone from where it was', await main(({ B }) => !Object.keys(B.S.notes).length && B.S.noted['old.example'] === 1));

  // the sheet beside the bar
  await main(({ B }, u) => { B.open(u); }, url);
  const page = await until(() => app.windows().find((w) => w.url() === url)); await page.waitForLoadState(); await until(() => main(({ B }) => !B.live.get(B.page().id).loading));
  const fill = (top) => page.evaluate((h) => { document.documentElement.innerHTML = h; }, PAGE(top)); await fill(200);
  const id = await main(({ B }) => B.page().id);
  await bar.click(icon); await at('#col textarea').waitFor(); await wait(600); await shot('column');
  ok('the bar stays, with the sheet beside it', await bar.evaluate(() => { const b = document.querySelector('#bar').getBoundingClientRect(), s = document.querySelector('#notes').shadowRoot.querySelector('.sheet').getBoundingClientRect(); return document.querySelector('#bar').classList.contains('rail') && s.left > b.right && s.left < b.right + 40; }));
  await bar.keyboard.type('Two coats. 3 days between them'); ok('numbers can be typed, no tool opens', !(await bar.$('#bar.drill')) && await at('#col textarea').inputValue() === 'Two coats. 3 days between them');
  await bar.keyboard.press('Escape'); await until(async () => !(await bar.$('#notes'))); await bar.click(icon); await at('#col textarea').waitFor();
  ok('what was half written is still there', await at('#col textarea').inputValue() === 'Two coats. 3 days between them');
  await bar.keyboard.press('Control+Enter'); c = await until(async () => { const n = await newest(); return n.x?.startsWith('Two coats') && n; });
  ok('Ctrl and Enter keeps it, for this site and room', c && c.site === `uni.localhost:${port}` && c.r === await main(({ B }) => B.S.cur), c);
  await until(async () => (await all('#col .card')) === 1); ok('it is in the column, and the icon has its dot', (await all('#col .card')) === 1 && !!(await bar.$(`${icon} em`)));
  const write = async (t) => { const n = (await cards()).length; await at('.sheet textarea:visible').fill(t); await at('.sheet .go:visible').click(); return until(async () => { const l = await cards(); return l.length > n && l.at(-1); }); };
  c = await write('Saturday market\n- Fennel\n- Red lemons'); ok('lines with a dash become a list', c.k === 'todo' && c.t === 'Saturday market' && c.items.length === 2, c);
  c = await write('“Less is more.” - Mies'); ok('words in quotes become a quote', c.k === 'quote' && c.x === 'Less is more.' && c.by === 'Mies', c);
  c = await write('#d8262f #1f6fb5'); ok('colour codes become colours', c.k === 'colour' && c.cols.length === 2, c);

  // a whole page
  await at('#col .go').click(); c = await until(async () => { const n = await newest(); return n.k === 'page' && n; });
  ok('Save this page keeps its name, text and picture', c && c.t === 'A house on a hill' && /long window looks/.test(c.x) && c.small && c.url === url, c);
  ok('its colours are found', c?.c?.length > 0, c?.c);
  await wait(300); ok('and is not offered again', await at('#col .go').isHidden());
  await page.click('#h', { position: { x: 500, y: 4 } }).catch(() => {}); ok('a click on the page closes it', await until(async () => !(await bar.$('#notes'))));

  // words, a picture, and a page pulled onto the icon
  const pb = await page.locator('#p').boundingBox();
  await page.mouse.move(pb.x + 1, pb.y + 8); await page.mouse.down(); await page.mouse.move(pb.x + 380, pb.y + 8, { steps: 4 }); await page.mouse.up();
  await bar.waitForSelector('[data-sel=note]'); await bar.click('[data-sel=note]'); c = await until(async () => { const n = await newest(); return n.k === 'words' && n; });
  ok('selected words are a card with their place', c && /^The long/.test(c.x) && c.box.y > 200 && c.hold.t === c.x, c);
  await bar.locator('#kept .addt').waitFor(); await bar.locator('#kept .addt').fill('stair'); await bar.keyboard.press('Enter'); ok('it can be given a tag at once', await until(async () => (await newest()).tags.includes('stair'))); await shot('kept');
  await main(({ over }, [i, src]) => { over.webContents.send('bar', 'link-drag', { url: '', name: 'Red wall', image: src, id: i }); }, [id, RED]); await wait(200);
  const nb = await bar.locator(icon).boundingBox(); await main(({ over }, [x, y]) => { over.webContents.send('bar', 'pointer', x, y); }, [nb.x + 20, nb.y + 20]); await wait(100); ok('the icon waits for a picture', !!(await bar.$(`${icon}.want`)));
  await main(({ over }, [x, y]) => { over.webContents.send('bar', 'link-drop', x, y, false); }, [nb.x + 20, nb.y + 20]); c = await until(async () => { const n = await newest(); return n.k === 'picture' && n; });
  ok('a picture dragged from the page is kept whole', c && c.w === 320 && c.h === 200 && fs.existsSync(file(c.file)) && fs.existsSync(file(c.small)) && c.t === 'Red wall' && c.c.includes('#d8262f') && c.box.w === 320, c);

  // a clip
  const rect = () => main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(), r = B.window.rects()[0]; return { x: w.x - o.x + r.x, y: w.y - o.y + r.y }; });
  await bar.click('#track [data-t=clip]'); await bar.waitForSelector('#cover.on'); let r = await rect(); const h = await page.locator('#p').boundingBox();
  await bar.mouse.move(r.x + h.x + 60, r.y + h.y - 12); await bar.mouse.down(); await bar.mouse.move(r.x + h.x + 460, r.y + h.y + 60, { steps: 4 }); await bar.mouse.up(); await bar.waitForSelector('#snapnote'); await wait(700); await shot('snap');
  await bar.click('#snapnote'); c = await until(async () => { const n = await newest(); return n.k === 'shot' && n; });
  ok('a clip is saved with its page, place and words', c && c.url === url && c.box.w === 400 && /long window/.test(c.words) && c.hold?.t && fs.existsSync(file(c.file)), c);
  ok('and still waits in Clips', await main(({ B }) => B.S.clips.length === 1)); const clip = c, small = c.small;
  await main(({ does, notes }) => notes.does.noteClip(global.hummingbird.B.S.clips[0].id)); ok('saved twice it is one card', (await cards()).filter((x) => x.k === 'shot').length === 1 && (await newest()).id === clip.id && (await newest()).small !== small);

  // everything
  await main(({ notes }) => { const l = notes.data.cards; l.find((c) => c.k === 'quote').at -= 20 * 864e5; l.find((c) => c.k === 'todo').at -= 3 * 864e5; notes.save(); });
  await bar.click(icon); await at('#col .more').click(); await wait(1100); await shot('all');
  const total = (await cards()).length; ok('Everything shows every card', (await shown()).length === total, [await shown(), total]);
  ok('their pictures are drawn', await until(() => bar.evaluate(() => { const l = [...document.querySelector('#notes').shadowRoot.querySelectorAll('#grid .art img')]; return l.length >= 3 && l.every((i) => i.naturalWidth > 0); })));
  await at('[data-f=kind]').click(); await at('#drop [data-v=todo]').click(); await wait(200); ok('a kind is picked', (await shown()).join() === 'Saturday market', await shown());
  await at('#drop [data-v=quote]').click(); await wait(200); ok('a second kind adds to it', (await shown()).length === 2); await shot('kinds');
  await at('[data-f=colour]').first().click(); await wait(100); await bar.keyboard.press('Escape'); await at('#q').fill('red'); await wait(200); ok('and a word narrows it', (await shown()).length < 2, await shown());
  await bar.keyboard.press('Escape'); await wait(200); if (await all('#find .f')) await bar.keyboard.press('Escape'); await wait(200); ok('Esc shows everything again', (await shown()).length === total);
  await at('#q').fill('lemons'); await wait(200); ok('a line of a list is found', (await shown()).join() === 'Saturday market');
  await at('#q').fill('trees'); await wait(200); ok('so are the words in a shot and in a page', (await shown()).length === 3 && (await all('.found')) >= 1, await shown()); await shot('found');
  await at('#q').fill('-shots -pages trees'); await wait(200); ok('a minus leaves out', (await shown()).length === 1); await at('#q').fill('long ago'); await wait(200); ok('days can be typed', (await shown()).length === 0); await at('#q').fill(''); await wait(200);
  await at('.by').click(); await at('[data-by=kind]').click(); await wait(300); ok('arranged by kind, in groups', (await all('#grid>h2')) >= 6); await shot('groups'); await at('.by').click(); await at('[data-by=new]').click(); await wait(300);
  // collections
  await at('#q').fill('stair'); await wait(150); await at('#ckeep').click(); await at('#cname').fill('Stairs'); await bar.keyboard.press('Enter'); await wait(300);
  ok('a search becomes a collection that fills itself', await main(({ notes }) => notes.data.cols.length === 1 && notes.data.cols[0].F[0].v === 'stair') && (await shown()).length === 2, await shown());
  await at('[data-go="all:"]').click(); await wait(500);
  const drag = async (from, to) => { const a = await at(from).boundingBox(), b = await at(to).boundingBox(); await bar.mouse.move(a.x + 40, a.y + 30); await bar.mouse.down(); await bar.mouse.move(a.x + 60, a.y + 40, { steps: 3 }); await bar.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await wait(60); await shot('drag'); await bar.mouse.up(); await wait(500); };
  const todo = (await cards()).find((x) => x.k === 'todo'); await drag(`#grid [data-id=${todo.id}]`, '[data-go^="col:"]'); ok('a card dropped on a collection is in it', await main(({ notes }, i) => notes.data.cols[0].ids.includes(i), todo.id));
  await at(`#grid [data-id=${todo.id}] [data-tick="0"]`).click(); ok('a line is ticked off on the card', await until(async () => (await cards()).find((x) => x.k === 'todo').items[0][1] === 1));
  await at(`#grid [data-id=${clip.id}]`).click({ modifiers: ['Control'] }); await at(`#grid [data-id=${todo.id}]`).click({ modifiers: ['Control'], position: { x: 10, y: 10 } }); await at('#picked .addt').fill('Thursday'); await bar.keyboard.press('Enter');
  ok('several get a tag at once', await until(async () => (await cards()).filter((x) => x.tags.includes('thursday')).length === 2));
  await drag(`#grid [data-id=${todo.id}]`, '[data-drop="gone:"]'); ok('let go, it waits', await until(async () => (await cards()).find((x) => x.k === 'todo').gone > 0) && (await shown()).length === total - 1); await at('#say button').click(); await wait(300); ok('and comes back with Undo', (await shown()).length === total && !(await cards()).find((x) => x.k === 'todo').gone);
  // one card
  await at(`#grid [data-id=${clip.id}]`).click({ button: 'right' }); await bar.waitForSelector('#ctx.on'); ok('right-click has what no click does', (await bar.locator('#ctx .mi').allInnerTexts()).join() === 'Details and tags,Copy', await bar.locator('#ctx .mi').allInnerTexts());
  await bar.click('#ctx .mi'); await at('.big').waitFor(); await wait(500); await shot('open'); await at('#mine').fill('For the lecture'); ok('own words are kept', await until(async () => (await cards()).some((x) => x.mine === 'For the lecture'))); await bar.keyboard.press('Escape'); ok('Esc closes only the card', (await at('#open').isHidden()) && (await all('#grid .card')) > 0);
  await at('#look').click(); await at('#pile .card').waitFor(); await wait(300); await shot('back'); await bar.keyboard.press('ArrowRight'); await wait(400); ok('old cards come by to keep or let go', /all for today/.test(await at('#back h2').innerText())); await bar.keyboard.press('Escape');

  // back to the place
  await fill(900); await page.evaluate(() => scrollTo(0, 0)); // the page has moved since
  await at(`#grid [data-id=${clip.id}]`).click();
  ok('a click on a shot closes Notes and shows its page', await until(async () => !(await bar.$('#notes'))) && await main(({ B }, i) => B.S.cur && B.page().id === i, id));
  const lit = () => page.evaluate(() => { const s = document.getElementById('hummingbird-spot'), p = document.querySelector('#p')?.getBoundingClientRect(); return s && p && { y: p.top, H: innerHeight }; });
  let seen = await until(lit, 4000); ok('at the place it was taken, although the page has changed', seen && seen.y > 40 && seen.y < seen.H - 40, seen); await wait(500);
  if (process.env.SHOTS) await main(async ({ B }, f) => { const img = await B.live.get(B.page().id).wc.capturePage(); process.getBuiltinModule('fs').writeFileSync(f, img.toPNG()); }, `${process.env.SHOTS}/spot.png`);
  ok('the light goes out by itself', await until(async () => !(await lit()), 5000));
  await main(({ B }, i) => B.close(i), id); await wait(300);
  await main(({ notes }, i) => notes.visit(i), clip.id); ok('a closed page is opened again', await until(() => main(({ B }, u) => B.page()?.url === u, url)));

  // files
  await bar.click(icon); await at('#col textarea').waitFor();
  let n0 = (await cards()).length; const webp = await bar.evaluate(() => { const k = document.createElement('canvas'); k.width = 300; k.height = 100; const g = k.getContext('2d'); g.fillStyle = '#1f6fb5'; g.fillRect(0, 0, 300, 100); return k.toDataURL('image/webp'); });
  await main(({ notes }, s) => notes.does.noteFile(s, 'Blue.webp'), webp); c = await newest(); ok('a picture of another kind is kept too', (await cards()).length === n0 + 1 && c.t === 'Blue' && /\.webp$/.test(c.file) && c.w === 300 && fs.existsSync(file(c.small)), c);
  ok('something that is no picture is not', await main(({ notes }) => notes.does.noteFile('data:text/plain;base64,aGVsbG8=', 'x.txt')) === null);
  await main(({ notes }, i) => notes.does.noteGo([i]), c.id); await main(({ notes }) => notes.does.noteEmpty()); await wait(200); ok('emptied, its files are gone', !fs.existsSync(file(c.file)) && !fs.existsSync(file(c.small)) && (await cards()).length === n0);
  await bar.keyboard.press('Escape'); await until(async () => !(await bar.$('#notes')));

  // what is on a picture
  const BIRD = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, '../src/ui/birds/blue.png')).toString('base64')}`;
  const url2 = `http://uni.localhost:${port}/shop`; await main(({ B }, u) => { B.open(u); }, url2); const page2 = await until(() => app.windows().find((w) => w.url() === url2)); await page2.waitForLoadState(); await until(() => main(({ B }) => !B.live.get(B.page().id).loading));
  await page2.evaluate((src) => { document.title = 'A small thing'; document.body.innerHTML = `<div style="position:relative;width:300px;height:300px;margin:60px"><img width=300 height=300 src="${src}"><div style="position:absolute;inset:0"></div></div><a id=far href="/two" style="font-size:30px">The second page</a>`; }, BIRD); await wait(300);
  const rows = async () => { await bar.waitForSelector('#ctx.on'); await wait(150); return (await bar.locator('#ctx .mi').allInnerTexts()).map((x) => x.trim()); };
  await page2.mouse.click(200, 200, { button: 'right' }); let l = await rows(); ok('right-click on a picture adds it, also when something lies over it', l[0] === 'Add picture to Notes' && l.includes('Add page to Notes'), l);
  await bar.locator('#ctx .mi', { hasText: 'Add picture to Notes' }).click(); await bar.locator('#saved .x').first().waitFor({ timeout: 15000 }); c = await newest(); await shot('tags');
  ok('its tags come by themselves, each with a cross', c.k === 'picture' && c.tags.length > 0 && c.v && (await bar.locator('#saved .x').count()) === c.tags.length, c.tags);
  const gone = c.tags[0]; await bar.locator('#saved .x').first().click(); ok('a cross takes a tag off', await until(async () => !(await newest()).tags.includes(gone)));
  await main(({ notes }, i) => { delete notes.get(i).v; return notes.look(i); }, c.id); ok('and it does not come back when the picture is looked at again', !(await newest()).tags.includes(gone) && (await newest()).no.includes(gone), await newest().then((x) => x.tags));
  await page2.click('#far', { button: 'right' }); l = await rows(); ok('right-click on a link adds it', l.includes('Add to Notes'), l); await bar.locator('#ctx .mi', { hasText: 'Add to Notes' }).click();
  ok('its card gets the name of the page behind it', await until(async () => { const n = await newest(); return n.k === 'page' && n.url.endsWith('/two') && !n.bare && /\/two/.test(n.t); }), await newest());
  const words = await main(({ notes }) => { const cards = notes.data.cards.filter((o) => o.v), i = notes.sight.words.row.get('sofa'), n = notes.find(['couch', 'potrait', 'zzzz']); return { n, i, cards: cards.length, room: (n.couch.tags || []).includes('sofa') }; });
  ok('a word is understood by its other names, and with a letter wrong', words.room && words.n.potrait.meant === 'portrait' && !words.n.zzzz.ids.length && !words.n.zzzz.meant, words.n);
  ok('the eye closes when there is nothing more to see', await until(() => main(({ notes }) => !notes.sight.eye), 20000));

  // everything in a window of its own
  await bar.click(icon); await at('#col .more').click(); await at('#win').waitFor(); await wait(900); let w0 = await at('#win').boundingBox(); const b0 = await bar.locator('#bar').boundingBox();
  ok('Everything is a window beside the bar, not the whole screen', w0.width < 1440 * 0.8 && w0.x >= b0.x + b0.width, [w0, b0]);
  const g = await at('#grip').boundingBox(); await bar.mouse.move(g.x + 12, g.y + 12); await bar.mouse.down(); await bar.mouse.move(g.x - 128, g.y - 60, { steps: 5 }); await bar.mouse.up(); await wait(300);
  await at('#end').click(); await until(async () => !(await bar.$('#notes'))); await bar.click(icon); await at('#col .more').click(); await at('#win').waitFor(); await wait(900); const w1 = await at('#win').boundingBox(); ok('its size can be changed, and is remembered', Math.abs(w0.width - w1.width - 140) < 8, [w0.width, w1.width]);
  const n1 = (await shown()).length, one = `#grid [data-id=${c.id}]`; await at(one).scrollIntoViewIfNeeded(); await at(one).hover(); await at(`${one} .off_`).click(); ok('the cross on a card removes it', await until(async () => (await shown()).length === n1 - 1) && (await cards()).find((x) => x.id === c.id).gone > 0);
  await at('#say button').click(); ok('and Undo brings it back', await until(async () => (await shown()).length === n1));
  await at(one).focus(); await bar.keyboard.press('Delete'); ok('the Delete key removes one too', await until(async () => (await shown()).length === n1 - 1)); await at('#say button').click(); await wait(300);
  await at('#often button').first().click(); await wait(300); ok('a tag in the row filters', (await shown()).length < n1 && (await all('#find .f')) === 1, await shown()); await at('#find .f').click(); await wait(300);
  await at('#end').click(); await until(async () => !(await bar.$('#notes'))); n0 = (await cards()).length;
  // the private room
  await main(({ B, notes }) => { B.S.rooms.push({ id: 'pr', name: 'Private', icon: 'lock', color: '#8e6bf2', sites: [], pages: [], panes: [], focus: 0, closed: [], secret: true }); B.S.cur = 'pr'; notes.put({ k: 'note', x: 'kept on purpose' }); B.S.cur = B.S.rooms[0].id; B.S.rooms.pop(); }); ok('a card from the private room doesn’t name it', (await newest()).r === undefined || (await newest()).r === '');
  await main(({ notes }) => notes.leave()); ok('the cards leave memory', await main(({ notes }) => notes.store === null));
  ok('no errors', !errors.length, errors);
  await app.close();
  ({ app, bar, errors, main } = await launch(data)); ok('everything is there after a restart', await main(({ notes }) => notes.data.cards.length) === n0 + 1 && await main(({ notes }) => notes.data.cols[0].t) === 'Stairs');
  await app.close(); sites.stop(); done();
})().catch((e) => { console.error(e, watch.errors); process.exit(1); });
