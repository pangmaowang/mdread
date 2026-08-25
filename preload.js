const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('mdread', {
  onOpen: cb => ipcRenderer.on('open', (_, d) => cb(d)),
  // Main's one way to speak. Send-only, main→renderer: a read or an open can
  // fail at four entry points the renderer cannot see (argv, dock, Open Recent,
  // the file watcher), and every one of them used to fail in total silence.
  onToast: cb => ipcRenderer.on('toast', (_, m) => cb(m)),
  onKey: cb => ipcRenderer.on('key', (_, k) => cb(k)),
  pick: () => ipcRenderer.invoke('pick'),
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
  // Which language the UI is in. Separate from saveConfig({lang}) on purpose:
  // that one persists and can be REFUSED (corrupt or unwritable config), and the
  // menu bar must follow the UI either way. Send-only, nothing to wait for.
  setLang: l => ipcRenderer.send('lang', l),
  configInfo: () => ipcRenderer.invoke('config-info'),
  onChunk: cb => ipcRenderer.on('ask-chunk', (_, text) => cb(text)),
  onTool: cb => ipcRenderer.on('ask-tool', (_, name, note) => cb(name, note)),
});
