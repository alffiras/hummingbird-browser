// The icons of sites lie in files of their own: what stood in browser.json moves out, nothing is lost on the way, and what is let go leaves no trace.
const { launch, fresh, ok, until, wait, topOf, sites, done } = require('./kit');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
/** A real picture of one colour, w by w. */
const png = (w, [r, g, b]) => {
  const part = (t, d) => { const x = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(zlib.crc32(x)); return Buffer.concat([n, x, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(w, 4); head.set([8, 2], 8);
  const row = Buffer.concat([Buffer.from([0]), ...Array(w).fill(Buffer.from([r, g, b]))]);
  return `data:image/png;base64,${Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), part('IDAT', zlib.deflateSync(Buffer.concat(Array(w).fill(row)))), part('IEND', Buffer.alloc(0))]).toString('base64')}`;
};
const icon = (c) => ({ png: png(64, c), tint: '#cc2222', kind: 'solid', px: 64, v: 2 }), RED = [204, 34, 34], BLUE = [34, 34, 204];
(async () => {
  const port = await sites.start(), page = `http://uni.localhost:${port}/`;
  const dir = fresh(), at = (n) => path.join(dir, n), json = () => JSON.parse(fs.readFileSync(at('browser.json'), 'utf8')), files = () => { try { return fs.readdirSync(at('icons')).filter((f) => f.endsWith('.png')); } catch { return []; } };
  const room = (o) => ({ id: 'home', name: 'Home', icon: 'home', color: '#ff8a3d', sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [], ...o });
  fs.writeFileSync(at('browser.json'), JSON.stringify({ v: 1, version: '1.12.2', hinted: true, pins: [{ url: 'https://red.example/', name: 'Red', icon: 'r' }, { url: 'https://blue.example/', name: 'Blue', icon: 'b' }], rooms: [room({ sites: [{ url: 'https://third.example/', name: 'Third', icon: 't' }] })], icons: { r: icon(RED), b: icon(BLUE), t: icon(RED) }, hosts: { 'red.example': 'r', 'blue.example': 'b', 'third.example': 't' } }));
  const colour = (L, url) => L.bar.evaluate(async (u) => { const i = [...document.querySelectorAll('#track img')].find((x) => x.closest('[data-url]')?.dataset.url === u); if (!i) return 'no picture'; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 4; g.drawImage(i, 0, 0, 4, 4); let px = ''; try { px = [...g.getImageData(1, 1, 1, 1).data].slice(0, 3).join(); } catch { px = 'own file'; } return [i.src.slice(0, 5), i.naturalWidth, px].join(' '); }, url);
  let L = await launch(dir);
  ok('they show as before', (await colour(L, 'https://red.example/')) === 'data: 64 204,34,34', await colour(L, 'https://red.example/'));
  await L.main(({ B }) => B.icons.move()); ok('each moves into its own file', await until(() => files().length === 3 && !JSON.stringify(json().icons).includes('png')), [files(), json().icons]);
  ok('and is the same picture', await L.main(({ B }) => B.iconOf('b').png) === png(64, BLUE)); ok('a setup for another PC still carries them', await L.main(({ settings }) => settings.setup().pins[1].icon.png) === png(64, BLUE));
  await L.app.close();

  fs.writeFileSync(at('icons/stray.png'), 'x'); L = await launch(dir);
  ok('after a start the bar takes them from there', (await colour(L, 'https://red.example/')).startsWith('file: 64'), await colour(L, 'https://red.example/')); ok('one that belongs to nothing is gone', await until(() => files().length === 3), files());
  const steady = await L.bar.evaluate(() => { const t = document.querySelector('#track img').closest('.t'), p = t.parentNode, h = t.outerHTML; const d = document.createElement('div'); p.append(d); let bad = 0; for (let n = 0; n < 50; n++) { d.innerHTML = h; const i = d.querySelector('img'); if (!i.complete || !i.naturalWidth) bad++; } d.remove(); return bad; });
  ok('drawn again, it is there at once and does not blink', steady === 0, steady);
  await L.main(({ B }, y) => { B.open(y); }, page); await until(() => files().length === 4); // this site has one too
  const strip = await until(() => L.main(({ B }) => { const p = B.page(); p.icon = 'b'; B.window.sent?.clear(); B.changed(); return 1; }));
  ok('the strip has its picture', strip && await until(() => topOf(L.app).evaluate(() => [...document.images].some((i) => i.src.startsWith('data:image/png') && i.naturalWidth === 64))));

  await L.main(({ B }, i) => { B.setIcon('blue.example', 'b', i); }, icon(RED)); ok('a newer one takes the place of the old', await until(() => L.main(({ B }) => B.S.icons.b.f === 2 && B.iconOf('b').png)) === png(64, RED));
  await L.main(({ B }, i) => { B.setIcon('hidden.example', 'hush', i, true); }, icon(BLUE)); await wait(600); ok('one from the private room is never written', files().length === 4 && !JSON.stringify(json()).includes('hush') && await L.main(({ B }) => !!B.iconOf('hush')), files());
  await L.main(({ B, icons }) => { B.S.pins = B.S.pins.filter((x) => x.icon !== 'b'); delete B.S.hosts['blue.example']; for (const r of B.S.rooms) for (const p of r.pages) if (p.icon === 'b') p.icon = ''; icons.tidy(); }); ok('one nothing uses any more is off the disk', await until(() => files().length === 3), files());
  await L.main(({ B }) => { const fs = process.getBuiltinModule('fs'); global.was = fs.promises.writeFile; fs.promises.writeFile = async () => { throw new Error('full'); }; console.error = () => {}; }); await L.main(({ B }, i) => { B.setIcon('red.example', 'new', { ...i, px: 128 }); }, icon(BLUE)); await wait(700);
  ok('what can not be written as a file stays in browser.json', await until(() => json().icons.new?.png) === png(64, BLUE)); await L.app.close();

  for (const f of files()) fs.unlinkSync(path.join(at('icons'), f));
  L = await launch(dir); ok('files that went missing leave a letter, not a broken picture', await L.bar.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth)) && !(await L.main(({ B }) => B.S.icons.t)));
  ok('no errors', !L.errors.filter((e) => !/ERR_/.test(e)).length, L.errors); await L.app.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
