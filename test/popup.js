/* A small window that a page opens can't pass itself off as something else: the page chooses its size and place, nothing more. */
const { launch, fresh, ok, wait, until, done } = require('./kit'), http = require('http');
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(q.url.startsWith('/f') ? '<title>f</title><body>Windows needs your password' : '<!doctype html><title>probe</title><body><button id=b style="position:fixed;inset:0;width:100vw;height:100vh">x</button>'); }).listen(0, async () => {
  const { app, main } = await launch(fresh()), u = `http://probe.localhost:${srv.address().port}/`;
  await main(({ B }, y) => { B.open(y); }, u); await until(() => main(({ B }) => B.page()?.title === 'probe')); await wait(1200);
  await app.evaluate(({ webContents }) => { for (const wc of webContents.getAllWebContents()) wc.on('did-create-window', (w, d) => { global.asked = d.options; }); });
  const pg = app.windows().find((w) => w.url() === u), all = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => /\/f1/.test(w.webContents.getURL())).map((w) => ({ top: w.isAlwaysOnTop(), kiosk: w.isKiosk(), full: w.isFullScreen(), can: w.isClosable() && w.isMovable() && w.isMinimizable() && w.isFocusable(), seen: w.isVisible(), solid: w.getOpacity() === 1, w: w.getBounds().width, frame: global.asked.frame, clear: global.asked.transparent, bar: global.asked.skipTaskbar, strip: global.asked.titleBarStyle, title: w.getTitle() })));
  for (const f of ['width=700,height=500', 'width=700,height=500,frame=0,alwaysOnTop=1,transparent=1,opacity=0.1,skipTaskbar=1,closable=0,movable=0,minimizable=0,focusable=0', 'width=700,height=500,fullscreen=1,kiosk=1,titleBarStyle=hidden,title=Windows Security,show=0,type=toolbar']) {
    await pg.evaluate((x) => { document.querySelector('#b').onclick = () => { window.open('/f1', '', x); }; }, f);
    await wait(300); await pg.mouse.click(300, 300);
    const [w] = await until(async () => { const l = await all(); return l.length && /probe/.test(l[0].title) && l; }) || [];
    ok(`an ordinary window: ${f.slice(21, 60) || 'as asked'}`, w && !w.top && !w.kiosk && !w.full && w.can && w.seen && w.solid && w.frame && !w.clear && !w.bar && w.strip === 'default' && Math.abs(w.w - 700) < 40, w);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => /\/f1/.test(w.webContents.getURL())).forEach((w) => w.destroy())); await wait(5100 - 4600);
  }
  await app.close(); done();
});
