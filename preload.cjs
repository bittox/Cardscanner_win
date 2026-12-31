const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('cards', {
  appVersion: () => ipcRenderer.invoke('app-version'),
  setTitleBarColor: color => ipcRenderer.invoke('title-bar-color', color),
  exportBinder: (name, xml) => ipcRenderer.invoke('export-binder', name, xml),
  importBinder: () => ipcRenderer.invoke('import-binder'),
  expansions: () => ipcRenderer.invoke('expansions'),
  pokedex: () => ipcRenderer.invoke('pokedex'),
  referenceImage: (language, id) => ipcRenderer.invoke('reference-image', { language, id }),
  catalog: language => ipcRenderer.invoke('catalog', language),
  card: (language, id) => ipcRenderer.invoke('card', language, id),
  recognize: (image, language) => ipcRenderer.invoke('ocr', image, language),
  companion: {
    state: () => ipcRenderer.invoke('companion-state'),
    ready: () => ipcRenderer.invoke('companion-ready'),
    setEnabled: enabled => ipcRenderer.invoke('companion-enable', enabled),
    reset: () => ipcRenderer.invoke('companion-reset'),
    reply: (id, result) => ipcRenderer.invoke('companion-reply', id, result),
    onRequest: callback => ipcRenderer.on('companion-request', (event, request) => callback(request))
  }
});
