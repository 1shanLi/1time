const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  on: (ch, fn) => { if (['state', 'layout', 'mouse', 'view'].includes(ch)) ipcRenderer.on(ch, (_, v) => fn(v)); },
  act: (name, ...args) => ipcRenderer.invoke('act', name, args),
  hit: (v) => ipcRenderer.send('bar:hit', v),
  focus: (on) => ipcRenderer.send('bar:focus', on),
  drag: () => ipcRenderer.send('bar:drag'),
  drop: () => ipcRenderer.send('bar:drop'),
  openMain: (v) => ipcRenderer.send('main:open', v),
});
