'use strict';
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, Menu, Tray, clipboard, globalShortcut, ipcMain, nativeImage, powerMonitor, screen, session, shell } = require('electron');
const { Store } = require('./store');
const { Past } = require('./past');
const { Browser, FRESH } = require('./browser');
const { Icons, within } = require('./icons');
const { Tools } = require('./tools');
const { Clips } = require('./clips');
const { Downloads } = require('./downloads');
const { Called } = require('./called');
const unread = require('./unread');
const { Notes } = require('./notes');
const { Folders } = require('./folders');
const { Mine } = require('./mine');
const { Rates } = require('./rates');
const { Suggest } = require('./suggest');
const { setRules, setQuestions } = require('./rules');
const { Settings } = require('./settings');
const { MoveIn } = require('./movein');
const { short } = require('./words');
const { Shield } = require('./shield');
const { News } = require('./news');
const { Practice } = require('./practice');
const { Behind } = require('./behind');
const { Anew } = require('./anew');
const { inUse, covered } = require('./edge');
const { Update } = require('./update');
const { Report } = require('./report');
const { Flick } = require('./flick');
const { said } = require('./version');
const { translation } = require('./translate');
const { arrive } = require('./arrive');
const { plainAgent } = require('./agent');
const { moved, own } = require('./move');
const { isWeb, isPractice, hostOf, shortName, readable, toAddress, toRead } = require('./address');
const { engine, searchFor } = require('./engines');
const { actionFor } = require('./keys');

if (!app.isPackaged && process.env.HUMMINGBIRD_DATA) app.setPath('userData', process.env.HUMMINGBIRD_DATA);
if (app.isPackaged) app.setPath('userData', own(moved(path.join(app.getPath('appData'), 'Floating Bar'), app.getPath('userData')), app.getVersion(), require('../../package.json').fresh));
/* A page's script memory grows by a third at a time instead of up to fourfold. In a page that makes and drops objects without
   pause this kept 100 to 140 MB instead of 270, for about a sixth more time spent tidying; ordinary scripts ran as fast. */
if (!app.commandLine.hasSwitch('js-flags')) app.commandLine.appendSwitch('js-flags', '--heap-growing-percent=30 --max-semi-space-size=8');
app.commandLine.appendSwitch('mse-video-buffer-size-limit-mb', '48'); // how much video a page may hold ready, instead of 150: well over 10 s of 4K, more than a minute of 1080p
app.commandLine.appendSwitch('process-per-site'); // pages of one site share a process, and so do the bar and the strip above the pages; different sites stay apart
/* Windows' engine looks which windows cover a page and then stops its film. It can take the see-through ones of the bar, the phones and the small film for
   solid while they have the pointer. The price: a page that another program covers wholly goes on drawing; a minimised one still rests. */
if (process.platform === 'win32') app.commandLine.appendSwitch('disable-features', [app.commandLine.getSwitchValue('disable-features'), 'CalculateNativeWinOcclusion'].filter(Boolean).join());
app.commandLine.appendSwitch('hide-scrollbars'); // pages still scroll; the circle shows how far
if (!app.requestSingleInstanceLock()) app.exit(0);
else app.whenReady().then(start);
plainAgent();
app.setAppUserModelId('com.floatingbar.app'); // from its first name; Windows knows the browser by it, so it stays

const PICTURE = path.join(__dirname, process.platform === 'win32' ? '../ui/icon.ico' : '../ui/icon.png'); // the .ico has its own cleaner drawing for each small size

function start() {
  if (app.isPackaged && app.getLoginItemSettings({ path: path.join(process.env.LOCALAPPDATA || '', 'Programs/Floating Bar/Floating Bar.exe').replaceAll('/', '\\') }).openAtLogin) app.setLoginItemSettings({ openAtLogin: true }); // started with Windows under its first name
  const file = (n) => path.join(app.getPath('userData'), n);
  const fresh = !fs.existsSync(file('browser.json'));
  const store = new Store(file('browser.json'), structuredClone(FRESH));
  const pastStore = new Store(file('history.json'), { list: [] });
  const downStore = new Store(file('downloads.json'), { list: [] });
  const past = new Past(pastStore);
  const B = new Browser(store, past);
  const { S } = B;
  const shield = B.shield = new Shield(B);

  /* ---------- the bar: a see-through window over the whole desktop that lets clicks fall through
     everywhere except on the bar itself ---------- */
  const over = new BrowserWindow({
    ...room(), show: false, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, hasShadow: false, thickFrame: false, type: 'toolbar', alwaysOnTop: true, title: 'Hummingbird Browser', icon: PICTURE,
    webPreferences: { preload: path.join(__dirname, '../preload/overlay.js'), sandbox: true, contextIsolation: true, backgroundThrottling: false, spellcheck: false },
  });
  over.setMenu(null);
  /* 'screen-saver' is the highest place a window can have. The lower ones are put just behind the taskbar, and Windows
     then drops them under every app whenever the taskbar itself is not on top. */
  over.setAlwaysOnTop(true, 'screen-saver');
  if (process.platform === 'win32') over.setOpacity(1); // keeps one kind of window; switching kinds as the pointer comes and goes makes it blink
  /* Never with `forward`: Windows then sends every movement of the mouse here as well, also those over a page or a phone, and the pointer flickers
     between the hand of the one and the arrow of the other. Where the pointer is, is asked below. */
  over.setIgnoreMouseEvents(true);
  const draw = () => over.loadFile(path.join(__dirname, '../ui/index.html')).catch(() => {});
  draw();
  over.webContents.on('will-navigate', (e) => e.preventDefault());
  over.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  let seen; const onScreen = new Promise((r) => { seen = r; }); // with whether somebody is there to look
  over.once('ready-to-show', async () => { if (process.argv.includes('--quiet')) { over.showInactive(); return seen(powerMonitor.getSystemIdleTime() < 60); } if (process.argv.includes('--arrive')) await arrive(circleAt, app.getPath('temp')); if (over.isDestroyed()) return; over.show(); over.focus(); seen(true); }); // focused, so its keys work straight away; after an update by itself it takes nothing over
  over.on('close', () => { if (!B.quitting) app.quit(); });
  /** The middle of the bar's circle and its size, in the screen's own pixels, once it stays where it is. */
  async function circleAt() {
    for (let was = '';;) {
      const p = await over.webContents.executeJavaScript(`(() => { const r = document.querySelector('#track .t') && document.querySelector('#puck').getBoundingClientRect(); return r?.width ? [r.left + r.width / 2, r.top + r.height / 2, r.width * 46 / 48] : null; })()`).catch(() => null), o = over.getContentBounds(), k = screen.getDisplayMatching(o).scaleFactor;
      if (p && String(p) === was) { const c = { x: o.x + p[0], y: o.y + p[1] }, q = screen.dipToScreenPoint?.(c) || { x: c.x * k, y: c.y * k }; return [q.x, q.y, p[2] * k]; }
      was = String(p); await new Promise((r) => setTimeout(r, 40));
    }
  }
  over.on('blur', () => send('blur'));
  over.webContents.on('before-input-event', (e, i) => { if (actionFor(i) === 'up') send('key', 'up'); }); // once more, in line after `search`: the bar can see the key itself before it knows that search was asked for

  const send = (...a) => { if (!over.isDestroyed()) over.webContents.send('bar', ...a); };

  /** The desktop without the taskbar. One pixel short, so Windows never takes it for a full-screen app. */
  function room() { const a = B.display().workArea; return { x: a.x, y: a.y, width: a.width, height: a.height - 1 }; }
  const refit = () => { over.setBounds(room()); for (const W of B.windows.values()) W.stretch(); barAt(); B.phones.refit(); B.film.refit(); B.changed(); };
  let barR = null; // where the bar is in its window
  const barAt = () => { const o = over.getBounds(); if (barR) B.phones.barAt({ x: Math.round(o.x + num(barR.x)), y: Math.round(o.y + num(barR.y)), width: Math.round(num(barR.w)), height: Math.round(num(barR.h)) }); };
  for (const e of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(e, refit);

  let solid = false;
  ipcMain.on('bar:solid', (e, on) => {
    if (e.sender !== over.webContents || on === solid) return;
    solid = B.naps.touched = !!on;
    B.naps.stir();
    over.setIgnoreMouseEvents(!solid);
  });
  /* A window that lets the pointer through hears nothing of it, so its place is asked here. */
  let at = '';
  setInterval(() => {
    if (over.isDestroyed() || !over.isVisible()) return;
    const c = screen.getCursorScreenPoint(), k = `${c.x},${c.y}`;
    if (k === at) return;
    at = k;
    const o = over.getBounds();
    send('pointer', c.x - o.x, c.y - o.y);
  }, 16);

  /* Another app can put itself on top later, or Windows can take the place away, so the bar asks for it again. moveTop alone
     only moves it among the ordinary windows once that has happened. */
  const lift = () => { B.phones.lift(); B.film.lift(); if (!over.isDestroyed() && over.isVisible()) { over.setAlwaysOnTop(true, 'screen-saver'); over.moveTop(); } };
  /* Only when something has come over it: putting it there again for nothing disturbs a film that plays under it. */
  setInterval(() => { if ((!over.isDestroyed() && over.isVisible() && covered(over)) || B.phones.covered() || B.film.covered()) lift(); }, 1000);
  B.on('window-focus', lift);

  /* ---------- what the bar draws ---------- */
  const inBar = (r, W = B.window) => { const w = W.win?.getContentBounds(), o = over.getBounds(); return w && { id: r.id, x: w.x - o.x + r.x, y: w.y - o.y + r.y, w: r.width, h: r.height }; };
  /** Where page `id` is on screen, in its window or on the desktop. */
  const rectOf = (id) => (B.onScreen(id) ? B.windowOf(id).rects().find((r) => r.id === id) : null), placeOf = (id) => { const r = rectOf(id); return r && inBar(r, B.windowOf(id)); };
  function picture() {
    const live = {};
    for (const [id, r] of B.live) if (!r.wc.isDestroyed()) live[id] = { load: r.loading, sound: !!r.sound, err: !!r.err, read: !!r.reading, back: r.wc.navigationHistory.canGoBack(), fwd: r.wc.navigationHistory.canGoForward(), scroll: r.scroll };
    const see = B.window.visible;
    return {
      ...S, folders: folders.picture(), icons: undefined, notes: undefined, hosts: undefined, habits: undefined, allowed: undefined, trusted: undefined, swept: undefined, passed: undefined, parts: undefined, fonts: undefined, stopped: undefined, version: undefined, told: undefined, shown: undefined, uncounted: undefined, notesAt: undefined, tell: update.told ? { is: 'update', version: update.ready.name || said(update.ready.version) } : news.waiting && !news.fixed ? { is: 'news', version: said(app.getVersion()) } : null, opens: !update.told && news.opens, win: undefined, phones: undefined, phoneAt: undefined, floats: [...B.phones.all.values()].filter((f) => f.visible).map((f) => f.id), welcome: undefined, words: S.words.map((x) => ({ ...x, icon: S.hosts[hostOf(x.url)] || '' })), clips: S.clips.map(({ thumb, words, box, ...c }) => ({ ...c, shape: box?.w / box?.h || 1.6 })), names: Object.fromEntries([...B.room().pages].map((p) => [p.id, shortName(p.title, p.url)])), ways: Object.fromEntries([...B.room().pages].map((p) => [p.id, { ...toRead(p.url), way: B.way(p) }])), zoom: B.room().secret ? Math.round((B.live.get(B.page()?.id)?.text || 1) * 100) / 100 : B.zoomOf(B.page()?.url), live, open: see, full: (see && !!B.window.full) || [...B.phones.all.values()].some((f) => f.full),
      rects: see ? B.window.rects().map((r) => inBar(r)) : [], loads: B.loading(), login: app.getLoginItemSettings().openAtLogin, searcher: engine(S.engine).name,
    };
  }
  B.on('changed', () => send('state', picture()));
  B.on('loads', () => send('loads', B.loading()));
  for (const e of ['say', 'found', 'page-down', 'page-left', 'page-gone', 'clip-gone']) B.on(e, (...a) => send(e, ...a));

  /* ---------- small cards beside the bar: a question from a site, or news about a download ---------- */
  const cards = new Map();
  let card = 0;
  /* A question goes with the page `wc` that asked it: once that is closed or shows another site there is nothing left to answer. */
  /* `fields` are lines to fill in, {label, value, secret}; what was written comes back in `values`. */
  const ask = (text, buttons, wc, fields, name) => new Promise((done) => {
    const id = ++card, host = hostOf(wc?.getURL()), over_ = () => { cards.get(id)?.(-1); send('card-gone', id); }, on = (e, url) => { if (fields || hostOf(url) !== host) over_(); }, off = (e) => { if (fields && e.isMainFrame && !e.isSameDocument) over_(); } /* it is loaded again, and asks anew */, front = !!fields && B.idOf(wc) === B.page()?.id;
    cards.set(id, (i, values) => { cards.delete(id); if (wc && !wc.isDestroyed()) { wc.off('destroyed', over_); wc.off('did-navigate', on); wc.off('did-start-navigation', off); } done({ yes: i === 0, dismissed: i < 0, values: Array.isArray(values) ? values.map(String) : [] }); if (front) does.focusPage(); });
    if (fields) cards.get(id).from = wc;
    if (wc) { wc.once('destroyed', over_); wc.on('did-navigate', on); wc.on('did-start-navigation', off); }
    cards.get(id).asks = name;
    const film = front && B.window.full;
    if (film) { B.live.get(film)?.wc.executeJavaScript('document.exitFullscreen()').catch(() => {}); B.fullScreen(film, false); } // the bar is hidden over it, and the question with it; a page that waits for its answer hears of it only then
    if (front) for (const ms of [0, 350]) setTimeout(() => { if (cards.has(id)) over.focus(); }, ms); // the page's window may only just be opening, and takes the keyboard when it is there
    const put = () => { if (cards.has(id)) send('card', { id, text, buttons, stay: true, fields, front, site: !!wc }); };
    if (film) setImmediate(put); else put(); // after the bar has heard that it is seen again
  });
  /** Takes back the question with that name: it was answered elsewhere. */
  const unask = (name) => { for (const [k, answer] of cards) if (answer.asks === name) { answer(-1); send('card-gone', k); } };
  /** Before something ends that is still going. Asked for twice, the later question takes the place of the first. */
  const sure = async (text, go) => {
    unask(text);
    return (await ask(text, [go, 'Wait'], undefined, undefined, text)).yes;
  };
  /** A page that hangs: say so, as nothing on it moves any more. `Wait` asks again after a while, if it still hangs then. */
  const stuck = new Map(); // page -> what takes its question away
  B.on('stuck', (run) => {
    const { wc } = run, at = B.find(B.idOf(wc));
    if (!at || stuck.has(run) || [...cards.values()].some((f) => f.from === wc)) return; // it waits for an answer the person is about to write
    let again = 0;
    const put = async () => {
      const said = ask(`${(at.p.title || hostOf(at.p.url)).slice(0, 60)} isn't answering`, ['Close it', 'Wait'], wc), id = card;
      stuck.set(run, () => { stuck.delete(run); clearTimeout(again); wc.off('destroyed', off); if (cards.has(id)) { cards.get(id)(-1); send('card-gone', id); } });
      const { yes, dismissed } = await said;
      if (yes) B.close(at.p.id); else if (dismissed) off(); else if (stuck.has(run)) again = setTimeout(put, 30000);
    }, off = () => stuck.get(run)?.();
    wc.once('destroyed', off);
    put();
  });
  B.on('unstuck', (run) => stuck.get(run)?.());
  const toast = (text, button) => { const id = ++card; if (button) cards.set(id, (i) => { if (i === 0) button[1](); }); send('card', { id, text, buttons: button ? [button[0]] : [], stay: false }); };

  /* Only the shake says it, as one can shake by accident. The window's x closes what it shows, and that is what was asked for. */
  const closed = (s) => toast(`${s.n === 1 ? 'The page is' : s.n === 2 ? 'Both pages are' : `All ${s.n} pages are`} closed`, ['Undo', s.undo]);

  const posts = new Report(B, over);
  const news = new News(B, S.version), behind = new Behind(), update = new Update(B, { toast, news, send });
  const icons = new Icons(B, send);
  const tools = new Tools(B), clips = new Clips(B), notes = new Notes(B, { clips, send, draw: (src) => over.webContents.executeJavaScriptInIsolatedWorld(1207, [{ code: `(${redrawn})(${JSON.stringify(src)})` }]).catch(() => null) }), suggest = new Suggest(B, icons);
  const practice = new Practice(B, { clips, notes, folders: () => folders, over, refit });
  icons.tidy();
  const folders = notes.folders = new Folders(B, { notes, clips, toast: (...a) => toast(...a), ask: (o) => settings.choose('showOpenDialog', o) });
  if (!S.uncounted && unread.tidyUp(S, past.list, notes.data.cards)) { store.save(); pastStore.save(); notes.store.save(); }
  if (!notes.known) folders.agree(); // what was in Collections is a folder from the first start on. When the notes are as the browser left them there is nothing to agree on, and they are not read
  B.naps.bar = over.webContents;
  const anew = B.naps.anew = new Anew(over, { send, load: draw });
  B.called = new Called({ sight: () => notes.sight, draw: (src) => notes.draw(src) });
  const downs = B.downs = new Downloads(B, downStore, { send, say: (t) => send('say', t), unask }), downDoes = downs.does(over.webContents);
  folders.downs = downs;
  const things = new Mine(B, { notes, folders }), rates = new Rates(file('rates.json'));
  setRules(B, { ask, toast, bar: over.webContents });
  setQuestions(B, ask);
  /* Asking for every font takes the bar some 20 MB, so it is done once a week. */
  if (!S.fonts?.length || !(Date.now() - S.fontsAt < 7 * 864e5)) over.webContents.once('did-finish-load', () => over.webContents.executeJavaScript('queryLocalFonts().then((l) => [...new Set(l.map((f) => f.family))])', true).then((l) => { S.fonts = l; S.fontsAt = Date.now(); shield.cover(l); B.save(); }).catch(() => {}));
  /* ---------- the private room: a session that is only in memory, and wiped when the room is left ---------- */
  const hidden = session.fromPartition('private');
  shield.guard(hidden, {});
  let wipeRules = () => {};
  const secretRules = () => { wipeRules = setRules(B, { ask, toast, ses: hidden, secret: true }); };
  secretRules();
  B.on('forget', async (some) => {
    wipeRules(); shield.shut.clear();
    if (some) send('say', 'The private room forgot everything');
    await new Promise((r) => setTimeout(r, 200)); // the pages are gone by then and write nothing more
    await Promise.all([hidden.clearStorageData(), hidden.clearCache(), hidden.clearAuthCache(), hidden.clearHostResolverCache(), hidden.closeAllConnections()]).catch(() => {});
  });
  B.on('icons', (id, urls) => { const at_ = B.find(id); if (at_) icons.fromPage(hostOf(at_.p.url), urls.map((href) => ({ href, size: 0 })), at_.r.secret ? hidden : undefined, true); });
  B.on('icon-new', (key, icon) => send('icon', key, icon));
  B.on('icon-wanted', (url) => icons.fromSite(url));
  let lost = 0, got = 0; // when a page window let go of the keyboard, and when the bar took it
  B.on('window-blur', () => { lost = Date.now(); }); over.on('focus', () => { got = Date.now(); });
  B.on('alone', () => { lost = Date.now(); over.focus(); });
  B.on('opened', (run) => { if (S.night) tools.darken(run); });
  B.on('page-new', (run) => tools.dark(run, false));
  B.on('zoom', (id, step) => { const size = tools.zoom(step, id); if (size) B.emit('say', `Text size ${size}%`); });
  /** A film on the whole screen hides the bar, so it goes back into its page before the bar takes the keyboard. */
  const unhide = async () => { const W = B.window; const film = W.full; if (film) B.live.get(film)?.wc.executeJavaScript('document.exitFullscreen()').catch(() => {}); for (let i = 0; i < 40 && W.full; i++) await new Promise((r) => setTimeout(r, 25)); if (film && W.full === film) B.fullScreen(film, false); /* one that hangs doesn't answer */ await new Promise((r) => setTimeout(r, 25)); /* the bar knows it by then */ };
  B.on('key', async (k) => { if (k === 'esc' && flick.stop()) return; if (k === 'seek' || k === 'find') { if (B.window.full && k === 'find') await unhide(); /* search shows over it */ over.focus(); } send('key', k); });

  /* ---------- messages from web pages: every one is checked against the page it says it is from ---------- */
  const from = (e) => { const hit = [...B.live].find(([, r]) => r.wc === e.sender); return hit && e.senderFrame === e.sender.mainFrame ? { id: hit[0], run: hit[1] } : null; };
  const num = (v) => (Number.isFinite(v) ? v : 0);
  ipcMain.on('page:select', (e, d) => {
    const f = from(e);
    const o = f && placeOf(f.id);
    if (!o || B.windowOf(f.id).full || typeof d?.text !== 'string') return;
    const z = f.run.wc.getZoomFactor();
    send('select', { id: f.id, text: d.text.slice(0, 5000), x: o.x + num(d.x) * z, y: o.y + num(d.y) * z, w: num(d.w) * z, h: num(d.h) * z });
  });
  ipcMain.on('page:drag', (e, d) => { const f = from(e), url = isWeb(d?.url) ? String(d.url) : '', image = typeof d?.image === 'string' && /^(https?|data|blob):/.test(d.image) ? d.image : ''; if (f && (url || image)) send('link-drag', { url, name: String(d.name || '').slice(0, 60), image, id: f.id }); });
  ipcMain.on('page:drop', (e, taken) => { if (!from(e)) return; if (taken === 'lost') return send('link-off'); const c = screen.getCursorScreenPoint(), o = over.getBounds(); send('link-drop', c.x - o.x, c.y - o.y, !!taken); });
  /* a drawing on the page from a place that lets no script look at it: at night the page has to know whether it is black (src/preload/page.js). Only what is small, and without the person's cookies. */
  ipcMain.handle('page:picture', async (e, url) => {
    if (!from(e) || !isWeb(url)) return null;
    try { const r = await e.sender.session.fetch(url, { credentials: 'omit', cache: 'force-cache', signal: AbortSignal.timeout(8000) }), type = r.headers.get('content-type') || ''; if (!r.ok || !/^image\/[\w.+-]+/.test(type)) return null; const b = await within(r, 4e5); return !b ? null : `data:${type.split(';')[0]};base64,${b.toString('base64')}`; } catch { return null; }
  });
  ipcMain.on('page:dark', (e, is) => { const f = from(e); if (f) tools.dark(f.run, is === true); });
  ipcMain.on('page:scroll', (e, v) => { const f = from(e); if (f) { f.run.scroll = Math.max(0, Math.min(100, num(v))); send('scroll', f.id, f.run.scroll); } });
  ipcMain.on('page:icons', (e, list) => {
    const f = from(e);
    if (f && Array.isArray(list)) icons.fromPage(hostOf(e.sender.getURL()), list.slice(0, 20).filter((x) => typeof x?.href === 'string').map((x) => ({ href: x.href, size: num(x.size), touch: !!x.touch })), B.secret(f.id) ? hidden : undefined);
  });
  const phoned = (id) => { const p = B.find(id)?.p; return p?.phone ? { id, url: p.url, title: p.title, icon: p.icon } : undefined; };
  const flick = new Flick({
    tell: (what, more) => send('flick', what, more), menu: (id, d) => B.emit('menu', id, d),
    look: async (id, d) => {
      const at = placeOf(id), run = B.live.get(id);
      if (!at || B.windowOf(id).full) return null;
      B.focusPane(id);
      const z = run.wc.getZoomFactor(), o = over.getBounds(), here_ = d?.main ? { x: at.x + num(d.x) * z, y: at.y + num(d.y) * z } : { x: num(d?.sx) - o.x, y: num(d?.sy) - o.y }, link = isWeb(d?.url) ? String(d.url) : '';
      const near = typeof d?.image === 'string' && /^(https?|data|blob):/.test(d.image) ? d.image : '', image = link ? '' : near || (d?.main ? await notes.beneath(id, num(d.x) * z, num(d.y) * z) : '');
      return { id, ...here_, link, linkName: String(d?.name || '').slice(0, 60), image, covered: !!image && !near, phone: phoned(id), at: { x: Math.round(here_.x - at.x), y: Math.round(here_.y - at.y) } };
    },
  });
  ipcMain.on('page:flick', (e, what, more) => { const hit = [...B.live].find(([, r]) => r.wc === e.sender); if (hit) flick.hear(hit[0], what, more); });
  B.on('page-right', (id, down) => flick.press(id, down));
  B.on('page-gone', (id) => { if (flick.on?.id === id) flick.stop(); });
  B.on('menu', async (id, d) => {
    if (flick.takes(id, d) || !placeOf(id) || B.windowOf(id).full) return;
    B.focusPane(id);
    over.focus();
    const seen = d.mediaType === 'image' && d.hasImageContents ? d.srcURL : d.isEditable || d.selectionText.trim() ? '' : await notes.beneath(id, d.x, d.y), o = placeOf(id);
    if (!o) return;
    send('menu', {
      id, x: o.x + d.x, y: o.y + d.y, text: d.selectionText.trim().slice(0, 5000), link: isWeb(d.linkURL) ? d.linkURL : '', linkName: d.linkText.trim().slice(0, 60), image: seen, covered: !!seen && !d.hasImageContents,
      field: d.isEditable, can: d.editFlags, wrong: d.misspelledWord, fix: d.dictionarySuggestions.slice(0, 4), phone: phoned(id),
      at: { x: d.x, y: d.y }, guarded: shield.guards(B.find(id)?.p.url),
    });
  });

  /** Where typed words lead, and whether they are an address. */
  const leads = (text) => { const to = short(S.words, text, (t) => searchFor(S.engine, t)), at = !to && toAddress(text); return [to || at || searchFor(S.engine, text), !!at]; };
  const mine = (e) => [...B.windows.values()].find((W) => W.view && W.win && e.sender === W.win.webContents);
  ipcMain.on('shell:ratio', (e, v) => { const W = mine(e); if (W) { B.toFront(W.w); B.setRatio(num(v)); } });
  ipcMain.on('shell:retry', (e, id) => { if (mine(e)) { const p = B.find(id)?.p; B.live.get(id)?.go(p.url); } });
  ipcMain.on('shell:do', (e, what, id) => { // the buttons in the strip above the pages
    const W = mine(e);
    if (!W) return;
    if (what === 'small') return W.win.minimize();
    if (what === 'shut') return B.shut(W.w);
    B.toFront(W.w);
    if (what === 'swap') return B.swap();
    if (what === 'plus') { over.moveTop(); over.focus(); return send('plus'); }
    if (what === 'large') return W.toggleMax();
    if (!B.room().pages.some((p) => p.id === id)) return;
    if (what === 'show') return B.show(id);
    if (what === 'close') return B.close(id);
    if (!W.shown.includes(id)) return;
    if (what === 'edit') { B.focusPane(id); return W.name(id, readable(B.find(id).p.url)); }
    if (what === 'edited') { W.named(); return W.focusPage(); }
    if (what === 'back' || what === 'forward') { B.focusPane(id); B.history(what === 'back' ? -1 : 1, id); }
  });
  /* An address that was changed in the strip. The page itself goes there, and what is no address is looked up, as in the search. */
  ipcMain.on('shell:address', (e, id, text) => {
    const W = mine(e), at = W?.naming === id && B.find(id), t = String(text).trim();
    if (!at) return;
    W.named();
    const run = B.live.get(id);
    if (run && t && t !== at.p.url && t !== readable(at.p.url)) { const [url, typed] = leads(t); run.typed = typed; run.go(url); }
    W.focusPage();
  });
  B.on('strip-menu', (W, d) => { over.focus(); const o = inBar({ x: d.x, y: d.y }, W); send('menu', { strip: true, field: true, can: d.editFlags, fix: [], x: o.x, y: o.y }); });
  /* A page dragged out of window W. Let go on the strip of another window of the room it joins that one, anywhere else it gets a window of its own. */
  let spot = null, pull = null; // where that window goes; the drag: { W, id, t, at }
  const under = (W, c) => (W.over(c) ? undefined : [...B.windows.values()].find((V) => { if (V === W || !V.view || !V.visible) return false; const b = V.win.getContentBounds(); return c.x >= b.x && c.x < b.x + b.width && c.y > b.y - 10 && c.y < b.y + V.strip + 10; }));
  const here = () => { const c = screen.getCursorScreenPoint(); return `${c.x},${c.y}`; };
  const pulled = () => { pull = null; globalShortcut.unregister('Escape'); };
  const letGo = (W) => { if (W.win && !W.win.isDestroyed()) W.win.webContents.send('drop'); };
  /** Ends a drag that can't end by itself: the button may be let go while another window has the pointer, and nobody hears of it. */
  const endPull = () => { if (!pull) return; const { W, id } = pull; pulled(); letGo(W); send('tab', 'land', id, 0, 0); };
  B.on('window-blur', (W) => { if (pull) endPull(); else letGo(W); });
  /* The window that has the pointer hears every step of it. When it moves and nothing is heard, another one has it. */
  setInterval(() => {
    if (!pull) return;
    const { W, id, t, at } = pull;
    if (!W.visible || !B.pagesIn(B.room(), W.w).some((p) => p.id === id) || (Date.now() - t > 700 && here() !== at)) endPull();
  }, 100);
  /* The pages in the strip: a press there puts away what the bar has open, and the bar's window, which lies over everything,
     draws their previews and menu and carries one that is dragged out. */
  let holding = null; // a page whose icons or menu are on their way
  ipcMain.on('shell:tab', (e, what, id, x, y, more) => {
    const W = mine(e);
    if (!W) return;
    if (what === 'land') { if (pull?.id === id) { pulled(); send('tab', what, id, 0, 0); } return; }
    if (what === 'down') { holding = null; B.toFront(W.w); return send('page-down', !!more); }
    if (what !== 'leave' && what !== 'unhold' && !B.room().pages.some((p) => p.id === id)) return;
    if (what === 'sort') { B.sort(id, x); return W.focusPage(); } // the press took the keyboard to the strip
    if (what === 'menu') over.focus();
    const at_ = inBar({ x: num(x), y: num(y) }, W);
    if (what === 'hold' || what === 'menu') { // they show once it is known whether there is a film in it
      const mine_ = holding = { id };
      return B.film.of(id).then((is) => { if (holding !== mine_) return; holding = null; send('tab', what, id, at_.x, at_.y, is); });
    }
    if (what === 'pick' || what === 'unhold') { const early = holding; holding = null; if (early && what === 'pick') return B.show(id); if (what === 'pick') W.focusPage(); }
    if (!['lift', 'move', 'drop'].includes(what)) return send('tab', what, id, at_.x, at_.y, !!more);
    if (what === 'lift') { endPull(); pull = { W, id }; try { globalShortcut.register('Escape', endPull); } catch {} } // the keyboard may be anywhere
    if (pull?.id !== id) return;
    pull.t = Date.now(); pull.at = here();
    const o = over.getBounds(), c = { x: Math.round(o.x + at_.x), y: Math.round(o.y + at_.y) };
    spot = W.landing(c);
    if (what === 'drop') pulled();
    send('tab', what, id, at_.x, at_.y, { win: under(W, c)?.w, on: W.over(c) });
  });
  ipcMain.on('shell:focus', (e, id) => { if (mine(e)) B.focusPane(id); });

  /* ---------- what the bar can ask for ---------- */
  const page = () => B.page();
  const wc = (id) => B.live.get(id || page()?.id)?.wc;
  const toWindow = (id, x, y) => { const o = placeOf(id); return o && { x: x - o.x, y: y - o.y }; };
  let sought = null; // the page that is searched for a word
  const does = {
    ready: () => { if (anew.as) return { ...picture(), icons: B.icons.all(), as: anew.as }; for (const x of S.pins) if (!x.icon) icons.fromSite(x.url).catch(() => {}); setTimeout(() => icons.renew(), 5000).unref?.(); setTimeout(() => B.icons.move(), 20000).unref?.(); return { ...picture(), icons: B.icons.all(), welcome: moving.greet && !fromArgs(process.argv) && !process.argv.includes('--quiet') }; },
    introduce: () => onScreen,
    behind: (x, y, r) => behind.around(over.getBounds(), num(x), num(y), num(r)),
    sawLoaded: () => B.sawLoaded(),
    updateNow: async () => { if (!update.ready || (B.loads.size && !await sure('A download is still going. Updating stops it.', 'Update')) || (await B.naps.typed() && !await sure('What you typed in a page is not sent yet. Updating loses it.', 'Update'))) return false; update.install(true); return true; },
    icon: (key, png, tint, kind, px) => icons.done(key, String(png), String(tint), kind, num(px)),
    visit: (url, been) => B.visit(url, !!been),
    go: (text) => { const [url, typed] = leads(text); B.open(url, { typed }); },
    search: (text) => B.open(searchFor(S.engine, text)), // as it stands, also when it begins with a short word
    translate: (text) => { const [url, all] = translation(String(text), [...app.getPreferredSystemLanguages(), app.getLocaleCountryCode()]); B.open(url); return all; },
    quiet: (url) => B.open(url, { quiet: true }),
    phone: (id) => B.phones.take(id), phoneSite: (url) => { if (isWeb(url)) B.phones.site(url); }, alwaysPhone: (url, on) => B.alwaysPhone(String(url), !!on), phoneBack: (id) => B.phones.back(id), phoneReload: (id) => B.reload(false, id), barAt: (r) => { barR = r; barAt(); },
    show: (id) => B.show(id), close: (id) => B.close(id), closeOthers: (id) => B.closeOthers(id), apart: (id) => B.apart(id), copyPage: (id) => B.copy(id), mute: (id) => B.mute(id), film: (id) => B.film.turn(id), filmIn: (id) => B.film.of(id), pull: (id) => B.apart(id, spot), join: (id, w) => B.join(id, w), reopen: () => B.reopen(), put: (what, zone) => B.put(what, zone),
    /* the wheel on the circle */
    rise: (id) => B.rise(id), sink: () => B.sink(), inUse: () => (B.window.visible && inUse(B.window.win)) || (over.isFocused() && Math.abs(got - lost) < 400),
    swap: () => B.swap(),
    sweep: () => { const s = B.sweep(); if (s) closed(s); },
    alone: () => { const p = page(); if (p) B.put(p.id, 2); },
    back: () => B.history(-1), forward: () => B.history(1), reload: () => B.reload(), 'reload-hard': () => B.reload(true),
    enter: (id, focus) => B.enter(id, focus), makeRoom: (o) => B.makeRoom(o), editRoom: (id, o) => B.editRoom(id, o), deleteRoom: (id) => B.deleteRoom(id), emptyRoom: (id) => B.emptyRoom(id),
    keep: (where, x, i, from) => B.keep(where, x, i, from), drop: (where, url) => B.drop(where, url), takeOut: (where, url) => { const o = B.takeOut(where, url); if (o) toast(`Removed from ${o.name}`, ['Undo', o.undo]); },
    saveTyped: (where, name, text) => { const url = toAddress(text); if (!url) return false; B.keep(where, { url, name, typed: true }); return true; },
    set: (key, v) => {
      if (key === 'tools' && Array.isArray(v)) S.tools = v.filter((t) => typeof t === 'string').slice(0, 12);
      if (key === 'mode') S.mode = v === 'menu' ? 'menu' : 'rail';
      if (key === 'hinted') S.hinted = true;
      B.changed();
    },
    dock: (e, p, x, y) => { // x and y say which screen the bar was dropped on
      if (Number.isFinite(x)) { const o = over.getBounds(), d = screen.getDisplayNearestPoint({ x: Math.round(o.x + x), y: Math.round(o.y + y) }); if (d.id !== B.display().id) { S.dock.d = d.id; const a = d.workArea, nx = o.x + x - a.x, ny = o.y + y - a.y; [e, p] = edge(nx, ny, a.width, a.height); over.setBounds(room()); barAt(); } else S.dock.d = d.id; }
      if (['left', 'right', 'top', 'bottom'].includes(e)) S.dock = { ...S.dock, e, p: Math.max(0, Math.min(1, num(p))) };
      B.changed();
    },
    find: (text, next, back) => { const w = wc(); if (sought !== w) does.findStop(); if (!text || !w) return; sought = w; w.findInPage(String(text), { findNext: !next, forward: !back }); },
    findStop: () => { if (sought && !sought.isDestroyed()) { sought.stopFindInPage('clearSelection'); tools.hold(sought); } sought = null; }, // another page may be on screen by now
    zoom: (step) => tools.zoom(step), night: () => tools.night(!S.night), read: () => tools.read(),
    clip: (id, r) => { const o = toWindow(id, r.x, r.y); return o ? clips.take(id, { ...o, width: r.w, height: r.h }) : null; },
    clipPicture: async (src, id) => { const c = await clips.takePicture(src, id), o = c && placeOf(id || page()?.id); return c && { ...c, box: o && { x: o.x + c.box.x, y: o.y + c.box.y, w: c.box.width, h: c.box.height } }; },
    openClip: (id) => clips.visit(id, (p, y) => tools.scroll(p, y)), copyClip: (id) => clips.copy(id), dropClip: (id) => clips.drop(id), pullClip: (id) => clips.pull(id, over.webContents), clipStay: (hours) => clips.stay(hours),
    editClip: (id) => clips.edit(id), spotClip: (id, what, ...a) => clips.spot.ask(id, what, ...a), clipDone: async (id, marks, png, hidden, how) => { const c = await clips.done(id, marks, png, hidden, how === 'copy'); if (c && how === 'save') does.saveClip(id); return c; },
    saveClip: (id) => { let to; try { to = clips.save(id); } catch { return toast('That clip could not be saved. Is the folder for downloads still there?'); } toast(`${path.basename(to)} is in ${path.basename(path.dirname(to))}`, ['Show it', () => shell.showItemInFolder(to)]); },
    palette: () => tools.palette(), pick: (c) => tools.pick(c),
    near: async (id, x, y) => { const o = toWindow(id, x, y), n = o && await tools.near(id, o.x, o.y); return n && { ...n, x: n.x + x - o.x, y: n.y + y - o.y }; },
    thumb: async (id) => { const run = B.live.get(id); return run ? (B.onScreen(id) && !run.err ? run.snap() : B.peeks.see(id)) : B.naps.kept.get(id)?.thumb || ''; },
    copy: (text) => { if (!isPractice(text) && practice.on?.kind !== 'answers') clipboard.writeText(String(text)); },
    editStrip: (what) => { const W = B.window; if (!W.naming || !['cut', 'copy', 'paste', 'selectAll'].includes(what)) return; W.win.focus(); W.focusPage(); W.win.webContents[what](); }, // in the address at the top
    editHere: (what) => { if (['cut', 'copy', 'paste', 'selectAll'].includes(what)) over.webContents[what](); }, // in the bar's own boxes
    edit: (what, word, id) => { const w = wc(id); if (what === 'paste' && w) B.live.get(id || page().id).wrote = true; /* as good as typed */ if (id && B.phones.get(id)) { B.phones.get(id).win.focus(); B.phones.get(id).focusPage(); } else B.window.focusPage(); if (what === 'fix') w?.replaceMisspelling(String(word)); else if (['cut', 'copy', 'paste', 'selectAll'].includes(what)) w?.[what](); },
    picture: (what, src, at_, id) => { if (what === 'copy') wc(id)?.copyImageAt(Math.round(at_.x), Math.round(at_.y)); else if (/^(https?|data|blob):/.test(src)) { const w = wc(id); if (w) B.called.before(w, src).then(() => { if (!w.isDestroyed()) w.downloadURL(src); }); } },
    trust: () => { const p = page(); if (p) { shield.trust(p.url, B.secret(p.id)); B.reload(); } },
    print: () => wc()?.print({}, () => {}),
    full: () => { const w = B.window.win; if (B.window.full) return unhide(); if (w && B.window.visible) B.window.toggleAll(); },
    lookUp: (text) => ({ past: past.match(String(text)).map((x) => ({ ...x, icon: S.hosts[hostOf(x.url)] || '' })), address: toAddress(text), sites: suggest.quick(text), inside: folders.find(text), mine: things.find(text) }), rates: (now) => rates.get(!!now),
    suggest: (text) => suggest.ask(String(text).trim()), siteIcon: (host) => suggest.icon(String(host)),
    clipThumb: (id) => S.clips.find((c) => c.id === id)?.thumb,
    resting: (how) => anew.resting(how), drawn: () => anew.back(),
    answer: (id, i, values) => { const f = cards.get(id); cards.delete(id); f?.(i, values); },
    focusPage: () => { if (B.window.visible) { B.window.win.focus(); B.window.focusPage(); } },
    /* only when it came from a page: from another app, the page window would jump in front of it */
    giveBack: () => { if (Math.abs(got - lost) < 400) does.focusPage(); },
    focusBar: () => over.focus(),
    quit: async () => { if (!B.loads.size || await sure('A download is still going. Quitting stops it.', 'Quit')) app.quit(); },
  };
  ipcMain.handle('bar', async (e, name, args) => {
    if (e.sender !== over.webContents) throw new Error('Not allowed');
    if (Object.hasOwn(settings.does, name)) return settings.does[name](...args);
    if (Object.hasOwn(moving.does, name)) return moving.does[name](...args);
    if (Object.hasOwn(folders.does, name)) return folders.does[name](...args);
    if (Object.hasOwn(notes.does, name)) return notes.does[name](...args);
    if (Object.hasOwn(downDoes, name)) return downDoes[name](...args);
    if (Object.hasOwn(posts.does, name)) return posts.does[name](...args);
    if (Object.hasOwn(news.does, name)) return news.does[name](...args);
    if (Object.hasOwn(practice.does, name)) return practice.does[name](...args);
    if (!Object.hasOwn(does, name)) throw new Error('Not allowed');
    const out = await does[name](...args);
    return ['ready', 'saveTyped', 'clip', 'clipPicture', 'copyClip', 'pullClip', 'editClip', 'spotClip', 'clipDone', 'palette', 'near', 'thumb', 'lookUp', 'rates', 'suggest', 'siteIcon', 'clipThumb', 'read', 'zoom', 'updateNow', 'introduce', 'behind', 'film', 'inUse'].includes(name) ? out : undefined;
  });

  /* ---------- the icon near the clock, for when the bar is hard to find ---------- */
  const tray = new Tray(process.platform === 'win32' ? PICTURE : nativeImage.createFromPath(PICTURE).resize({ width: 32, height: 32, quality: 'best' }));
  const findBar = () => { S.dock.d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id; refit(); over.show(); over.moveTop(); over.focus(); send('here'); };
  /* The shortcut for search. It works in every app: the bar comes to the screen the person is on, and takes the keyboard. */
  let outside = false; // it was pressed in another app
  const search = () => {
    const away = !B.window.win?.isFocused();
    if (!over.isFocused()) {
      const { id } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
      outside = away;
      if (id !== S.dock.d && outside) { S.dock.d = id; refit(); }
      if (!over.isVisible()) over.show();
      over.moveTop(); over.focus();
    }
    send('search', outside);
  };
  over.on('blur', () => { outside = false; });
  /** Search was left without going anywhere: the keyboard goes back to where it was. */
  does.leave = () => {
    if (!outside) return does.focusPage();
    over.hide(); over.showInactive(); // Windows hands the keyboard to the app behind a window that goes
  };
  tray.setToolTip('Hummingbird Browser');
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Bring the bar here', click: findBar }, { type: 'separator' }, { label: 'Quit', click: () => does.quit() }]));
  tray.on('click', findBar);
  const settings = new Settings(B, { over, tools, tray, picture: PICTURE, update, suggest, icons, shield, search });
  settings.folders_ = folders;
  let seeking = false; // search is open
  /* The bar's process ended by itself: short of memory, a fault, or the Task Manager. A new one draws the bar, or it would be gone for
     good. What was open in it is lost, so nothing may go on waiting for that, and least of all may its window keep the pointer. */
  let died = 0;
  over.webContents.on('render-process-gone', () => {
    if (anew.as) return; // meant to; anew.js has it drawn again
    B.naps.desk = false;
    if (solid) { solid = B.naps.touched = false; over.setIgnoreMouseEvents(true); }
    does.seeking(false); endPull();
    for (const f of [...cards.values()]) f(-1);
    cards.clear();
    setTimeout(() => { if (!B.quitting && !over.isDestroyed() && over.webContents.isCrashed()) draw(); }, Date.now() - died < 10000 ? 5000 : 0); // not in a rush when it keeps happening
    died = Date.now();
  });
  does.seeking = (on) => { seeking = !!on; settings.lend(seeking && over.isFocused()); };
  over.on('focus', () => settings.lend(seeking)); over.on('blur', () => settings.lend(false));
  const moving = new MoveIn(B, { icons, settings, fresh });
  app.on('will-quit', () => globalShortcut.unregisterAll());

  const fromArgs = (argv) => argv.slice(1).find((a) => isWeb(a));
  app.on('second-instance', (e, argv) => { const url = fromArgs(argv); if (url) B.open(url); else findBar(); });
  if (fromArgs(process.argv)) over.webContents.once('did-finish-load', () => B.open(fromArgs(process.argv)));
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => { B.quitting = true; B.film.end(); settings.trim(); keepAll(); });
  const keepAll = () => { notes.flush(); store.flush(); pastStore.flush(); downStore.flush(); rates.store.flush(); }; // the notes first: browser.json says how their file stands
  if (process.platform === 'win32') over.on('session-end', keepAll); // Windows shuts down, and then nothing says that the browser quits

  if (!app.isPackaged) global.hummingbird = { B, over, tools, clips, notes, folders, does, settings, tray, shield, update, moving, news, posts, icons, behind, practice }; // for the tests
}

/** Runs in the bar's own page, which reads more kinds of pictures than the main process: the picture as a JPEG. */
async function redrawn(src) {
  const i = new Image();
  i.src = src;
  await i.decode();
  const W = i.naturalWidth || 800, H = i.naturalHeight || 600, k = Math.min(1, 1200 / W), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(W * k)), height: Math.max(1, Math.round(H * k)) }), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
  return { jpg: c.toDataURL('image/jpeg', 0.85), w: W, h: H };
}

/** The nearest edge to a point, and how far along it. */
function edge(x, y, w, h) {
  const [e] = [['left', x], ['right', w - x], ['top', y], ['bottom', h - y]].sort((a, b) => a[1] - b[1])[0];
  return [e, e === 'left' || e === 'right' ? y / h : x / w];
}
