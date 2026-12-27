// What it remembers is still there when a file is damaged, held by another program, or can't be written for a while.
const fs = require('fs'), path = require('path');
const { launch, fresh, ok, until, wait, done } = require('./kit');
const { Store } = require('../src/main/store');
const site = 'https://kept.example/', room = (id, name, more) => ({ id, name, icon: 'home', color: '#ff8a3d', sites: [], pages: [], panes: [], focus: 0, ratio: 50, closed: [], ...more });
const from = (o, raw) => { const d = fresh(); fs.writeFileSync(path.join(d, 'browser.json'), raw ?? JSON.stringify({ version: '1.10.0', hinted: true, rooms: [room('home', 'Home', { sites: [{ url: site, name: 'Kept' }] }), room('r2', 'Second')], ...o })); return d; };
const has = (d) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'browser.json'), 'utf8')); } catch { return {}; } }, aside = (d) => fs.readdirSync(d).filter((f) => /damaged/.test(f));

(async () => {
  /* a file that another program holds, which is how a virus scanner on Windows looks from here */
  const real = { readFileSync: fs.readFileSync, renameSync: fs.renameSync }, held = () => { throw Object.assign(new Error('held'), { code: 'EBUSY' }); }, log = console.error;
  console.error = () => {};
  let d = from(), file = path.join(d, 'browser.json'), n = 0; const first = fs.readFileSync(file, 'utf8');
  fs.readFileSync = (f, ...a) => (f === file && ++n < 4 ? held() : real.readFileSync(f, ...a));
  let s = new Store(file, { rooms: [] }); ok('a file held for a moment is asked for again', !s.damaged && s.data.rooms.length === 2, s.data);
  fs.readFileSync = (f, ...a) => (f === file ? held() : real.readFileSync(f, ...a)); fs.renameSync = held;
  s = new Store(file, { rooms: [] }); s.data.rooms.push(1); ok('one that stays held is not written over', s.flush() === false && real.readFileSync(file, 'utf8') === first); clearTimeout(s.timer); s.timer = null;
  Object.assign(fs, real); ok('and is kept aside once it is free', s.flush() === true && has(d).rooms.join() === '1' && fs.readFileSync(path.join(d, aside(d)[0]), 'utf8') === first, aside(d));
  console.error = log;

  /* the app itself */
  d = from({ keys: { reopen: 'Ctrl Shift S', find: 'Ctrl S', close: 'Ctrl Q', call: 'Ctrl Alt B' } }); let L = await launch(d); const t = `${path.join(d, 'browser.json')}.tmp`; await wait(700);
  ok('from 1.10: own keys stay, but for those that search and clips have now', await L.main((f) => JSON.stringify(f.B.S.keys)) === '{"close":"Ctrl Q"}', await L.main((f) => f.B.S.keys));
  fs.rmSync(t, { force: true }); fs.mkdirSync(t); await L.main((f) => { f.B.makeRoom({ name: 'Third' }); }); await wait(900); const before = has(d).rooms.length;
  fs.rmdirSync(t); ok('what could not be saved is saved as soon as it can be, without another change', before === 3 && !!(await until(() => has(d).rooms?.some((r) => r.name === 'Third'), 7000)), before); // the private room is the third
  await L.main((f) => { f.notes.put({ k: 'note', x: 'Write this down', r: '' }); }); const nt = path.join(d, 'notes/notes.json.tmp'); fs.rmSync(nt, { force: true }); fs.mkdirSync(nt);
  ok('notes that could not be saved stay in memory', await L.main((f) => { f.notes.inUse = false; f.notes.leave(); return f.notes.store?.data.cards.length; }) === 1); fs.rmdirSync(nt); await L.app.close();
  ok('and are there the next time', JSON.parse(fs.readFileSync(path.join(d, 'notes/notes.json'), 'utf8')).cards[0].x === 'Write this down');
  const from110 = { notes: { 'kept.example': 'An old note' } }; d = from(from110); L = await launch(d); await wait(700); await L.app.close(); const now = has(d); fs.writeFileSync(path.join(d, 'browser.json'), JSON.stringify({ ...now, ...from110 })); // as if the PC went off before this was saved
  L = await launch(d); ok('notes from 1.10 become cards once, also when the first start was cut off', await L.main((f) => f.notes.data.cards.map((c) => c.x).join()) === 'An old note' && !Object.keys(now.notes).length, now.notes); await L.app.close();
  for (const [name, o, raw, rooms] of [['an empty file', null, '', 3], ['half a file', null, '{"rooms":[{"id":"home","na', 3], ['a room that is none', { rooms: [room('home', 'Home', { sites: [{ url: site }] }), null, { id: 'x', name: 'Bare' }] }, undefined, 3], ['lists that are none', { rooms: null, pins: null, clips: 5, keys: null, dock: null, words: {} }, undefined, 3]]) {
    d = from(o || {}, raw); fs.writeFileSync(path.join(d, 'history.json'), '{"list":[null,{},{"url":"nonsense"},{"url":"https://kept.example/","title":"Kept","n":2,"t":5}]}');
    L = await Promise.race([launch(d), wait(12000)]); if (!L) { ok(`it starts with ${name}`, false); continue; }
    const got = await L.main((f) => [f.B.S.rooms.length, f.B.past.match('kept').length, !!f.B.open('https://kept.example/')]); ok(`it starts with ${name}, and opens pages`, got.join() === `${rooms},1,true` && !L.errors.filter((e) => !/ERR_/.test(e)).length, [got, L.errors]);
    ok('   and keeps what it could not read', raw === undefined || aside(d).length === 1, aside(d)); await L.app.close();
  }
  done();
})().catch((e) => { console.error(e); process.exit(1); });
