// Just installed: the browser says where its circle is before the bar shows, so the setup's icon can land on it.
const fs = require('fs'), os = require('os'), path = require('path');
const { launch, fresh, ok, until, done } = require('./kit'), file = path.join(os.tmpdir(), 'hummingbird-circle');

(async () => {
  fs.rmSync(file, { force: true });
  process.env.HUMMINGBIRD_FLAGS = '';
  let L = await launch(fresh());
  ok('an ordinary start says nothing', !fs.existsSync(file)); await L.app.close();
  process.env.HUMMINGBIRD_ARGS = '--arrive';
  L = await launch(fresh());
  const said = await until(() => fs.readFileSync(file, 'utf8')), is = await L.bar.evaluate(() => { const r = document.querySelector('#puck').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width * 46 / 48]; }), o = await L.main((f) => f.over.getContentBounds());
  const [x, y, size] = said.split(/[ .]/).map(Number);
  ok('after the setup it says where the circle is', said.endsWith('.') && Math.abs(x - o.x - is[0]) < 2 && Math.abs(y - o.y - is[1]) < 2 && Math.abs(size - is[2]) < 2, [said, is, o]);
  ok('and the bar shows itself', await until(() => L.main((f) => f.over.isVisible())));
  ok('nothing went wrong', !L.errors.length, L.errors);
  await L.app.close(); fs.rmSync(file, { force: true });
  done();
})();
