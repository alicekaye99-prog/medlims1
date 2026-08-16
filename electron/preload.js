const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  unmaximize: () => ipcRenderer.send('window-unmaximize'),
  close: () => ipcRenderer.send('window-close'),
  isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  printWindow: () => ipcRenderer.send('print-window'),
  printDirect: (pdfData) => ipcRenderer.invoke('print-direct', pdfData),

  savePDF: (filename, base64Data) => ipcRenderer.invoke('save-pdf', { filename, base64Data }),
  printPDF: (filePath, filename) => ipcRenderer.invoke('print-pdf', { filePath, filename }),
  silentPrintPDF: (filePath) => ipcRenderer.invoke('silent-print-pdf', { filePath }),
  printLabel: (html, labelPrinter) => ipcRenderer.invoke('print-label', { html, labelPrinter }),
  getPDFFolder: () => ipcRenderer.invoke('get-pdf-folder'),
  setPDFFolder: (folderPath) => ipcRenderer.invoke('set-pdf-folder', folderPath),
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
  openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),
  getPrinterPrefs: () => ipcRenderer.invoke('get-printer-prefs')
});