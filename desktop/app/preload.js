// FILEJET — secure bridge between the UI and the Transfer Engine
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const listeners = new Set();
ipcRenderer.on('beam', (e, msg) => { for (const fn of listeners) fn(msg.ch, msg.data); });
contextBridge.exposeInMainWorld('beam', {
  desktop: true,
  invoke: (ch, data) => ipcRenderer.invoke(ch, data),
  on: fn => { listeners.add(fn); return () => listeners.delete(fn); },
  pathOf: file => { try { return webUtils.getPathForFile(file); } catch { return file.path || ''; } }
});
