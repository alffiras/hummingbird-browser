// A clip and a downloaded file dragged with the real pointer onto a folder. Run with desk.sh.
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const x = (...a) => execFileSync('xdotool', a.map(String)).toString().trim(), shot = (f) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'x11grab', '-video_size', '1440x860', '-i', process.env.DISPLAY, '-frames:v', '1', f]);
process.env.HUMMINGBIRD_CLIP = path.join(__dirname, 'fakeclip.sh');
const says = process.env.FAKE_DROP = path.join(os.tmpdir(), `drop-${process.pid}`); fs.writeFileSync(says, 'taken');
const { launch, fresh, ok, wait, until, sites, done } = require('./kit');
(async () => {
  const port = await sites.start(), { app, bar, errors, main } = await launch(fresh()); bar.setDefaultTimeout(6000);
  await main(({ B }, u) => { B.open(u); }, `http://uni.localhost:${port}/`); await until(() => main(({ B }) => !B.live.get(B.page().id).loading)); await wait(500);
  await main(({ B }) => { B.window.win.setBounds({ x: 700, y: 40, width: 560, height: 700 }); }); await wait(400);
  const id = await main(({ B, folders }) => folders.make({ name: 'Trip', e: '🏯', c: 'yellow', in: B.room().id }));
  const clip = await main(({ clips: C, B }) => C.take(B.page().id, { x: 20, y: 130, width: 200, height: 120 }).then((c) => c.id));
  const o = await main(({ over }) => over.getBounds()), mid = async (s) => { const r = await bar.locator(s).first().boundingBox(); return [Math.round(o.x + r.x + r.width / 2), Math.round(o.y + r.y + r.height / 2)]; };
  /** Picks it up, waits for the folders to stand beside the list, and lets go on the first. */
  const onto = async (from, pic) => { x('mousemove', ...from); await wait(450); x('mousedown', 1); for (let i = 1; i <= 6; i++) { x('mousemove', from[0] + i * 4, from[1] + i * 2); await wait(45); } const there = await until(() => bar.evaluate(() => !!document.querySelector('#dock [data-folder]')), 3000); if (!there) { x('mouseup', 1); return false; } await wait(250); const to = await mid('#dock [data-folder]'), sx = from[0] + 24, sy = from[1] + 12; for (let i = 1; i <= 14; i++) { x('mousemove', Math.round(sx + (to[0] - sx) * i / 14), Math.round(sy + (to[1] - sy) * i / 14)); await wait(45); } await wait(350); shot(pic); const lit = await bar.evaluate(() => !!document.querySelector('#dock .into')); x('mouseup', 1); await wait(900); return lit; };
  const inside = () => main(({ folders, B }, i) => [folders.cards(i).map((c) => c.k).join(), folders.get(i).files.map((f) => f.name).join(), B.S.clips.length], id);
  await bar.click('#track [data-t=clip]'); await bar.waitForSelector('.tile'); await wait(400);
  ok('a clip on its way: the folders stand beside the list, and the one under it is lit', await onto(await mid(`[data-pull="${clip}"]`), '/tmp/fd-clip.png'));
  ok('it is a note in the folder now, and no clip any more', await until(async () => (await inside()).join() === 'shot,,0'), await inside()); ok('the folders beside the list are gone', !(await bar.$('#dock [data-folder]')));
  ok('no errors', !errors.length, errors); fs.rmSync(says); await app.close(); sites.stop(); done();
})().catch((e) => { console.error('STOPPED', e.message.slice(0, 900)); process.exit(2); });
