// Every page of the settings fits its sheet: nothing touches the edge, the bird or its neighbour, and the rows stand alike,
// also when there is a lot on a page.
const fs = require('fs'), path = require('path');
const { launch, fresh, ok, wait, done } = require('./kit');

(async () => {
  const data = fresh(); fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, oneSeek: 2 }));
  const L = await launch(data), { main, bar } = L, out = process.env.PICS;
  bar.setDefaultTimeout(5000);
  await bar.click('#puck', { button: 'right' }); await bar.waitForSelector('#ctx.on'); await bar.click('#ctx >> text=Settings'); await bar.waitForSelector('#st.on'); await wait(1100);
  await bar.evaluate(() => { const p = window.Settings.prototype, { frame } = p; p.frame = function (t) { window.opened = this; return frame.call(this, t); }; }); await wait(60);
  if (out) { await bar.screenshot({ path: path.join(out, 'Home.png') }); }
  const tab = async (k) => { await bar.click(`#st [data-tab=${k}]`); await bar.waitForSelector(`.leaf.in .r-${k}`); await wait(750); };

  /** What is wrong on the page that is open, in words. */
  const look = () => bar.evaluate(() => {
    const box = document.querySelector('.bloom').getBoundingClientRect(), k = box.width / Cloth.W, sheet = Cloth.paper({ open: 1, side: 0, lift: 0 }), c = document.createElement('canvas').getContext('2d'), wrong = [];
    const inside = (x, y) => c.isPointInPath(sheet, (x - box.x) / k, (y - box.y) / k);
    const leaf = document.querySelector('.leaf'), seen = (e) => { const r = e.getBoundingClientRect(), s = e.closest('.yes,.rfs,.words,.lns')?.getBoundingClientRect(); return r.width && r.height && !(s && (r.top > s.bottom - 1 || r.bottom < s.top + 1)); };
    const say = (e) => (e.getAttribute?.('aria-label') || e.textContent || e.className).trim().slice(0, 34);
    const things = [...leaf.querySelectorAll('.pick,.do,.hold,.wd,.plus,.un,.bub,.ky kbd,.grow,.path>span,.flowers button,input,.parts>div')].filter(seen).map((e) => ({ e, r: e.getBoundingClientRect(), round: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, half: /%/.test(getComputedStyle(e).borderTopLeftRadius) }));
    const walk = document.createTreeWalker(leaf, NodeFilter.SHOW_TEXT), words = [];
    for (let n; (n = walk.nextNode());) if (n.textContent.trim() && seen(n.parentElement)) { const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 1) { const p = n.parentElement.getBoundingClientRect(), cut = getComputedStyle(n.parentElement).overflowX === 'hidden'; words.push({ e: n.parentElement, r: cut ? { left: Math.max(r.left, p.left), right: Math.min(r.right, p.right), top: r.top, bottom: r.bottom } : r, round: 0 }); } }
    /* room around everything: 14 px to the edge of the sheet */
    const M = 14 * k;
    for (const { e, r, round, half } of [...things, ...words]) {
      const w = r.right - r.left, h = r.bottom - r.top, q = half ? Math.min(w, h) / 2 : Math.min(round * k, w / 2, h / 2);
      let near = false;
      for (let a = 0; a < 32; a++) { const t = a / 32 * 2 * Math.PI, x = Math.cos(t), y = Math.sin(t); if (!inside((x > 0 ? r.right - q : r.left + q) + x * (q + M), (y > 0 ? r.bottom - q : r.top + q) + y * (q + M))) near = true; }
      if (near) wrong.push(`at the edge: ${say(e)}`);
      const nest = document.querySelector('.nest').getBoundingClientRect(); if (r.top < nest.bottom + 6 && r.right > nest.left && r.left < nest.right) wrong.push(`under the bird: ${say(e)}`);
    }
    for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) { // circles may lie closer than their boxes
      const a = things[i], b = things[j]; if (a.e.contains(b.e) || b.e.contains(a.e) || (a.e.matches('.bub') && b.e.matches('.bub')) || (b.e.matches('.un') && a.e.closest('.ky') === b.e.parentElement)) continue;
      if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) wrong.push(`on top of each other: ${say(a.e)} / ${say(b.e)}`);
    }
    for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const a = words[i].r, b = words[j].r; if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 4 && b.top < a.bottom - 4 && words[i].e !== words[j].e && !words[i].e.closest('.bub')) wrong.push(`words run into each other: ${say(words[i].e)} / ${say(words[j].e)}`); }
    /* what is said beside a control keeps away from it, and rows stand on their own */
    const rows = [...leaf.querySelector('.rows').children].map((e) => ({ e, r: e.getBoundingClientRect() })), gaps = rows.slice(1).map((x, i) => (x.r.top - rows[i].r.bottom) / k);
    for (const { e } of rows.filter((x) => x.e.matches('.ln'))) { const [a, b] = e.children, g = document.createRange(); g.selectNodeContents(a); if (b.getBoundingClientRect().left - Math.max(...[...g.getClientRects()].map((r) => r.right)) < 16 * k) wrong.push(`too close to its control: ${say(e)}`); if (e.scrollWidth > e.clientWidth + 1) wrong.push(`too wide: ${say(e)}`); }
    if (gaps.some((v) => v < 10)) wrong.push(`rows too close: ${gaps.map(Math.round)}`);
    if (Math.max(...gaps) - Math.min(...gaps) > 1) wrong.push(`rows not evenly apart: ${gaps.map(Math.round)}`);
    /* one left and one right edge for all pages */
    const L0 = leaf.getBoundingClientRect(), left = rows.filter((x) => x.e.matches('.ln')).map((x) => x.r.left), right = things.filter((x) => x.e.matches('.ln>.pick,.ln>.do,.two .do:last-child,.ln>.grow,.hold:last-child,.ky:not(:hover) kbd')).map((x) => x.r.right);
    if (left.some((x) => Math.abs(x - L0.left) > 1) || right.some((x) => Math.abs(x - L0.right) > 1)) wrong.push('not in line');
    /* the subjects around it stay clear of the sheet */
    for (const b of document.querySelectorAll('.bloom nav button:not([aria-current=true])')) for (const e of b.children) { const r = e.getBoundingClientRect(); if ([[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]].some(([x, y]) => { const dx = x - (box.x + box.width / 2), dy = y - (box.y + box.height / 2), d = Math.hypot(dx, dy); return inside(x - dx / d * 8 * k, y - dy / d * 8 * k); })) wrong.push(`the sheet touches ${b.textContent}`); }
    /* lists that scroll show whole lines */
    for (const l of leaf.querySelectorAll('.yes,.rfs,.words,.lns')) { const s = l.getBoundingClientRect(); for (const e of l.children) { const r = e.getBoundingClientRect(); if (r.top < s.bottom - 1 && r.bottom > s.bottom + 1) wrong.push(`cut in half: ${say(e)}`); } }
    return { wrong: [...new Set(wrong)], gap: Math.round(gaps[0] ?? 0) };
  });
  const gaps = new Set();
  const page = async (name) => { const { wrong, gap } = await look(); gaps.add(gap); ok(`${name}: everything fits`, !wrong.length, wrong); if (out) await bar.screenshot({ path: path.join(out, `${name.replace(/\W+/g, '-')}.png`) }); };
  /** What the settings know, changed for a picture of a full page. */
  const put = (f, a) => bar.evaluate(([src, x]) => { const s = window.opened; (0, eval)(src)(s, x); s.draw(); }, [f.toString(), a]).then(() => wait(250));

  await tab('look'); await page('Look'); await main((f) => f.settings.set('nightBy', 'sun')); await put(() => {}); await page('Look at sunset'); await main((f) => { f.settings.set('nightBy', 'me'); f.tools.night(false); });
  await tab('search'); await page('Search'); await bar.click('[data-add]'); await wait(200); await page('Search, adding a word'); await bar.keyboard.press('Escape');
  await put((s) => { s.S.words = Array.from({ length: 12 }, (_, i) => ({ w: ['yt', 'wiki', 'maps', 'translate', 'gh', 'mail'][i % 6] + (i > 5 ? i : ''), name: ['YouTube', 'Wikipedia', 'Google Maps', 'Google Translate', 'GitHub', 'mail.google.com'][i % 6], url: 'https://x.example/%s' })); }); await page('Search, twelve words');
  await tab('privacy'); await page('Privacy');
  await put((s) => { s.about.stopped = 1284903; s.about.kept = 48210; s.about.allowed = Array.from({ length: 9 }, (_, i) => ({ site: ['meet.google.com', 'www.youtube.com', 'a-very-long-name.for-a-site.example.com'][i % 3], can: ['camera, microphone, notifications', 'notifications', 'camera'][i % 3], not: i % 2 ? 'place' : '' })); }); await page('Privacy, many sites');
  await main((f) => { f.settings.memory = () => ({ total: 1168, parts: [614, 326, 228], pages: f.few ? [] : Array.from({ length: f.many ? 48 : 4 }, (_, i) => ({ id: 1000 + i, title: ['اثنا عشر رجلاً غاضباً، الفيلم الكامل مترجم', 'Merlin - Portrait/Suit designs, Simon Drapier', 'Figma', 'Google'][i % 4], url: 'https://x.example', room: 'Home', mb: i % 4 > 1 ? 0 : [427, 187][i % 4] - i * 3, nap: i % 4 > 1, keep: i === 1 })) }); });
  await tab('memory'); await page('Memory'); await bar.locator('.bub').first().hover(); await wait(200); await page('Memory, a page pointed at'); await main((f) => { f.many = true; }); await wait(2700); await page('Memory, 48 pages');
  await main((f) => { const kinds = ['graphics', 'bar', 'core', 'net', 'sound', 'counter', 'inside', 'worker'], real = f.settings.memory; f.settings.memory = () => ({ ...real(), lines: Array.from({ length: f.lots || 5 }, (_, i) => ({ id: i, kind: kinds[i] || 'page', pages: i === 6 || i > 7 ? [1000 + i % 4, 1] : [], host: i > 5 ? 'a-very-long-name.for-a-site.example.com' : '', mb: kinds[i] === 'counter' ? null : 1250.4 - i * 40 })) }); }); await wait(2300);
  await bar.click('[data-lines]'); await wait(300); await page('Memory, every part'); await main((f) => { f.lots = 12; }); await wait(2300); await page('Memory, twelve parts'); await main((f) => { f.lots = 30; }); await wait(2300); await page('Memory, thirty parts'); await bar.click('[data-lines]');
  await main((f) => { f.few = true; }); await wait(2500); await page('Memory, no pages');
  await bar.click('[data-set=auto][data-to=false]'); await wait(400); await page('Memory, my times, no pages'); await main((f) => { f.few = false; f.many = false; }); await wait(2500); await page('Memory, my times'); await main((f) => { f.many = true; }); await wait(2500); await page('Memory, my times, 48 pages'); await bar.click('[data-set=auto][data-to=true]');
  await tab('files'); await page('Downloads'); await bar.click('[data-set=byroom][data-to=true]'); await wait(400); await page('Downloads, a folder for each room');
  await put((s) => { const r = s.S.rooms[0], f = s.about.folders[0]; s.S.rooms = Array.from({ length: 9 }, (_, i) => ({ ...r, id: `r${i}`, name: ['Home', 'University', 'سفر', 'A room with quite a long name'][i % 4] })); s.about.folders = s.S.rooms.map((x, i) => ({ ...f, id: x.id, name: ['Home', 'Uni work', 'سفر', 'A folder with a really long name in it'][i % 4], own: i % 2 === 1 })); s.about.folderName = 'A folder with a really long name in it'; }); await page('Downloads, nine rooms');
  await tab('keys'); await page('Keys'); await bar.click('[data-hear=clip]'); await wait(200); await page('Keys, waiting for new ones'); await bar.keyboard.press('Escape');
  await put((s) => { s.S.keys = { seek: 'Ctrl Alt Shift F12', find: '', close: 'Ctrl Alt Shift Backquote' }; s.about.held = 'Ctrl Alt Shift F12'; }); await page('Keys, two without');
  await tab('pc'); await page('This PC'); await put((s) => { s.about.ready = '1.11.0, test 5'; s.about.main = true; }); await page('This PC, an update ready');
  ok('the rows stand equally far apart on every page', gaps.size === 1, [...gaps]);
  ok('nothing went wrong', !L.errors.length, L.errors);
  await L.app.close(); done();
})();
