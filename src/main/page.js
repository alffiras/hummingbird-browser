'use strict';
const path = require('path');
const { Menu, WebContentsView, app, dialog } = require('electron');
const { isWeb, hostOf } = require('./address');
const unread = require('./unread');
const { actionFor } = require('./keys');
const { goOn } = require('./naps');
const { shoot } = require('./shot');

const WORLD = 1207; // the browser's own questions run apart from the page's scripts
const SITE = 500, PHONE = 320; // no browser lets its window get narrower, so no site is made for less; and the narrowest phone

const FAILED = {
  '-105': "That address doesn't exist, or your connection can't find it. Check the spelling.",
  '-106': 'You look to be offline. Check your connection, then try again.',
  '-109': "The site can't be reached right now.",
  '-102': "The site refused to connect.",
  '-118': 'The site took too long to answer.',
  '-7': 'The site took too long to answer.',
  '-310': 'The site keeps sending the page in circles. Clearing it from another tab or signing in again may help.',
};

/* A small window that a page opens looks like any other. The words a page gives with it (`frame=0,alwaysOnTop=1`) reach the engine as if they were ours,
   and with those it could lay itself over the whole desktop, without a frame, and look like Windows asking for a password. Only its size and place are the page's. */
const PLAIN = {
  autoHideMenuBar: true, show: true, backgroundColor: '#ffffff', frame: true, titleBarStyle: 'default', titleBarOverlay: false, transparent: false, opacity: undefined, backgroundMaterial: undefined, alwaysOnTop: false, skipTaskbar: false, focusable: true, closable: true, movable: true, minimizable: true,
  maximizable: true, resizable: true, fullscreen: false, kiosk: false, simpleFullscreen: false, modal: false, hasShadow: true, roundedCorners: true, thickFrame: true, type: undefined, icon: undefined, title: 'Hummingbird Browser',
};

const webPreferences = (secret, behind) => ({ ...(secret && { partition: 'private' }), ...(behind !== undefined && { focusOnNavigation: false }), // the keyboard stays where it is: only the small windows a page opens, which say nothing about `behind`, take it as they load
  preload: path.join(__dirname, '../preload/page.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, nodeIntegrationInSubFrames: true /* the preloads also run in frames; Node itself stays off */, plugins: true, spellcheck: true, safeDialogs: true, safeDialogsMessage: 'No more messages from this page', disableHtmlFullscreenWindowResize: true });

/** Where a part `wide` pixels wide shows most of a page that is much wider: at its beginning, unless nearly all of it is elsewhere. On a very wide screen
    many sites stand in the middle with nothing beside them, and their preview was all but empty. */
function where(img, wide, right) {
  const { width: w } = img.getSize(), W = 128, s = img.resize({ width: W, quality: 'good' }), { height: H } = s.getSize(), px = s.toBitmap(), n = Math.min(W, Math.round(wide / w * W)), sum = [0];
  for (let x = 0; x < W; x++) {
    let v = 0;
    for (let y = 0; y < H; y++) for (const o of [x && 4, y && W * 4]) if (o) { const i = (y * W + x) * 4, d = Math.abs(px[i] - px[i - o]) + Math.abs(px[i + 1] - px[i + 1 - o]) + Math.abs(px[i + 2] - px[i + 2 - o]); if (d > 24) v += Math.min(d, 200); }
    sum.push(sum[x] + v);
  }
  const all = Array.from({ length: W - n + 1 }, (_, x) => sum[x + n] - sum[x]), most = Math.max(...all), first = right ? W - n : 0;
  if (all[first] >= most * 0.6) return right ? w - wide : 0;
  const good = all.flatMap((v, x) => (v >= most * 0.97 ? [x] : [])); // what it shows stands in the middle of it
  return Math.max(0, Math.min(w - wide, Math.round((good[0] + good.at(-1)) / 2 / W * w)));
}

/** The small picture of a page: its top left part (top right, where it is read from right to left) in the shape of a preview (16:11, 256 wide), drawn at twice that size so it is sharp.
    Shrinking the whole page instead left a very wide one too low to fill the preview, and it was blown up again. */
function small(img, right) {
  const { width: w, height: h } = img.getSize(), cut = { x: 0, y: 0, width: Math.min(w, Math.round(h * 16 / 11)), height: Math.min(h, Math.round(w * 11 / 16)) };
  cut.x = w > cut.width * 1.15 ? where(img, cut.width, right) : right ? w - cut.width : 0;
  return `data:image/jpeg;base64,${img.crop(cut).resize({ width: 512, height: 352, quality: 'best' }).toJPEG(88).toString('base64')}`;
}

/** Runs in the page: how wide it has to be to show all of itself, or 0 when it does already. */
const needs = () => {
  const e = document.scrollingElement, cut = (n) => n && /hidden|clip/.test(getComputedStyle(n).overflowX);
  return e && e.scrollWidth > e.clientWidth + 1 && !cut(document.documentElement) && !cut(document.body) ? e.scrollWidth : 0;
};

/** Gives page `p` a running view and returns the handle the browser keeps for it. */
function openView(B, p, { typed = false, behind = false, webContents } = {}) {
  const rest = !webContents && B.naps.take(p.id); // it was asleep
  const view = webContents ? new WebContentsView({ webContents }) : new WebContentsView({ webPreferences: { ...webPreferences(B.secret(p.id), behind), ...(rest && !rest.fresh && { autoplayPolicy: 'document-user-activation-required' }) } });
  const wc = view.webContents;
  const paper = () => { if (!wc.isDestroyed()) view.setBackgroundColor(B.S.night ? '#141414' : '#ffffff'); };
  if (rest?.tone) { view.setBackgroundColor(rest.tone); wc.once('dom-ready', paper); } else paper(); // no white flash as it wakes; then a page that names no colour stands on white again
  const run = { view, wc, at: rest ? p.url : '' /* where it has arrived */, loading: false, err: null, reading: false, scroll: 0, thumb: '', typed, input: 0, wrote: false /* something was typed here since it opened */, kids: 0, own: new Set() /* the small windows it opened */, seen: Date.now(), ...(rest && { rest, store: rest.store && { origin: rest.origin, data: rest.store }, tone: rest.tone, thumb: rest.thumb, scroll: rest.scroll }) };

  /* Sites are made for a browser's window, which is never narrower than 500 px. In the half of a window there can be less, and then
     the site's edge is cut off with no way to see it. So a page that needs more room than it has is shown smaller, whole. */
  wc.setZoomMode('isolated'); // its size is its own, not that of every page of the site
  run.text = B.zoomOf(p.url); run.wide = 0; run.tries = 0;
  const known = B.secret(p.id) || p.phone ? new Map() : B.needs, place = () => (wc.isDestroyed() ? '' : wc.getURL().split(/[?#]/)[0]);
  run.fits = () => { const k = run.wide / Math.max(p.phone ? PHONE : SITE, (known.get(place()) || 0) * run.text); return run.wide ? Math.max(0.5, Math.min(1, k)) : 1; };
  run.size = () => { const z = run.text * run.fits(); if (!wc.isDestroyed() && Math.abs(wc.getZoomFactor() - z) > 0.002) wc.setZoomFactor(z); };
  run.sized = (w) => { if (w === run.wide) return; run.wide = w; run.tries = 0; run.size(); run.measure(300); };
  run.measure = (ms) => {
    clearTimeout(run.measuring);
    if (run.wide && run.wide < 1100 && run.tries < 2) run.measuring = setTimeout(async () => { // two tries, as some pages grow with the room they get
      if (wc.isDestroyed() || run.err || !B.onScreen(p.id)) return;
      const need = await wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: `(${needs})()` }]).catch(() => 0), had = known.get(place()) || 0;
      if (wc.isDestroyed() || need <= had || need * run.text > run.wide * 2) return; // less than half its size would be too small to read
      run.tries++; if (known.size > 300) known.clear(); known.set(place(), need); run.size(); run.measure(300);
    }, ms);
  };

  /** The page failed, or is no longer failed when `err` is null: its message takes its place, or it takes that of its message, with the keyboard. */
  run.fail = (err) => { if (!err && !run.err) return; run.err = err; const W = B.windowOf(p.id); W.layout(); if (W.win?.isFocused() && W.view?.panes[W.view.focus] === p.id) W.focusPage(); };
  run.go = (url) => { if (wc.isDestroyed()) return; run.fail(null); wc.loadURL(url).catch(() => {}); };
  run.snap = async (still = () => true) => {
    try {
      const [img, right] = await Promise.all([shoot(wc), Promise.race([wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: "getComputedStyle(document.body || document.documentElement).direction === 'rtl'" }]).catch(() => false), new Promise((done) => setTimeout(done, 200, false))])]);
      if (!img.isEmpty() && still()) run.thumb = small(img, right);
    } catch {}
    return run.thumb;
  };

  /* Behind the page on screen it is silent, and src/preload/veil.js holds back whatever wants to play, until it is opened. */
  run.fresh = behind && (!rest || rest.fresh); // never opened yet, also if it falls asleep first: then it may play once it is
  run.opened = () => {};
  run.hush = () => { if (!wc.isDestroyed()) wc.setAudioMuted(!!p.mute || !!run.held); }; // also while the person has it muted
  if (behind) {
    run.held = new Promise((done) => { run.opened = () => { run.opened = () => {}; run.held = null; run.fresh = false; run.hush(); done(); }; });
  }
  run.hush();

  const secret = B.secret(p.id), hosts = secret ? {} : B.S.hosts;

  guard(B, wc, run, secret);

  /* A number of unread things in front of the name is left out, unless the page itself says that it belongs to the name. Its heading can come after the name, so it is asked twice. */
  let said = '', asked = '', titled = '';
  const called = (title) => {
    const put = (name) => { const late = titled === p.url ? 30000 : undefined; /* a clock or a song in the title would have everything written to the disk each second */ titled = p.url; p.title = name.slice(0, 200); if (!secret) B.past.name(p.url, p.title, late); B.windowOf(p.id).paint(); B.changed(late); }, short = unread.bare(title), { url } = p, one = `${url} ${title}`;
    if (asked === one) return; // a name that blinks
    said = title; asked = '';
    if (short === title || unread.inAddress(title, url)) return put(title);
    if (p.title !== title.slice(0, 200)) put(short);
    asked = one;
    const ask = async (last) => {
      const yes = asked === one && !wc.isDestroyed() && await wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: unread.asks(title) }]).catch(() => false);
      if (asked === one && !wc.isDestroyed() && (yes || last) && p.title !== (yes ? title : short).slice(0, 200)) put(yes ? title : short);
    };
    ask(); setTimeout(ask, 1500, true);
  };
  wc.on('page-title-updated', (e, title) => { run.titled = true; called(title); });
  wc.on('did-start-loading', () => { run.loading = true; B.windowOf(p.id).paint(); B.changed(); });
  /* A site in trouble may answer with a number and an empty page. */
  const bare = async () => {
    const { code } = run, url = wc.getURL();
    if (!(code >= 400) || run.err || !(await wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: "/^text\\/(html|plain)$/.test(document.contentType) && !document.title && !document.scripts.length && !document.body?.textContent.trim() && !document.body?.querySelector(':not(pre)')" }]).catch(() => false))) return;
    if (wc.isDestroyed() || run.err || run.loading || wc.getURL() !== url) return;
    run.fail({ title: "This page didn't open", text: code === 404 || code === 410 ? `${hostOf(url)} has no such page. Check the address.` : code < 500 ? `${hostOf(url)} refused to show it.` : `${hostOf(url)} has a problem of its own. Try again in a while.`, code: `HTTP ${code}` });
    B.changed();
  };
  wc.on('did-stop-loading', () => { run.loading = false; bare(); run.store = null; run.measure(300); if (B.naps.stale) B.naps.gone(); B.windowOf(p.id).paint(); B.windowOf(p.id).look(p.id); B.peeks.want(p.id); B.changed(); });
  /* A page without a title is never announced, and would keep the name of the one before it. A file is called by its own name. */
  const named = async () => {
    const url = wc.getURL(), title = await wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: 'document.title' }]).catch(() => null);
    if (title === null || run.titled || wc.isDestroyed() || run.err || !isWeb(url) || wc.getURL() !== url) return;
    const u = new URL(url); let file = u.pathname.split('/').pop(); try { file = decodeURIComponent(file); } catch {}
    const name = title || (/\.\w{2,5}$/.test(file) ? file : '');
    if (p.title !== name) called(name);
  };
  wc.on('dom-ready', () => { if (run.since) { run.took = (Date.now() - run.since) / 1000; run.since = 0; } named(); setTimeout(() => B.windowOf(p.id).look(p.id), 250); run.drawn = false; B.peeks.want(p.id); });
  wc.on('audio-state-changed', (e) => { run.sound = e.audible; B.windowOf(p.id).paint(); B.changed(); });
  wc.on('did-start-navigation', (e) => { if (e.isMainFrame && !e.isSameDocument) { run.since = Date.now(); run.fail(null); run.reading = false; run.scroll = 0; B.emit('page-left', p.id); } });
  let place_ = -1, renamed = ''; // where in its history the page is, and the address it last gave itself there
  const arrived = (url) => {
    if (!isWeb(url)) return;
    const was = p.url;
    if (hostOf(url) !== hostOf(p.url)) p.icon = hosts[hostOf(url)] || '';
    p.url = url;
    const h = wc.navigationHistory;
    const all = h.getAllEntries().filter((x) => isWeb(x.url)).map((x) => ({ url: x.url, title: x.title }));
    const from = Math.max(0, h.getActiveIndex() - 15);
    p.trail = { index: h.getActiveIndex() - from, entries: all.slice(from, from + 20) };
    if (p.trail.index >= p.trail.entries.length) p.trail.index = p.trail.entries.length - 1;
    const same = h.getActiveIndex() === place_ && all[place_ - 1]?.url !== was; // it changed its address where it stands, as a map does with every step
    place_ = h.getActiveIndex();
    if (!secret && !run.rest) B.past.visit(url, wc.getTitle() === said ? p.title : unread.bare(wc.getTitle()), same && renamed === was ? was : '');
    renamed = same ? url : '';
    B.windowOf(p.id).paint();
    B.changed();
  };
  wc.on('did-navigate', (e, url, code) => { B.emit('page-new', run); run.code = code; run.at = url; run.titled = false; const same = hostOf(url) === hostOf(p.url); arrived(url); if (run.rest) { const { video, url: was, anew } = run.rest; if (video && (was === url || p.phone || anew)) wc.once('dom-ready', () => wc.executeJavaScript(`(${goOn})(${video.t}, ${video.d})`).catch(() => {})); run.rest = null; if (anew) setImmediate(() => { if (!wc.isDestroyed()) wc.reloadIgnoringCache(); }); /* what is kept of it is its phone version */ } run.typed = run.wrote = false; if (!secret || !same) run.text = B.zoomOf(url); /* in the private room only the page itself knows the size chosen for its site */ run.tries = 0; run.size(); run.measure(600); B.emit('page-arrived', p.id); });
  wc.on('did-navigate-in-page', (e, url, main) => { if (main) { arrived(url); B.emit('page-moved', p.id); run.tries = 0; run.size(); run.measure(600); } });
  wc.on('did-fail-load', (e, code, text, url, main) => {
    if (!main || code === -3) return; // -3: the load was replaced by another one
    // An address typed without "https" may belong to an old site that only speaks http, as other browsers assume.
    if (run.typed && url.startsWith('https:') && [-100, -101, -102, -107, -109, -118].includes(code)) { run.typed = false; run.go(url.replace(/^https/, 'http')); return; }
    const plain = isWeb(url) && [-100, -101, -102, -107, -109, -113, -118, -200, -201, -202].includes(code) && B.shield.links.fallBack(url);
    if (plain) return run.go(plain);
    if (isWeb(url)) { if (hostOf(url) !== hostOf(p.url)) p.icon = hosts[hostOf(url)] || ''; if (url !== p.url) p.title = ''; p.url = url; } // not the name of the page before it
    const cert = code <= -200 && code > -300;
    run.fail({ title: cert ? 'This connection is not private' : "This page didn't open", text: cert ? `${hostOf(url)} can't prove it is the real site, so the page was not opened. Check that your PC's clock is right, or tell the site's owner.` : FAILED[code] || 'Something went wrong while opening it.', code: text });
    B.changed();
  });
  wc.on('render-process-gone', (e, d) => { if (d.reason === 'clean-exit') return; B.fullScreen(p.id, false); run.fail({ title: 'This page stopped working', text: 'Try again to open it fresh.', code: d.reason }); B.changed(); });
  /* Whether it still hears. The engine tells after 15 s, but says nothing where the bar's window covers the page, so each press also asks for a
     sign of life. A press while the one before has been waiting for 5 s means that the page hangs. While its own question is open (alert, print)
     it is silent as well, but can't be pressed. */
  let since = 0;
  const alive = () => { since = 0; B.emit('unstuck', run); };
  run.heard = () => {
    if (since) { if (Date.now() - since > 5000) B.emit('stuck', run); return; }
    const mine = since = Date.now(), over = () => { if (since === mine) alive(); };
    wc.mainFrame.executeJavaScript('0').then(over, over);
  };
  wc.on('did-navigate', alive);
  wc.on('unresponsive', () => B.emit('stuck', run));
  wc.on('responsive', alive);
  wc.once('close', () => { if (!run.napping) B.close(p.id); }); // it closed itself, as pages do after a sign-in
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
    if (p.phone && B.phones.key(p.id, act)) return e.preventDefault();
    if (act === 'esc') { if (wc.isLoadingMainFrame()) wc.stop(); } else if (act !== 'up') e.preventDefault();
    B.emit('key', act);
  });
  wc.on('will-prevent-unload', (e) => {
    if (run.napping) return run.stay();
    if (leaves(B.windowOf(p.id).win, p.url)) e.preventDefault(); // only when it is loaded again or goes to another page: closing never asks
  });

  B.emit('opened', run);
  if (p.phone) { // it begins anew: from its history or from what is kept, the site would come as it was on the computer
    run.start = p.url; B.phones.dress(run);
    wc.loadURL(p.url, { extraHeaders: 'pragma: no-cache\ncache-control: no-cache\n' }).catch(() => {});
  } else if (!webContents) {
    if (rest?.entries?.length) wc.navigationHistory.restore({ index: rest.index, entries: rest.entries }).catch(() => run.go(p.url));
    else if (p.trail?.entries?.length > 1) wc.navigationHistory.restore(p.trail).catch(() => {});
    else run.go(p.url);
  }
  return run;
}

/** Rules for anything that shows a website: where it may go, and what may open from it. */
function guard(B, wc, run = { input: 0, kids: 0, own: new Set() }, secret = false) {
  const heard = (key) => { B.naps.stir(); run.input = Date.now(); if (key) run.wrote = true; run.heard?.(); };
  wc.on('input-event', (e, i) => { if (!/^mouse(Move|Enter|Leave)$/.test(i.type)) B.naps.stir(); if (/^(mouseDown|keyDown|rawKeyDown|touchStart|gestureTap)$/.test(i.type)) heard(/key/i.test(i.type)); });
  /* That one hears nothing of a frame from another site, such as Google's sign-in button. These two hear every press. */
  wc.on('before-mouse-event', (e, i) => { if (i.button === 'right' && /^mouse(Down|Up)$/.test(i.type)) B.emit('page-right', idOf(B, wc), i.type === 'mouseDown'); if (i.type === 'mouseDown') { heard(); B.windowOf(idOf(B, wc))?.named(); B.emit('page-down', i.button === 'right'); } });
  wc.on('before-input-event', (e, i) => { if (i.type === 'keyDown') heard(true); });
  wc.on('will-frame-navigate', (e) => { if (e.isMainFrame && /^(file|data|chrome|devtools|view-source):/.test(e.url)) e.preventDefault(); });
  wc.setWindowOpenHandler(({ url, disposition, features }) => {
    const small = B.film.opens(wc, url, webPreferences(secret)); // asked for by the browser itself
    if (small) return small;
    const apart = disposition === 'new-window' && !features; // a link clicked with Shift: a window like any other, not a small one without a strip
    if (url && url !== 'about:blank' && !isWeb(url) && !url.startsWith('blob:')) { if (Date.now() - run.input < 5000) B.emit('outside', wc, url); return { action: 'deny' }; } // a mail address, a phone number
    if (Date.now() - run.input > 5000 || run.input === run.used) { B.emit('say', `Blocked a pop-up from ${hostOf(wc.getURL())}`); return { action: 'deny' }; }
    run.used = run.input; // one click or key opens one page, or a single click could fill the screen
    // Sign-in and payment pop-ups ask for their own small window, and need to talk to the page that opened them.
    if (disposition === 'new-window' && !apart) return { action: 'allow', overrideBrowserWindowOptions: { ...PLAIN, webPreferences: webPreferences(secret) } };
    return {
      action: 'allow', outlivesOpener: true /* or closing this page, or its falling asleep, would end every page opened from it */, overrideBrowserWindowOptions: { webPreferences: webPreferences(secret, disposition === 'background-tab') },
      createWindow: (options) => {
        const from = B.find(idOf(B, wc)), phone = from?.p.phone, room = phone ? B.phones.roomFor(from.p) : from?.r, away = !!room && room !== B.room(); // from a phone it opens as a page like any other
        const p = B.add(isWeb(url) ? url : 'about:blank', room, from && !phone && { w: from.p.w, by: from.p.id }); // in the window it was opened from
        const r = openView(B, p, { webContents: options.webContents, behind: disposition === 'background-tab' || away });
        B.live.set(p.id, r);
        if (away) { B.arrange(room, p.id); r.view.setBounds({ x: 0, y: 0, width: 1200, height: 800 }); B.changed(); B.emit('say', `Opened in ${room.name}`); } else if (disposition === 'background-tab') { r.view.setBounds({ x: 0, y: 0, width: 1200, height: 800 }); B.changed(); B.emit('say', 'Opened in a new page'); } else if (apart && from) B.apart(p.id); else B.show(p.id);
        if (r.wc.opener) { run.kids++; r.wc.once('destroyed', () => run.kids--); }
        return r.wc;
      },
    };
  });
  wc.on('did-create-window', (win) => {
    win.setMenu(null);
    const phone = B.phones.get(idOf(B, wc));
    if (phone) win.setParentWindow(phone.win); // or it would open behind the phone, which lies over everything
    guard(B, win.webContents, { input: 0, kids: 0, own: run.own }, secret); // what it opens in turn belongs to the same page
    run.own.add(win); win.once('closed', () => run.own.delete(win));
    const name = () => win.setTitle(`${hostOf(win.webContents.getURL()) || hostOf(wc.isDestroyed() ? '' : wc.getURL()) || 'New page'} - ${win.webContents.getTitle()}`); // an empty one that a page writes in belongs to that page
    win.on('page-title-updated', (e) => { e.preventDefault(); name(); });
    win.webContents.on('did-navigate', name);
    /* It has no bar and no strip, so the usual keys and the right-click menu of a field are its own. */
    const { webContents: w } = win, h = w.navigationHistory;
    const can = { close: () => win.close(), reload: () => w.reload(), 'reload-hard': () => w.reloadIgnoringCache(), back: () => h.canGoBack() && h.goBack(), forward: () => h.canGoForward() && h.goForward(), print: () => w.print({}, () => {}) };
    w.on('before-input-event', (e, i) => { const act = actionFor(i, B.S.keys); if (Object.hasOwn(can, act)) { e.preventDefault(); can[act](); } });
    let shut = false; // closing it never asks, as with every page
    win.on('close', () => { shut = true; });
    w.on('will-prevent-unload', (e) => { const u = w.getURL(); if (shut || leaves(win, isWeb(u) || wc.isDestroyed() ? u : wc.getURL())) e.preventDefault(); });
    w.on('context-menu', (e, d) => {
      if (!d.isEditable && !d.selectionText.trim()) return;
      const rows = d.isEditable ? [['cut', 'Cut', d.editFlags.canCut], ['copy', 'Copy', d.editFlags.canCopy], ['paste', 'Paste', d.editFlags.canPaste], ['selectAll', 'Select all', true]] : [['copy', 'Copy', true]];
      Menu.buildFromTemplate(rows.map(([what, label, enabled]) => ({ label, enabled, click: () => w[what]() }))).popup({ window: win });
    });
    win.webContents.on('did-fail-load', (e, code, text, url, main) => { if (main && code !== -3) win.setTitle(`${hostOf(url)} - ${code <= -200 && code > -300 ? "can't prove it is the real site" : "didn't open"}`); });
  });
}

/** Asks whether to leave a page that says it holds something unsaved. */
const leaves = (win, url) => dialog.showMessageBoxSync(win, { type: 'question', message: `Leave ${hostOf(url)}?`, detail: 'Changes you made there may not be saved.', buttons: ['Leave', 'Stay'], defaultId: 1, cancelId: 1, noLink: true }) === 0;

const idOf = (B, wc) => [...B.live].find(([, r]) => r.wc === wc)?.[0];

module.exports = { openView, idOf, small };
