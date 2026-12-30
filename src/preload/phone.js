'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const tell = (what, more) => ipcRenderer.send('phone', what, more);
contextBridge.exposeInMainWorld('phone', {
  onPaint: (f) => ipcRenderer.on('paint', (_, s) => f(s)),
  tell,
});
