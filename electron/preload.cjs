const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("ledgerDesktop", {
  load: () => ipcRenderer.invoke("ledger:load"),
  save: (data) => ipcRenderer.invoke("ledger:save", data),
  exportCsv: (name, text) => ipcRenderer.invoke("ledger:export-csv", name, text),
  importCsv: () => ipcRenderer.invoke("ledger:import-csv"),
});
