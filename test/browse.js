// Ordinary browsing where the engine alone does nothing or the wrong thing: frames, questions, pages that fail, forms, files, small windows.
const { launch, fresh, ok, wait, until, done, topOf } = require('./kit'), http = require('http'), fs = require('fs');
let down = false, port;
const site = http.createServer((req, res) => {
  const [host] = req.headers.host.split('.'), url = req.url, html = (t, b) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(`<!doctype html><title>${t}</title><body style="margin:0;padding:20px">${b}`); };
  if (url === '/frame') return html('Frame', `<iframe id=f src="http://other.localhost:${port}/inner" width=600 height=200></iframe>`);
  if (url === '/inner') return html('Inner', `<button id=b onclick="window.open('/small','g','width=300,height=200')">Sign in</button>`);
  if (url === '/small') return html('Small', '<input id=i>');
  if (url === '/keeps') return html('Keeps', `<button id=k>k</button><script>addEventListener('beforeunload', (e) => e.preventDefault())</script>`);
  if (url === '/flaky') return down ? req.socket.destroy() : html('Flaky', '<h1>here</h1>');
  if (url === '/bare') { res.statusCode = 500; return res.end(); }
  if (url === '/note.txt') { res.setHeader('content-type', 'text/plain'); return res.end('words'); }
  if (url === '/word') return html('word', '');
  if (url === '/hang') return undefined;
  if (url === '/auth') { if (req.headers.authorization === `Basic ${Buffer.from('me:right').toString('base64')}`) return html('Inside', 'in'); res.statusCode = 401; res.setHeader('www-authenticate', 'Basic realm="Staff"'); return html('401', 'no entry'); }
  if (url === '/file') { res.setHeader('content-disposition', 'attachment; filename="paper.zip"'); return res.end('PK'); }
  if (url === '/half') { res.setHeader('content-length', 9000); res.setHeader('content-disposition', 'attachment; filename="half.zip"'); res.write('PK'); return setTimeout(() => res.destroy(), 100); }
  if (url === '/posted') return html('Posted', `<p id=p>${req.method} ${Math.random()}</p>`);
  return html(`${host} ${url}`, `<a id=a target=_blank href="/two">two</a> <a id=m target=_blank href="mailto:a@b.c">mail</a> <a id=s href="/three">three</a> <a id=t href="/note.txt">text</a><form method=post action="/posted"><button id=go>Go</button></form><button id=e onclick="const w=window.open('');w.location='/file'">File</button><a id=h href="/half">half</a> <button id=q onclick="o.textContent=prompt('Name?','Bob')">Ask</button><p id=o></p>`);
});
(async () => {
  await new Promise((r) => site.listen(0, '127.0.0.1', r)); port = site.address().port;
  const { app, bar, errors, main } = await launch(fresh()), u = (p, n = 'uni') => `http://${n}.localhost:${port}${p}`, folder = fresh();
  await main(({ B }, d) => { B.S.folder = d; }, folder); await app.evaluate(({ shell, dialog }) => { global.out = []; shell.openExternal = async (x) => { global.out.push(x); }; dialog.showMessageBox = async (w, o) => { global.out.push(o.message); return { response: 0 }; }; });
  const view = (p) => app.windows().filter((w) => w.url().endsWith(p)).at(-1), open = async (p) => { await main(({ B }, x) => { B.open(x); }, u(p)); await until(() => main(({ B }) => !B.live.get(B.page().id).loading)); await wait(200); return view(p); };
  const now = () => main(({ B }) => { const p = B.page(), r = p && B.live.get(p.id); return p && { title: p.title, url: p.url, err: r.err?.code, seen: r.view.getVisible(), n: B.room().pages.length }; });
  const key = (keyCode, modifiers = []) => main(({ B }, [k, m]) => { const W = B.window, w = B.live.get(B.page().id).err ? W.win.webContents : B.live.get(B.page().id).wc; for (const type of ['keyDown', 'keyUp']) w.sendInputEvent({ type, keyCode: k, modifiers: m }); }, [keyCode, modifiers]);
  const small = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => /small$/.test(w.webContents.getURL())).length), out = () => app.evaluate(() => global.out.splice(0));

  // a frame of another site
  let p = await open('/frame'); await wait(5200); await p.frameLocator('#f').locator('#b').click(); ok('a sign-in button in a frame of another site opens its window', await until(async () => await small() === 1));
  await until(async () => { await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => /small$/.test(x.webContents.getURL())); for (const type of ['keyDown', 'keyUp']) w?.webContents.sendInputEvent({ type, keyCode: 'w', modifiers: ['control'] }); }); return !(await small()); }); ok('which Ctrl W closes', !(await small()));

  // what a site may ask
  p = await open('/a'); const may = () => p.evaluate(async () => [(await navigator.permissions.query({ name: 'camera' })).state, (await navigator.permissions.query({ name: 'geolocation' })).state, Notification.permission].join());
  ok('a site that was never answered may ask', await may() === 'prompt,prompt,default', await may());
  await main(({ B }, o) => { B.S.allowed[`${o} geolocation`] = false; B.S.allowed[`${o} camera`] = true; }, u('').replace(/\/$/, '')); await p.reload(); ok('and hears what was answered', await may() === 'granted,denied,default', await may()); await main(({ B }) => { B.S.allowed = {}; });

  // links
  await p.click('#m'); await bar.waitForSelector('.card >> text=Allow'); await wait(700); await bar.click('.card >> text=Allow'); ok('a mail link that wants a new page opens the app for mail', (await until(async () => { const l = await out(); return l.length && l; }))[0] === 'mailto:a@b.c');
  await open('/b'); await open('/c'); await main(({ B }) => B.show(B.room().pages.find((x) => x.url.endsWith('/a')).id)); await wait(200); await p.click('#a'); await until(async () => (await now()).url.endsWith('/two')); await main(({ B }) => B.close(B.page().id)); ok('closing a page goes back to the one it was opened from', (await now()).url.endsWith('/a'), await now());
  await p.click('#s', { modifiers: ['Shift'] }); ok('Shift and a click open a window with a strip', await until(() => main(({ B }) => B.page().url.endsWith('/three') && B.room().behind.length === 1))); await main(({ B }) => B.close(B.page().id)); await wait(300);

  // names
  await main(({ B }) => B.show(B.room().pages.find((x) => x.url.endsWith('/a')).id)); await p.click('#t'); ok('a text file goes by its own name', await until(async () => (await now()).title === 'note.txt'), await now()); await main(({ B }) => B.history(-1)); await wait(400);

  await open('/word'); await wait(300); ok('a title that is also the end of the address stays a title', (await now()).title === 'word', await now()); await main(({ B }) => { B.close(B.page().id); B.show(B.room().pages.find((x) => x.url.endsWith('/a')).id); });

  // forms
  p = view('/a'); await p.click('#go'); await until(async () => (await now()).url.endsWith('/posted')); await wait(200); p = view('/posted'); const was = await p.textContent('#p'); await main(({ does }) => { does.reload(); }); ok('loading a page from a form again asks, and sends it again', await until(async () => { const t = await p.textContent('#p'); return t !== was && /POST/.test(t); }) && /form again/.test((await out()).join()));
  p = await open('/a'); await p.evaluate(() => { setTimeout(() => document.querySelector('#q').click(), 50); }); /* the page stands still until it is answered */ await bar.waitForSelector('.card input'); ok('a page can ask for a line of text', await bar.inputValue('.card input') === 'Bob'); await bar.fill('.card input', 'Ali'); await bar.keyboard.press('Enter'); ok('and gets it', await until(async () => await p.textContent('#o') === 'Ali'));

  // files
  const n = (await now()).n; await p.click('#e'); ok('a file started from an empty page leaves no page behind', await until(async () => fs.existsSync(`${folder}/paper.zip`) && (await now()).n === n) && (await now()).url.endsWith('/a'), await now());
  await p.click('#h'); ok('a download that breaks off says so', await until(() => bar.$('.card >> text=half.zip didn\'t finish'), 15000) && await main(({ B }) => !B.loads.size)); await bar.click('.card >> text=Leave it');
  await main(async ({ B, does }) => { B.loads.add('x'); does.quit(); does.quit(); }); await wait(700); ok('Quit pressed twice during a download asks once', await bar.locator('.card >> text=Quitting stops it').count() === 1);
  await bar.click('.card >> text=Wait'); await main(({ B }) => B.loads.delete('x')); await wait(500); ok('and Wait goes on with it', !(await bar.$('.card >> text=Quitting stops it')));

  // pages that fail
  down = true; await open('/flaky'); ok('a page that fails says so', !!(await now()).err); down = false; await wait(200); await topOf(app).click('.pane button'); ok('Try again shows it once it is back', await until(async () => { const x = await now(); return x.title === 'Flaky' && !x.err && x.seen; }), await now());
  down = true; await main(({ B }) => B.reload()); await until(async () => (await now()).err); down = false; await key('F5'); ok('and so does F5', await until(async () => { const x = await now(); return x.title === 'Flaky' && !x.err && x.seen; }), await now());
  down = true; await main(({ B }) => B.reload()); await until(async () => (await now()).err); down = false; const k = (await now()).n; await key('w', ['control']); ok('Ctrl W closes a page that failed', await until(async () => (await now()).n === k - 1));
  await open('/bare'); ok('an error with an empty page is explained', await until(async () => (await now()).err === 'HTTP 500'), await now());
  await main(({ B }, x) => { B.open(x); }, u('/hang')); await wait(400); await key('Escape'); ok('Escape stops loading', await until(() => main(({ B }) => !B.live.get(B.page().id).loading)));

  // a site behind a name and a password
  await main(({ B }, x) => { B.open(x); }, u('/auth')); await bar.waitForSelector('.card input'); await bar.fill('.card input >> nth=0', 'me'); await bar.fill('.card input >> nth=1', 'wrong'); await bar.keyboard.press('Enter'); ok('a wrong password is asked for again', !!(await until(() => bar.$('.card >> text=did not take'))));
  await bar.fill('.card input >> nth=0', 'me'); await bar.fill('.card input >> nth=1', 'right'); await bar.keyboard.press('Enter'); ok('the right one opens the site', await until(async () => (await now()).title === 'Inside')); await wait(200);
  await main(({ B }, x) => { B.open(x); }, u('/auth', 'other')); await bar.waitForSelector('.card input'); await bar.press('.card input >> nth=0', 'Escape'); ok('Escape leaves it closed', await until(async () => (await now()).title === '401') && !(await bar.$('.card input')));
  await bar.click('#puck', { button: 'right' }); await bar.click('#ctx >> text=Settings'); await bar.waitForSelector('#st.on'); await wait(1300); await main(({ B }, x) => { B.open(x); }, u('/auth', 'third')); await bar.waitForSelector('.card input'); await wait(500);
  ok('a question lies above the settings', await bar.evaluate(() => [...document.querySelectorAll('.card input,.card button')].every((e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; })));
  await bar.click('.card input >> nth=0'); await bar.keyboard.type('me'); await bar.click('.card input >> nth=1'); await bar.keyboard.type('right'); await bar.keyboard.press('Enter'); ok('and takes its own keys there', await until(async () => (await now()).title === 'Inside') && !!(await bar.$('#st.on'))); await bar.keyboard.press('Escape'); ok('the next ones go to the settings again', await until(async () => !(await bar.$('#st.on')))); await wait(400);
  await main(({ B }, x) => { B.open(x); }, u('/auth', 'again')); await bar.waitForSelector('.card input'); await main(({ does }) => does.reload()); await wait(700); ok('loaded again while it asks, it asks once', await bar.$$eval('.card input[type=password]', (l) => l.length) === 1); await bar.press('.card input >> nth=0', 'Escape');

  // a page whose film fills the screen asks something: the bar is hidden there, so the film makes way
  p = await open('/two'); await main(({ B }) => { B.live.get(B.page().id).wc.executeJavaScript('document.documentElement.requestFullscreen().then(() => setTimeout(() => { o.textContent = prompt("Name?", "Bob"); }, 300))', true).catch(() => {}); });
  await until(() => main(({ B }) => !!B.window.full)); await bar.waitForSelector('.card input'); ok('a question over a film is seen', await until(() => main(({ B }) => !B.window.full)) && await bar.isVisible('.card input') && await bar.evaluate(() => document.activeElement.localName === 'input'));
  await bar.fill('.card input', 'Ann'); await bar.keyboard.press('Enter'); ok('and its answer arrives', await until(() => p.evaluate(() => o.textContent === 'Ann' && !document.fullscreenElement)));

  // a small window with something unsaved in it asks before it closes, and does close
  p = await open('/two'); await p.evaluate(() => { q.onclick = () => window.open('/keeps', '', 'width=300,height=200'); }); await p.click('#q'); const kept = await until(() => view('/keeps')); await kept.click('#k');
  const tries = (r) => app.evaluate(async ({ BrowserWindow, dialog }, reply) => { let n = 0; dialog.showMessageBoxSync = () => { n++; return reply; }; const w = BrowserWindow.getAllWindows().find((x) => /keeps$/.test(x.webContents.getURL())); w.close(); await new Promise((done) => setTimeout(done, 700)); return `${n} ${w.isDestroyed()}`; }, r);
  const one = await tries(1), two = await tries(0); ok('a small window with something unsaved asks, and stays or closes', one === '1 false' && two === '1 true', [one, two]);

  // three pages with something unsaved closed at once: each asks, however long the person thinks about the one before
  await main(({ B }) => B.sweep()); for (const n of [1, 2, 3, 4]) { await main(({ B }, x) => { B.open(x); }, u(`/ask${n}`)); await until(() => main(({ B }) => B.live.get(B.page().id).loading === false)); await wait(200); if (n > 1) await main(({ B }) => { const run = B.live.get(B.page().id); run.input = Date.now(); return run.wc.executeJavaScript('addEventListener("beforeunload", (e) => e.preventDefault()); 0', true); }); }
  await app.evaluate(({ dialog }) => { global.asked = 0; dialog.showMessageBoxSync = () => { global.asked++; const t = Date.now(); while (Date.now() - t < 1300); return 1; }; }); await main(({ B }) => B.closeOthers(B.room().pages[0].id)); await until(() => main(() => global.asked === 3), 9000); await wait(1500); ok('Close the others asks for each page with something unsaved, and Stay keeps it', await main(({ B }) => global.asked === 3 && B.room().pages.length === 4), await main(({ B }) => [global.asked, B.room().pages.map((p) => p.url)]));
  await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 0; }); await main(({ B }) => B.closeOthers(B.room().pages[0].id)); ok('and Leave closes them', await until(() => main(({ B }) => B.room().pages.length === 1)));

  ok('no errors', !errors.length, errors); await app.close(); site.closeAllConnections(); site.close(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
