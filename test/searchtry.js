// What's new with the search with its answers: its film, and “Try it” done with the real keys; what was copied before stays.
process.env.HUMMINGBIRD_AS = '1.13.0-test.2';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { launch, fresh, ok, wait, until, done } = require('./kit');
const x = (...a) => execFileSync('xdotool', a.map(String));
(async () => {
  const dir = fresh(); fs.writeFileSync(path.join(dir, 'browser.json'), JSON.stringify({ version: '1.13.0-test.1', told: '1.13.0-test.1', shown: '1.13.0-test.1', hinted: true }));
  const { app, bar, main, errors } = await launch(dir), says = () => bar.evaluate(() => document.querySelector('#coach .hint.on')?.innerText || ''), has = (t, ms = 6000) => until(async () => (await says()).includes(t), ms);
  const pic = async (n) => { if (process.env.PICS) { fs.mkdirSync(process.env.PICS, { recursive: true }); await bar.screenshot({ path: `${process.env.PICS}/st-${n}.png`, omitBackground: true }); } };
  const clear = () => bar.evaluate(() => { const h = document.querySelector('#coach .hint.on')?.getBoundingClientRect(), p = document.querySelector('#bar').getBoundingClientRect(); return !!h && (h.right < p.left || h.left > p.right || h.bottom < p.top || h.top > p.bottom); });
  await app.evaluate(({ clipboard }) => clipboard.writeText('mine'));
  await bar.waitForSelector('#nw.on'); await wait(700);
  ok('it opens by itself, with what came since', await bar.evaluate(() => [...document.querySelectorAll('#nw .line button')].map((e) => e.textContent).join()) === 'Search,Selected text,All details', await bar.evaluate(() => document.querySelector('#nw').innerText.slice(0, 300)));
  await bar.click('#nw .line button:first-child');
  if (process.env.PICS) for (const [i, ms] of [2300, 3600, 3300, 1400, 2700].entries()) { await wait(ms); await pic(`film${i + 1}`); }
  await wait(300); await bar.click('#nw .line button:first-child'); await wait(400); await bar.click('#nw .go .try'); await bar.waitForSelector('#coach');
  ok('first the keys', await has('Press Ctrl + S'), await says()); await wait(300); await pic('1'); x('key', 'ctrl+s');
  ok('then a sum', await has('Type 1+1'), await says()); await wait(400); ok('  the hint does not lie on the search', await clear()); await pic('2');
  await bar.keyboard.press('Escape'); ok('closed again, it says so', await has('Once more: press Ctrl + S'), await says()); x('key', 'ctrl+s'); await has('Type 1+1'); await wait(300); x('type', '--delay', 60, '1+1');
  ok('then Enter', await has('Click Copy, or press Enter'), await says()); await wait(300); await pic('3'); x('key', 'Return');
  ok('and it is done', await until(() => bar.evaluate(() => !!document.querySelector('#coach.done'))), await says()); await wait(300); await pic('4');
  ok('what was copied before is still there', await app.evaluate(({ clipboard }) => clipboard.readText()) === 'mine');
  await bar.evaluate(() => document.querySelector('#coach .back').click()); await bar.waitForSelector('#nw.on'); await wait(1000); await pic('guide'); ok('back in What’s new, and nothing of it stays', await main(({ B, practice }) => !B.S.practising && !practice.server && !B.room().pages.length));
  // without a shortcut there is nothing to press
  await main(({ B }) => { B.S.keys = { ...B.S.keys, seek: '' }; B.changed(); }); await wait(300); await until(() => bar.$('#nw .guide [data-try=answers]')); await bar.evaluate(() => document.querySelector('#nw .guide [data-try=answers]').click()); await bar.waitForSelector('#coach');
  ok('without a shortcut the search is open already', await has('Type 1+1'), await says());
  ok('no errors', !errors.length, errors); await app.close(); done();
})().catch((e) => { console.error(e); process.exit(1); });
