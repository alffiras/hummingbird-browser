'use strict';
/* Lets Windows send links from other apps here. Windows only offers browsers that are listed in its registry, and only the
   person can choose one, so this writes the list entry for them and opens the page where they pick it. */
const { execFile } = require('child_process');
const { app, shell } = require('electron');

const NAME = 'Hummingbird Browser', ID = 'HummingbirdBrowserURL', ROOT = `HKCU\\Software\\Clients\\StartMenuInternet\\${NAME}`;
const add = (key, name, value) => new Promise((done, fail) => execFile('reg.exe', ['add', key, ...(name ? ['/v', name] : ['/ve']), '/t', 'REG_SZ', '/d', value, '/f'], { windowsHide: true }, (e) => (e ? fail(e) : done())));

async function offer() {
  if (process.platform !== 'win32' || !app.isPackaged) return false;
  const exe = process.execPath, open = `"${exe}" "%1"`;
  for (const [key, name, value] of [
    [`HKCU\\Software\\Classes\\${ID}`, '', `${NAME} link`], [`HKCU\\Software\\Classes\\${ID}`, 'URL Protocol', ''], [`HKCU\\Software\\Classes\\${ID}\\DefaultIcon`, '', `${exe},0`], [`HKCU\\Software\\Classes\\${ID}\\shell\\open\\command`, '', open],
    [ROOT, '', NAME], [`${ROOT}\\DefaultIcon`, '', `${exe},0`], [`${ROOT}\\shell\\open\\command`, '', `"${exe}"`],
    [`${ROOT}\\Capabilities`, 'ApplicationName', NAME], [`${ROOT}\\Capabilities`, 'ApplicationDescription', 'A browser that is only a floating bar.'], [`${ROOT}\\Capabilities`, 'ApplicationIcon', `${exe},0`],
    [`${ROOT}\\Capabilities\\StartMenu`, 'StartMenuInternet', NAME], [`${ROOT}\\Capabilities\\URLAssociations`, 'http', ID], [`${ROOT}\\Capabilities\\URLAssociations`, 'https', ID],
    ['HKCU\\Software\\RegisteredApplications', NAME, `Software\\Clients\\StartMenuInternet\\${NAME}\\Capabilities`],
  ]) await add(key, name, value);
  await shell.openExternal(`ms-settings:defaultapps?registeredAppUser=${encodeURIComponent(NAME)}`);
  return true;
}

async function isMain() {
  if (process.platform !== 'win32') return false;
  try { return (await app.getApplicationInfoForProtocol('https://')).path.toLowerCase() === process.execPath.toLowerCase(); } catch { return false; }
}

module.exports = { offer, isMain };
