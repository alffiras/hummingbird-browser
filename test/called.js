// Downloaded pictures get a proper name when theirs is only a number: from the page's words, or from what is on them. A good name stays.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const { says, fine } = require('../src/main/called');

const NOTHING = ['5e7ff54e6abd2bd3376820850846640f.jpg', 'images (3).jfif', 'unnamed.png', 'GfKxQWXcAAbTzEp.jpg', '612345678_18012345678901234_7234567890123456789_n.jpg', 'photo-1518791841217-8f162f1e1131.avif', '71Xk3+pQYZL._AC_SL1500_.jpg', 'il_794xN.3456789012_abcd.jpg', 's-l1600.webp', 'maxresdefault.jpg', '550e8400-e29b-41d4-a716-446655440000.png', '1024x768.jpg', 'Untitled design (4).png', 'IMG_2041.jpg', 'hgfdsdfgh.jpg', 'photo_2026-12-30_10-10-29.jpg', 'Frame 427319.png'];
const SAYS = ['yellow-chick.jpg', 'KitchenPlan.png', 'Zaha-Hadid-Heydar-Aliyev-Center-01.jpg', 'ChatGPT Image Dec 30, 2026, 10_10_29 AM.png', 'Screenshot 2026-12-30 101029.png', 'WhatsApp Image 2026-12-30 at 10.10.29.jpeg', 'كتكوت اصفر.jpg', '猫咪.png', 'Café.png', 'sofa3.jpg', 'riyadh2030.png', 'logo.svg', '%D9%82%D8%B7%D8%A9.jpg', '2023_Toyota_Supra.jpg', 'beautiful-yellow-chick-5e7ff54e6abd.jpg'];
ok('names that say nothing are known', !NOTHING.some(says), NOTHING.filter(says)); ok('and those that say something', SAYS.every(says), SAYS.filter((n) => !says(n)));
const WORDS = [['This may contain: a yellow stuffed animal with black eyes and an angry look on its face, standing in front of a green background', 'Yellow stuffed animal'], ['This may contain: many small figurines are arranged in rows', 'Small figurines'], ['This may contain: an orange cat figurine sitting on top of a wooden shelf', 'Orange cat figurine'], ['the interior of a modern living room with white furniture', 'Modern living room'], ['a cat is sitting in the middle of the street', 'Cat in street'], ['a cup of coffee on a wooden table', 'Cup of coffee'], ['a drawing of a cat with a hat', 'Cat drawing'], ['someone is holding up their phone', 'Phone'], ['a woman with long hair wearing a white shirt', 'Woman wearing shirt'], ['the back of a black t - shirt with a white design on it', 'Black t-shirt'], ['a view of the Eiffel Tower at night', 'Eiffel Tower'],
  ['Zaha Hadid’s Heydar Aliyev Center in Baku', 'Zaha Hadid’s Heydar Aliyev Center in Baku'], ['The Lord of the Rings: The Two Towers', 'The Lord of the Rings, The Two Towers'], ['Apple iPhone 17 Pro Max 256GB - Deep Blue (Unlocked) with free shipping', 'Apple iPhone 17 Pro Max 256GB'], ['Red Nike Air Max 90 shoes on a wooden floor', 'Red Nike Air Max 90 shoes'], ['Photo by Sara on May 1, 2026. May be an image of dog and tree.', 'Dog and tree'], ['Image', ''], ['Product image 3', ''], ['https://a.example/x.jpg', ''], ['yellow-chick_01.jpg', 'Yellow chick 01'], ['CON', ''], ['Façade at 10:30 PM | ArchDaily', 'Façade at 10.30 PM - ArchDaily'], ['كتكوت أصفر غاضب على خلفية خضراء', 'كتكوت أصفر غاضب'], ['sofa: "red" <new>?*\\/', 'Sofa red new']];
for (const [t, n] of WORDS) ok(`“${t.slice(0, 40)}”`, fine(t) === n, fine(t));

const cup = fs.readFileSync(path.join(__dirname, 'spot/coffee.jpg')), her = fs.readFileSync(path.join(__dirname, 'spot/astronaut.jpg')), bird = fs.readFileSync(path.join(__dirname, '../src/ui/birds/red.png'));
const H = (n) => `${String(n).repeat(8)}e6abd2bd337682085`, FILES = { [H(1)]: her, [H(2)]: cup, [H(3)]: her, [H(4)]: cup, [H(5)]: her, [H(6)]: cup, [H(7)]: cup, [H(8)]: cup, [H(9)]: cup };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]), base = path.basename(p).replace(/\.\w+$/, ''), send = (type, b, more = {}) => { r.writeHead(200, { 'content-type': type, ...more }); r.end(b); };
  if (p === '/') return send('text/html', `<title>Pictures</title><style>img{width:200px;height:150px;display:block}</style><h1>Many pictures</h1>
    <img id=a src="/736x/${H(1)}.jpg" alt="This may contain: a person in an orange suit, smiling"><img id=good src="/coffee-in-the-morning.jpg" alt="Something else"><img id=twin src="/${H(3)}.jpg" alt="Orange suit"><img id=twin2 src="/${H(5)}.jpg" alt="Orange suit"><img id=cam src="/IMG_2041.jpg" alt="Morning cup"><img id=bare src="/${H(2)}.jpg" alt="image">
    <figure><img id=fig src="/${H(7)}.jpg"><figcaption>The cup on my desk</figcaption></figure><section><img id=big style="width:400px;height:300px" src="/${H(8)}.jpg" alt="Breakfast for one"><button id=save>Save</button></section><button id=other>Other size</button>
    <a id=cam2 href="/handed/IMG_2042.jpg">my own</a><a id=pdf href="/${H(6)}.pdf">paper</a><iframe id=f src="/frame" width=300 height=200></iframe>
    <script>const get=async(u,n)=>{const b=await(await fetch(u)).blob(),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click()};other.onclick=()=>get('/originals/${H(1)}.jpg','${H(1)}.jpg');save.onclick=()=>get('/${H(9)}.jpg','a8f3e2b19c.jpg')</script>`);
  if (p === '/frame') return send('text/html', `<img id=in src="/${H(4)}.jpg" alt="Cup in a frame" width=250 height=180>`);
  if (p.endsWith('.pdf')) return send('application/pdf', Buffer.alloc(9000, 'a'), { 'content-disposition': `attachment; filename=${path.basename(p)}` });
  if (p.startsWith('/handed/')) return send('image/jpeg', cup, { 'content-disposition': `attachment; filename=${path.basename(p)}` });
  if (/\.jpg$/.test(p)) return send('image/jpeg', FILES[base] || cup);
  r.writeHead(404); r.end();
}).listen(0, '127.0.0.1');

(async () => {
  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  const data = fresh(), dir = path.join(data, 'got'), home = `http://127.0.0.1:${server.address().port}/`; fs.mkdirSync(dir);
  fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, oneSeek: 2, folder: dir, tools: ['clip', 'down'] }));
  const L = await launch(data), { bar: b, main } = L; b.setDefaultTimeout(6000);
  await main((f, u) => { f.B.open(u); }, home);
  const page = await until(() => L.app.windows().find((w) => w.url() === home)); await page.waitForLoadState();
  const files = () => fs.readdirSync(dir).sort(), first = () => main((f) => { const { name, is } = f.B.downs.list[0] || {}; return { name, is, n: f.B.downs.list.length, naming: f.B.naming }; });
  const pick = (id) => page.$eval(`#${id}`, (e) => e.currentSrc).then((src) => main((f, s) => f.does.picture('save', s, {}, f.B.page().id), src));
  /** What the next download is called in the end. */
  const got = async (go, ms = 9000) => { const { n } = await first(); await go(); const o = await until(async () => { const x = await first(); return x.n > n && x.is === 'done' && !x.naming && x; }, ms); return o?.name || JSON.stringify(await first()); };
  const is = async (what, go, name, bytes) => { const n = await got(go), at = path.join(dir, n); ok(what, (name instanceof RegExp ? name.test(n) : n === name) && fs.existsSync(at) && (!bytes || fs.readFileSync(at).equals(bytes)), [n, files()]); return n; };

  await is('a picture that is picked has the page’s words', () => pick('a'), 'Person in suit.jpg', her);
  await is('a good name stays', () => pick('good'), 'coffee-in-the-morning.jpg', cup);
  await is('the words below it count as well', () => pick('fig'), 'Cup on desk.jpg', cup);
  await is('a camera’s number goes when the page knows better', () => pick('cam'), 'Morning cup.jpg', cup);
  await is('but one a site hands over stays', () => page.click('#cam2'), 'IMG_2042.jpg', cup);
  await is('only pictures get a name', () => page.click('#pdf'), `${H(6)}.pdf`);
  await is('a site’s own button, for the same picture in another size', () => page.click('#other'), 'Person in suit (1).jpg', her);
  await is('a site’s own button, for the picture beside it', () => page.click('#save'), 'Breakfast for one.jpg', cup);
  const frame = await until(() => page.frames().find((f) => f.url().endsWith('/frame'))), src = await frame.$eval('#in', (e) => e.src);
  await is('a picture in a part of the page', () => main((f, s) => f.does.picture('save', s, {}, f.B.page().id), src), 'Cup in frame.jpg', cup);
  const n0 = (await first()).n; await Promise.all([pick('twin'), pick('twin2')]); await until(async () => (await first()).n === n0 + 2 && !(await main((f) => f.B.loads.size || f.B.naming)));
  ok('two with the same words both arrive', files().includes('Orange suit.jpg') && files().includes('Orange suit (1).jpg') && ['Orange suit.jpg', 'Orange suit (1).jpg'].every((n) => fs.readFileSync(path.join(dir, n)).equals(her)), files());

  /* ---------- nothing is said about it: what is on it ---------- */
  const t = Date.now(), seen = await is('without any words it is named after what is on it', () => pick('bare'), /(coffee|espresso|cup).*\.jpg$/i, cup); console.log('     ', seen, Date.now() - t, 'ms');
  ok('the old name is gone, in the folder and in the list', !files().includes(`${H(2)}.jpg`) && !(await main((f) => f.B.downs.list.some((d) => /^2222/.test(d.name)))), files());
  ok('and the message says the new one', !!(await until(() => b.$(`.card >> text=${seen} is in got`))));
  await b.click('#track [data-t=down]'); ok('the list shows it with its small picture', !!(await until(() => b.$(`.dl:has(.nm>span:text-is("${seen}")) .kd img`)))); if (process.env.PICS) { await wait(400); await b.screenshot({ path: `${process.env.PICS}/called.png` }); }
  await b.keyboard.press('Escape');
  await page.click('h1'); // what was pressed last is no picture now
  await is('a kind only a page can read is seen too', async () => { const url = await b.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: 300, height: 300 }); c.getContext('2d').drawImage(i, 0, 0, 300, 300); return c.toDataURL('image/webp'); }, `data:image/jpeg;base64,${cup.toString('base64')}`); await main((f, u) => { const { webContents } = process.mainModule.require('electron'); webContents.fromId(f.B.live.get(f.B.page().id).wc.id).downloadURL(u); }, url); }, /(coffee|espresso|cup).*\.webp$/i);
  await main(({ notes }) => { const s = notes.sight; s.was = s.ask; s.ask = () => Promise.reject(new Error('no')); });
  await is('when nothing can be seen, the name stays as it was', () => pick('bare'), `${H(2)}.jpg`, cup);
  await main(({ notes }) => { const s = notes.sight; s.ask = s.was; });

  /* ---------- asked where to ---------- */
  await main((f) => { f.B.S.ask = true; const { session } = process.mainModule.require('electron'); session.defaultSession.prependListener('will-download', (e, item) => { item.setSaveDialogOptions = (o) => { global.asked = o.defaultPath; item.setSavePath(`${o.defaultPath}.own.jpg`); }; }); });
  const own = await got(() => pick('fig')); ok('when the place is asked for, the name is there already, and what the person types stays', /Cup on desk \(1\)\.jpg$/.test(await main(() => global.asked)) && own === 'Cup on desk (1).jpg.own.jpg', [own, files()]);
  await main((f) => { f.B.S.ask = false; });
  ok('no errors', !L.errors.length, L.errors);
  await L.app.close(); server.close(); server.closeAllConnections(); done();
})().catch((e) => { console.error(e); process.exit(1); });
