'use strict';
const fs = require('fs');
const path = require('path');
const { app, shell, desktopCapturer, session, webContents } = require('electron');
const { hostOf } = require('./address');
const { idOf } = require('./page');
const { glancing } = require('./glance');

const WANTS = {
  camera: 'use your camera', microphone: 'use your microphone', both: 'use your camera and microphone', geolocation: 'know where you are',
  notifications: 'show you notifications', 'clipboard-read': 'read what you last copied', midi: 'use your MIDI devices', screen: 'see your whole screen',
};
const FINE = new Set(['fullscreen', 'pointerLock', 'clipboard-sanitized-write', 'storage-access', 'top-level-storage-access', 'speaker-selection']);

/** What sites may do, and where their downloads go. `ask` shows a card and resolves to true or false. */
function setRules(B, { ask, toast, bar, ses = session.defaultSession, secret = false }) {
  const allowed = secret ? {} : B.S.allowed; // what the private room was allowed goes with it
  const originOf = (u) => { try { return new URL(u).origin; } catch { return ''; } };
  const known = (origin, want) => allowed[`${origin} ${want}`];

  async function permit(wc, origin, want, text, remember = true) {
    const before = known(origin, want);
    if (before !== undefined) return before;
    const { yes, dismissed } = await ask(`${hostOf(origin)} wants to ${text}`, ['Allow', 'Block'], wc);
    if (remember && !dismissed) { allowed[`${origin} ${want}`] = yes; B.save(); }
    return yes;
  }

  ses.setPermissionRequestHandler(async (wc, kind, done, d) => {
    if (glancing.has(wc)) return done(false);
    if (kind === 'local-fonts') return done(wc === bar); // the bar asks which fonts there are, to keep them from pages
    const origin = originOf(d.requestingUrl || wc?.getURL());
    if (FINE.has(kind)) return done(true);
    if (kind === 'openExternal') {
      const app_ = String(d.externalURL || '').split(':')[0];
      if (!app_ || /^(file|javascript|data|ms-msdt|search-ms|ms-officecmd|vbscript)$/i.test(app_)) return done(false);
      return done(await permit(wc, origin, `open ${app_}`, `open an app on your PC (${app_})`));
    }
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
    if (id) setImmediate(() => { B.close(id); B.room().closed.pop(); });
    let dir = B.folderFor(room);
    try { fs.mkdirSync(dir, { recursive: true }); } catch { dir = app.getPath('downloads'); } // a drive that is not there today
    let file = freeName(dir, item.getFilename() || 'download'), name = path.basename(file);
    if (B.S.ask) item.setSaveDialogOptions({ title: 'Save', defaultPath: file }); else { item.setSavePath(file); toast(`Downloading ${name}`); }
    B.loads.add(item);
    item.once('done', (_, state) => {
      B.loads.delete(item);
      if (item.getSavePath()) { file = item.getSavePath(); name = path.basename(file); }
      if (state === 'completed') toast(`${name} is in ${path.basename(path.dirname(file)) || 'your folder'}`, ['Show it', () => shell.showItemInFolder(file)]);
      else if (state !== 'cancelled') toast(`${name} didn't finish downloading`);
    });
  });

  return () => { for (const k of Object.keys(allowed)) delete allowed[k]; };
}

function freeName(dir, name) {
  const safe = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').slice(-180) || 'download';
  const { name: base, ext } = path.parse(safe);
  let file = path.join(dir, safe);
  for (let i = 1; fs.existsSync(file); i++) file = path.join(dir, `${base} (${i})${ext}`);
  return file;
}

module.exports = { setRules, freeName };
