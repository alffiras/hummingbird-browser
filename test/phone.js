// A page in its phone version, in a small window on top: what the site is told, the way there and back, and what goes with it.
const http = require('http'), fs = require('fs'), path = require('path');
const { launch, fresh, ok, wait, until, done, topOf, tabAt } = require('./kit');
/* A site that answers a phone and a computer differently, has a worker that keeps its pages, and frames from another site. */
const server = http.createServer((req, res) => {
  const is = `${/Mobile/.test(req.headers['user-agent']) ? 'phone' : 'computer'}${req.headers['sec-ch-ua-mobile'] === '?1' ? '+hint' : ''}`, { url } = req, [host] = req.headers.host.split(':');
  if (url === '/ask') { res.setHeader('access-control-allow-origin', '*'); return res.end(is); }
  if (url === '/sw.js') { res.setHeader('content-type', 'text/javascript'); return res.end(`self.oninstall=()=>skipWaiting();self.onactivate=(e)=>e.waitUntil(clients.claim());self.onfetch=(e)=>{if(e.request.mode==='navigate')e.respondWith(new Response('<title>kept</title><p id=s>worker</p>',{headers:{'content-type':'text/html'}}))}`); }
  if (host === 'shop.localhost' && url === '/' && /phone/.test(is)) { res.writeHead(302, { location: `http://m.shop.localhost:${port}/` }); return res.end(); }
  res.setHeader('content-type', 'text/html'); res.setHeader('cache-control', 'max-age=9999'); res.setHeader('vary', 'User-Agent');
  if (url === '/frame') return res.end(`<p id=s>${is}</p>`);
  res.end(`<!doctype html><meta name=viewport content="width=device-width"><title>${host}${url}</title><style>body{margin:0;font:16px sans-serif}</style><p id=s>${is}</p><a id=a href="/two">Two</a> <a id=n target=_blank href="/new">New</a><p><input id=f></p><iframe src="http://other.localhost:${port}/frame"></iframe><div style="height:3000px"></div>${url === '/work' ? "<script>navigator.serviceWorker.register('/sw.js')</script>" : ''}`);
});
let port;
(async () => {
  port = await new Promise((r) => { server.listen(0, '127.0.0.1', () => r(server.address().port)); });
  const u = (n, p = '/') => `http://${n}.localhost:${port}${p}`, data = fresh(); let { app, bar, main, errors } = await launch(data);
  const open = async (x) => { await main(({ B }, y) => { B.open(y); }, x); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, x)); return main(({ B }) => B.page().id); };
  const phones = () => main(({ B }) => [...B.phones.all.values()].map((f) => ({ id: f.id, url: f.p.url, visible: f.visible, room: f.p.room, load: f.run.loading }))), one = async () => until(async () => { const [f] = await phones(); return f?.visible && !f.load && f; });
  const js = (id, code) => main(({ B }, [i, c]) => B.live.get(i).wc.executeJavaScript(c, true), [id, code]), says = (id) => js(id, 's.textContent');
  const frame = (id) => main(({ B }, i) => B.live.get(i).wc.mainFrame.framesInSubtree.find((f) => f.url.endsWith('/frame'))?.executeJavaScript('s.textContent + (navigator.userAgentData?.mobile ? "+js" : "")'), id);
  const about = `Promise.all([fetch('/ask').then((r) => r.text()), navigator.userAgentData.getHighEntropyValues(['platform'])]).then(([f, h]) => [f, /Android.*Mobile/.test(navigator.userAgent), navigator.userAgentData.mobile, h.platform, innerWidth, screen.width].join())`;
  const row = (t) => bar.evaluate((x) => { const b = [...document.querySelectorAll('#ctx button')].find((e) => e.textContent.trim() === x); if (b) b.click(); return !!b; }, t), rows = () => bar.evaluate(() => [...document.querySelectorAll('#ctx.on button, #ctx button')].map((e) => e.textContent.trim()));

  // from the strip
  const a = await open(u('a')); await js(a, "sessionStorage.basket = 'full'; a.click()"); await until(() => main(({ B }) => B.page().url.endsWith('/two'))); await wait(400);
  const b = await open(u('b')), top = topOf(app); await main(({ B }, id) => B.show(id), a); await wait(500);
  ok('on the computer a site gives its usual version', await says(a) === 'computer', await says(a));
  await top.mouse.click(...await tabAt(app, 0), { button: 'right' }); await until(() => bar.evaluate(() => !!document.querySelector('#ctx button')));
  const r = await rows(); ok('a page’s menu has Open as phone, after the new window', r.indexOf('Open as phone') === r.indexOf('Open in a new window') + 1 && r.includes('Duplicate'), r); await row('Open as phone');
  let f = await one(); ok('the page is a phone, and gone from the strip', f?.url === u('a', '/two') && await main(({ B }) => B.room().pages.length) === 1 && await main(({ B }) => B.page().id) === b, f);
  ok('the site gives its phone version', await says(f.id) === 'phone+hint', await says(f.id)); const x = await js(f.id, about); ok('its scripts and requests are told the same', x === 'phone+hint,true,true,Android,390,390', x); ok('so is a frame from another site', await until(async () => await frame(f.id) === 'phone+hint+js'), await frame(f.id));
  ok('no other page is', await js(b, about).then((t) => /^computer,false,false,/.test(t)), await js(b, about)); ok('what it kept for this visit came along', await js(f.id, 'sessionStorage.basket') === 'full');
  ok('and it stays when another page is shown', await (async () => { const c = await open(u('c')); const l = await phones(); await main(({ B }, id) => B.close(id), c); return l[0]?.visible; })());

  // around in it
  await js(f.id, "location.href = '/three'"); await until(async () => (await phones())[0].url.endsWith('/three')); await wait(400); ok('the next page is a phone’s too', await says(f.id) === 'phone+hint'); await main(({ B }, id) => B.history(-1, id), f.id); ok('and one can go back', await until(async () => (await phones())[0].url.endsWith('/two')));
  await main(({ B }, id) => { const { wc } = B.live.get(id); wc.sendInputEvent({ type: 'keyDown', keyCode: 'x' }); }, f.id); await js(f.id, 'n.click()'); ok('a link for a new page opens it as an ordinary one', await until(() => main(({ B }) => B.page()?.url.endsWith('/new'))) && (await phones()).length === 1); await main(({ B }) => B.close(B.page().id));
  await main(({ B }, id) => { const { wc } = B.live.get(id); wc.sendInputEvent({ type: 'keyDown', keyCode: 'x' }); }, f.id); await js(f.id, "window.w = open('/small', 'x', 'width=300,height=200'); 0"); ok('a small window of the site, as for signing in, stands over it', await until(() => main(({ B }, id) => { const { own } = B.live.get(id), [w] = own; return w?.getParentWindow() === B.phones.get(id).win; }, f.id))); await js(f.id, 'w.close()');
  await main(({ B }, id) => { B.phones.show(id); const { wc } = B.live.get(id); wc.sendInputEvent({ type: 'keyDown', keyCode: 'r', modifiers: ['control'] }); }, f.id); await wait(700); ok('Ctrl+R in it loads the phone again, as one', await says(f.id) === 'phone+hint');
  await js(f.id, "getSelection().selectAllChildren(s)"); await main(({ B }, id) => B.emit('menu', id, { x: 60, y: 200, selectionText: '', linkURL: '', linkText: '', srcURL: '', mediaType: 'none', isEditable: false, editFlags: {}, misspelledWord: '', dictionarySuggestions: [] }), f.id); await until(async () => (await rows()).includes('Normal page')); ok('its own menu leads back too', (await rows()).slice(0, 3).join() === 'Normal page,Reload,Copy link', await rows()); await bar.keyboard.press('Escape');

  // the sites that need care
  await open(u('w', '/work')); await wait(900); const w = await main(({ B }) => B.page().id); await main(({ B }, i) => B.phones.take(i), w); await until(async () => (await phones()).length === 2); await wait(900); const wid = (await phones())[1].id; ok('a worker that keeps the computer’s pages is passed by', await says(wid) === 'phone+hint', await says(wid)); await main(({ B }, i) => B.close(i), wid);
  await open(u('shop')); await main(({ B }) => { B.phones.take(B.page().id); }); await until(async () => (await phones())[1]?.url.startsWith('http://m.shop')); await wait(300); ok('a site with an address for phones goes there', (await phones())[1]?.url === u('m.shop'), await phones());
  await main(({ B }, i) => B.phones.back(i), (await phones())[1].id); await until(async () => (await phones()).length === 1); await until(() => main(({ B }) => !B.live.get(B.page().id)?.loading)); await wait(900); ok('and the normal page has its usual one', await main(({ B }) => B.page().url) === u('shop') && await says(await main(({ B }) => B.page().id)) === 'computer', await main(({ B }) => B.page().url)); await main(({ B }) => B.close(B.page().id));
  await main(({ B }, y) => B.phones.site(y), 'http://127.0.0.1:9/'); ok('a site that does not open says so in the phone', await until(async () => app.windows().some((p) => p.url().endsWith('phone.html')) && (await Promise.all(app.windows().filter((p) => p.url().endsWith('phone.html')).map((p) => p.evaluate(() => !document.querySelector('main').hidden && document.querySelector('h1').textContent)))).some(Boolean))); await main(({ B }) => B.close([...B.phones.all.keys()].at(-1)));

  // night
  await main(({ tools }) => tools.night(true)); await wait(500); ok('at night it still is a phone', await js(f.id, about) === x); await main(({ tools }) => tools.night(false)); await wait(400); ok('and by day again', await js(f.id, about) === x && await js(f.id, "matchMedia('(prefers-color-scheme:dark)').matches") === false);

  // back to a page
  await main(({ B }, i) => B.phones.back(i), f.id); await until(async () => !(await phones()).length); const q = await until(() => main(({ B }) => { const p = B.page(); return p.url.endsWith('/two') && !B.live.get(p.id).loading && p.id; })); await wait(900);
  ok('Normal page puts it back in the strip', !!q && await main(({ B }) => B.room().pages.length) === 2, q); ok('as on a computer', await says(q) === 'computer' && await js(q, about).then((t) => /^computer,false,false/.test(t)), await says(q)); ok('with the way back it had before', await main(({ B }) => B.live.get(B.page().id).wc.navigationHistory.canGoBack())); ok('and nothing of the phone stays', await until(async () => !app.windows().some((p) => /phone\/(phone|knob)\.html$/.test(p.url())) && !(await main(({ B }) => B.phones.stages.size)), 4000));

  // a saved site, shaking, the private room
  await main(({ B, does }, y) => { B.keep('sites', { url: y, name: 'Saved' }); does.phoneSite(y); }, u('saved')); f = await one(); await main(({ does }, y) => does.phoneSite(y), u('saved')); await wait(300); ok('a saved site opens as a phone, and only once', (await phones()).length === 1 && f.url === u('saved'), await phones());
  await main(({ B }) => B.close([...B.phones.all.keys()][0]));

  // always as a phone
  await main(({ B }, y) => B.keep('pins', { url: y, name: 'Pinned' }), u('pinned')); await wait(300); const pin = (o) => bar.evaluate(([y, q]) => { const e = [...document.querySelectorAll('#bar [data-url]')].find((n) => n.dataset.url === y); if (!e) return false; const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + 5, clientY: r.y + 5 })); const s = document.querySelector('#ctx [data-flip]'); if (!s) return false; const was = s.ariaChecked; if (q) s.click(); return [was, s.ariaChecked, document.querySelector('#ctx').classList.contains('on')].join(); }, [u('pinned'), o]);
  ok('the menu of a pinned site has a switch beside Open as phone', await until(async () => (await pin(false)) === 'false,false,true'), await pin(false)); ok('it turns on, and the menu stays to show it', await pin(true) === 'false,true,true');
  await main(({ does }, y) => does.visit(y), u('pinned')); f = await one(); ok('from then on a click opens the site as a phone', f?.url === u('pinned') && await says(f.id) === 'phone+hint', f); await main(({ B, does }, y) => { B.phones.get([...B.phones.all.keys()][0]).tuck(); does.visit(y); }, u('pinned')); await wait(400); ok('or brings the one it has', (await phones()).length === 1 && (await phones())[0].visible, await phones());
  await main(({ B }, i) => B.phones.back(i), f.id); await until(async () => !(await phones()).length); await wait(500); const n = await main(({ B }) => B.room().pages.length); await main(({ does }, y) => does.visit(y), u('pinned')); f = await one(); ok('its ordinary page becomes the phone', f?.url === u('pinned') && await main(({ B }) => B.room().pages.length) === n - 1, f); await main(({ B }) => B.enter('uni')); await main(({ does }, y) => does.visit(y), u('pinned')); await wait(300); ok('also from another room', (await phones()).length === 1); await main(({ B }) => B.enter('home'));
  ok('the switch is on in the menu, and off again', await pin(true) === 'true,false,true'); await main(({ B }) => B.close([...B.phones.all.keys()][0])); await main(({ does }, y) => does.visit(y), u('pinned')); ok('then a click opens an ordinary page', await until(() => main(({ B }, y) => B.page().url === y, u('pinned'))) && !(await phones()).length); await main(({ B }) => B.close(B.page().id));
  await bar.evaluate(() => { document.querySelector('#ctx').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }); await main(({ does }, y) => does.phoneSite(y), u('saved')); await one();

  await main(({ B }) => { global.s = B.sweep(); }); ok('shaking the circle closes it with the pages', !(await phones()).length && await main(() => global.s.n) === 3, await main(() => global.s.n)); await main(() => global.s.undo()); ok('and Undo brings it back', await until(async () => (await phones()).length === 1) && await main(({ B }) => B.room().pages.length) === 2);
  await main(({ B }) => B.enter('private')); await open(u('hidden')); await main(({ B }) => { B.phones.take(B.page().id); }); await until(async () => (await phones()).length === 2); await wait(400); const s = (await phones())[1]; ok('in the private room it is private', await main(({ B }, i) => B.secret(i) && !B.live.get(i).wc.session.storagePath, s.id) && await says(s.id) === 'phone+hint');
  await main(({ B }) => { B.store.flush(); }); ok('and is never written down', !fs.readFileSync(path.join(data, 'browser.json'), 'utf8').includes('hidden.localhost')); await main(({ B }) => B.enter('uni')); ok('leaving that room closes it, and only it', await until(async () => (await phones()).map((p) => p.url).join() === u('saved')), await phones());
  await main(({ B }) => B.phones.back([...B.phones.all.keys()][0])); await until(async () => !(await phones()).length); ok('a page goes back to the room it came from', await main(({ B }) => B.room().id) === 'home'); await main(({ B }) => { B.phones.take(B.page().id); }); await one();

  // after a restart
  ok('no errors', !errors.length, errors); ok('with a phone open it quits without a word', await Promise.race([app.close().then(() => true), wait(9000)])); ({ app, bar, main, errors } = await launch(data)); ok('after a restart it is a page of its room again', !(await phones()).length && await main(({ B }) => B.S.rooms[0].pages.map((p) => p.url)).then((l) => l.length === 3 && l.includes(u('saved'))), await main(({ B }) => B.S.rooms[0].pages)); ok('no errors then', !errors.length, errors);
  await app.close(); server.closeAllConnections(); server.close(); done();
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
