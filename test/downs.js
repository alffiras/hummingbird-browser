// The list of downloads: what runs, what broke off, what is there; pause, cancel, try again, open, show, drag out; the private room and no history.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const PNG = fs.readFileSync(path.join(__dirname, '../src/ui/birds/red.png'));
const BIG = 3e6, open = new Set();
let broken = 1, late = 0;
const server = http.createServer((q, r) => {
  const name = q.url.slice(1), as = (n, more = {}) => ({ 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(n)}`, ...more });
  if (!name) { r.setHeader('content-type', 'text/html'); return r.end(`<title>Files</title>${['plan.txt', 'red bird.png', 'setup.exe', 'slow.zip', 'half.pdf', 'unknown.bin', 'kitchen plan with a very long name for the second floor.pdf'].map((n) => `<p><a href="/${n}">${n}</a>`).join('')}`); }
  const n = decodeURIComponent(name);
  if (n === 'gone.txt') return r.destroy();
  if (n === 'slow.zip' || n === 'unknown.bin') { r.writeHead(200, as(n, n === 'slow.zip' ? { 'content-length': BIG } : {})); let i = 0; open.add(r); const t = setInterval(() => { if (i >= BIG) { clearInterval(t); return r.end(); } const k = late ? BIG : 6e4; r.write(Buffer.alloc(Math.min(k, BIG - i))); i += Math.min(k, BIG - i); }, 100); r.on('close', () => { clearInterval(t); open.delete(r); }); return; }
  if (n === 'half.pdf' && broken) { r.writeHead(200, as(n, { 'content-length': 500000 })); r.write(Buffer.alloc(200000)); return void setTimeout(() => r.destroy(), 400); }
  const body = n === 'red bird.png' ? PNG : Buffer.alloc(n === 'half.pdf' ? 500000 : 25000, 'a');
  r.writeHead(200, as(n, { 'content-length': body.length })); r.end(body);
}).listen(0, '127.0.0.1');

(async () => {
  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  const data = fresh(), dir = path.join(data, 'got'), home = `http://127.0.0.1:${server.address().port}/`; fs.mkdirSync(dir);
  fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, oneSeek: 2, folder: dir, tools: ['clip', 'down'] }));
  let L = await launch(data), { bar: b, main } = L; b.setDefaultTimeout(6000);
  const spy = () => main(() => { const { shell } = process.mainModule.require('electron'); global.did = []; shell.openPath = async (f) => { did.push(`open ${f.split('/').pop()}`); return ''; }; shell.showItemInFolder = (f) => { did.push(`show ${f.split('/').pop()}`); }; });
  const did = () => main(() => global.did.splice(0).join()), shot = async (n) => { if (process.env.PICS) await b.screenshot({ path: `${process.env.PICS}/downs-${n}.png` }); };
  const rows = () => b.$$eval('#panel .dl', (l) => l.map((e) => [e.querySelector('.nm>span').textContent, e.querySelector('small').textContent, [...e.querySelectorAll('.do')].map((x) => x.title).join('/')]));
  const row = async (n) => (await rows()).find((x) => x[0].startsWith(n)) || [], says = (n, re) => until(async () => re.test((await row(n))[1])), press = (n, t) => b.click(`#panel .dl:has(.nm>span:text-is("${n}")) .do[title="${t}"]`);
  await spy(); await main((f, u) => { f.B.open(u); }, home);
  const page = await until(() => L.app.windows().find((w) => w.url() === home)), tool = () => b.click('#track [data-t=down]'), get = async (n) => { await page.click(`a:text-is("${n}")`); await wait(250); if (!(await b.evaluate(() => document.querySelector('#bar').matches('.drill')))) await tool(); }; // a press on the page puts the tool away
  await page.waitForLoadState();

  /* ---------- empty, then the first files ---------- */
  await tool(); ok('empty, it says what will be here', /listed here for 30 days/.test(await b.innerText('#panel')) && /Nothing here yet/.test(await b.innerText('#ttl')), await b.innerText('#bar')); await shot('empty');
  await get('plan.txt'); await get('red bird.png'); await get('setup.exe');
  ok('what was downloaded stands there, the newest first', await until(async () => (await rows()).map((x) => x[0]).join() === 'setup.exe,red bird.png,plan.txt'), await rows());
  ok('with its size and its site', await says('plan.txt', /^24 KB, 127\.0\.0\.1:\d+$/), await rows());
  ok('under the day', await b.innerText('#panel .lab') === 'Today' && /3 files/.test(await b.innerText('#ttl')));
  ok('a picture is seen, others say what they are', await until(() => b.$('.dl:has-text("red bird.png") .kd img')) && await b.innerText('.dl:has-text("plan.txt") .kd') === 'TXT');
  await b.click('.dl:has-text("plan.txt") .mi'); ok('a click opens it', await until(async () => (await did()) === 'open plan.txt'));
  ok('and the list stays', await b.isVisible('#panel .dl'));
  await press('plan.txt', 'Show in its folder'); ok('the folder shows it', await until(async () => (await did()) === 'show plan.txt'));
  await b.click('.dl:has-text("setup.exe") .mi'); ok('a program is never started, only shown', await until(did).then((x) => x === 'show setup.exe') && (await row('setup.exe'))[2] === 'Take off the list', await row('setup.exe'));

  /* ---------- one that takes a while ---------- */
  await get('slow.zip');
  ok('one under way says how far it is', await says('slow.zip', /^[\d.]+ (KB )?of 2\.9 MB/), await row('slow.zip'));
  ok('and how long it takes', await says('slow.zip', /\d+ s left/), await row('slow.zip'));
  await wait(500); ok('its line fills', await b.$eval('.dl>u s', (e) => parseFloat(e.style.width) > 0) && /1 on the way/.test(await b.innerText('#ttl'))); await shot('going');
  await press('slow.zip', 'Pause'); ok('it can wait', await says('slow.zip', /^Paused, /));
  await wait(700); const held = (await row('slow.zip'))[1]; await wait(700); ok('and then stands still', held === (await row('slow.zip'))[1], [held, await row('slow.zip')]); await shot('held');
  ok('the circle keeps its line', await main((f) => !!f.B.loading()));
  await press('slow.zip', 'Go on'); ok('it goes on', await until(async () => { const x = (await row('slow.zip'))[1]; return !/Paused/.test(x) && x !== held.replace('Paused, ', ''); }));
  await press('slow.zip', 'Cancel'); ok('the cross stops it', await says('slow.zip', /^Cancelled$/) && await main((f) => !f.B.loads.size && !f.B.loading()));
  ok('and nothing of it is left behind', await until(() => !fs.readdirSync(dir).some((n) => /slow/.test(n))), fs.readdirSync(dir));
  late = 1; await press('slow.zip', 'Try again'); ok('tried again, it keeps its line and arrives', await says('slow.zip', /^2\.9 MB, 127/) && (await rows()).filter((x) => x[0] === 'slow.zip').length === 1 && fs.statSync(path.join(dir, 'slow.zip')).size === BIG, await rows());
  late = 0; await get('unknown.bin'); ok('without a known size it says what is here', await says('unknown.bin', /^\d+ KB$/) && !!(await b.$('.dl>u.wait')), await row('unknown.bin')); await press('unknown.bin', 'Cancel'); await says('unknown.bin', /Cancelled/);

  /* ---------- one that breaks off ---------- */
  await get('half.pdf');
  ok('one that broke off says so, here and beside the bar', await until(async () => /Didn’t finish/.test((await row('half.pdf'))[1]), 15000) && !!(await until(() => b.$('.card >> text=half.pdf didn\'t finish'))), await rows()); await shot('failed');
  broken = 0; await press('half.pdf', 'Try again');
  ok('tried again from the list, it arrives', await until(async () => /^488 KB/.test((await row('half.pdf'))[1]), 9000) && fs.statSync(path.join(dir, 'half.pdf')).size === 500000, await rows());
  ok('and the question is gone', await until(async () => !(await b.$('.card >> text=half.pdf didn\'t finish'))));

  /* ---------- moved, taken off, dragged ---------- */
  fs.renameSync(path.join(dir, 'plan.txt'), path.join(dir, 'moved.txt'));
  await b.click('.dl:has-text("plan.txt") .mi'); ok('a file that is gone says so', await says('plan.txt', /Moved or deleted/) && await did() === ''); await shot('gone');
  fs.renameSync(path.join(dir, 'moved.txt'), path.join(dir, 'plan.txt')); await b.keyboard.press('Escape'); await until(async () => !(await b.$('#panel .dl'))); await tool();
  ok('back in its place, it is there again', await says('plan.txt', /24 KB/), await rows());
  await main(({ over }) => { over.webContents.startDrag = (x) => { global.did.push(`drag ${x.file.split('/').pop()} ${!x.icon.isEmpty()}`); }; });
  const at = await (await b.$('.dl:has-text("red bird.png") .mi')).boundingBox(); await b.mouse.move(at.x + 60, at.y + 20); await b.mouse.down(); await b.mouse.move(at.x + 90, at.y + 60, { steps: 6 }); await wait(300); await b.mouse.up();
  ok('it can be dragged out as a file', await until(did).then((x) => x === 'drag red bird.png true'));
  await press('red bird.png', 'Take off the list'); ok('taken off the list, the file stays', await until(async () => !(await row('red bird.png'))[0]) && fs.existsSync(path.join(dir, 'red bird.png')));
  await get('kitchen plan with a very long name for the second floor.pdf'); await says('kitchen', /KB/); await b.mouse.move(700, 600); await wait(400); await shot('all');
  ok('a long name is cut, nothing sticks out', await b.$$eval('.dl', (l) => l.every((e) => { const r = e.getBoundingClientRect(); return [...e.querySelectorAll('.do,small,.nm>span')].every((x) => { const o = x.getBoundingClientRect(); return o.right <= r.right + 1 && o.width > 0; }); })));

  /* ---------- the private room ---------- */
  await main((f, u) => { f.B.enter('private'); f.B.open(u); }, home); const hid = await until(() => L.app.windows().filter((w) => w.url() === home).at(-1)); await wait(900);
  await main(async (f, u) => { const { webContents } = process.mainModule.require('electron'); webContents.fromId(f.B.live.get(f.B.page().id).wc.id).downloadURL(`${u}plan.txt`); }, home);
  if (!(await b.isVisible('#panel .dl'))) await tool();
  ok('the private room’s are listed while one is in it', await until(() => main((f) => f.B.downs.list.some((d) => d.secret && d.is === 'done'))), await rows());
  const kept = () => { try { return JSON.parse(fs.readFileSync(path.join(data, 'downloads.json'), 'utf8')).list; } catch { return []; } };
  await wait(700); ok('but never written down', kept().length === 6 && !kept().some((d) => d.secret), kept().map((d) => d.name));
  await main((f) => f.B.enter(f.B.S.rooms.find((r) => !r.secret).id)); ok('and forgotten when it is left', await until(() => main((f) => !f.B.downs.list.some((d) => d.secret))));
  ok('nothing went wrong', !L.errors.length, L.errors);

  /* ---------- closed while one is under way, and later ---------- */
  await main((f, u) => { f.B.open(u); }, `${home}#two`); const p2 = await until(() => L.app.windows().find((w) => w.url() === `${home}#two`)); await p2.click('a:text-is("slow.zip")'); await until(() => main((f) => f.B.loads.size === 1)); await wait(900);
  await L.app.close(); const list = kept(); list.find((d) => d.name === 'plan.txt').at -= 864e5; list.find((d) => d.name === 'half.pdf').at -= 40 * 864e5; list.sort((x, y) => y.at - x.at); fs.writeFileSync(path.join(data, 'downloads.json'), JSON.stringify({ list }));
  L = await launch(data); ({ bar: b, main } = L); b.setDefaultTimeout(6000); await spy(); await tool();
  ok('after a new start the list is there, and what was cut off says so', await until(async () => /Didn’t finish/.test((await rows())[0]?.[1])), await rows());
  ok('older ones stand under their day, and leave after 30', (await b.$$eval('#panel .lab', (l) => l.map((x) => x.textContent))).join() === 'Today,Yesterday' && !(await row('half.pdf'))[0], await rows()); await shot('later');
  late = 1; await b.click('.dl .do[title="Try again"]'); ok('it can still be tried again', await until(async () => /^2\.9 MB/.test((await rows())[0]?.[1])), await rows());
  await main((f) => { f.B.downs.list.find((d) => d.is === 'done').is = 'failed'; const d = f.B.downs.list[0]; d.is = 'failed'; d.url = d.url.replace('slow.zip', 'gone.txt'); f.B.downs.changed(); });
  const top = (await rows())[0][0]; await says(top, /Didn’t finish/); await press(top, 'Try again'); ok('a site that no longer answers leaves it as it was, and says so', await until(() => b.$('.card >> text=gone.txt didn\'t finish'), 9000) && await until(async () => (await rows()).some((x) => x[0] === 'gone.txt' && x[1] === 'Didn’t finish')), await rows());
  await main(({ settings }) => settings.does.pref('history', 0)); await main(({ settings }) => settings.does.settled());
  ok('with no history nothing of it is kept', await until(async () => !(await b.$('.dl'))) && /until you close the browser/.test(await b.innerText('#panel')) && await until(() => kept().length === 0), [await rows(), kept()]);
  ok('nothing went wrong later', !L.errors.length, L.errors);
  await L.app.close(); server.close(); server.closeAllConnections();
  done();
})().catch((e) => { console.log(e); process.exit(1); });
