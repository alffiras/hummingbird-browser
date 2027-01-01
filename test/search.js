// What is typed into search: answers to sums, money and units, what Enter does, and what is found in this browser. Enter only browses.
const http = require('http'), fs = require('fs'), path = require('path');
const { launch, fresh, ok, wait, until, done } = require('./kit');
process.env.TZ = 'Asia/Riyadh';
const day = new Date().toISOString().slice(0, 10), EUR = { USD: 1.0645, SAR: 3.991875, GBP: 0.83463, AED: 3.9092, EGP: 57.2, KWD: 0.33, QAR: 3.87, BHD: 0.4, OMR: 0.41, JOD: 0.75, TRY: 45, JPY: 165, CNY: 7.7, INR: 96, PKR: 300, CHF: 0.93, CAD: 1.5, AUD: 1.6, KRW: 1500, NOK: 11, SEK: 11, DKK: 7.46 };
const asked = [], rates = [], called = []; let net = false, slow = 0, other = false;
const web = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); called.push(q.url);
  if (u.pathname === '/rates') { rates.push(q.url); return setTimeout(() => (net ? r.end(other ? JSON.stringify({ result: 'success', base_code: 'USD', time_last_update_unix: Math.floor(Date.now() / 1000), rates: Object.fromEntries(Object.entries({ ...EUR, EUR: 1 }).map(([c, x]) => [c, x / EUR.USD])) }) : JSON.stringify(Object.entries(EUR).map(([quote, rate]) => ({ date: day, base: 'EUR', quote, rate })))) : q.socket.destroy()), slow); }
  if (u.pathname === '/complete') { const w = u.searchParams.get('q'); asked.push(w); return setTimeout(() => r.end(JSON.stringify([w, [`${w} ideas`, `${w} near me`, 'https://www.zoomed.example/'], ['', '', 'Zoomed'], [], { 'google:suggesttype': ['QUERY', 'QUERY', 'NAVIGATION'] }])), 60); }
  r.setHeader('content-type', 'text/html'); r.end(`<title>${u.pathname === '/' ? 'Paper shop' : u.pathname.slice(1)}</title><h1>hello</h1>`);
});
web.listen(0, '127.0.0.1', async () => {
  const at = `http://127.0.0.1:${web.address().port}`, site = (n, p = '/') => `http://${n}.localhost:${web.address().port}${p}`; process.env.HUMMINGBIRD_RATES = `${at}/rates`; process.env.HUMMINGBIRD_SUGGEST = at;
  const data = fresh(), { app, bar, main, errors } = await launch(data), shot = (n) => process.env.PICS && bar.screenshot({ path: `${process.env.PICS}/search-${n}.png` });
  fs.writeFileSync(path.join(data, 'floor.pdf'), 'x');
  await main(async ({ B, folders, notes, clips }, [u, dir, far]) => {
    const r = B.room(); r.sites = [{ url: u.replace('NAME', 'paper'), name: 'Paper shop', icon: '' }, { url: u.replace('NAME', 'lamps'), name: 'Lights', icon: '' }]; B.addRoom({ name: 'Study' });
    await folders.make({ name: 'Coffee places', in: r.id });
    for (const x of ['Shopping: milk, bread, coffee', 'Night shift on Thursday', 'Dinner at 24/7 place', 'قهوة مع سارة', 'A <b>bold</b> idea & more']) await notes.put({ k: 'note', x });
    await notes.put({ k: 'todo', t: 'Packing', items: [['Socks', 1], ['Camera charger', 0], ['Hat', 0], ['Map', 0], ['Night light', 0]] });
    B.past.bring([['coffee-table', 'Coffee table with storage'], ['tt1', 'Night at the Museum']].map(([p, title], i) => ({ url: `${far}${p}`, title, n: 9, t: Date.now() - i * 1e6 })));
    B.downs.list.push({ id: 71, at: Date.now(), name: 'Coffee floor plan.pdf', file: `${dir}/floor.pdf`, url: '', site: 'uni', size: 1, is: 'done' }, { id: 72, at: 5, name: 'Coffee half.pdf', file: '', url: '', site: 'uni', size: 1, is: 'stopped' });
    B.changed();
  }, [site('NAME'), data, site('old')]);
  await wait(300);
  const open = async () => { if (!(await bar.$('#goin'))) { await main(({ B }) => B.emit('key', 'seek')); await bar.waitForSelector('#goin'); await wait(250); } };
  const type = async (t, ms = 420) => { await open(); await bar.fill('#goin', t); await wait(ms); };
  const rows = () => bar.evaluate(() => [...document.querySelectorAll('#golist .an,#golist .li,#golist .app,#golist [data-mnote],#golist [data-mfile],#golist [data-mclip],#golist [data-ffile]')].map((e) => `${e.matches('.sel') || e.closest('.set.sel') ? '*' : ''}${(e.matches('.app,.an') && e.ariaLabel || e.innerText).replace(/\s*\n+\s*/g, ' / ')}`));
  const first = async () => (await rows())[0], big = () => bar.evaluate(() => { const e = document.querySelector('#golist .an:not(.small)'); return e && `${e.querySelector('b').firstChild.data}${e.querySelector('em') ? ` ${e.querySelector('em').innerText}` : ''}${e.matches('.sel') ? '' : ' NOT CHOSEN'}`; }), little = () => bar.evaluate(() => document.querySelector('#golist .an.small')?.innerText.replace(/\n+/g, ' / '));
  const clip = () => app.evaluate(({ clipboard }) => clipboard.readText()), where = () => main(({ B }) => B.page()?.url || ''), pages = () => main(({ B }) => B.room().pages.length);
  /* the web search is looked for by its address, and nothing is ever really opened */
  await main(({ B }) => { global.went = []; for (const k of ['visit', 'open', 'go', 'add']) if (typeof B[k] === 'function') { const f = B[k].bind(B); B[k] = (...a) => { global.went.push([k, ...a.filter((x) => typeof x === 'string')].join(' ')); return f(...a); }; } });
  const enter = async () => { await main(() => { global.went.length = 0; }); await bar.keyboard.press('Enter'); await wait(500); return main(() => global.went.join(' | ')); };

  /* ---------- sums and units ---------- */
  for (const [t, v] of Object.entries({ '1+1': '2', '1 + 1 =': '2', '(12+8)*3': '60', '43cm to mm': '430 mm', '43cm to mm =': '430 mm', '15% of 240': '36', '24/7=': '3.43', '35mm=': '3.5 cm', '٤٣ سم إلى ملم': '430 mm', '5\'10"': '177.8 cm', '5 pm in london': '8:00 PM', '2^100': '1.268 × 10³⁰' })) { await type(t, 140); const b = await big(); ok(`${t} is ${v}`, b === v, b); }
  await type('43cm to mm'); await shot('unit'); ok('with the search of the web below it', (await rows()).join().includes('Search the web for “43cm to mm”'), await rows());
  ok('sums are not sent to the search', !asked.length, asked);
  await type('1+1', 60); await enter(); ok('Enter copies the answer', await clip() === '2' && !(await bar.$('#goin')), await clip()); ok('says so', await bar.evaluate(() => /2 copied/.test(document.querySelector('#tip').textContent)));
  await type('43cm to mm'); ok('the answer has a Copy button with the sign of the Enter key', await bar.evaluate(() => { const k = document.querySelector('#golist .an kbd'); return k.textContent === 'Copy' && k.querySelector('.ic').getBoundingClientRect().width > 10; })); await shot('copy');
  await bar.keyboard.press('ArrowDown'); await wait(100); ok('without that sign while something else is chosen', await bar.evaluate(() => !document.querySelector('#golist .an kbd .ic').offsetWidth && !document.querySelector('#golist .an kbd .ic').getBoundingClientRect().width)); await bar.click('#golist .an kbd'); await wait(300); ok('a click on it copies', await clip() === '430' && !(await bar.$('#goin')), await clip());
  await type('12345*1000'); ok('big numbers have their commas', await big() === '12,345,000'); await enter(); ok('which are not copied', await clip() === '12345000', await clip());
  for (const t of ['24/7', '7/11', '4x4', '35mm', '5-3', '1+1=2']) { await type(t); ok(`${t} is looked up, with the sum below`, /^\*Search the web/.test(await first()) && !!(await little()) && !(await big()), [await rows(), await little()]); }
  await type('24/7'); await shot('maybe'); await bar.click('#golist .an.small'); await wait(300); ok('a click copies that one', await clip() === '3.43', await clip());
  for (const t of ['2026-12-30', '0501234567', '+966 50 123 4567', '1984', 'iphone 17', '35$ headphones', '10 cm heels', 'c++', '50/50 club', '2024/25']) { await type(t, 160); ok(`${t} has no answer`, /^\*Search the web/.test(await first()) && !(await big()) && !(await little()), await rows()); }

  /* ---------- money ---------- */
  ok('no rates are asked for until money is typed', !rates.length, rates);
  await type('35$'); await until(async () => /can’t be reached/.test(await little())); ok('without the internet it says so', /can’t be reached/.test(await little()), await little()); ok('and Enter searches', /^\*Search the web/.test((await rows()).find((x) => x[0] === '*')), await rows()); await shot('norates');
  net = true; slow = 500; await bar.keyboard.press('Escape'); await wait(400); rates.length = 0;
  await type('35$', 0); ok('while they come it says so', await until(async () => /Getting today’s rates/.test(await little())), await little()); await until(big); ok('35$ in riyals', await big() === '131.25 SAR', await big()); await shot('money');
  slow = 0; for (const [t, v] of Object.entries({ '35$ =': '131.25 SAR', '35 usd to gbp': '27.44 GBP', '$1,000 in euro': '939.41 EUR', '٣٥ دولار': '131.25 SAR', '100 ريال': '26.67 USD', '100 sar': '26.67 USD' })) { await type(t, 140); const b = await big(); ok(`${t} is ${v}`, b === v, b); }
  ok('one list for all of it, which says nothing of what was typed', rates.length === 1 && rates[0] === '/rates', rates); ok('nor is it sent to the search', !asked.some((w) => /^(35|100|\$|٣)/.test(w) && !/headphones|mm/.test(w)), asked);
  await type('35$'); await bar.click('#golist .also button >> nth=1'); await wait(300); ok('a click on another money copies that', await clip() === '27.44', await clip());

  /* ---------- Enter only browses ---------- */
  const search = (t) => new RegExp(`google\\.\\w+/search\\?q=${encodeURIComponent(t).replace(/%20/g, '(%20|\\+)')}|web ${t}| ${t}$`);
  for (const t of ['night', 'coffee', 'study', 'packing', 'settings', 'clips', 'museum']) { await type(t); const r = await rows(); ok(`${t} is looked up`, r[0] === `*Search the web for “${t}” / Google`, r); }
  const n = await pages(); await type('night'); await shot('night'); const night = await main(({ B }) => B.S.night); const w = await enter(); ok('night and Enter does not darken the pages', await main(({ B }) => B.S.night) === night && await pages() === n + 1, [w, await pages()]); ok('but searches for it', /night/.test(await where() + w), [w, await where()]);
  await type('pap'); ok('a saved site by its name', /^\*P \/ Paper shop/.test(await first()), await rows()); await enter(); ok('opens with Enter', (await where()).startsWith('http://paper.localhost'), await where());
  await type('lamps'); ok('or by its address', /^\*L \/ Lights/.test(await first()), await rows());
  await type('wikipedia'); ok('a well-known one by its whole name', /^\*W \/ Wikipedia/.test(await first()), await rows()); await type('wikiped'); ok('not by half of it', /^\*Search the web/.test(await first()), await rows());
  const logos = () => bar.evaluate(() => { const l = [...document.querySelectorAll('#golist .li[data-web],#golist .li[data-plain]')].map((e) => e.querySelector('i>img')); return l.length > 1 && l.every((i) => i?.complete && i.naturalWidth && i.getBoundingClientRect().width > 25) ? [...new Set(l.map((i) => i.src.split('/').at(-1)))].join() : `missing in ${l.filter((i) => !i?.naturalWidth).length} of ${l.length}`; });
  for (const [k, name] of [['duck', 'DuckDuckGo'], ['brave', 'Brave'], ['google', 'Google']]) { await main(({ B }, e) => { B.S.engine = e; B.changed(); }, k); await wait(150); await type(`lamp ${k}`, 500); await shot(`engine-${k}`); ok(`${name}: its own icon on every line that searches there`, await logos() === `${k}.svg` && (await first()).endsWith(name), [await logos(), await first()]); }
  await type('example.com'); ok('an address', /^\*Go to example\.com/.test(await first()), await rows());
  await open(); await bar.fill('#goin', ''); await bar.keyboard.type('coffee', { delay: 5 }); const c = await pages(); await bar.keyboard.press('Enter'); await wait(500); ok('Enter right after typing does the same', await pages() === c + 1 && !/coffee-table/.test(await where()), await where());

  /* ---------- what is in this browser ---------- */
  await type('coffee', 700); await shot('coffee'); let r = (await rows()).join('\n');
  ok('the folder, the old page, the note and the download', /Coffee places, Folder/.test(r) && /Coffee table with storage/.test(r) && /milk, bread, coffee/.test(r) && /Coffee floor plan \/ Download/.test(r), r); ok('not what never arrived', !/Coffee half/.test(r)); ok('under their own heading', await bar.evaluate(() => document.querySelector('.lab.in')?.innerText === 'In your browser'));
  ok('the word is marked', await bar.evaluate(() => document.querySelector('[data-mnote] mark')?.textContent.toLowerCase() === 'coffee'));
  const chosen = []; for (let i = 0; i < 9; i++) { chosen.push((await rows()).find((x) => x[0] === '*')?.slice(1, 14)); await bar.keyboard.press('ArrowDown'); await wait(40); } ok('the arrows go through all of it', new Set(chosen).size === (await rows()).length && !chosen.includes(undefined), chosen);
  await type('bread'); await bar.keyboard.press('ArrowUp'); await wait(100); ok('the last one is a step up from the first', /^\*Shopping/.test((await rows()).at(-1)), await rows()); await bar.keyboard.press('Enter'); ok('Enter on a note opens it in Notes', await until(() => bar.evaluate(() => !!document.querySelector('#notes'))));
  await wait(500); for (let i = 0; i < 4 && await bar.$('#notes'); i++) { await bar.keyboard.press('Escape'); await wait(300); }
  await type('charger'); ok('a line of a to-do list, with that line first', /Packing \/ Camera charger/.test((await rows()).join()), await rows());
  await type('قهوه'); ok('Arabic, however it is written', /قهوة مع سارة/.test((await rows()).join()), await rows()); await type('سارة'); await shot('arabic');
  await type('bold'); ok('signs in a note stay signs', /A <b>bold<\/b> idea & more/.test((await rows()).join()), await rows());
  await app.evaluate(({ shell }) => { global.opened = []; shell.openPath = async (f) => { global.opened.push(f); return ''; }; }); await type('floor plan'); await bar.click('#golist [data-mfile]'); await wait(400); ok('a click opens the download', await main(() => global.opened.join().endsWith('floor.pdf')), await main(() => global.opened));
  await type('night'); await bar.click('#golist [data-flip=night]'); await wait(500); ok('night mode is switched right there', await main(({ B }) => !!B.S.night) !== !!night && !!(await bar.$('#goin')) && await bar.evaluate(() => !!document.querySelector('[data-flip=night] .flip.on'))); await bar.click('#golist [data-flip=night]'); await wait(300);
  const [key] = await bar.evaluate(() => [document.querySelector('#golist [data-set][aria-pressed=false]')?.dataset.set || '']); ok('and a setting of it', !!key); await bar.click(`#golist [data-set="${key}"]`); await wait(300); ok('is changed right there', String(await main(({ B }, k) => B.S[k], key.split(':')[0])) === key.split(':')[1] && await bar.evaluate((k) => document.querySelector(`[data-set="${k}"]`).ariaPressed === 'true', key), key);
  await type('shortcuts'); r = await rows(); ok('other settings by name', r.some((x) => / \/ Setting$/.test(x)), r); await bar.click('#golist [data-pref]'); ok('open the settings', await until(() => bar.evaluate(() => !!document.querySelector('#st')))); await shot('settings');
  await wait(300); for (let i = 0; i < 4 && await bar.$('#st'); i++) { await bar.keyboard.press('Escape'); await wait(500); }
  await type('study'); ok('a room', await bar.evaluate(() => !!document.querySelector('#golist .app[data-enter]')), await rows()); await bar.click('#golist .app[data-enter]'); await wait(500); ok('is entered with a click', await main(({ B }) => B.room().name === 'Study'));
  /* ---------- the private room ---------- */
  await main(({ B }) => B.enter('private')); await wait(300); called.length = 0; await type('reddit'); await type('lamps for a small room', 700); const shy = await rows();
  ok('in the private room nothing that is typed is sent anywhere', !called.length && /^\*Search the web/.test(shy[0]) && !shy.some((x) => /near me|zoomed/i.test(x)), [called, shy]);
  await type('wikipedia'); ok('the well-known sites this browser has with it are still there', /^\*W \/ Wikipedia/.test(await first()) && !called.length, [await rows(), called]); await shot('private');
  ok('also not when it is asked for another way', await main(async ({ does }, t) => JSON.stringify([await does.suggest(t), await does.siteIcon('reddit.com')]), 'sesame') === '[{"sites":[],"words":[]},null]' && !called.length, called);
  await bar.fill('#goin', 'paper lanterns'); await main(({ B }) => B.enter(B.S.rooms[0].id)); await wait(500); ok('nor when the room is left a moment later', !called.some((x) => /lantern/.test(x)), called);
  await bar.keyboard.press('Escape'); await wait(300); await type('lanterns'); ok('outside of it the search completes what is typed', called.some((x) => /complete\?q=lanterns/.test(x)) && (await rows()).join().includes('lanterns near me'), [called, await rows()]);
  await type('a'); ok('one letter does not bring up every note', !(await bar.$('#golist [data-mnote]')), await rows());
  await type('x'.repeat(300), 200); ok('a very long text is still only a search', (await rows()).length >= 1 && /^\*Search/.test(await first()));
  ok('it stays inside the screen', await (async () => { await type('coffee', 600); return bar.evaluate(() => { const b = document.querySelector('#bar').getBoundingClientRect(); return b.bottom <= innerHeight && b.right <= innerWidth && b.left >= 0; }); })());
  await bar.keyboard.press('Escape'); await wait(300); ok('Escape closes it', !(await bar.$('#goin')));
  ok('nothing went wrong on the way', errors.filter((e) => !/ERR_|net::/.test(e)).length === 0, errors);
  await app.close().catch(() => {});
  // the second list of rates, for when the first can't be reached
  other = true; const b2 = await launch(fresh()); await b2.main(({ B }) => B.emit('key', 'seek')); await b2.bar.waitForSelector('#goin'); await wait(300); await b2.bar.fill('#goin', '35$');
  ok('the other list says the same, and names itself as it asks for', await until(() => b2.bar.evaluate(() => /131\.25/.test(document.querySelector('#golist .an')?.innerText) && !!document.querySelector('#golist .by[data-url*="exchangerate-api.com"]'))), await b2.bar.innerText('#golist')); await b2.app.close().catch(() => {}); done();
});
process.on('unhandledRejection', (e) => { console.error(e); process.exit(1); });
