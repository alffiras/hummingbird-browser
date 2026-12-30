// The memory comes back while the settings stand open too: whoever closes everything and looks at the Memory page sees it.
const { launch, fresh, ok, until, wait, done } = require('./kit');
(async () => {
  const L = await launch(fresh()), { bar, main, app } = L; bar.setDefaultTimeout(5000);
  const there = (q) => until(() => bar.evaluate((s) => !!document.querySelector(s), q));
  const open = async () => { await bar.click('#puck', { button: 'right' }); await there('#ctx.on'); if (!(await bar.evaluate(() => !!document.querySelector('#ctx [data-row]')))) await bar.click('#ctx >> text=Tools'); await wait(100); await bar.click('#ctx >> text=Settings'); await there('#st.on'); await wait(900); };
  const seen = (js) => main((f, x) => { const { webContents: w } = f.over; return w.isCrashed() || w.isLoading() ? null : w.executeJavaScript(x); }, js); // also in a process that the test didn't start with
  const its = () => main((f) => f.over.webContents.getOSProcessId()), gpu = () => main((f) => f.B.naps.graphics()?.pid);
  /** The browser believes that both processes hold much, `late` ms from now, and does what it does then. */
  const renew = (late, b = 500, g = 500) => main(async (f, [l, x, y]) => { const n = f.B.naps, p = n.process.bind(n); n.process = (is) => { const o = p(is); return o && { ...o, mb: o.pid === n.barPid() ? x : y }; }; try { await n.renew(Date.now() + l); } finally { delete n.process; } }, [late, b, g]);
  const kept = () => main((f) => { f.B.naps.mark(); }), still = (ms = 2700) => wait(ms);
  await main(async (f) => { await f.B.naps.renew(); f.B.naps.anew = f.B.naps.afresh; for (const x of ['gpu', 'bar']) f.B.naps.parts[x].least = 40; });

  await open(); await bar.keyboard.press('ArrowDown'); await there('.leaf.in'); await bar.evaluate(() => document.querySelector('#st [data-tab=memory]').click()); await there('.leaf.in .r-memory'); await bar.click('[data-lines]'); await there('.lns'); await wait(400);
  ok('the browser knows that the settings are open', await main((f) => f.B.naps.desk && f.B.naps.touched));
  await kept(); await renew(0); const a = await its(), g = await gpu();
  await bar.mouse.move(720, 640); await renew(9000); ok('while they are being used both processes stay', await its() === a && await gpu() === g);
  await still(); await renew(9000, 60, 100); ok('nor does one that holds what the settings need', await its() === a && await gpu() === g);
  const looks = `(() => { const q = (s) => document.querySelector(s), r = (s) => { const { x, y, width, height } = q(s).getBoundingClientRect(); return [x, y, width, height].map(Math.round).join(); }; return [r('.cloth'), r('.leaf'), r('#puck'), r('#bar'), q('.lns') ? 'lines' : 'pages', q('[aria-current=true]').dataset.tab, q('.leaf').className].join(' '); })()`, was = await seen(looks);
  const paint = () => seen(`(() => { const c = document.querySelector('.cloth'), g = c.getContext('2d'); return [[60, 480], [520, 700], [520, 60]].map(([x, y]) => [...g.getImageData(x * c.width / 1040, y * c.height / 960, 1, 1).data].map((v) => v >> 5).join()).join(' '); })()`), painted = await paint();
  await still(); await renew(9000); ok('nobody touches them: the bar gets a new process', await its() !== a);
  ok('with the settings open as before', await seen(looks) === was, [was, await seen(looks)]); ok('and painted', await paint() === painted, [painted, await paint()]);
  ok('nothing is left over them', await main((f) => !f.over.contentView.children.length) && await seen('document.body.style.opacity') === '');
  await kept(); await main((f) => { // as on Windows, where a picture holds the place
    f.said = []; f.B.naps.afresh.cover = (win, box, image) => { if (win) f.said.push(`picture ${box.width}x${box.height} ${image.getSize().width}x${image.getSize().height}`); else f.said.push('away'); return true; };
    f.over.webContents.executeJavaScript("window.old = document.querySelector('.cloth'); 0");
  });
  await renew(0, 40); await wait(200); ok('(it moved for nothing)', await gpu() === g);
  await still(); await renew(9000, 40); ok('the graphics get a new one as well', await until(async () => { const p = await gpu(); return p && p !== g; }));
  ok('under a picture of the whole screen, pixel for pixel', await main((f) => f.said.join()) === await main((f) => { const { width: w, height: h } = f.over.getContentBounds(); return `picture ${w}x${h} ${w}x${h},away`; }), await main((f) => f.said));
  ok('and the window is painted anew by then', await seen("!old.isConnected && document.querySelectorAll('.cloth').length === 1") && await paint() === painted, await paint());
  ok('the numbers go on', await until(() => seen("+document.querySelector('#mb').textContent > 20")));
  await renew(0, 40); await main((f) => { const { app: a } = process.getBuiltinModule('module').createRequire(process.execPath)('electron'); f.ends = 0; process.kill = () => { f.ends++; a.emit('child-process-gone', {}, { type: 'GPU', reason: 'killed' }); }; f.lost = () => a.emit('child-process-gone', {}, { type: 'GPU', reason: 'crashed' }); }); // from here on it only says so, as the engine really takes the third for a fault
  const again = async (late) => { await kept(); await still(100); await renew(late, 40); await renew(late + 9000, 40); return main((f) => f.ends); };
  ok('a second time soon after', await again(0) === 1); ok('but not a third', await again(20000) === 1); ok('until the engine has forgotten one', await again(5.2 * 60000) === 2);
  await main((f) => { f.B.naps.lost = { n: 0, at: 0 }; f.lost(); }); ok('one that was lost by itself counts for two', await again(0) === 2 && await main((f) => f.B.naps.lost.n) === 2);

  await main((f) => { f.over.focus(); f.over.webContents.focus(); for (const type of ['keyDown', 'keyUp']) f.over.webContents.sendInputEvent({ type, keyCode: 'Escape' }); }); ok('the keyboard works in it', await until(() => seen("!document.querySelector('[aria-current=true]')")));
  await wait(300); await main((f) => { for (const type of ['keyDown', 'keyUp']) f.over.webContents.sendInputEvent({ type, keyCode: 'Escape' }); });
  ok('they close as ever', await until(() => seen("!document.querySelector('#st')")) && await until(() => main((f) => !f.B.naps.desk)));
  await main((f) => f.over.webContents.sendInputEvent({ type: 'mouseMove', x: 700, y: 500 })); ok('and the desktop can be clicked again', await until(() => main((f) => !f.B.naps.touched)));
  ok('no errors', !L.errors.filter((e) => !/crash|closed/i.test(e)).length, L.errors);
  await app.close(); done();
})();
