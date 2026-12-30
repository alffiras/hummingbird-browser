'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('phone', {
  onPaint: (f) => ipcRenderer.on('paint', (_, s) => f(s)),
  tell: (what, more) => ipcRenderer.send('phone', what, more),
});
