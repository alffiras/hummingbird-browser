'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('shell', {
  onPaint: (f) => ipcRenderer.on('paint', (_, s) => f(s)),
  ratio: (v) => ipcRenderer.send('shell:ratio', v),
  act: (what, id) => ipcRenderer.send('shell:do', what, id),
  retry: (id) => ipcRenderer.send('shell:retry', id),
  focus: (id) => ipcRenderer.send('shell:focus', id),
});
