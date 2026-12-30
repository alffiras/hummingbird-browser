// Saving films: a plain file, HLS and DASH, picture and sound apart; in a frame, under a player's own sheet; locked, live; pause, cancel, a break, sound only.
const fs = require('fs'), path = require('path'), http = require('http');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const M = require('../src/join/mediabunny.cjs'), { hls, dash } = require('../src/main/streams'), DIR = path.join(__dirname, 'films');
const TYPE = { m3u8: 'application/vnd.apple.mpegurl', mpd: 'application/dash+xml', mp4: 'video/mp4', m4s: 'video/iso.segment', ts: 'video/mp2t', webm: 'video/webm' };
let slow = 0, broken = '', asked = [], other = '';
const ts = [0, 1, 2, 3].map((i) => fs.readFileSync(path.join(DIR, `ts${i}.ts`))), all = Buffer.concat(ts);
const made = {
  'all.ts': all, 'bytes.m3u8': `#EXTM3U\n#EXT-X-TARGETDURATION:2\n${ts.map((b, i) => `#EXTINF:2,\n#EXT-X-BYTERANGE:${b.length}${i ? '' : '@0'}\nall.ts`).join('\n')}\n#EXT-X-ENDLIST\n`,
  'live.m3u8': fs.readFileSync(path.join(DIR, 'h0.m3u8'), 'utf8').replace('#EXT-X-ENDLIST', ''),
  'key.m3u8': fs.readFileSync(path.join(DIR, 'h0.m3u8'), 'utf8').replace('#EXTINF', '#EXT-X-KEY:METHOD=SAMPLE-AES,URI="skd://x"\n#EXTINF'),
  'drm.mpd': fs.readFileSync(path.join(DIR, 'list.mpd'), 'utf8').replaceAll('<Representation', '<ContentProtection schemeIdUri="urn:uuid:x"/><Representation'),
};
/* a player as sites have them: the film comes through a script, and a sheet with a menu of its own lies over it */
const player = (init, l, lists, more = '') => `<div id=p style="position:relative;width:640px;height:360px"><video id=v muted style="width:640px;height:360px"></video><div id=sheet style="position:absolute;inset:0"></div></div><script>
  sheet.oncontextmenu=(e)=>{e.preventDefault();document.title='own menu'};
  (async()=>{ for(const u of ${JSON.stringify(lists)}) await (await fetch(u)).text(); const m=new MediaSource(); v.src=URL.createObjectURL(m); await new Promise(r=>m.onsourceopen=r); const b=m.addSourceBuffer('video/mp4; codecs="avc1.42c01e"'); m.duration=8;
  for(const u of ${JSON.stringify([init, ...l])}){ const [f,h]=u.split('|'); b.appendBuffer(await (await fetch(f,h?{headers:{range:'bytes='+h}}:{})).arrayBuffer()); await new Promise(r=>b.onupdateend=r); } ${more} m.endOfStream(); window.ready=1; })()</script>`;
const h0 = ['h0_0.m4s', 'h0_1.m4s', 'h0_2.m4s', 'h0_3.m4s'], big = fs.statSync(path.join(DIR, 'v.mp4')).size;
const PAGES = {
  file: '<video id=v src="big.mp4" width=640 height=360 controls muted></video>',
  sizes: '<video id=v width=640 height=360 muted><source src="big.mp4" type="video/mp4" size="360"><source src="small.mp4" type="video/mp4" size="180"></video>',
  hls: player('init_0.mp4', h0, ['master.m3u8', 'h0.m3u8']), ts: player('init_0.mp4', h0, ['other.m3u8', 'ts.m3u8']), bytes: player('init_0.mp4', h0, ['bytes.m3u8']),
  dash: player('d0.mp4', ['d0_1.m4s', 'd0_2.m4s', 'd0_3.m4s', 'd0_4.m4s'], ['list.mpd']),
  halves: player(`v.mp4?a=1&bytestart=0&byteend=999|0-${big}`, [], [], "await fetch('a.mp4',{headers:{range:'bytes=0-2000'}});"),
  live: player('init_0.mp4', h0, ['live.m3u8']), key: player('init_0.mp4', h0, ['key.m3u8']), drm: player('init_0.mp4', h0, ['drm.mpd']), lost: player('init_0.mp4', h0, []),
  frame: () => `<p>words<iframe src="http://localhost:${port()}/hls" width=700 height=420 style="border:0"></iframe>`,
  shadow: '<my-film></my-film><script>const r=document.querySelector("my-film").attachShadow({mode:"open"});r.innerHTML=`<div style="position:relative;width:640px;height:360px"><video src="big.mp4" muted style="width:100%;height:100%;pointer-events:none"></video><button style="position:absolute;inset:0;opacity:0">Play</button></div>`</script>',
  words: '<p style="margin:0;height:300px">Only words</p>', cookie: '',
};
const server = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), n = u.pathname.slice(1);
  if (n in PAGES) { const p = PAGES[n]; r.writeHead(200, { 'content-type': 'text/html', 'set-cookie': 'pass=1' }); return r.end(`<title>The ${n} film</title><body style="margin:0">${typeof p === 'function' ? p() : p}`); }
  asked.push([n, q.headers.referer || '', q.headers.cookie || '', q.headers.range || '']);
  if (n === 'other.m3u8') { r.writeHead(200, { 'content-type': TYPE.m3u8 }); return r.end('#EXTM3U\n#EXTINF:60,\nx.ts\n#EXT-X-ENDLIST\n'); }
  if (broken && n.includes(broken)) return r.destroy();
  const b = made[n] !== undefined ? Buffer.from(made[n]) : fs.existsSync(path.join(DIR, n)) ? fs.readFileSync(path.join(DIR, n)) : null;
  if (!b) { r.statusCode = 404; return r.end(); }
  if (/_1\.m4s$|ts1\.ts$/.test(n) && !/pass=1/.test(q.headers.cookie || '') && !/localhost/.test(q.headers.referer)) { r.statusCode = 403; return r.end(); } // only for who has been on the page
  const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), a = m ? +m[1] : 0, z = m && m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1, part = b.subarray(a, z + 1);
  r.writeHead(m ? 206 : 200, { 'content-type': TYPE[n.split('.').pop()] || 'application/octet-stream', 'content-length': part.length, 'accept-ranges': 'bytes', ...(m && { 'content-range': `bytes ${a}-${z}/${b.length}` }) });
  if (!slow || !/\.(ts|m4s|mp4)$/.test(n)) return r.end(part);
  for (let i = 0; i < part.length && !r.destroyed; i += 4000) { r.write(part.subarray(i, i + 4000)); await wait(slow); }
  r.end();
}).listen(0, '0.0.0.0'), port = () => server.address().port;
/** What is in a file that was saved. */
const read = async (f) => { const i = new M.Input({ formats: M.ALL_FORMATS, source: new M.FilePathSource(f) }), v = await i.getPrimaryVideoTrack(), a = await i.getPrimaryAudioTrack(), n = async (t) => { let k = 0; for await (const _ of new M.EncodedPacketSink(t).packets()) k++; return k; }, x = { h: v && await v.getDisplayHeight(), v: v && await n(v), a: a && await n(a), long: Math.round(await i.computeDuration()) }; i.dispose(); return x; };

(async () => {
  /* ---------- the lists by themselves ---------- */
  const D = (s) => dash(`<?xml version="1.0"?><MPD type="static" mediaPresentationDuration="PT1M1.5S"><Period><AdaptationSet mimeType="video/mp4">${s}</AdaptationSet></Period></MPD>`, 'https://a.b/c/x.mpd')?.tracks[0];
  const t1 = D('<SegmentTemplate duration="4000" timescale="1000" startNumber="0" media="$RepresentationID$/$Number%03d$.m4s?x=1&amp;y=2" initialization="i-$Bandwidth$.mp4"/><Representation id="v" bandwidth="9" width="1080" height="1920"/>');
  ok('DASH: counted pieces', t1.pieces.length === 16 && t1.pieces[15].url === 'https://a.b/c/v/015.m4s?x=1&y=2' && t1.pieces[0].map.url === 'https://a.b/c/i-9.mp4' && Math.abs(t1.pieces[15].dur - 1.5) < 0.01, t1.pieces[15]);
  const t2 = D('<Representation id="v"><BaseURL>/f/v.mp4</BaseURL><SegmentBase indexRange="1-2"/></Representation>');
  ok('DASH: one file', t2.pieces.length === 1 && t2.pieces[0].url === 'https://a.b/f/v.mp4' && t2.whole, t2);
  const t3 = D('<Representation id="v"><SegmentTemplate timescale="10" media="$Time$.m4s"><SegmentTimeline><S t="5" d="20" r="2"/><S d="15"/></SegmentTimeline></SegmentTemplate></Representation>');
  ok('DASH: by the time', t3.pieces.map((p) => p.url.split('/').pop()).join() === '5.m4s,25.m4s,45.m4s,65.m4s', t3.pieces);
  ok('HLS: what is no list is none', hls('<html>', 'http://a/') === null && dash('nothing', 'http://a/') === null);

  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  const data = fresh(), dir = path.join(data, 'got'), home = `http://127.0.0.1:${port()}/`; fs.mkdirSync(dir);
  fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, oneSeek: 2, folder: dir, tools: ['clip', 'down'] }));
  const L = await launch(data), { bar: b, main } = L; b.setDefaultTimeout(8000);
  const shot = async (n) => { if (process.env.PICS) await b.screenshot({ path: `${process.env.PICS}/films-${n}.png` }); };
  let opened = 0;
  const page = async (n) => { const u = `${home}${n}?${++opened}`; await main((f, u_) => { f.B.open(u_); }, u); const p = await until(() => L.app.windows().find((w) => w.url() === u)); await p.waitForLoadState(); return p; };
  const film = async (n, frame) => { const p = await page(n), f = frame ? await until(() => p.frames().find((x) => x !== p.mainFrame() && x.url().includes('/hls'))) : p; await until(() => f.evaluate(() => window.ready || document.querySelector('video')?.readyState > 0 || !document.querySelector('video'))); await wait(350); return p; };
  const press = async (p, x = 300, y = 200) => { await wait(300); /* the page gets the keyboard back after a choice, and nobody clicks again that soon */ await p.mouse.click(x, y, { button: 'right' }); await b.waitForSelector('#ctx.on'); };
  const rows = () => b.$$eval('#ctx .mi', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  const pick = async (p, at) => { await press(p, ...(at || [])); await b.click('#ctx .mi:has-text("Download video")'); return until(async () => { const l = await rows(); return !/Looking/.test(l.join()) && l.length && l; }, 9000); };
  const files = () => fs.readdirSync(dir), here = (n) => until(() => files().includes(n) && fs.statSync(path.join(dir, n)).size > 0 && n, 15000);
  const list = () => main((f) => f.B.downs.picture()), says = (is) => until(async () => (await list())[0]?.is === is, 20000);
  const take = async (name) => { asked = []; await b.click(`#ctx .mi:has-text("${name}")`); };
  const shut = () => b.keyboard.press('Escape');

  /* ---------- a plain file ---------- */
  let p = await film('file'); await press(p);
  ok('a right-click on a film offers it first', /Video/.test(await b.innerText('#ctx .who')) && (await rows())[0] === 'Download video', await rows()); await shot('menu'); await shut();
  let l = await pick(p); ok('one quality with its size, and the sound', l.join() === '360p 211 KB,Audio only', l); await shot('one');
  await take('360p'); ok('it is saved under the name of the page', await here('The file film.mp4') && await says('done') && fs.readFileSync(path.join(dir, 'The file film.mp4')).equals(fs.readFileSync(path.join(DIR, 'big.mp4'))), files());
  ok('the site is told where from', asked.some((x) => x[0] === 'big.mp4' && x[1].startsWith(home)), asked);
  l = await pick(p); await take('Audio only'); ok('its sound alone', await here('The file film.m4a') && await says('done')); let x = await read(path.join(dir, 'The file film.m4a')); ok('all of it, without a picture', !x.v && x.a > 300 && x.long === 8, x);
  p = await film('sizes'); l = await pick(p); ok('each size a site has', l.length === 3 && /^360p/.test(l[0]) && /^180p/.test(l[1]) && l[2] === 'Audio only', l); await shot('sizes'); await shut();

  /* ---------- in pieces ---------- */
  const saved = async (n, quality, file, h, sound = true) => {
    const q = await film(n), r = await pick(q); await take(quality); ok(`${n}: it arrives`, await here(file) && await says('done'), [r, files(), await list()]);
    const y = await read(path.join(dir, file)).catch((e) => String(e)); ok(`${n}: whole, with its sound`, y.h === h && y.v === 120 && (sound ? y.a > 300 : !y.a) && y.long === 8, y);
    return r;
  };
  l = await saved('hls', '360p', 'The hls film.mp4', 360); ok('hls: both qualities and the sound', l.length === 3 && /^360p ~\d+ KB/.test(l[0]) && /^180p ~/.test(l[1]) && /^Audio only/.test(l[2]), l);
  p = L.app.windows().find((w) => w.url().startsWith(`${home}hls`)); ok('the player’s own menu makes way', await p.title() === 'The hls film', await p.title());
  await pick(p); await shot('choice'); await take('180p'); ok('the smaller one', await here('The hls film (1).mp4') && await says('done') && (await read(path.join(dir, 'The hls film (1).mp4'))).h === 180);
  await pick(p); await take('Audio only'); ok('hls: only the sound', await here('The hls film.m4a') && await says('done') && !asked.some((r) => /^h[01]_/.test(r[0])), asked);
  l = await saved('ts', '360p', 'The ts film.mp4', 360); ok('ts: the right list of two', l.length === 2, l);
  await saved('bytes', '360p', 'The bytes film.mp4', 360);
  l = await saved('dash', '360p', 'The dash film.mp4', 360); ok('dash: both qualities and the sound', l.length === 3 && /^180p/.test(l[1]), l);
  l = await saved('halves', '360p', 'The halves film.mp4', 360); ok('halves: with the true size', /^360p \d+ KB$/.test(l[0]), l);
  p = await film('frame', true); await pick(p, [300, 230]); await take('360p'); ok('in a frame of another site', await here('The frame film.mp4') && await says('done') && asked.some((r) => r[0] === 'h0_1.m4s' && r[1].includes('localhost')), [files(), asked]);
  p = await film('shadow'); l = await pick(p); ok('out of the pointer’s reach, under a button', /^360p/.test(l[0]), l); await shut();

  /* ---------- where it can't be ---------- */
  for (const [n, re] of [['key', /locks its videos/], ['drm', /locks its videos/], ['live', /is live/], ['lost', /wasn’t found/]]) { p = await film(n); l = await pick(p); ok(`${n}: it says why`, l.length === 1 && re.test(l[0]), l); if (n === 'key') await shot('locked'); await shut(); }
  p = await film('words'); await press(p); ok('beside a film nothing is offered', !(await rows()).some((r) => /Download video/.test(r)), await rows()); await shut();

  /* ---------- on its way ---------- */
  slow = 120; p = await film('ts'); await pick(p); await take('360p');
  ok('it is on the circle and in the list', await until(() => main((f) => f.B.loading()?.part > 0)) && (await list())[0].name === 'The ts film (1).mp4', await list());
  await main((f) => { f.B.downs.hold(f.B.downs.list[0]); }); await wait(300); const held = (await list())[0]; await wait(600);
  ok('it can wait', held.is === 'held' && held.got === (await list())[0].got, [held, await list()]);
  await main((f) => { f.B.downs.hold(f.B.downs.list[0]); f.B.close(f.B.page().id); }); slow = 20; ok('it goes on, also when the page is closed', await says('done') && (x = await read(path.join(dir, 'The ts film (1).mp4'))).v === 120 && x.long === 8, [x, await list()]);
  slow = 120; p = await film('hls'); await pick(p); await take('360p'); await until(() => main((f) => f.B.loading()?.part > 0)); await main((f) => { f.B.downs.drop(f.B.downs.list[0]); });
  ok('the cross stops it', await says('stopped') && !(await main((f) => f.B.loads.size)) && !files().some((n) => /\(2\)/.test(n)), files());
  slow = 0; await main((f) => { f.B.downs.again(f.B.downs.list[0]); }); ok('tried again, it keeps its line and arrives', await says('done') && (await list()).filter((d) => d.name === 'The hls film (2).mp4').length === 1, await list());
  broken = 'h0_2'; p = await film('hls').catch(() => p); const before = (await list()).length;
  await pick(p); await take('360p'); ok('one that breaks off says so', await says('failed') && (await list()).length === before + 1, await list());
  broken = ''; asked = []; await main((f) => { f.B.downs.again(f.B.downs.list[0]); }); ok('and goes on with what is missing', await says('done') && !asked.some((r) => r[0] === 'h0_0.m4s') && asked.some((r) => r[0] === 'h0_2.m4s'), asked);
  ok('nothing is left behind', await until(() => !fs.readdirSync(path.join(data, 'films')).length), fs.readdirSync(path.join(data, 'films')));
  ok('nothing went wrong', !L.errors.length, L.errors);
  await L.app.close(); server.close(); server.closeAllConnections();
  done();
})().catch((e) => { console.log(e); process.exit(1); });
