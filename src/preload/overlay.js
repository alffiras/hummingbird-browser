'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bar', {
  ask: (name, ...args) => ipcRenderer.invoke('bar', name, args),
  solid: (on) => ipcRenderer.send('bar:solid', on),
  on: (f) => ipcRenderer.on('bar', (_, name, ...args) => f(name, ...args)),
});
