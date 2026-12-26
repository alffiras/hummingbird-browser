'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('bar', {
  ask: (name, ...args) => ipcRenderer.invoke('bar', name, args),
  solid: (on) => ipcRenderer.send('bar:solid', on),
  pathOf: (file) => webUtils.getPathForFile(file), // where a file dropped on the bar is
  on: (f) => ipcRenderer.on('bar', (_, name, ...args) => f(name, ...args)),
});
