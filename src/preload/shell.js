'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('shell', {
  onPaint: (f) => ipcRenderer.on('paint', (_, s) => f(s)),
  onDrop: (f) => ipcRenderer.on('drop', () => f()),
  ratio: (v) => ipcRenderer.send('shell:ratio', v),
  act: (what, id) => ipcRenderer.send('shell:do', what, id),
  tab: (what, id, x, y, more) => ipcRenderer.send('shell:tab', what, id, x, y, more),
  retry: (id) => ipcRenderer.send('shell:retry', id),
  focus: (id) => ipcRenderer.send('shell:focus', id),
});
