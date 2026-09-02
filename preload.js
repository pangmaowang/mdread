const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('mdread', {
  onOpen: cb => ipcRenderer.on('open', (_, d) => cb(d)),
  // Main's one way to speak. Send-only: reads and opens can fail at entry
  // points the renderer never sees (argv, dock, Open Recent, the watcher).
  onToast: cb => ipcRenderer.on('toast', (_, m) => cb(m)),
  onKey: cb => ipcRenderer.on('key', (_, k) => cb(k)),
  pick: dir => ipcRenderer.invoke('pick', !!dir),
  openFolder: p => ipcRenderer.invoke('open-folder', p),
  openPath: p => ipcRenderer.invoke('open-path', p),
  listDir: d => ipcRenderer.invoke('list-dir', d),
  listTree: d => ipcRenderer.invoke('list-tree', d),
  onFolder: cb => ipcRenderer.on('folder', (_, d) => cb(d)),
  find: o => ipcRenderer.invoke('find', o),
  stopFind: () => ipcRenderer.invoke('stop-find'),
  onFindResult: cb => ipcRenderer.on('find-result', (_, d) => cb(d)),
  exportAnnos: d => ipcRenderer.invoke('export-annos', d),
  saveDoc: d => ipcRenderer.invoke('save-doc', d),
  exportPdf: d => ipcRenderer.invoke('export-pdf', d),
  // real filesystem path of a dropped File ('' when it has none, e.g. browser drags)
  pathFor: f => { try { return webUtils.getPathForFile(f) } catch { return '' } },
  ask: history => ipcRenderer.invoke('ask', history),
  askCancel: () => ipcRenderer.send('ask-cancel'),
  saveConfig: c => ipcRenderer.invoke('save-config', c),
  // Separate from saveConfig({lang}): that one persists and can be refused
  // (corrupt or unwritable config), and the menu bar must follow the UI anyway.
  setLang: l => ipcRenderer.send('lang', l),
  configInfo: () => ipcRenderer.invoke('config-info'),
  onChunk: cb => ipcRenderer.on('ask-chunk', (_, text) => cb(text)),
  onTool: cb => ipcRenderer.on('ask-tool', (_, name, note) => cb(name, note)),
});
