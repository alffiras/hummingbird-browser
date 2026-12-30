'use strict';
const fs = require('fs');
const path = require('path');
const { app, ipcMain, shell, desktopCapturer, session, webContents } = require('electron');
const { hostOf, isWeb } = require('./address');
const { idOf } = require('./page');
const { glancing } = require('./glance');
const { ending } = require('./called');

const WANTS = {
  camera: 'use your camera', microphone: 'use your microphone', both: 'use your camera and microphone', geolocation: 'know where you are',
  notifications: 'show you notifications', 'clipboard-read': 'read what you last copied', midi: 'use your MIDI devices', screen: 'see your whole screen',
};
const FINE = new Set(['fullscreen', 'pointerLock', 'clipboard-sanitized-write', 'storage-access', 'top-level-storage-access', 'speaker-selection']);
const NEVER = /^(file|javascript|data|vbscript|shell|res|mk|hcp|afp|disks?|nntp|view-source|about|chrome|chrome-extension|devtools|filesystem|search|search-ms|ms-msdt|ms-help|ms-officecmd|ie\.http|vnd\.ms\.radio)$/i; // a page has no business with these parts of Windows; Chrome refuses most of them too

/** What sites may do, and where their downloads go. `ask` shows a card and resolves to true or false. */
function setRules(B, { ask, toast, bar, ses = session.defaultSession, secret = false }) {
  const allowed = secret ? {} : B.S.allowed; // what the private room was allowed goes with it
  if (secret) B.hush = allowed;
  const originOf = (u) => { try { return new URL(u).origin; } catch { return ''; } };
  const known = (origin, want) => allowed[`${origin} ${want}`];

  const open = new Map(); // what is being asked right now; a page that asks it again waits for the same answer
  function permit(wc, origin, want, ...more) {
    const before = known(origin, want), k = `${wc?.id} ${origin} ${want}`;
    if (before !== undefined) return before;
    if (!open.has(k)) open.set(k, put(wc, origin, want, ...more).finally(() => open.delete(k)));
    return open.get(k);
  }
  async function put(wc, origin, want, text, remember = true) {
    const { yes, dismissed } = await ask(`${hostOf(origin)} wants to ${text}`, ['Allow', 'Block'], wc);
    if (remember && !dismissed) { allowed[`${origin} ${want}`] = yes; B.save(); }
    return yes;
  }

  /** Whether an address that belongs to an app on the PC, such as mailto:, may be opened. */
  async function outside(wc, origin, url) {
    const app_ = String(url || '').split(':')[0];
    if (!/^[a-z][\w+.-]*$/i.test(app_) || NEVER.test(app_)) return false;
    return permit(wc, origin, `open ${app_}`, `open an app on your PC (${app_})`);
  }
  B.on('outside', async (wc, url) => { if (wc.session === ses && await outside(wc, originOf(wc.getURL()), url)) shell.openExternal(url).catch(() => {}); }); // such a link that asks for a page of its own

  ses.setPermissionRequestHandler(async (wc, kind, done, d) => {
    if (glancing.has(wc)) return done(false);
    if (kind === 'local-fonts') return done(wc === bar); // the bar asks which fonts there are, to keep them from pages
    const origin = originOf(d.requestingUrl || wc?.getURL());
    if (FINE.has(kind) || kind === 'display-capture') return done(true); // the screen: setDisplayMediaRequestHandler below asks, every time
    if (kind === 'openExternal') return done(await outside(wc, origin, d.externalURL));
    let want = kind;
    if (kind === 'media') { const t = d.mediaTypes || []; want = t.includes('video') && t.includes('audio') ? 'both' : t.includes('video') ? 'camera' : 'microphone'; }
    if (!WANTS[want]) return done(false);
    if (want === 'both' && known(origin, 'camera') && known(origin, 'microphone')) return done(true);
    const yes = await permit(wc, origin, want, WANTS[want]);
    if (want === 'both' && yes) { allowed[`${origin} camera`] = allowed[`${origin} microphone`] = true; B.save(); }
    done(yes);
  });

  ses.setPermissionCheckHandler((wc, kind, origin, d) => {
    if (kind === 'local-fonts') return wc === bar;
    if (FINE.has(kind)) return true;
    const o = originOf(origin);
    if (kind === 'media') return !!known(o, d.mediaType === 'video' ? 'camera' : 'microphone');
    return !!known(o, kind);
  });

  ses.setDisplayMediaRequestHandler(async (req, done) => {
    if (!(await permit(req.frame && webContents.fromFrame(req.frame), originOf(req.securityOrigin), 'screen', WANTS.screen, false))) return done(null);
    const [source] = await desktopCapturer.getSources({ types: ['screen'] });
    done(source ? { video: source } : null);
  });

  ses.on('will-download', (e, item, wc) => {
    if (wc && glancing.has(wc)) return e.preventDefault();
    const room = B.find(wc && idOf(B, wc))?.r || B.room(), id = wc && !wc.getURL() && idOf(B, wc); // a page that opened only to start this download
    const gone = (n) => { if (!B.find(n)) return; B.close(n); room.closed.pop(); };
    if (id) setImmediate(() => gone(id));
    else if (wc?.getURL() === 'about:blank' && B.find(idOf(B, wc))) { const n = idOf(B, wc); wc.executeJavaScript('!document.title && !document.body?.childNodes.length').then((bare) => bare && gone(n), () => {}); } // or a site opened an empty page first
    let dir = B.folderFor(room);
    try { fs.mkdirSync(dir, { recursive: true }); } catch { dir = app.getPath('downloads'); } // a drive that is not there today
    /* A picture whose name is only a number gets a proper one: at once when the page has told it already, else as soon as it is here. */
    const { called } = B, url = item.getURL(), plain = item.getFilename() || 'download', known = called.taken(url), poor = called.wants(plain, item.getMimeType(), !!known), busy = () => new Set([...B.loads].map((x) => x.getSavePath()));
    const here = wc && !wc.isDestroyed() && isWeb(wc.getURL()) ? wc : B.live.get(B.page()?.id)?.wc, said = poor && !known && !B.S.ask ? called.ask(here, url, plain, here === wc) : null;
    said?.then((s) => { if (!s) called.sight().wake(); });
    let file = freeName(dir, poor && known ? known + ending(plain) : plain, busy()), name = path.basename(file);
    if (B.S.ask) item.setSaveDialogOptions({ title: 'Save', defaultPath: file }); else item.setSavePath(file); // it shows on the circle from here on
    B.loads.add(item); B.loaded = null; B.emit('loads');
    const d = B.downs.add(item, { site: hostOf(wc?.getURL()) || hostOf(item.getURL()), secret });
    /* The connection broke. The engine tried some more by itself, and then waits for ever, without a word. */
    const broken = async () => {
      B.loads.delete(item); B.downs.tell(d, 'failed'); B.emit('loads');
      const { yes } = await ask(`${name} didn't finish downloading`, ['Try again', 'Leave it'], undefined, undefined, `down${d.id}`);
      if (d.is !== 'failed' || item.getState() !== 'interrupted') return; // it was tried again from the list
      if (yes) B.downs.again(d); else item.cancel();
    };
    let still = 0;
    item.on('updated', (_, state) => { B.downs.tell(d); B.emit('loads'); clearTimeout(still); if (state === 'interrupted') still = setTimeout(() => { if (item.getState() === 'interrupted') broken(); }, 1500); });
    item.once('done', (_, state) => {
      B.loads.delete(item); clearTimeout(still);
      const naming = state === 'completed' && said ? called.name(said, item.getSavePath()) : null;
      B.downs.tell(d, state === 'completed' ? 'done' : state === 'cancelled' && d.is !== 'failed' && !B.quitting ? 'stopped' : 'failed');
      if (item.getSavePath()) { file = item.getSavePath(); name = path.basename(file); }
      const tell = () => toast(`${name} is in ${path.basename(path.dirname(file)) || 'your folder'}`, ['Show it', () => shell.showItemInFolder(file)]);
      const here_ = () => { B.loaded = { at: Date.now(), tell }; tell(); };
      if (naming) { B.naming++; B.downs.rename(d, naming, (to) => freeName(path.dirname(file), to + ending(file), busy())).then((to) => { file = to; name = path.basename(file); B.naming--; here_(); B.emit('loads'); }); }
      else if (state === 'completed') here_(); else if (state !== 'cancelled') toast(`${name} didn't finish downloading`);
      B.emit('loads');
    });
  });

  return () => { for (const k of Object.keys(allowed)) delete allowed[k]; };
}

/** Two questions with lines to fill in, which the engine leaves to the browser: a site behind a name and a password, and a page's own prompt(). */
function setQuestions(B, ask) {
  const tried = new WeakMap(); // page -> where a name and password were just sent to
  app.on('login', async (e, wc, d, { isProxy, host, port, realm }, done) => {
    if (!wc || glancing.has(wc)) return;
    e.preventDefault();
    const at = `${host}:${port}`, again = tried.get(wc) === at, who = `${isProxy ? 'The proxy ' : ''}${hostOf(d.url) && !isProxy ? hostOf(d.url) : host}`;
    const { yes, values } = await ask(again ? `${who} did not take that name and password` : `${who} asks for a name and a password${realm && realm.length < 60 ? ` (${realm})` : ''}`, ['Sign in', 'Cancel'], wc, [{ label: 'Name' }, { label: 'Password', secret: true }]);
    if (!yes) { tried.delete(wc); return done(); }
    tried.set(wc, at);
    if (!wc.isDestroyed()) wc.once('did-navigate', () => tried.delete(wc));
    done(...values);
  });
  ipcMain.on('page:prompt', async (e, text, value) => { // the page waits until this has an answer
    let said = null;
    try {
      const f = e.senderFrame, host = hostOf(e.sender.getURL());
      if (!glancing.has(e.sender) && f && f.origin === f.top.origin) { const { yes, values } = await ask(`${host}: ${String(text).slice(0, 400)}`, ['OK', 'Cancel'], e.sender, [{ label: 'Your answer', value: String(value).slice(0, 2000) }]); if (yes) said = values[0]; }
    } catch {}
    try { e.returnValue = said; } catch {}
  });
}

/** A name nothing has in this folder. `taken` are the places of downloads that are still on their way. */
function freeName(dir, name, taken = new Set()) {
  const safe = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').slice(-180) || 'download';
  const { name: base, ext } = path.parse(safe);
  let file = path.join(dir, safe);
  for (let i = 1; fs.existsSync(file) || taken.has(file); i++) file = path.join(dir, `${base} (${i})${ext}`);
  return file;
}

module.exports = { setRules, setQuestions, freeName };
