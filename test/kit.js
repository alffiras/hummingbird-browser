const { _electron } = require('playwright-core'), fs = require('fs'), os = require('os'), path = require('path');
const sites = require('./sites');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name, v, more = '') => { if (!v) bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${name}${v ? '' : ` ${JSON.stringify(more)}`}`); };
async function launch(data) {
  const env = { ...process.env, HUMMINGBIRD_DATA: data };
  const app = await _electron.launch({ colorScheme: 'no-override', executablePath: path.join(__dirname, '../node_modules/electron/dist/electron'), args: [...(process.env.HUMMINGBIRD_AS ? ['-r', path.join(__dirname, 'as.js')] : []), '--no-sandbox', ...(process.env.HUMMINGBIRD_FLAGS || '').split('~').filter(Boolean), '--use-fake-device-for-media-stream', ...(process.env.HUMMINGBIRD_RULES ? [`--host-resolver-rules=${process.env.HUMMINGBIRD_RULES}`, '--no-proxy-server', '--ignore-certificate-errors'] : []), path.join(__dirname, '..'), ...(process.env.HUMMINGBIRD_ARGS ? [process.env.HUMMINGBIRD_ARGS] : [])], env });
  let bar;
  for (let i = 0; i < 100 && !bar; i++) { bar = app.windows().find((w) => w.url().endsWith('ui/index.html')); if (!bar) await wait(100); }
  const errors = [];
  bar.on('pageerror', (e) => errors.push(e.message)); bar.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  app.process().stderr.on('data', (d) => { const t = String(d); if (/Error:|Unhandled/.test(t) && !/dbus|ERROR:/.test(t)) errors.push(t.slice(0, 400)); });
  await bar.waitForSelector('#track .t');
  await wait(400);
  await app.evaluate(() => { const { naps } = global.hummingbird.B; naps.afresh = naps.anew; naps.anew = null; }); // a new process for the bar would take its page away from the test; t8 asks for one
  const main = (f, a) => app.evaluate((_, [src, a_]) => (0, eval)(`(${src})`)(global.hummingbird, a_), [f.toString(), a]);
  return { app, bar, errors, main, wait };
}
const fresh = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bar-'));
const until = async (f, ms = 5000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { try { v = await f(); } catch { v = null; } if (v) return v; await wait(60); } return v; };
/** The window's own page, with the strip in it. */
const topOf = (app) => app.windows().find((w) => w.url().endsWith('shell/index.html'));
/** The middle of the n-th open page in the strip. */
const tabAt = (app, n) => topOf(app).evaluate((i) => { const r = document.querySelectorAll('.tab:not(.gone)')[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, n);
/** Presses a button in the strip above page `id`, or one of the window's own. */
const handle = (app, main, id, what) => topOf(app).evaluate(([i, x]) => { const b = document.querySelector(`.tab[data-id="${i}"] [data-do=${x}],.name[data-id="${i}"]>[data-do=${x}]`) || document.querySelector(`#strip>[data-do=${x}],.own [data-do=${x}]`); if (!b || b.disabled) return false; b.click(); return true; }, [id, what]);
module.exports = { handle, topOf, tabAt, launch, fresh, ok, wait, until, sites, done: () => { console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0); } };
