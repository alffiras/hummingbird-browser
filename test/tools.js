// Tools used on a page, with real keys and a real pointer: finding, selected words, the reading view, text size, night mode and a film on the whole screen.
const http = require('http'), { launch, fresh, ok, wait, until, done } = require('./kit'), { execFileSync } = require('child_process');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim();
const T = 'The tide leans toward the moon and the water follows it along the coast, twice a day. ', A = 'يميل المد نحو القمر ويتبعه الماء على طول الساحل، مرتين في اليوم. ';
const story = (h, t) => `<article><h1>${h}</h1>${`<p>${t.repeat(9)}</p>`.repeat(9)}<p><a id=l href="#end">To the end</a></p><h2 id=end>The end</h2><p>A quokka. ${t.repeat(9)}</p></article>`;
const PAGES = {
  '/story': story('Why the sea keeps time', T), '/arabic': story('لماذا يحفظ البحر الوقت', A), '/plain': '<h1 id=h>Plain</h1><p id=a style="width:300px">first line</p><p id=b style="width:300px">second line</p><input id=f><p>third line</p><div style="height:2000px"></div>',
  '/own': `<style>html{background:#fff}html[dark]{background:#0f0f0f;color:#f1f1f1}body{margin:0}button{border:0;width:120px;height:36px;margin:20px}#grey{background:rgba(255,255,255,.1);color:#fff}#white{background:#f1f1f1;color:#0f0f0f}#ask{background:rgba(255,255,255,.2)}#open{background:oklch(.95 0 0)}main{height:1500px}</style><script>document.documentElement.setAttribute('dark', '')</script><main><button id=grey>a</button><button id=white>b</button><button id=ask>c</button><button id=open>d</button></main>`,
  '/column': `<body style="background:#222"><main style="background:#fff;color:#111;width:60%;height:2000px;margin:auto">Words</main>`,
  '/player': `<div id=movie style="position:relative;width:480px;height:270px;background:#000"><div><video id=v muted autoplay style="width:480px;height:270px"></video></div><div id=vol style="position:absolute;left:20px;bottom:20px;width:100px;height:8px;background:#fff"></div></div><p id=under style="width:300px;background:#eee;color:#111">&nbsp;</p><canvas id=c width=480 height=270 hidden></canvas><script>const g = c.getContext('2d'); let n = 0; setInterval(() => { g.fillStyle = n++ % 2 ? '#302020' : '#312020'; g.fillRect(0, 0, 480, 270); }, 60); v.srcObject = c.captureStream();</script>`,
  '/wide': `<style>body{margin:0}#stage{position:relative;height:270px}#movie{position:absolute;inset:0}#holder{position:relative}video{position:absolute;left:calc(50vw - 240px);width:480px;height:270px}#chrome{position:absolute;left:12px;right:12px;bottom:0;height:40px}#vol{position:absolute;left:20px;top:16px;width:100px;height:8px;background:#fff}</style><div id=stage><div id=movie><div id=holder><video id=v muted autoplay></video></div><div id=chrome><div id=vol></div></div></div></div><p id=under style="width:300px;background:#eee;color:#111">&nbsp;</p><div style="height:1400px"></div><canvas id=c width=480 height=270 hidden></canvas><script>const g = c.getContext('2d'); let n = 0; setInterval(() => { g.fillStyle = n++ % 2 ? '#302020' : '#312020'; g.fillRect(0, 0, 480, 270); }, 60); v.srcObject = c.captureStream();</script>`,
  '/beside': `<style>#row{display:flex;gap:20px}</style><div id=row><video id=v muted autoplay style="width:480px;height:270px"></video><div id=vol style="width:200px;height:200px;background:#fff">Words beside it</div></div><canvas id=c width=480 height=270 hidden></canvas><script>const g = c.getContext('2d'); let n = 0; setInterval(() => { g.fillStyle = n++ % 2 ? '#302020' : '#312020'; g.fillRect(0, 0, 480, 270); }, 60); v.srcObject = c.captureStream();</script>`,
  '/film': '<div id=film style="background:#d8262f;height:200px"><button id=b onclick="film.requestFullscreen()">Full</button></div>',
};
(async () => {
  const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(`<!doctype html><title>${q.url}</title><body style="font:18px sans-serif">${PAGES[q.url] || q.url}`); }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const u = (p, n = 'one') => `http://${n}.localhost:${server.address().port}${p}`, { app, bar, errors, main } = await launch(fresh());
  await main(({ B }) => { B.S.hinted = true; }); bar.setDefaultTimeout(5000);
  const open = async (url) => { await main(({ B }, y) => { B.open(y); }, url); await until(() => main(({ B }, y) => B.page().url === y && !B.live.get(B.page().id).loading, url)); await wait(500); return app.windows().filter((w) => w.url() === url).at(-1); };
  const at = async (page, s, dx) => { const b = await page.locator(s).first().boundingBox(), w = await main(({ B }) => { const c = B.window.win.getContentBounds(), r = B.window.rects().find((q) => q.id === B.page().id); return [c.x + r.x, c.y + r.y]; }); return [Math.round(w[0] + b.x + (dx ?? b.width / 2)), Math.round(w[1] + b.y + b.height / 2)]; };
  const click = async (p, b = 1) => { x('mousemove', ...p); await wait(80); x('click', b); await wait(400); }, key = async (...k) => { x('key', ...k); await wait(350); };
  const text = (s) => bar.evaluate((q) => document.querySelector(q)?.textContent || '', s), shown = (s) => bar.evaluate((q) => !!document.querySelector(q), s), typing = () => main(({ B }) => !!B.live.get(B.page().id)?.wc.isFocused());
  const select = async (a, b) => { x('mousemove', ...a); x('mousedown', 1); await wait(80); x('mousemove', b[0] - 20, b[1]); await wait(80); x('mousemove', ...b); x('mouseup', 1); return until(() => shown('#ctx.by'), 2500); };
  const run = (f) => main(f), reads = () => main(({ B }) => !!B.live.get(B.page().id).reading), far = () => main(({ B }) => B.live.get(B.page().id).scroll);

  // finding, and where the keyboard is afterwards
  await open(u('/story', 'two')); const plain = await open(u('/plain'));
  await click(await at(plain, '#h')); await key('ctrl+f'); await until(() => shown('#findin')); x('type', 'line'); const n = () => text('#fcount');
  ok('find counts', await until(async () => /of 3/.test(await n())), await n()); const first = await n(); await key('Return'); await until(async () => await n() !== first); await key('shift+Return'); ok('Shift and Enter goes back', await until(async () => await n() === first), [first, await n()]);
  await run(({ B }) => { B.show(B.room().pages[0].id); }); ok('another page is searched as well', await until(async () => await n() === 'Not on this page'), await n());
  await run(({ B }) => { B.show(B.room().pages[1].id); }); await wait(300); await key('Escape'); ok('after Escape the page has the keyboard', await until(typing) && !(await shown('#findin')));
  await click(await at(plain, '#f')); x('click', 3); await until(() => shown('#ctx.on')); await key('Escape'); x('type', '1 is typed'); await wait(300); ok('also after Escape in its right-click menu', await plain.inputValue('#f') === '1 is typed' && !(await shown('#bar.drill')), await plain.inputValue('#f'));

  // selected words
  ok('selecting shows the menu', await select(await at(plain, '#a', 2), await at(plain, '#b', 60))); ok('no words shine through it', /^(#|rgb\()/.test(await bar.evaluate(() => getComputedStyle(document.querySelector('#app')).getPropertyValue('--deep').trim())));
  await bar.click('#ctx [aria-label="Search the web"]'); ok('two lines can be looked up', await until(async () => /^first line second/.test(await bar.inputValue('#goin'))), await bar.inputValue('#goin').catch(() => '')); await key('Escape');
  await click(await at(plain, '#h')); await select(await at(plain, '#a', 2), await at(plain, '#b', 60)); await key('ctrl+f'); ok('and found', await until(async () => await n() === '1 of 1'), await n()); await key('Escape');
  await click(await at(plain, '#h')); await select(await at(plain, '#a', 2), await at(plain, '#b', 60)); await key('ctrl+w'); ok('the menu goes with its page', await until(async () => !(await shown('#ctx.on'))));

  // the reading view
  const page = await open(u('/story')), views = () => page.evaluate(() => document.querySelectorAll('#hummingbird-reader').length);
  await click(await at(page, 'h1')); await run(({ does }) => { does.read(); does.read(); }); ok('two quick clicks open one reading view', await until(reads) && await views() === 1, await views()); await wait(300);
  await key('Page_Down'); ok('the keys scroll it, and the circle shows how far', await until(async () => await far() > 0), await far());
  await key('ctrl+f'); await until(() => shown('#findin')); x('type', 'quokka'); ok('only what can be read is searched', await until(async () => await n() === '1 of 1'), await n()); await key('Escape'); await key('Home'); await wait(300);
  const [X, Y] = await at(page, 'h1'), w = await main(({ B }) => B.window.win.getContentBounds()), mid = Math.round(w.x + w.width / 2);
  await click([mid, w.y + 500]); ok('words selected in it have the menu', await select([mid - 150, w.y + 300], [mid + 100, w.y + 300])); await key('Escape');
  const paper = () => main(async ({ B }) => { const i = await B.live.get(B.page().id).wc.capturePage({ x: 5, y: 300, width: 1, height: 1 }); return i.toBitmap()[0]; });
  await run(({ does }) => { does.night(); }); ok('night darkens it', await until(async () => await paper() < 60)); await run(({ does }) => { does.night(); }); ok('and day makes it light again', await until(async () => await paper() > 200), await paper());
  await page.evaluate(() => history.pushState({}, '', '/next')); ok('it goes when the site shows something else', await until(async () => !(await reads())) && await views() === 0 && await page.evaluate(() => !document.body.inert));
  const arabic = await open(u('/arabic')); await run(({ does }) => does.read()); await until(reads); await key('ctrl+f'); await until(() => shown('#findin')); await bar.fill('#findin', 'لماذا يحفظ'); ok('an Arabic title is there once', await until(async () => await n() === '1 of 1'), await n()); await key('Escape'); await run(({ does }) => does.read());

  // text size in the private room
  await run(({ B }) => { B.S.text = 125; B.enter('private'); }); const own = await open(u('/plain')), size = () => main(({ B }) => Math.round(B.live.get(B.page().id).text * 100));
  await click(await at(own, '#h')); await key('ctrl+equal'); const big = await size(); await key('F5'); await wait(700); ok('the text size stays for the site', big > 125 && await size() === big, [big, await size()]);
  await key('ctrl+0'); ok('and is called what it is', await until(async () => /125%/.test(await text('#tip'))), await text('#tip')); await run(({ B }) => { B.S.text = 100; B.enter('home'); });

  // night: frames of other sites, and the strip of a page that was behind
  const host = await open(u('/plain', 'three')); await host.evaluate((s) => { document.body.innerHTML = `<iframe src="${s}" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>`; }, u('/plain', 'four')); await wait(600);
  await run(({ does }) => { does.night(); }); ok('a frame of another site turns dark too', await until(async () => await paper() < 60), await paper());
  await run(({ B }) => { B.show(B.room().pages[0].id); }); await wait(250); ok('no white strip over a page that was behind', await main(({ B }) => { const { tone } = B.live.get(B.page().id); return !tone || parseInt(tone.slice(1, 3), 16) < 60; })); await run(({ does }) => { does.night(); });

  // night: what lies on a film keeps its colours, on a site with a dark look of its own and on a light one; words beside the film don't
  for (const n of ['five', 'six']) {
    const f = await open(u('/player', n)); if (n === 'six') await f.evaluate(() => { document.body.style.cssText = 'background:#0f0f0f;color:#fff'; });
    await run(({ does }) => { does.night(); }); await wait(900);
    const c = async (s) => { const b = await f.locator(s).boundingBox(); return main(async ({ B }, [x, y]) => (await B.live.get(B.page().id).wc.capturePage({ x, y, width: 1, height: 1 })).toBitmap()[0], [Math.round(b.x + 5), Math.round(b.y + b.height / 2)]); };
    ok(`the line for the sound stays white at night${n === 'six' ? ' on a dark site' : ''}`, await until(async () => await c('#vol') > 240), await c('#vol')); n === 'five' ? ok('and a light box under the film is dark', await c('#under') < 80, await c('#under')) : ok('and a dark site keeps its light box', await c('#under') > 200, await c('#under')); await run(({ does }) => { does.night(); });
  }

  // night: on a wide screen the film stands in the middle of its player, which is see-through; the same when it covers a site that is dark by itself
  {
    const c = async (f, s) => { const b = await f.locator(s).boundingBox(); return main(async ({ B }, [x, y]) => (await B.live.get(B.page().id).wc.capturePage({ x, y, width: 1, height: 1 })).toBitmap()[0], [Math.round(b.x + 5), Math.round(b.y + b.height / 2)]); }, night = () => run(({ does }) => { does.night(); });
    let f = await open(u('/wide', 'five')); await night(); ok('beside a film in the middle of a wide player the line stays white', await until(async () => await c(f, '#vol') > 240), await c(f, '#vol')); ok('and what is under the player is dark', await until(async () => await c(f, '#under') < 80), await c(f, '#under')); await night();
    f = await open(u('/beside', 'five')); await night(); await wait(600); ok('words beside a film are darkened with the page', await until(async () => await c(f, '#vol') < 80), await c(f, '#vol')); await night();
    f = await open(u('/own', 'five')); const is = () => main(({ B }) => !!B.live.get(B.page().id).dark); await wait(500); ok('a dark site is known', await is());
    await f.evaluate(() => { const v = document.createElement('video'); v.id = 'all'; v.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh'; document.documentElement.style.background = 'none'; document.body.append(v); document.documentElement.setAttribute('full', ''); }); await wait(700); ok('and stays so while a film covers it', await is());
    await f.evaluate(() => { document.querySelector('#all').remove(); document.documentElement.style.background = '#fff'; document.documentElement.setAttribute('full', '1'); }); await wait(700); ok('made light behind it, it is noticed', !(await is()));
  }

  // night: a site that is dark by a setting of its own, and says so to nobody, looks as by day: grey buttons, white ones and pictures drawn in them
  {
    const f = await open(u('/own', 'five')), look = async () => { await wait(1100); const { pts, dpr } = await f.evaluate(() => ({ dpr: devicePixelRatio, pts: ['#grey', '#white', '#ask', '#open'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + 12, r.y + 4]; }) })); return (await main(async ({ B }, l) => { const o = []; for (const [x, y] of l) o.push((await B.live.get(B.page().id).wc.capturePage({ x: Math.round(x), y: Math.round(y), width: 1, height: 1 })).toBitmap()[0]); return o.join(); }, pts)) || dpr; };
    const day = await look(), told = () => main(({ B }) => !!B.live.get(B.page().id).dark); ok('a site that is dark by itself is known', await told());
    await run(({ does }) => { does.night(); }); const night = await look(); ok('at night it looks as by day', night === day && +day.split(',')[0] > 30 && +day.split(',')[1] > 240, [day, night]);
    await f.evaluate(() => { document.documentElement.removeAttribute('dark'); }); await wait(500); ok('made light by its own switch it is darkened', !(await told()) && await until(async () => await paper() < 60), await paper());
    await f.evaluate(() => { document.documentElement.setAttribute('dark', ''); }); await wait(500); ok('and dark again left alone', await told() && await look() === day, day);
    await f.goto(u('/plain', 'five')); ok('the next page on it is darkened', !(await told()) && await until(async () => await paper() < 60), await paper());
    await f.goto(u('/column', 'five')); await wait(700); ok('so is a light column on a dark ground', !(await told())); await run(({ does }) => { does.night(); });
  }

  // a film on the whole screen; the test tool counts as someone recording the page, and the engine then shows a film as small as the last picture taken of it, so none is taken
  await run(({ B }) => { B.window.look = async () => {}; });
  const film = await open(u('/film')), full = () => main(({ B }) => !!B.window.full), whole = async () => { await click(await at(film, '#b')); return until(full); };
  await whole(); await wait(500); x('mousemove', 700, 600); x('click', 3); await wait(500); await key('Escape'); ok('a right-click takes no keys from a film', await until(async () => !(await full())));
  await wait(500); await whole(); await wait(500); await key('ctrl+f'); ok('Ctrl+F leaves the whole screen and finds', await until(async () => !(await full())) && await until(() => bar.evaluate(() => !!document.querySelector('#findin')?.offsetWidth && document.activeElement.id === 'findin'))); await key('Escape');
  await wait(500); await whole(); await wait(500); await key('ctrl+s'); await until(() => main(({ over }) => over.isFocused())); await wait(400); x('keydown', 'Escape'); await wait(80); x('keyup', 'Escape'); await until(() => main(({ over }) => !over.isFocused())); await wait(500); ok('Escape puts away search over a film, and the film stays', await full() && await main(({ over }) => !over.isFocused())); await key('Escape'); ok('once more leaves it', await until(async () => !(await full())));
  await wait(500); await whole(); await wait(500); await key('F11'); ok('F11 leaves it', await until(() => main(({ B }) => !B.window.whole)));
  await wait(500); await whole(); await wait(500); await key('alt+2'); ok('the bar is there in a room without pages, though a film fills the screen in another', await until(() => bar.isVisible('#puck')) && await main(({ B }) => !B.window.visible));
  await key('alt+1'); ok('and hidden again over the film', await until(async () => await full() && !(await bar.isVisible('#puck')))); await key('Escape'); await until(async () => !(await full()));
  await wait(500); await whole(); await wait(500); await key('alt+2'); await main(({ B }) => { B.naps.shared = () => false; const id = B.S.rooms[0].pages.at(-1).id; return B.naps.sleep(id, true); });
  await key('alt+1'); ok('a page that slept meanwhile is back in its window, with the bar', await until(() => bar.isVisible('#puck')) && await main(({ B }) => B.window.visible && !B.window.whole));
  ok('no errors', !errors.length, errors); await app.close(); server.closeAllConnections(); server.close(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 600)); process.exit(2); });
