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
  const goes = async (r) => { await bar.keyboard.press('Escape'); await until(async () => !(await bar.$('#notes'))); if (r) { await main(({ B }, i) => B.enter(i), r); await wait(400); } await bar.click(icon); await at('#col textarea').waitFor(); return at('#col textarea').inputValue(); }, home = await main(({ B }) => B.S.cur); // what is half written in the private room
  ok('the private room has a sheet of its own', await goes('private') === ''); await bar.keyboard.type('hushed words'); await wait(150); ok('which waits there as well', await goes() === 'hushed words'); ok('but never on the disk', await main(({ notes }) => notes.data.draft) === 'Two coats. 3 days between them' && await main(({ notes }) => { notes.flush(); return !process.getBuiltinModule('fs').readFileSync(notes.store.file, 'utf8').includes('hushed'); }));
  ok('and in no other room', await goes(home) === 'Two coats. 3 days between them'); ok('and is gone once the room was left', await goes('private') === ''); await goes(home); await until(() => main(({ B }) => !B.live.get(B.page().id).loading));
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
  await bar.waitForSelector('#ctx.by'); await bar.click('#ctx [aria-label="Add to Notes"]'); c = await until(async () => { const n = await newest(); return n.k === 'words' && n; });
  ok('selected words are a card with their place', c && /^The long/.test(c.x) && c.box.y > 200 && c.hold.t === c.x, c);
  await bar.locator('#kept .addt').waitFor({ timeout: 25000 }); await bar.locator('#kept .addt').fill('stair'); await bar.keyboard.press('Enter'); ok('it can be given a tag at once', await until(async () => (await newest()).tags.includes('stair'))); await bar.keyboard.type('room 12'); await bar.keyboard.press('Enter'); ok('also one with a number, which opens no tool', await until(async () => (await newest()).tags.includes('room 12'), 1500) && !(await bar.$('#bar.drill')), (await newest()).tags); await shot('kept');
  await main(({ over }, [i, src]) => { over.webContents.send('bar', 'link-drag', { url: '', name: 'Red wall', image: src, id: i }); }, [id, RED]); await wait(200);
  const nb = await bar.locator(icon).boundingBox(); await main(({ over }, [x, y]) => { over.webContents.send('bar', 'pointer', x, y); }, [nb.x + 20, nb.y + 20]); await wait(100); ok('the icon waits for a picture', !!(await bar.$(`${icon}.want`)));
  await main(({ over }, [x, y]) => { over.webContents.send('bar', 'link-drop', x, y, false); }, [nb.x + 20, nb.y + 20]); c = await until(async () => { const n = await newest(); return n.k === 'picture' && n; });
  ok('a picture dragged from the page is kept whole', c && c.w === 320 && c.h === 200 && fs.existsSync(file(c.file)) && fs.existsSync(file(c.small)) && c.t === 'Red wall' && c.c.includes('#d8262f') && c.box.w === 320, c);

  // a clip
  const rect = () => main(({ B, over }) => { const w = B.window.win.getContentBounds(), o = over.getBounds(), r = B.window.rects()[0]; return { x: w.x - o.x + r.x, y: w.y - o.y + r.y }; });
  await bar.click('#track [data-t=clip]'); await bar.waitForSelector('#cover.on'); let r = await rect(); const h = await page.locator('#p').boundingBox();
  await bar.mouse.move(r.x + h.x + 60, r.y + h.y - 12); await bar.mouse.down(); await bar.mouse.move(r.x + h.x + 460, r.y + h.y + 60, { steps: 4 }); await bar.mouse.up(); await bar.waitForSelector('#snapnote'); await wait(700); await shot('snap');
  await bar.click('#snapnote'); await until(() => bar.$('#kept')); ok('the little picture makes room for the card', !(await bar.$('#snap,#snapshut'))); c = await until(async () => { const n = await newest(); return n.k === 'shot' && n; });
  ok('a clip is saved with its page, place and words', c && c.url === url && c.box.w === 400 && /long window/.test(c.words) && c.hold?.t && fs.existsSync(file(c.file)), c);
  ok('and still waits in Clips', await main(({ B }) => B.S.clips.length === 1)); const clip = c, small = c.small;
  await main(({ does, notes }) => notes.does.noteClip(global.hummingbird.B.S.clips[0].id)); ok('saved twice it is one card', (await cards()).filter((x) => x.k === 'shot').length === 1 && (await newest()).id === clip.id && (await newest()).small !== small);

  // everything
  await main(({ notes }) => { const l = notes.data.cards; l.find((c) => c.k === 'quote').at -= 20 * 864e5; l.find((c) => c.k === 'todo').at -= 3 * 864e5; notes.save(); });
  await bar.click(icon); await at('#col .more').click(); await wait(1100); await shot('all');
  await main(({ over }) => over.webContents.send('bar', 'card', { id: 'x', text: 'A question', buttons: ['Fine'], stay: true })); await wait(400); { const [c, w] = [await bar.locator('#cards').boundingBox(), await at('#win').boundingBox()]; ok('a question does not cover the search of Notes', c.x >= w.x + w.width || c.x + c.width <= w.x || c.y >= w.y + w.height || c.y + c.height <= w.y, [c, w]); } await bar.evaluate(() => document.querySelector('.card[data-id=x]').remove());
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
  // folders
  await at('#q').fill('stair'); await wait(150); await at('#ckeep').click(); await bar.fill('#fname', 'Stairs'); await wait(200); await shot('newfolder'); await bar.keyboard.press('Enter'); await wait(500);
  ok('a search becomes a folder that fills itself', await main(({ notes }) => notes.data.cols.length === 1 && notes.data.cols[0].F[0].v === 'stair') && (await shown()).length === 2, await shown());
  await at('[data-go="all:"]').click(); await wait(500);
  const drag = async (from, to) => { await at(from).evaluate((e) => e.scrollIntoView({ block: 'center' })); await wait(100); const a = await at(from).boundingBox(), b = await at(to).boundingBox(); await bar.mouse.move(a.x + 40, a.y + 30); await bar.mouse.down(); await bar.mouse.move(a.x + 60, a.y + 40, { steps: 3 }); await bar.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await wait(60); await shot('drag'); await bar.mouse.up(); await wait(500); };
  const todo = (await cards()).find((x) => x.k === 'todo'); await drag(`#grid [data-id=${todo.id}]`, '[data-go^="col:"]'); ok('a card dropped on a folder is in it', await main(({ notes }, i) => notes.data.cols[0].ids.includes(i), todo.id));
  await at(`#grid [data-id=${todo.id}] [data-tick="0"]`).click(); ok('a line is ticked off on the card', await until(async () => (await cards()).find((x) => x.k === 'todo').items[0][1] === 1));
  await at(`#grid [data-id=${clip.id}]`).click({ modifiers: ['Control'] }); await at(`#grid [data-id=${todo.id}]`).click({ modifiers: ['Control'], position: { x: 10, y: 10 } }); await at('#picked .addt').fill('Thursday'); await bar.keyboard.press('Enter');
  ok('several get a tag at once', await until(async () => (await cards()).filter((x) => x.tags.includes('thursday')).length === 2));
  // a card gets tags by itself while someone writes one on it: both stay, and nobody took the others off
  const quiet = () => until(() => main(({ notes }) => !notes.held), 60000); await quiet(); await wait(300);
  await main(({ notes }, i) => { const o = notes.get(i); o.tags = [...o.tags, 'seaside']; o.auto = [...(o.auto || []), 'seaside']; }, todo.id);
  await at(`#grid [data-id=${todo.id}]`).click({ modifiers: ['Control'], position: { x: 10, y: 10 } }); await at('#picked .addt').fill('Harbour'); await bar.keyboard.press('Enter');
  const two_ = await until(async () => { const o = (await cards()).find((x) => x.id === todo.id); return o.tags.includes('harbour') && o; }); ok('a tag that came by itself meanwhile stays beside the written one', two_.tags.includes('seaside') && !two_.no?.includes('seaside') && !two_.mark.includes('seaside') && two_.mark.includes('harbour'), two_);
  ok('and is shown', await until(async () => (await at('#often').textContent()).includes('seaside') || (await bar.evaluate(() => document.querySelector('#notes').shadowRoot.textContent)).includes('seaside')));
  await main(({ notes }, i) => { const o = notes.get(i); notes.edit(i, { tags: o.tags.filter((t) => !['seaside', 'harbour'].includes(t)) }); delete o.no; notes.send('note-seen', [{ id: i, tags: [...o.tags] }]); }, todo.id); await wait(300);
  const tagged = async () => JSON.stringify((await cards()).map((x) => x.tags)), tags0 = await tagged(), menuOn = () => until(() => bar.$('#ctx.on'));
  await wait(300); if (!(await at('#drop [data-v=thursday]').count())) await at('.fc[data-f=tag]').click(); await at('#drop [data-v=thursday]').click({ button: 'right' }); await menuOn(); await wait(200); await bar.click('#ctx .mi:has-text("Remove from all cards")');
  ok('a tag is taken off every card', await until(async () => !(await cards()).some((x) => x.tags.includes('thursday')))); await at('#say button').click(); ok('and Undo puts it back at its place', await until(async () => await tagged() === tags0), [tags0, await tagged()]); if (await at('.fc[data-f=tag][aria-expanded=true]').count()) await at('.fc[data-f=tag]').click(); await wait(200);
  await drag(`#grid [data-id=${todo.id}]`, '[data-drop="gone:"]'); ok('let go, it waits', await until(async () => (await cards()).find((x) => x.k === 'todo').gone > 0) && (await shown()).length === total - 1); await at('#say button').click(); await wait(300); ok('and comes back with Undo', (await shown()).length === total && !(await cards()).find((x) => x.k === 'todo').gone);
  // one card
  await at(`#grid [data-id=${clip.id}]`).click({ button: 'right' }); await bar.waitForSelector('#ctx.on'); ok('right-click has what no click does', (await bar.locator('#ctx>.mi').allInnerTexts()).join() === 'Details and tags,Copy', await bar.locator('#ctx>.mi').allInnerTexts());
  await bar.click('#ctx>.mi'); await at('.big').waitFor(); await wait(500); await shot('open'); await at('#mine').fill('For the lecture'); ok('own words are kept', await until(async () => (await cards()).some((x) => x.mine === 'For the lecture'))); await bar.keyboard.press('Escape'); ok('Esc closes only the card', (await at('#open').isHidden()) && (await all('#grid .card')) > 0);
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
  const rows = async () => { await bar.waitForSelector('#ctx.on'); await wait(150); return (await bar.locator('#ctx .rw button, #ctx .mi').allInnerTexts()).map((x) => x.trim()); };
  await page2.mouse.click(200, 200, { button: 'right' }); let l = await rows(); ok('right-click on a picture adds it, also when something lies over it', l.join() === 'Copy,Notes,Clips,Download,This page' && !!(await bar.$('#ctx .in [aria-label="Put in Stairs"]')), l);
  await bar.locator('#ctx .rw [aria-label="Add to Notes"]').first().click(); await bar.locator('#saved .x').first().waitFor({ timeout: 15000 }); c = await newest(); await shot('tags');
  ok('its tags come by themselves, each with a cross', c.k === 'picture' && c.tags.length > 0 && c.v && (await bar.locator('#saved .x').count()) === c.tags.length, c.tags);
  const gone = c.tags[0]; await bar.locator('#saved .x').first().click(); ok('a cross takes a tag off', await until(async () => !(await newest()).tags.includes(gone)));
  await main(({ notes }, i) => { delete notes.get(i).v; return notes.look(i); }, c.id); ok('and it does not come back when the picture is looked at again', !(await newest()).tags.includes(gone) && (await newest()).no.includes(gone), await newest().then((x) => x.tags));
  await page2.click('#far', { button: 'right' }); l = await rows(); ok('right-click on a link adds it', l.includes('Notes'), l); await bar.locator('#ctx .rw [aria-label="Add to Notes"]').click();
  ok('its card gets the name of the page behind it', await until(async () => { const n = await newest(); return n.k === 'page' && n.url.endsWith('/two') && !n.bare && /\/two/.test(n.t); }), await newest());
  const words = await main(({ notes }) => { const cards = notes.data.cards.filter((o) => o.v), i = notes.sight.words.row.get('sofa'), n = notes.find(['couch', 'potrait', 'zzzz']); return { n, i, cards: cards.length, room: (n.couch.tags || []).includes('sofa') }; });
  ok('a word is understood by its other names, and with a letter wrong', words.room && words.n.potrait.meant === 'portrait' && !words.n.zzzz.ids.length && !words.n.zzzz.meant, words.n);
  // sites that make it hard: no HTML from scripts, what they are far down in the page, or only shown once they run
  const PIC = fs.readFileSync(path.join(__dirname, '../src/ui/birds/blue.png')), hard = require('http').createServer((q, r) => {
    if (q.url === '/blue.png') return r.end(PIC);
    if (q.url === '/shut') { r.statusCode = 403; r.setHeader('content-type', 'text/html'); return r.end('<title>Just a moment</title>'); }
    r.setHeader('content-type', 'text/html; charset=utf-8'); r.setHeader('content-security-policy', "require-trusted-types-for 'script'");
    const body = `<article>${'<p>This channel has songs about the sea, and more to read for everybody who likes it.</p>'.repeat(12)}</article>`;
    r.end(q.url === '/late' ? `<title>Wait</title><body>${body}<script>document.title = 'Songs of the sea'; document.head.insertAdjacentElement('beforeend', Object.assign(document.createElement('meta'), { name: 'twitter:image', content: '/blue.png' }))</script>` : `<!doctype html><script>var a = "${'x'.repeat(9e5)}"</script><title>Vicente</title>${q.url === '/plain' ? '' : '<meta property="og:image" content="/blue.png">'}<body>${body}`);
  });
  await new Promise((r) => hard.listen(0, '127.0.0.1', r)); const tube = `http://tube.localhost:${hard.address().port}`;
  const linked = async (u) => { await main(async ({ notes }, x) => { const o = await notes.does.noteLink(x, 'a link'); await notes.does.noteLook(o.id); }, tube + u); return newest(); };
  c = await linked('/channel'); ok('a site that names itself late, and lets no script write HTML, comes with its picture and tags', c.t === 'Vicente' && c.w === 168 && c.tags.length > 0, c);
  c = await linked('/late'); ok('one that shows itself only once it runs is looked at', c.t === 'Songs of the sea' && c.w === 168 && c.tags.length > 0, c);
  c = await linked('/shut'); ok('one that lets nobody in still has a tag', c.t === 'a link' && !c.small && c.tags.length === 1, c);
  await main(({ B }, u) => { B.open(u); }, `${tube}/plain`); await until(() => main(({ B }) => /plain$/.test(B.page().url) && !B.live.get(B.page().id).loading)); await wait(300);
  c = await main(({ B, notes }) => notes.does.notePage(B.page().id)); ok('a page without a picture of its own is kept as it looks', c.w > 300 && /songs about the sea/.test(c.x), c);
  c = await main(async ({ B, notes }) => { const { id } = B.page(); const q = B.open(B.page().url.replace(/[^/]*$/, 'elsewhere')); await new Promise((r) => setTimeout(r, 900)); const r = await Promise.race([notes.does.notePage(id), new Promise((r) => setTimeout(r, 9000))]); B.close(q.id); B.show(id); return r; }); ok('also while another page is on screen', c?.w > 300, c); await wait(300);
  await main(({ B }, u) => { B.open(u); }, `${tube}/first`); const moves = await until(() => app.windows().find((w) => w.url().endsWith('/first'))); await moves.waitForLoadState(); await moves.evaluate(() => { history.pushState({}, '', '/second'); document.title = 'The second song'; }); await wait(300);
  c = await main(({ B, notes }) => notes.does.notePage(B.page().id)); ok('what a page said about the one before it is not believed', c.url.endsWith('/second') && c.t === 'The second song' && c.w !== 168, c);
  await main(({ B }) => { B.open('http://127.0.0.1:9/gone'); }); await until(() => main(({ B }) => B.live.get(B.page().id)?.err));
  c = await main(async ({ B, notes }) => { const id = B.page().id, r = await notes.does.notePage(id); if (r) notes.does.dropNote?.(r.id); B.close(id); return r; }); ok('a page that did not open can be kept too', c?.url === 'http://127.0.0.1:9/gone', c);
  await main(({ notes }) => { const o = notes.data.cards.find((x) => x.url?.endsWith('/channel')); for (const k of ['file', 'small', 'v']) delete o[k]; o.tags = []; });

  ok('the eye closes when there is nothing more to see', await until(() => main(({ notes }) => !notes.sight.eye), 20000));

  // the column: a search in all notes, and cards that lie on each other
  await bar.click(icon); await at('.deck .card').first().waitFor(); await wait(700); const tops = () => at('.deck .card').evaluateAll((e) => e.map((x) => Math.round(x.getBoundingClientRect().top))), tall = () => at('.deck .card').evaluateAll((e) => e.map((x) => x.offsetHeight));
  let t0 = await tops(); const high = await tall(); ok('the cards of a site lie on each other, the newest shows most', t0.length === 5 && t0[1] - t0[0] === 92 && t0.slice(2).every((y, k) => y - t0[k + 1] === 48), t0);
  ok('folded, each says what it is', await at('.deck .strip b').evaluateAll((l) => l.length === 5 && l.every((e) => e.textContent.trim() && getComputedStyle(e.closest('.strip')).opacity === '1')));
  ok('an older card without its picture gets it now', await until(async () => (await cards()).find((x) => x.url?.endsWith('/channel')).small, 15000)); await wait(500);
  const dk = await at('.deck').boundingBox(), fanned = (t) => t.every((y, k) => !k || y - t[k - 1] === high[k - 1] + 12); await bar.mouse.move(dk.x + 60, t0[1] + 12, { steps: 3 }); await wait(700); const t1 = await tops(); await shot('fan'); ok('with the pointer on one they all open', fanned(t1), [t1, high]); ok('and the one under it doesn’t move', Math.abs(t1[1] - t0[1]) <= 1, [t0, t1]);
  await bar.mouse.wheel(0, 4000); await wait(400); const t2 = await tops(); ok('they can be scrolled through', t2[4] < t1[4] && t2[4] + high[4] <= 860 && fanned(t2), [t1, t2]); await bar.mouse.wheel(0, -4000); await wait(500); ok('and stay open while they are scrolled', fanned(await tops()), await tops());
  const fb = await at('.find').boundingBox(); await bar.mouse.move(fb.x + 60, fb.y + 20, { steps: 6 }); await wait(900); ok('they fold when the pointer goes to the search', (await tops()).join() === t0.join(), [t0, await tops()]);
  await bar.mouse.move(dk.x + 60, t0[2] + 12, { steps: 3 }); await wait(700); ok('and open again', fanned(await tops()), await tops());
  await bar.mouse.move(1200, 780, { steps: 3 }); await wait(900); ok('they close when the pointer leaves', (await tops()).join() === t0.join(), [t0, await tops()]);
  ok('the search stands above the sheet', (await at('.find').boundingBox()).y < (await at('#col .sheet').boundingBox()).y); await at('#cq').fill('saturday'); await wait(400); ok('it finds notes of every site', (await at('.deck .card').count()) === 1 && /Saturday market/.test(await at('.deck .card').innerText()) && (await at('.more').innerText()) === 'See all 1');
  await bar.keyboard.press('Enter'); await at('#win').waitFor(); await wait(500); ok('Enter shows what was found in the window', (await shown()).join() === 'Saturday market' && (await at('#q').inputValue()) === 'saturday'); await at('#end').click(); await until(async () => !(await bar.$('#notes')));

  // everything in a window of its own
  await bar.click(icon); await at('#col .more').click(); await at('#win').waitFor(); await wait(900); let w0 = await at('#win').boundingBox(); const b0 = await bar.locator('#bar').boundingBox();
  ok('Everything is a window beside the bar, not the whole screen', w0.width < 1440 * 0.8 && w0.x >= b0.x + b0.width, [w0, b0]);
  const g = await at('#grip').boundingBox(); await bar.mouse.move(g.x + 12, g.y + 12); await bar.mouse.down(); await bar.mouse.move(g.x - 128, g.y - 60, { steps: 5 }); await bar.mouse.up(); await wait(300);
  await at('#end').click(); await until(async () => !(await bar.$('#notes'))); await bar.click(icon); await at('#col .more').click(); await at('#win').waitFor(); await wait(900); const w1 = await at('#win').boundingBox(); ok('its size can be changed, and is remembered', Math.abs(w0.width - w1.width - 140) < 8, [w0.width, w1.width]);
  const n1 = (await shown()).length, one = `#grid [data-id=${c.id}]`; await at(one).scrollIntoViewIfNeeded(); await at(one).hover(); await at(`${one} .off_`).click(); ok('the cross on a card removes it', await until(async () => (await shown()).length === n1 - 1) && (await cards()).find((x) => x.id === c.id).gone > 0);
  await at('#say button').click(); ok('and Undo brings it back', await until(async () => (await shown()).length === n1));
  await at(one).focus(); await bar.keyboard.press('Delete'); ok('the Delete key removes one too', await until(async () => (await shown()).length === n1 - 1));
  await at('[data-go="gone:"]').click(); await wait(300); await at('#rid').dblclick(); await until(() => bar.$('#ctx.on')); await wait(200); ok('Delete forever asks first, also on a double click', /Delete 1 card forever.*Keep it/s.test(await bar.textContent('#ctx')) && (await cards()).some((x) => x.gone)); await wait(500); await bar.click('#ctx .mi:has-text("Keep it")'); ok('and Keep it keeps them', (await cards()).some((x) => x.gone));
  await at('#say button').click(); await wait(300); await at('[data-go="all:"]').click(); await wait(300);
  await at('#often button').first().click(); await wait(300); ok('a tag in the row filters', (await shown()).length < n1 && (await all('#find .f')) === 1, await shown()); await at('#find .f').click(); await wait(300);
  await at('#end').click(); await until(async () => !(await bar.$('#notes')));

  // what somebody in a hurry, or with odd things, does
  await main(({ B }, u) => { B.open(u); }, `${tube}/hurry`); await until(() => main(({ B }) => /hurry$/.test(B.page().url) && !B.live.get(B.page().id).loading));
  n0 = (await cards()).length; await bar.click(icon); await at('#col textarea').waitFor(); await wait(500); await at('#col textarea').fill('Blue door, Zumthor, for أحمد'); await at('#col textarea').press('Control+Enter'); await bar.keyboard.press('Control+Enter'); await wait(900); ok('Keep pressed twice doesn’t keep the page as well', (await cards()).length === n0 + 1, (await cards()).slice(n0));
  await at('#col textarea').fill(`${tube}/typed`); await at('#col .go').click(); c = await until(async () => { const o = await newest(); return o.small && o.a && o; }, 15000); ok('a typed address gets its picture and tags', c?.t === 'Vicente' && c.tags.length > 0, await newest());
  await wait(600); await at('#col textarea').fill(`${tube}/typed`); await at('#col .go').click(); await wait(700); ok('and is one card, also the second time', (await cards()).filter((o) => o.url?.endsWith('/typed')).length === 1);
  await at('#cq').fill('zumthor'); await wait(400); await at('.deck .card').first().click(); await at('.big').waitFor(); await wait(400); await bar.keyboard.press('Escape'); await wait(400); ok('a search stays when a card found by it closes', (await at('#cq').inputValue()) === 'zumthor' && (await at('.deck .card').count()) === 1, await at('.deck .card').allInnerTexts());
  await at('#cq').fill('blue'); await wait(300); ok('a colour finds the notes that say it too', /Blue door/.test((await at('.deck .card').allInnerTexts()).join())); await at('#cq').fill('احمد'); await wait(300); ok('Arabic is found as people type it', /Blue door/.test((await at('.deck .card').allInnerTexts()).join()));
  const long = 'word '.repeat(20000); await at('#cq').fill(''); await wait(200); await at('#col textarea').fill(long); await wait(200); ok('a long text is not cut', (await main(({ notes }) => notes.data.draft.length)) === long.length); await at('#col textarea').fill(''); await bar.keyboard.press('Escape'); await until(async () => !(await bar.$('#notes')));
  c = await linked('/both'); await main(({ B }, u) => { B.open(u); }, `${tube}/both`); await until(() => main(({ B }) => /both$/.test(B.page().url) && !B.live.get(B.page().id).loading)); const said = (c.x || '').length, had = fs.readdirSync(path.join(data, 'notes')).length;
  await main(({ B, notes }) => notes.does.notePage(B.page().id)); await wait(200); c = (await cards()).filter((o) => o.url?.endsWith('/both')); ok('a page kept from a link gets its text when it is kept itself, and no picture is left over', c.length === 1 && c[0].x.length > said && /songs about the sea/.test(c[0].x) && fs.readdirSync(path.join(data, 'notes')).length === had, [said, c.map((o) => o.x?.length), had]);
  const draw = (f) => bar.evaluate((code) => { const k = Object.assign(document.createElement('canvas'), { width: 60, height: 40 }), g = k.getContext('2d'); (0, eval)(code)(g); return k.toDataURL(code.includes('jpeg') ? 'image/jpeg' : 'image/png'); }, f.toString());
  const top = (id_) => main(({ notes }, i) => { const { nativeImage } = process.getBuiltinModule('module').createRequire(process.getBuiltinModule('path').join(process.cwd(), 'x.js'))('electron'), b = nativeImage.createFromPath(notes.file(notes.get(i).small)).toBitmap(); return [b[2], b[1], b[0]]; }, id_);
  c = await main(({ notes }, s) => notes.does.noteFile(s, 'Logo.png'), await draw((g) => { g.fillRect(20, 10, 20, 20); })); ok('a see-through picture lies on white, not on black', (await top(c.id)).every((v) => v > 240), await top(c.id));
  c = await main(({ notes }, s) => notes.does.noteFile(s, 'Pale.png'), await draw((g) => { g.fillStyle = '#fff'; g.fillRect(20, 10, 20, 20); })); ok('and a white one on black, so that it is seen', (await top(c.id)).every((v) => v < 50), await top(c.id));
  const jpg = Buffer.from((await draw((g) => { /* jpeg */ g.fillStyle = '#f00'; g.fillRect(0, 0, 60, 40); })).split(',')[1], 'base64'), exif = Buffer.from('ffe10022457869660000' + '49492a0008000000' + '0100' + '120103000100000006000000' + '00000000', 'hex');
  c = await main(({ notes }, s) => notes.does.noteFile(s, 'Photo.jpg'), `data:image/jpeg;base64,${Buffer.concat([jpg.subarray(0, 2), exif, jpg.subarray(2)]).toString('base64')}`); ok('a photo from a phone stands the right way up', c?.w === 40 && c.h === 60, c && [c.w, c.h]);
  c = await main(({ notes }, s) => notes.does.noteFile(s, 'Plan.svg'), `data:image/svg+xml;base64,${Buffer.from('\ufeff<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "a" "b" [\n<!ENTITY ns "http://x/">\n]>\n<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="9" height="9"/></svg>').toString('base64')}`); ok('an SVG as drawing programs write it is a picture', c?.w === 200, c);
  await bar.click(icon); await at('#col .more').click(); await at('#win').waitFor(); await wait(900);
  // what was copied is pasted where one stands: a room, a folder, everything
  const copied = (o) => main((_, x) => { const { clipboard, ClipboardItem } = process.getBuiltinModule('module').createRequire(process.getBuiltinModule('path').join(process.cwd(), 'x.js'))('electron'); return x.text ? clipboard.writeText(x.text) : clipboard.write([new ClipboardItem({ 'image/png': new Blob([Buffer.from(x.image.split(',')[1], 'base64')], { type: 'image/png' }) })]); }, o), pasteIt = async (many) => { const n = (await cards()).length; await bar.keyboard.press('Control+V'); await until(async () => (await cards()).length >= n + many, 4000); await wait(500); return (await cards()).length - n; };
  const other = await main(async ({ B, folders }) => { const r = { ...B.room(), id: 'r2', name: 'Studio', sites: [], pages: [], panes: [], closed: [] }; B.S.rooms.push(r); const f = await folders.make({ name: 'Doors' }); B.changed(); return { room: r.id, col: typeof f === 'string' ? f : f?.id }; }); await at(`[data-go="col:${other.col}"]`).waitFor();
  await at('#q').fill('zumthor'); await wait(200); await at(`[data-go="room:${other.room}"]`).click(); await wait(300); await copied({ text: 'Bring the model\nand the plans' });
  ok('text is pasted into the room one looks at, once', await pasteIt(1) === 1 && (await newest()).r === other.room && (await newest()).t === 'Bring the model' && (await shown()).join() === 'Bring the model' && (await at('#q').inputValue()) === '', [await newest(), await shown()]);
  await bar.keyboard.down('Control'); await bar.keyboard.down('v'); const held_ = (await cards()).length; for (let i = 0; i < 4; i++) await bar.keyboard.down('v'); await bar.keyboard.up('v'); await bar.keyboard.up('Control'); await wait(400); ok('held down it is one paste', (await cards()).length <= held_ + 1, [held_, (await cards()).length]);
  await at(`[data-go="col:${other.col}"]`).click(); await wait(300); await copied({ image: RED }); const inFold = () => main(({ notes }, i) => notes.data.cols.find((k) => k.id === i).ids, other.col);
  ok('a picture into a folder', await pasteIt(1) === 1 && (await newest()).k === 'picture' && (await inFold()).includes((await newest()).id), await newest());
  await copied({ text: `${tube}/typed` }); const typed = (await cards()).filter((o) => o.url?.endsWith('/typed')).length; await pasteIt(0); await wait(400); ok('an address is the page, and one that was kept before comes along', typed === 1 && (await cards()).filter((o) => o.url?.endsWith('/typed')).length === 1 && (await inFold()).includes((await cards()).find((o) => o.url?.endsWith('/typed')).id));
  const plan = path.join(data, 'Plan.pdf'); fs.writeFileSync(plan, 'x'); await bar.evaluate(() => document.body.append(Object.assign(document.createElement('input'), { type: 'file', id: 'zz' }))); await bar.setInputFiles('#zz', plan); const pasteFile = () => bar.evaluate(() => { const d = new DataTransfer(); d.items.add(document.querySelector('#zz').files[0]); document.querySelector('#notes').shadowRoot.querySelector('#win').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, composed: true, cancelable: true })); });
  await pasteFile(); ok('another file stands in the folder', await until(() => main(({ B }, i) => B.S.folders.find((f) => f.id === i).files.some((x) => x.name === 'Plan.pdf'), other.col)));
  await at('[data-go="all:"]').click(); await wait(300); await pasteFile(); await wait(300); ok('and outside a folder it says why not', /folders/.test(await at('#say').innerText()));
  { const n = (await cards()).length; await bar.evaluate((u) => { const d = new DataTransfer(), b = atob(u.split(',')[1]); d.items.add(document.querySelector('#zz').files[0]); d.items.add(new File([Uint8Array.from(b, (c) => c.charCodeAt(0))], 'Both.webp', { type: 'image/webp' })); document.querySelector('#notes').shadowRoot.querySelector('#win').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, composed: true })); }, webp);
    ok('together with a picture, the picture is kept, and it says where the other goes', await until(async () => (await cards()).length === n + 1) && await until(async () => /picture is saved.*folders/.test(await at('#say').innerText())), await at('#say').innerText()); } await bar.evaluate(() => document.querySelector('#zz').remove());
  await at('#q').focus(); await copied({ text: 'lemons' }); await pasteIt(0); ok('in the search it is searched for', (await at('#q').inputValue()) === 'lemons'); const lemons = (await shown()).length;
  // all at once
  await at('#rid').click(); await until(() => bar.$('#ctx.on')); await wait(600); ok('with a search, only what it found would go', (await bar.textContent('#ctx')).includes(`Remove ${lemons} card`) && /Found in Everything/.test(await bar.textContent('#ctx')), await bar.textContent('#ctx')); await bar.click('#ctx .mi:has-text("Keep")'); await wait(200); await at('#q').fill(''); await wait(300); ok('Keep keeps them', (await shown()).length > lemons);
  const alive = async () => (await cards()).filter((o) => !o.gone).length, before = await alive(); await at(`[data-go="col:${other.col}"]`).click(); await wait(300); await shot('folder'); const two = (await shown()).length; await at('#rid').click(); await until(() => bar.$('#ctx.on')); await wait(600); await shot('ask'); await bar.click('#ctx .mi:has-text("Remove")'); await wait(400);
  ok('all notes of a folder go, and no others; its files stay', two === 2 && await alive() === before - 2 && !(await shown()).length && await main(({ B }, i) => B.S.folders.find((f) => f.id === i).files.length === 1, other.col), [two, before, await alive()]);
  await at('#say button').click(); await wait(400); ok('Undo brings them all back into it', await alive() === before && (await shown()).length === 2);
  await at('#rid').click(); await until(() => bar.$('#ctx.on')); await wait(600); await bar.click('#ctx .mi:has-text("Remove")'); await wait(300); await at('[data-go="gone:"]').click(); await wait(400); const bin_ = (await cards()).filter((o) => o.gone), pic = bin_.find((o) => o.k === 'picture'); await shot('gone');
  await at('#rid').click(); await until(() => bar.$('#ctx.on')); await wait(600); await bar.click('#ctx .mi:has-text("forever")'); await wait(500); ok('the removed ones can be deleted at once, with their pictures', bin_.length >= 2 && !(await cards()).some((o) => o.gone) && !(await shown()).length && !fs.existsSync(file(pic.file)) && await alive() === before - 2, [bin_.length, await cards().then((l) => l.filter((o) => o.gone).length)]);
  await copied({ text: 'Back to work' }); ok('pasted among the removed ones it is saved in Everything', await pasteIt(1) === 1 && (await shown()).includes('Back to work') && await at('[data-go="all:"]').getAttribute('aria-current') === 'true'); await at('[data-go="all:"]').click(); await wait(300);
  const n3 = (await shown()).length, L_ = await bar.evaluate(() => [...document.querySelector('#notes').shadowRoot.querySelectorAll('#grid .card:not(.off)')].map((e) => e.getBoundingClientRect()).filter((r) => r.bottom < innerHeight).map((r) => ({ x: r.x, y: r.y }))[0]); // the first in the tree can stand far below, once its picture has been looked at
  await bar.mouse.move(L_.x + 30, L_.y + 20); await bar.mouse.down(); await bar.mouse.move(L_.x + 60, L_.y + 40, { steps: 3 }); const bin = await at('[data-drop="gone:"]').boundingBox(); await bar.mouse.move(bin.x + 40, bin.y + 20, { steps: 4 }); const held = await all('.card.lift'); await bar.keyboard.press('Escape'); await wait(200); await bar.mouse.up(); await wait(300);
  ok('Esc puts a dragged card back, and Notes stays', held === 1 && !!(await bar.$('#notes')) && (await shown()).length === n3, [n3, held]); await at('#end').click(); await until(async () => !(await bar.$('#notes')));
  hard.close(); n0 = (await cards()).length;
  // the private room
  await main(({ B, notes }) => { B.S.rooms.push({ id: 'pr', name: 'Private', icon: 'lock', color: '#8e6bf2', sites: [], pages: [], panes: [], focus: 0, closed: [], secret: true }); B.S.cur = 'pr'; notes.put({ k: 'note', x: 'kept on purpose' }); B.S.cur = B.S.rooms[0].id; B.S.rooms.pop(); }); ok('a card from the private room doesn’t name it', (await newest()).r === undefined || (await newest()).r === '');
  await quiet(); await main(({ notes }) => notes.leave()); ok('the cards leave memory', await main(({ notes }) => notes.store === null));
  // while one is being looked at they wait for that, and go right after it
  const gone_ = await main(async ({ notes }) => { const o = notes.data.cards[0], see = notes.seen; let go; notes.seen = () => new Promise((done) => { go = done; }); const l = notes.look(o.id); notes.leave(); const during = notes.store !== null; go(); await l; await new Promise((r) => setTimeout(r, 50)); notes.seen = see; return [during, notes.store === null]; }); ok('also when one was still being looked at', gone_.join() === 'true,true', gone_);
  ok('no errors', !errors.length, errors);
  await app.close();
  ({ app, bar, errors, main } = await launch(data)); ok('everything is there after a restart', await main(({ notes }) => notes.data.cards.length) === n0 + 1 && await main(({ notes }) => notes.data.cols[0].t) === 'Stairs');
  await app.close();
  const book = path.join(data, 'notes/notes.json'), whole = fs.readFileSync(book, 'utf8'); fs.writeFileSync(book, whole.slice(0, whole.length / 2));
  ({ app, bar, errors, main } = await launch(data)); ok('a damaged file doesn’t cost the notes', await main(({ notes }) => notes.data.cards.length) === n0 + 1); await app.close(); sites.stop(); done();
})().catch((e) => { console.error(e, watch.errors); process.exit(1); });
