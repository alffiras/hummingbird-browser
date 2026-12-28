// Where a page is: its address under its name, a lock when the connection is private, and the open lock and words when it is not.
const https = require('https'), http = require('http');
const { launch, fresh, ok, wait, until, sites, done, topOf, tabAt } = require('./kit'), { wayOf, toRead } = require('../src/main/address');
(async () => {
  for (const [url, way] of [['https://a.com/', 'private'], ['http://a.com/', 'open'], ['http://a.com:8080/', 'open'], ['http://93.184.216.34/', 'open'], ['http://10.com/', 'open'], ['http://192.168.1.1/', ''], ['http://172.20.0.4/', ''], ['http://172.40.0.4/', 'open'],
    ['http://localhost:3000/', ''], ['http://x.localhost/', ''], ['http://router/', ''], ['http://nas.local/', ''], ['http://[::1]:80/', ''], ['http://[2606:2800::1]/', 'open'], ['about:blank', ''], ['', '']]) ok(`${url || 'nothing'} is ${way || 'not marked'}`, wayOf(url) === way, wayOf(url));
  for (const [url, site, rest] of [['https://www.a.com/', 'a.com', ''], ['https://a.com:8443/b/c?d=1#e', 'a.com:8443', '/b/c?d=1#e'], ['https://me:pw@b.com/', 'b.com', ''], ['https://ar.wikipedia.org/wiki/%D8%B7%D8%A7%D8%A6%D8%B1', 'ar.wikipedia.org', '/wiki/طائر'],
    ['https://аpple.com/', 'xn--pple-43d.com', ''], ['https://موقع.السعودية/', 'موقع.السعودية', ''], ['https://موقع.com/', 'xn--4gbrim.com', ''], ['https://a.com/%E2%80%AEmoc.elgoog', 'a.com', '/%E2%80%AEmoc.elgoog'], ['https://a.com/a%20%20b', 'a.com', '/a%20%20b'], ['https://a.com/%', 'a.com', '/%']]) { const r = toRead(url); ok(`${url} reads ${site}${rest}`, r.site === site && r.rest === rest, r); }

  const port = await sites.start(), local = `http://uni.localhost:${port}/`;
  process.env.HUMMINGBIRD_FLAGS = `--host-resolver-rules=MAP *.example 127.0.0.1:${port}~--no-proxy-server`; // every site here is ours; it doesn't know https, as an old site
  const { app, bar, errors, main } = await launch(fresh());
  await main(() => { const { session } = process.mainModule.require('electron'); const { protocol } = session.defaultSession; global.secure = (on) => (on ? protocol.handle('https', (q) => new Response(`<!doctype html><title>${new URL(q.url).pathname === '/' ? 'Little Bird Bakery' : 'Bread'}</title><body style="margin:0;font:20px sans-serif"><div style="background:#f3d9a4;height:220px"></div><h1>Bread</h1><a id=a href="/two">two</a>`, { headers: { 'content-type': 'text/html; charset=utf-8' } })) : protocol.unhandle('https')); }).catch((e) => ok('sessions', false, e.message));
  const open = async (x, to = x) => { const id = await main(({ B }, y) => { B.open(y); return B.page().id; }, x); await until(() => main(({ B }, [i, y]) => { const p = B.room().pages.find((q) => q.id === i); return p.url === y && !B.live.get(i).loading; }, [id, to]), 8000); return id; };
  let top; const shot = async (n) => { if (process.env.PICS) { await bar.locator('#look').screenshot({ path: `${process.env.PICS}/where-${n}.png` }).catch(() => {}); } }, strip = async (n) => { if (process.env.PICS) await top.screenshot({ path: `${process.env.PICS}/where-${n}.png`, clip: { x: 0, y: 0, width: await top.evaluate(() => innerWidth), height: 46 } }); };
  const rest = async (n) => { await top.mouse.move(500, 400); await wait(300); await top.mouse.move(...await tabAt(app, n)); await until(() => bar.$('#look.on')); await wait(250); return bar.evaluate(() => { const q = (s) => document.querySelector(`#look ${s}`), at = q('.at'); return { site: q('.at bdi').textContent, more: q('.at i')?.textContent || '', lock: !!at.querySelector('svg'), bare: q('.bare')?.textContent || '', in: at.scrollWidth <= at.clientWidth, cut: q('.at span').scrollWidth > q('.at span').clientWidth, w: q('.at span').offsetWidth, all: q('.nm>div').offsetWidth, copy: q('[data-link]').dataset.link }; }); };
  const marks = () => top.evaluate(() => [...document.querySelectorAll('.tab:not(.gone)')].map((e) => (getComputedStyle(e.querySelector('.bare')).display === 'none' ? '-' : 'o')).join('')), said = (n) => top.evaluate((i) => document.querySelectorAll('.tab')[i].getAttribute('aria-label'), n);

  await open(local); top = topOf(app); let r = await rest(0);
  ok('a page on this PC has its address and no mark', r.site === `uni.localhost:${port}` && !r.lock && !r.bare && await marks() === '-', r); await shot('local');
  await open('http://old.example/', 'http://old.example/'); r = await rest(1);
  ok('one that only speaks http is not secure, in words', r.site === 'old.example' && !r.lock && r.bare === 'Not secure', r); await shot('open');
  ok('and has the open lock beside its name', await marks() === '-o' && /, not secure$/.test(await said(1)), [await marks(), await said(1)]);

  await main(() => global.secure(true));
  await open('https://www.littlebird.example/menu/bread?size=large&from=a-very-long-list-of-things#top'); r = await rest(2);
  ok('a secure page has the closed lock', r.lock && !r.bare && r.site === 'littlebird.example' && r.more.startsWith('/menu/bread?size=large'), r); await shot('private');
  ok('the site is whole, what follows is cut', r.in && !r.cut, r); ok('the copy button still has all of it', r.copy.endsWith('#top') && r.copy.startsWith('https://www.'), r); ok('the strip says nothing of it', await marks() === '-o-' && !/secure/.test(await said(2))); await strip('strip');
  await main(({ B }) => { B.live.get(B.page().id).go('https://littlebird.example/'); }); ok('it follows the page while it shows', await until(() => bar.evaluate(() => document.querySelector('#look.on .nm').textContent.trim() === 'Little Bird Bakerylittlebird.example' && document.querySelector('#look [data-link]').dataset.link === 'https://littlebird.example/')), await bar.textContent('#look'));

  await open('https://paypal.com.signin.account-check-for-you.evil.example/login'); r = await rest(3); ok('a long address keeps its end, which says whose it is', r.cut && r.in && await bar.evaluate(() => { const o = document.querySelector('#look .at span').getBoundingClientRect(), i = document.querySelector('#look .at bdi').getBoundingClientRect(); return Math.abs(o.right - i.right) < 1.5 && i.left < o.left; }), r); await shot('long');
  await open('https://xn--pple-43d.example/'); r = await rest(4); ok('letters that only look like others are not shown as them', r.site === 'xn--pple-43d.example', r); await shot('lookalike');
  await open('https://xn--4gbrim.xn--mgberp4a5d4ar/قائمة/خبز'); r = await rest(5); ok('an Arabic address is Arabic', r.site === 'موقع.السعودية' && r.more === '/قائمة/خبز', r); await shot('arabic');

  // what can't be said
  await main(({ B }) => { B.live.get(B.page().id).fail({ title: 'x', text: 'y', code: 'z' }); B.changed(); }); r = await rest(5); ok('a page that failed has no lock', !r.lock && !r.bare, r); await shot('failed');
  await open('https://never.example/'); await main(({ B }) => { global.never = B.live.get(B.page().id); never.at = ''; B.changed(); }); r = await rest(6); ok('nor has one that did not arrive', !r.lock && !r.bare, r);
  await main(({ B }) => { never.at = 'https://other.example/'; B.changed(); }); r = await rest(6); ok('or that is somewhere else', !r.lock, r);

  // narrow, side by side, asleep
  await main(({ B }) => { B.window.win.setSize(520, 600); }); await wait(500);
  ok('with room for icons only the lock stands on the icon', await marks() === '-o-----' && await top.evaluate(() => { const t = document.querySelectorAll('.tab')[1], a = t.getBoundingClientRect(), b = t.querySelector('.bare').getBoundingClientRect(); return t.classList.contains('slim') && b.left >= a.left && b.right <= a.right && b.width === 14; })); await top.evaluate(() => { document.querySelector('.tabs').scrollLeft = 0; }); await strip('narrow');
  await main(({ B }) => { B.window.win.setSize(1200, 700); const [a, b] = B.room().pages; B.show(a.id); B.put(b.id, 1); }); await wait(600); ok('beside another page it stays', /o/.test(await marks())); await strip('pair');
  ok('its name is whole beside the lock', await top.evaluate(() => { const b = document.querySelector('.tab.open b'); return b.scrollWidth <= b.clientWidth + 1; }));
  ok('no errors', !errors.length, errors);
  await app.close(); sites.stop(); done();
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
