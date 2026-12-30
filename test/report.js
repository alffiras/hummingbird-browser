// Report a bug or idea: a right-click knows the part, the picture hides what is personal, and only what was shown is sent.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const out = process.env.PICS;
let got = [], status = 201, hold = 0;
const server = http.createServer((q, r) => {
  if (q.method === 'POST') { let b = ''; q.on('data', (d) => { b += d; }); return q.on('end', async () => { got.push(JSON.parse(b)); await wait(hold); r.statusCode = status; r.setHeader('content-type', 'application/json'); r.end('{}'); }); }
  r.setHeader('content-type', 'text/html'); r.end('<title>Secret plans</title><body style="background:#2a6f4e;color:#fff;margin:0"><h1>Secret plans</h1><input id=i>');
});
server.listen(0, '127.0.0.1', async () => {
  const at = `http://127.0.0.1:${server.address().port}`; process.env.HUMMINGBIRD_REPORTS = `${at}/api/report`;
  const data = fresh(); fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, oneSeek: 2 }));
  const L = await launch(data), { bar: b, main } = L;
  b.setDefaultTimeout(6000);
  const pic = async (n) => { if (out) await b.screenshot({ path: path.join(out, `${n}.png`) }); };
  const row = '#ctx [aria-label="Report a bug or idea"]', sub = () => b.innerText('#ttl small');
  const report = async (where, o = {}) => { await b.click(where, { button: 'right', ...o }); await b.waitForSelector('#ctx.on'); await b.click(row); await b.waitForSelector('#post .rep'); await wait(450); };
  const away = async () => { await b.keyboard.press('Escape'); await until(async () => !(await b.$('#post'))); await wait(150); };
  /** The colours in a square of the picture that would go along, as how much they differ. */
  const rough = (sel) => b.evaluate(async (s) => { const i = document.querySelector('.rep figure img'); await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return s ? c.toDataURL().length : [c.width, c.height]; }, sel);

  /* ---------- the bar ---------- */
  await b.click('#puck', { button: 'right' }); await b.waitForSelector('#ctx.on'); await pic('menu');
  ok('it stands between Settings and Quit', (await b.locator('#ctx .rw button').allInnerTexts()).map((t) => t.trim()).join() === 'Settings,Report,Quit' && !(await b.$('#ctx .rp')), await b.locator('#ctx .rw button').allInnerTexts());
  await b.keyboard.press('Escape');
  await report('#track [data-t=colour]'); await pic('colours');
  ok('a right-click on a tool knows which one', await sub() === 'Colours', await sub());
  ok('with a picture of it', !!(await b.$('.rep figure img')) && (await rough()).every((n) => n > 40), await rough());
  ok('and it can be sent at once, without a word', await b.isEnabled('[data-do=send]'));
  ok('nothing was sent before that', got.length === 0);
  await b.click('[data-do=send]');
  ok('one press sends it', await until(() => got.length === 1) && got[0].part === 'Colours' && got[0].text === '' && got[0].page === '' && /^data:image\/png/.test(got[0].picture), { ...got[0], picture: '' });
  ok('with the version and the PC, as was shown', /^Hummingbird \d+\.\d+\.\d+.*, .+, screen \d+ × \d+ at \d+%, bar at the left$/.test(got[0].about), got[0].about);
  ok('it says thank you and is gone', await until(async () => /Thank you/.test(await b.innerText('#tip'))) && !(await b.$('#post')));

  /* ---------- what is personal ---------- */
  await main((f, u) => f.does.go(u), `${at}/plans`); await until(() => b.evaluate(() => !document.querySelector('#puck i.mark'))); await wait(900);
  await b.click('#track [data-pop=room]'); await b.waitForSelector('#pop.on'); await wait(400);
  await report('#pop [data-enter]'); await pic('rooms');
  ok('an open window stays for its picture', await sub() === 'Rooms' && (await rough())[0] > 200, [await sub(), await rough()]);
  const hidden = await rough(1); await b.click('[data-do=bare]'); await wait(100); const shown = await rough(1); await pic('rooms-shown');
  ok('names and sites in it are blurred until they are shown', hidden !== shown && /again/.test(await b.innerText('[data-do=bare]')), [hidden, shown]);
  await b.click('[data-do=off]'); ok('the picture can be left out', !(await b.$('.rep figure'))); await b.click('[data-do=on]'); ok('and be put back', !!(await b.$('.rep figure')));
  await b.click('[data-do=off]'); await b.fill('.rep textarea', 'It jumps'); await b.keyboard.press('Control+Enter');
  ok('without it none is sent', await until(() => got.length === 2) && got[1].picture === '' && got[1].text === 'It jumps', { ...got[1], picture: got[1]?.picture.length });
  await until(async () => !(await b.$('#post')));

  /* ---------- a web page ---------- */
  /** A right-click on the page, which has the keyboard by then. */
  const press = async (typing) => { await main((f) => { f.over.blur(); f.B.focusPane(f.B.page().id); }); await wait(400); await main((f, t) => f.B.emit('menu', f.B.page().id, { x: 200, y: 200, mediaType: 'none', selectionText: '', linkURL: '', linkText: '', isEditable: t, editFlags: { canPaste: true }, dictionarySuggestions: [], misspelledWord: '' }), typing); };
  await press(false);
  await b.waitForSelector('#ctx.on'); await b.click(row); await b.waitForSelector('#post .rep'); await wait(400); await pic('page');
  ok('on a page nothing of it goes along by itself', await b.isDisabled('[data-do=send]') && await sub() === 'A page' && !(await b.$('.rep figure')) && await b.getAttribute('[data-do=url]', 'aria-checked') === 'false', await sub());
  await b.fill('.rep textarea', 'It stays white'); await b.click('[data-do=send]'); await until(() => got.length === 3);
  ok('neither its name nor its address', !/plans|127\.0\.0\.1/i.test(JSON.stringify(got[2])) && !got[2].picture, got[2]);
  await until(async () => !(await b.$('#post')));
  await press(false);
  await b.waitForSelector('#ctx.on'); await b.click(row); await b.waitForSelector('#post .rep'); await wait(300);
  await b.click('[data-do=page]'); await b.waitForSelector('.rep figure'); await b.click('[data-do=url]'); await wait(200); await pic('page-ticked');
  await b.fill('.rep input', 'Brother'); await b.click('[data-do=send]'); await until(() => got.length === 4);
  ok('only when they are ticked', got[3].page === `${at}/plans` && /^data:image\/jpeg/.test(got[3].picture) && got[3].from === 'Brother', { ...got[3], picture: got[3].picture.length });
  await until(async () => !(await b.$('#post')));
  await press(true);
  await b.waitForSelector('#ctx.on'); ok('the menu of a box to type in stays short', !/Report/.test(await b.innerText('#ctx'))); await b.keyboard.press('Escape');

  /* ---------- an idea, and what goes wrong ---------- */
  await report('#puck'); ok('the name is remembered', await b.inputValue('.rep input') === 'Brother');
  await b.click('[data-do=off]'); ok('without a picture it needs words', await b.isDisabled('[data-do=send]')); await b.click('[data-do=on]');
  await b.fill('.rep textarea', 'A clock in the bar'); ok('and has all it needs now', await b.isEnabled('[data-do=send]')); await pic('idea');
  status = 400; await b.click('[data-do=send]'); ok('a refusal is said', await until(async () => /could not be taken/.test(await b.innerText('.rep')))); await wait(500); await pic('full');
  await b.click('#bar #bk'); await wait(300); await report('#puck');
  ok('what was written is still there after closing it', await b.inputValue('.rep textarea') === 'A clock in the bar');
  status = 201; hold = 700; const n = got.length; await b.click('[data-do=send]'); await b.click('[data-do=send]', { force: true, timeout: 300 }).catch(() => {});
  ok('two presses send it once', await until(async () => !(await b.$('#post'))) && got.length === n + 1 && got.at(-1).text === 'A clock in the bar', got.length - n); hold = 0;
  /* the list is not there, or not yet: nothing gets lost, and nobody has to do it again */
  const files = () => { try { return fs.readdirSync(path.join(data, 'reports')); } catch { return []; } }; status = 503;
  for (const s of [503, 429]) { status = s; await report('#puck'); await b.fill('.rep textarea', `Later ${s}`); await b.click('[data-do=send]'); ok(`one that can’t go out now is kept (${s})`, await until(async () => !(await b.$('#post')) && /goes out by itself/.test(await b.innerText('#tip'))), await b.innerText('#tip')); await wait(300); if (s === 503) await pic('kept'); }
  ok('on this PC', files().length === 2, files()); const late = got.length;
  await main((f) => f.posts.again()); ok('it stays there as long as it can’t', files().length === 2 && got.length === late + 1, [files(), got.length - late]);
  status = 201; await main((f) => f.posts.again()); ok('and goes by itself, the oldest first', !files().length && got.slice(-2).map((x) => x.text).join() === 'Later 503,Later 429' && got.at(-2).id === got.find((x) => x.text === 'Later 503').id, got.slice(-2).map((x) => x.text));
  await report('#puck'); ok('then it is empty again', await b.inputValue('.rep textarea') === '');
  await b.evaluate(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 120; c.getContext('2d').fillRect(9, 9, 50, 50); const f = new File([await new Promise((r) => c.toBlob(r))], 'x.png', { type: 'image/png' }), d = new DataTransfer(); d.items.add(f); document.querySelector('.rep textarea').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  ok('a picture can be pasted', await until(async () => (await rough())[0] === 300), await rough()); await away();

  ok('no errors', !L.errors.length, L.errors);
  await L.app.close(); server.close(); done();
}).on('error', (e) => { console.log(e); process.exit(1); });
