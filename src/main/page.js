'use strict';
const path = require('path');
const { WebContentsView, app, dialog } = require('electron');
const { isWeb, hostOf } = require('./address');
const { actionFor } = require('./keys');
const { goOn } = require('./naps');

const FAILED = {
  '-105': "That address doesn't exist, or your connection can't find it. Check the spelling.",
  '-106': 'You look to be offline. Check your connection, then try again.',
  '-109': "The site can't be reached right now.",
  '-102': "The site refused to connect.",
  '-118': 'The site took too long to answer.',
  '-7': 'The site took too long to answer.',
  '-310': 'The site keeps sending the page in circles. Clearing it from another tab or signing in again may help.',
};

const webPreferences = (secret, behind) => ({ ...(secret && { partition: 'private' }), ...(behind && { focusOnNavigation: false }), // the keyboard stays with the page on screen
  preload: path.join(__dirname, '../preload/page.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, nodeIntegrationInSubFrames: true /* the preloads also run in frames; Node itself stays off */, plugins: true, spellcheck: true, disableHtmlFullscreenWindowResize: true });

/** The small picture of a page: its top left part in the shape of a preview (16:11, 256 wide), drawn at twice that size so it is sharp.
    Shrinking the whole page instead left a very wide one too low to fill the preview, and it was blown up again. */
function small(img) {
  const { width: w, height: h } = img.getSize(), cut = { x: 0, y: 0, width: Math.min(w, Math.round(h * 16 / 11)), height: Math.min(h, Math.round(w * 11 / 16)) };
  return `data:image/jpeg;base64,${img.crop(cut).resize({ width: 512, height: 352, quality: 'best' }).toJPEG(88).toString('base64')}`;
}

/** Gives page `p` a running view and returns the handle the browser keeps for it. */
function openView(B, p, { typed = false, behind = false, webContents } = {}) {
  const rest = !webContents && B.naps.take(p.id); // it was asleep
  const view = webContents ? new WebContentsView({ webContents }) : new WebContentsView({ webPreferences: { ...webPreferences(B.secret(p.id), behind), ...(rest && !rest.fresh && { autoplayPolicy: 'document-user-activation-required' }) } });
  const wc = view.webContents;
  view.setBackgroundColor(rest?.tone || (B.S.night ? '#141414' : '#ffffff'));
  const run = { view, wc, loading: false, err: null, reading: false, scroll: 0, thumb: '', typed, input: 0, wrote: false /* something was typed here since it opened */, kids: 0, own: new Set() /* the small windows it opened */, seen: Date.now(), ...(rest && { rest, store: rest.store && { origin: rest.origin, data: rest.store }, tone: rest.tone, thumb: rest.thumb, scroll: rest.scroll }) };

  run.go = (url) => { if (wc.isDestroyed()) return; run.err = null; wc.loadURL(url).catch(() => {}); };
  run.snap = async (still = () => true) => {
    try {
      const img = await wc.capturePage();
      if (!img.isEmpty() && still()) run.thumb = small(img);
    } catch {}
    return run.thumb;
  };

  /* Behind the page on screen it is silent, and src/preload/veil.js holds back whatever wants to play, until it is opened. */
  run.fresh = behind && (!rest || rest.fresh); // never opened yet, also if it falls asleep first: then it may play once it is
  run.opened = () => {};
  if (behind) {
    wc.setAudioMuted(true);
    run.held = new Promise((done) => { run.opened = () => { run.opened = () => {}; run.held = null; run.fresh = false; if (!wc.isDestroyed()) wc.setAudioMuted(false); done(); }; });
  }

  const secret = B.secret(p.id), hosts = secret ? {} : B.S.hosts;

  guard(B, wc, run, secret);

  wc.on('page-title-updated', (e, title) => { p.title = title.slice(0, 200); if (!secret) B.past.name(p.url, p.title); B.windowOf(p.id).paint(); B.changed(); });
  wc.on('did-start-loading', () => { run.loading = true; B.windowOf(p.id).paint(); B.changed(); });
  wc.on('did-stop-loading', () => { run.loading = false; run.store = null; if (B.naps.stale) B.naps.gone(); B.windowOf(p.id).paint(); B.windowOf(p.id).look(p.id); B.peeks.want(p.id); B.changed(); });
  wc.on('dom-ready', () => { setTimeout(() => B.windowOf(p.id).look(p.id), 250); run.drawn = false; B.peeks.want(p.id); });
  wc.on('audio-state-changed', (e) => { run.sound = e.audible; B.windowOf(p.id).paint(); B.changed(); });
  wc.on('did-start-navigation', (e) => { if (e.isMainFrame && !e.isSameDocument) { if (run.err) { run.err = null; B.windowOf(p.id).layout(); } run.reading = false; run.scroll = 0; B.emit('page-left', p.id); } });
  const arrived = (url) => {
    if (!isWeb(url)) return;
    if (hostOf(url) !== hostOf(p.url)) p.icon = hosts[hostOf(url)] || '';
    p.url = url;
    const h = wc.navigationHistory;
    const all = h.getAllEntries().filter((x) => isWeb(x.url)).map((x) => ({ url: x.url, title: x.title }));
    const from = Math.max(0, h.getActiveIndex() - 15);
    p.trail = { index: h.getActiveIndex() - from, entries: all.slice(from, from + 20) };
    if (p.trail.index >= p.trail.entries.length) p.trail.index = p.trail.entries.length - 1;
    if (!secret && !run.rest) B.past.visit(url, wc.getTitle());
    B.windowOf(p.id).paint();
    B.changed();
  };
  wc.on('did-navigate', (e, url) => { arrived(url); if (run.rest) { const { video, url: was } = run.rest; if (video && was === url) wc.once('dom-ready', () => wc.executeJavaScript(`(${goOn})(${video.t}, ${video.d})`).catch(() => {})); run.rest = null; } run.typed = run.wrote = false; wc.setZoomFactor(B.zoomOf(url)); B.emit('page-arrived', p.id); });
  wc.on('did-navigate-in-page', (e, url, main) => { if (main) arrived(url); });
  wc.on('did-fail-load', (e, code, text, url, main) => {
    if (!main || code === -3) return; // -3: the load was replaced by another one
    // An address typed without "https" may belong to an old site that only speaks http, as other browsers assume.
    if (run.typed && url.startsWith('https:') && [-100, -101, -102, -107, -109, -118].includes(code)) { run.typed = false; run.go(url.replace(/^https/, 'http')); return; }
    const plain = isWeb(url) && [-100, -101, -102, -107, -109, -113, -118, -200, -201, -202].includes(code) && B.shield.links.fallBack(url);
    if (plain) return run.go(plain);
    if (isWeb(url)) p.url = url;
    const cert = code <= -200 && code > -300;
    run.err = { title: cert ? 'This connection is not private' : "This page didn't open", text: cert ? `${hostOf(url)} can't prove it is the real site, so the page was not opened. Check that your PC's clock is right, or tell the site's owner.` : FAILED[code] || 'Something went wrong while opening it.', code: text };
    B.windowOf(p.id).layout();
    B.changed();
  });
  wc.on('render-process-gone', (e, d) => { if (d.reason === 'clean-exit') return; run.err = { title: 'This page stopped working', text: 'Try again to open it fresh.', code: d.reason }; B.windowOf(p.id).layout(); B.changed(); });
  wc.on('focus', () => { if (B.peeks.run === run) B.peeks.where.focusPage(); else B.focusPane(p.id); });
  wc.on('found-in-page', (e, r) => { if (r.finalUpdate) B.emit('found', { n: r.matches, i: r.activeMatchOrdinal }); });
  wc.on('enter-html-full-screen', () => B.fullScreen(p.id, true));
  wc.on('leave-html-full-screen', () => B.fullScreen(p.id, false));
  wc.on('context-menu', (e, d) => B.emit('menu', p.id, d));
  wc.on('page-favicon-updated', (e, urls) => B.emit('icons', p.id, urls));
  wc.on('zoom-changed', (e, way) => B.emit('zoom', p.id, way === 'in' ? 0.1 : -0.1)); // Ctrl and the wheel, unless the page has its own use for it, as maps do
  wc.on('before-input-event', (e, i) => {
    const act = actionFor(i, B.S.keys);
    if (!act) return;
    if (act !== 'esc' && act !== 'settle') e.preventDefault();
    B.emit('key', act);
  });
  wc.on('will-prevent-unload', (e) => {
    if (run.napping) return run.stay();
    const stay = dialog.showMessageBoxSync(B.windowOf(p.id).win, { type: 'question', message: `Leave ${hostOf(p.url)}?`, detail: 'Changes you made there may not be saved.', buttons: ['Leave', 'Stay'], defaultId: 1, cancelId: 1, noLink: true });
    if (stay === 0) e.preventDefault();
  });

  B.emit('opened', run);
  if (!webContents) {
    if (rest?.entries?.length) wc.navigationHistory.restore({ index: rest.index, entries: rest.entries }).catch(() => run.go(p.url));
    else if (p.trail?.entries?.length > 1) wc.navigationHistory.restore(p.trail).catch(() => {});
    else run.go(p.url);
  }
  return run;
}

/** Rules for anything that shows a website: where it may go, and what may open from it. */
function guard(B, wc, run = { input: 0, kids: 0, own: new Set() }, secret = false) {
  wc.on('input-event', (e, i) => { if (/^(mouseDown|keyDown|rawKeyDown|touchStart|gestureTap)$/.test(i.type)) { run.input = Date.now(); if (/key/i.test(i.type)) run.wrote = true; if (i.type === 'mouseDown') B.emit('page-down', i.button === 'right'); } });
  wc.on('will-frame-navigate', (e) => { if (e.isMainFrame && /^(file|data|chrome|devtools|view-source):/.test(e.url)) e.preventDefault(); });
  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (url && url !== 'about:blank' && !isWeb(url) && !url.startsWith('blob:')) return { action: 'deny' };
    if (Date.now() - run.input > 5000) { B.emit('say', `Blocked a pop-up from ${hostOf(wc.getURL())}`); return { action: 'deny' }; }
    // Sign-in and payment pop-ups ask for their own small window, and need to talk to the page that opened them.
    if (disposition === 'new-window') return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, show: true, backgroundColor: '#ffffff', webPreferences: webPreferences(secret) } };
    return {
      action: 'allow', overrideBrowserWindowOptions: { webPreferences: webPreferences(secret, disposition === 'background-tab') },
      createWindow: (options) => {
        const from = B.find(idOf(B, wc)), p = B.add(isWeb(url) ? url : 'about:blank', from?.r, from && { w: from.p.w }); // in the window it was opened from
        const r = openView(B, p, { webContents: options.webContents, behind: disposition === 'background-tab' });
        B.live.set(p.id, r);
        if (disposition === 'background-tab') { r.view.setBounds({ x: 0, y: 0, width: 1200, height: 800 }); B.changed(); B.emit('say', 'Opened in a new page'); } else B.show(p.id);
        r.wc.once('close', () => { if (!r.napping) B.close(p.id); });
        if (r.wc.opener) { run.kids++; r.wc.once('destroyed', () => run.kids--); }
        return r.wc;
      },
    };
  });
  wc.on('did-create-window', (win) => {
    win.setMenu(null);
    guard(B, win.webContents, { input: 0, kids: 0, own: run.own }, secret); // what it opens in turn belongs to the same page
    run.own.add(win); win.once('closed', () => run.own.delete(win));
    const name = () => win.setTitle(`${hostOf(win.webContents.getURL())} - ${win.webContents.getTitle()}`);
    win.on('page-title-updated', (e) => { e.preventDefault(); name(); });
    win.webContents.on('did-navigate', name);
  });
}

const idOf = (B, wc) => [...B.live].find(([, r]) => r.wc === wc)?.[0];

module.exports = { openView, idOf };
