'use strict';
/* A short look at a page that isn't open: it is loaded out of sight, without a sound, and closed again. Many sites tell a plain question
   nothing about themselves, and only show what they are once they run. */
const path = require('path');
const { BrowserWindow } = require('electron');

const PATIENCE = 12000, SETTLE = 900;
const glancing = new WeakSet(); // these may not download, ask for anything or open windows (rules.js)

/** Resolves to what `ask(webContents)` finds, and the page as it looks; null when there is no such page. */
async function glance(url, { secret, ask }) {
  const win = new BrowserWindow({ show: false, width: 1280, height: 800, webPreferences: { ...(secret && { partition: 'private' }), preload: path.join(__dirname, '../preload/world.js'), offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false, autoplayPolicy: 'document-user-activation-required' } }), wc = win.webContents;
  let code = 0, img = null, late;
  glancing.add(wc);
  wc.setAudioMuted(true); wc.setFrameRate(5);
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-frame-navigate', (e) => { if (e.isMainFrame && !/^https?:/.test(e.url)) e.preventDefault(); });
  wc.on('will-prevent-unload', (e) => e.preventDefault());
  wc.on('did-navigate', (e, to, status) => { code = status; });
  wc.on('paint', (e, dirty, seen) => { img = seen; });
  try {
    const all = new Promise((done) => { late = setTimeout(done, PATIENCE); });
    await Promise.race([wc.loadURL(url).catch(() => {}), all]);
    if (code < 200 || code >= 400) return null;
    await new Promise((r) => setTimeout(r, SETTLE));
    const said = await Promise.race([ask(wc), new Promise((r) => setTimeout(r, 4000))]);
    return { said, url: wc.getURL(), img: img && !img.isEmpty() ? img : null };
  } catch { return null; } finally { clearTimeout(late); if (!win.isDestroyed()) win.destroy(); }
}

module.exports = { glance, glancing };
