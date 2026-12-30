// Updating itself: a new version is found, fetched whole, offered once and put in place at the right moment.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const { Links, clean } = require('../src/main/links');
const { moved, own } = require('../src/main/move');
const { newer } = require('../src/main/version'), { choose } = require('../build/engine');
const body = crypto.randomBytes(3e6), sum = crypto.createHash('sha256').update(body).digest('hex');
let fetched = 0, pace = '', release = { version: '99.0.0', digest: `sha256:${sum}` };
const server = http.createServer((q, r) => {
  if (q.url.endsWith('.exe')) { fetched++; if (!pace) return r.end(body); r.write(body.subarray(0, 1e6)); if (pace === 'slow') setTimeout(() => { r.write(body.subarray(1e6, 2e6)); setTimeout(() => r.end(body.subarray(2e6)), 700); }, 700); return; } // or it stays silent after a third
  if (q.url.endsWith('/latest') && pace === 'none') { r.statusCode = 503; return r.end(); }
  if (q.url.endsWith('.page')) { r.setHeader('content-type', 'text/html'); return r.end('<title>Letter</title><textarea></textarea>'); }
  r.end(JSON.stringify({ name: release.name, tag_name: `v${release.version}`, assets: [{ name: `Hummingbird-Browser-Setup-${release.version}.exe`, digest: release.digest, size: body.length, browser_download_url: `http://127.0.0.1:${server.address().port}/x.exe` }] }));
});
server.listen(0, '127.0.0.1', async () => {
  ok('versions compare as numbers', newer('1.10.0', '1.9.3') && !newer('1.9.3', '1.9.3') && !newer('1.6.0', '2.0.0'));
  ok('a test version comes before the one for everyone', newer('1.11.0', '1.11.0-test.2') && newer('1.11.0-test.10', '1.11.0-test.9') && newer('1.11.0-test.1', '1.10.7') && !newer('1.11.0-test.2', '1.11.0') && !newer('1.10.7', '1.11.0-test.1'));
  const L = new Links();
  ok('links keep everything but the codes', clean('https://a.com/p?id=1&fbclid=x&b=a%20b#h') === 'https://a.com/p?id=1&b=a%20b#h' && clean('https://a.com/?gclid=1') === 'https://a.com/' && clean('https://a.com/p?utm_source=x') === 'https://a.com/p?utm_source=x');
  ok('a detour is skipped', L.better('https://go.skimresources.com/?id=1&url=https%3A%2F%2Fshop.com%2Fx%3Fgclid%3D3') === 'https://shop.com/x');
  ok('http becomes https, but not on this network', L.better('http://a.com/x') === 'https://a.com/x' && ['http://localhost:3/x', 'http://192.168.1.1/', 'http://a.com:8080/'].every((u) => L.better(u) === u));
  L.lifted('http://old.edu/x', 'https://old.edu/x', () => {});
  ok('an old site still opens', L.fallBack('https://old.edu/x') === 'http://old.edu/x' && L.better('http://old.edu/y') === 'http://old.edu/y' && L.fallBack('https://new.edu/') === null);
  const day = (n) => new Date(Date.now() - n * 86400000).toISOString();
  ok('a new engine line waits three weeks', choose({ created: day(900), '45.0.0': day(80), '45.8.2': day(5), '45.9.0-beta.1': day(1), '46.0.0': day(9), '46.0.1': day(2) }, Date.now()) === '45.8.2');
  ok('then it is taken', choose({ '45.0.0': day(80), '45.8.2': day(5), '46.0.0': day(22), '46.1.0': day(1) }, Date.now()) === '46.1.0');

  const at = fresh(), old = path.join(at, 'Floating Bar'), now = path.join(at, 'Hummingbird Browser');
  ok('a new person starts in the new folder', moved(old, now) === now && !fs.existsSync(now));
  fs.mkdirSync(old); fs.mkdirSync(now); fs.writeFileSync(path.join(old, 'browser.json'), '1');
  ok('what the browser knew under its first name comes along', moved(old, now) === now && fs.readFileSync(path.join(now, 'browser.json'), 'utf8') === '1' && !fs.existsSync(old));
  fs.mkdirSync(old); fs.writeFileSync(path.join(old, 'browser.json'), '2');
  ok('and is never written over', moved(old, now) === now && fs.readFileSync(path.join(now, 'browser.json'), 'utf8') === '1');
  ok('a test that starts fresh has a folder of its own', own(now, '1.11.0-test.5', '1.11.0-test.5') === `${now} (test 5)`);
  ok('and no other version does', own(now, '1.11.0-test.6', '1.11.0-test.5') === now && own(now, '1.11.0', '1.11.0-test.5') === now && own(now, '1.11.0', '1.11.0') === now && own(now, '1.11.0-test.5') === now);

  process.env.HUMMINGBIRD_UPDATES = `http://127.0.0.1:${server.address().port}/latest`;
  const data = fresh();
  fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ version: '0.9.0', told: require('../package.json').version }));
  const { bar, main, app, errors } = await launch(data);
  const says = (t) => until(() => bar.evaluate((x) => document.body.innerText.includes(x), t));
  await main((f) => { f.runs = []; f.update.run = (file, args) => f.runs.push([file, args]); });
  await main(() => process.mainModule.require('electron').app.emit('browser-window-focus'));
  ok('it says that it was updated', await says('Updated to '));

  release.digest = `sha256:${'0'.repeat(64)}`;
  await main(async (f) => { await f.update.look(); while (f.update.busy) await new Promise((r) => setTimeout(r, 30)); });
  ok('a download that is not whole is thrown away', !(await main((f) => f.update.ready)) && !fs.readdirSync(path.join(data, 'updates')).length);
  release.digest = undefined;
  await main(async (f) => { await f.update.look(); while (f.update.busy) await new Promise((r) => setTimeout(r, 30)); });
  ok('one that can not be checked is not taken', !(await main((f) => f.update.ready)));
  release = { version: '0.0.1', digest: `sha256:${sum}` };
  await main(async (f) => { await f.update.look(); while (f.update.busy) await new Promise((r) => setTimeout(r, 30)); });
  ok('an older one is not taken', !(await main((f) => f.update.ready)));
  // the button in the settings says what happens
  const line = '.r-pc [data-row="Version"]', last = `${line} .do:last-child`, words = () => bar.innerText(line).then((t) => t.replace(/\s+/g, ' '));
  await bar.click('#puck', { button: 'right' }); await bar.click('#ctx >> text=Settings'); await bar.waitForSelector('#st.on'); await wait(900); await bar.click('#st [data-tab=pc]'); await bar.waitForSelector(line); await wait(400);
  await bar.click(last); ok('Check for a newer one says when there is none, and it stays there', await until(async () => /is the newest/.test(await words())) && (await wait(3000), /is the newest.*Check for a newer one/.test(await words())), await words());
  pace = 'none'; await bar.click(last); ok('without an answer it says that', await until(async () => /No answer.*Try again/.test(await words())), await words());
  release.version = '99.0.0'; pace = 'stuck'; await main((f) => { f.update.patience = 1200; });
  await bar.click(last); ok('it shows how far a newer one has come', await until(async () => /99\.0\.0 is coming.*Fetching 33%/.test(await words())), await words());
  if (process.env.PICS) await bar.screenshot({ path: `${process.env.PICS}/update-coming.png` });
  ok('a connection that broke off is given up, and that is said', await until(async () => /99\.0\.0 could not be fetched.*Try again/.test(await words())) && await main((f) => !f.update.busy && f.update.tries > 0) && !fs.readdirSync(path.join(data, 'updates')).length, await words());
  if (process.env.PICS) await bar.screenshot({ path: `${process.env.PICS}/update-failed.png` });
  pace = 'slow'; release.name = 'Hummingbird Browser 99.0'; await bar.click(last); ok('it is called what the release is called', await until(async () => /99\.0 is coming/.test(await words())), await words()); delete release.name; ok('Try again goes on to the end', await until(async () => /Fetching 66%/.test(await words())) && await until(async () => /99\.0 is ready.*Restart now/.test(await words())), await words());
  if (process.env.PICS) await bar.screenshot({ path: `${process.env.PICS}/update-ready.png` });
  pace = ''; await bar.keyboard.press('Escape'); await bar.keyboard.press('Escape'); await until(() => bar.evaluate(() => !document.querySelector('#st'))); await main((f) => { f.update.patience = 60000; });
  const ready = await main((f) => f.update.ready);
  ok('a newer one is fetched', ready?.version === '99.0.0' && fs.readFileSync(ready.file).equals(body), ready);
  await main(() => process.mainModule.require('electron').app.emit('browser-window-focus'));
  ok('and offered by a button beside the circle', !!(await bar.waitForSelector('#tell.on:has-text("Update")', { timeout: 4000 }).catch(() => null)) && !(await bar.$('.card:has-text("99.0.0")')));

  const free = (idle, change) => main((f, [i, c]) => { const { powerMonitor } = process.mainModule.require('electron'); powerMonitor.getSystemIdleTime = () => i; if (c) (0, eval)(c)(f); return f.update.free(); }, [idle, change]);
  ok('it does not close while someone is here', !(await free(30)));
  ok('it may when nobody is', await free(3600));
  await main((f) => f.does.go('http://127.0.0.1:1/'));
  ok('not when something was typed in a page', !(await free(3600, '(f) => { [...f.B.live.values()][0].wrote = true; }')));
  ok('nor during a download', !(await free(3600, '(f) => { [...f.B.live.values()][0].wrote = false; f.B.loads.add({ getURLChain: () => [] }); }')));
  await main((f) => { f.B.loads.clear(); f.B.loads.add({ getURLChain: () => [] }); });
  await bar.click('#tell'); ok('a download is not stopped without asking', await says('A download is still going'));
  await bar.click('.card button:has-text("Wait")'); ok('and goes on when told to', !(await main((f) => f.runs.length)) && await until(() => bar.evaluate(() => !document.querySelector('#tell').disabled)));
  await main((f) => f.B.loads.clear());
  const letter = `http://127.0.0.1:${server.address().port}/write.page`; await main((f, u) => { f.B.open(u); }, letter);
  const pg = await until(() => app.windows().find((w) => w.url() === letter)); await pg.click('textarea'); await pg.keyboard.type('Half a letter'); await wait(150);
  await bar.click('#tell'); ok('nor is something half written lost without asking', await says('What you typed in a page is not sent yet'));
  await bar.click('.card button:has-text("Wait")'); ok('and it stays when told to', !(await main((f) => f.runs.length)) && await until(() => bar.evaluate(() => !document.querySelector('#tell').disabled)));
  await bar.click('#puck', { button: 'right' }); await bar.waitForSelector('#ctx.on'); if (!(await bar.$('#ctx [data-row]'))) await bar.click('#ctx >> text=Tools'); await wait(120); await bar.click('#ctx >> text=Settings'); await bar.waitForSelector('#st.on'); await wait(900); await bar.click('[data-tab=pc]'); await bar.click('.leaf.in [data-restart]');
  ok('the button in the settings asks as well', await says('What you typed in a page is not sent yet') && !(await main((f) => f.runs.length)));
  await bar.click('.card button:has-text("Wait")'); ok('and waits when told to', await until(() => bar.evaluate(() => !document.querySelector('#st') && !document.querySelector('#tell').disabled)));
  await pg.fill('textarea', ''); // nothing left to lose
  await bar.click('#tell');
  const runs = await until(async () => { const r = await main((f) => f.runs); return r.length && r; });
  ok('Update runs the installer and opens the bar again', runs?.length === 1 && runs[0][1].join() === '/S,/RUN', runs);
  ok('only once', (await main((f) => { f.update.install(false); return f.runs.length; })) === 1);
  await main((f, node) => { delete f.update.run; f.update.run(node, ['-e', '0']); }, process.execPath); // an installer that ends without closing the browser
  ok('one that could not be put in place is said so, and offered again later', await says('The update could not be put in place') && await main((f) => !f.update.ready && !f.update.started && !f.update.told) && await until(() => bar.evaluate(() => !document.querySelector('#tell.on'))));
  ok('no errors', !errors.length, errors);
  await wait(100); await app.close();

  /* the PC was only shut down, so the browser never quit and the update is still waiting */
  const file = path.join(data, 'updates', 'Hummingbird-Browser-Setup-99.0.0.exe'), again = async () => { fetched = 0; const n = await launch(data), got = await n.main(async (f) => { await f.update.look(); while (f.update.busy) await new Promise((r) => setTimeout(r, 30)); return f.update.ready?.version; }); await n.app.close(); return `${got} ${fetched}`; };
  let r = await again(); ok('after a restart it is taken from the disk, not fetched again', r === '99.0.0 0', r);
  const b = fs.readFileSync(file); b[5] ^= 1; fs.writeFileSync(file, b); r = await again(); ok('but not when it is no longer what was fetched', r === '99.0.0 1' && fs.readFileSync(file).equals(body), r);
  release.version = '99.1.0'; r = await again(); ok('nor when there is a newer one, which takes its place', r === '99.1.0 1' && fs.readdirSync(path.dirname(file)).filter((f) => f.endsWith('.exe')).join() === 'Hummingbird-Browser-Setup-99.1.0.exe', r);
  server.close(); done();
});
