const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    frame: false,
    show: false,
    backgroundColor: '#0b1d33', // Dark blue background matching app sidebar
    icon: path.join(__dirname, '../icons/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    }
  });

  mainWindow.maximize();

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
  
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173').catch(() => {
      loadProductionFile();
    });
  } else {
    loadProductionFile();
  }
}

function loadProductionFile() {
  const primaryPath = path.join(app.getAppPath(), 'dist', 'index.html');
  const fallbackPath = path.join(__dirname, '..', 'dist', 'index.html');

  if (fs.existsSync(primaryPath)) {
    mainWindow.loadFile(primaryPath).catch(() => {
      mainWindow.loadFile(fallbackPath);
    });
  } else if (fs.existsSync(fallbackPath)) {
    mainWindow.loadFile(fallbackPath);
  } else {
    console.error('Could not find index.html at:', primaryPath, 'or', fallbackPath);
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Window Control IPC Handlers
ipcMain.on('window-minimize', () => {
  mainWindow?.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});

ipcMain.on('window-unmaximize', () => {
  mainWindow?.unmaximize();
});

ipcMain.on('window-close', () => {
  mainWindow?.close();
});

ipcMain.handle('window-is-maximized', () => {
  return mainWindow?.isMaximized() || false;
});

ipcMain.on('print-window', () => {
  if (mainWindow) {
    mainWindow.webContents.print({ silent: false, printBackground: true });
  }
});

// Direct Print IPC Handler (Triggers Native Windows Printer Selection Dialog)
ipcMain.handle('print-direct', async (event, pdfData) => {
  if (!pdfData) return { success: false };
  try {
    let printWin = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: false
      }
    });

    printWin.loadURL(pdfData);

    printWin.webContents.on('did-finish-load', () => {
      printWin.webContents.print({ silent: false, printBackground: true }, (success) => {
        if (!printWin.isDestroyed()) printWin.close();
      });
    });

    return { success: true };
  } catch (err) {
    console.error('print-direct error:', err);
    return { success: false, error: err.message };
  }
});

// Folder & PDF Utilities
let customPdfFolder = '';

ipcMain.handle('get-pdf-folder', () => {
  return customPdfFolder || app.getPath('documents');
});

ipcMain.handle('set-pdf-folder', (event, folderPath) => {
  customPdfFolder = folderPath;
  return customPdfFolder;
});

ipcMain.handle('pick-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  if (!result.canceled && result.filePaths.length > 0) {
    customPdfFolder = result.filePaths[0];
    return { canceled: false, path: customPdfFolder };
  }
  return { canceled: true };
});

ipcMain.handle('open-folder', (event, folderPath) => {
  const target = folderPath || customPdfFolder || app.getPath('documents');
  if (fs.existsSync(target)) {
    shell.openPath(target);
  }
});

ipcMain.handle('save-pdf', async (event, { filename, base64Data }) => {
  try {
    const dir = customPdfFolder || app.getPath('documents');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const filePath = path.join(dir, filename);
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(filePath, buffer);
    return { success: true, filePath };
  } catch (err) {
    console.error('Error saving PDF:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('print-pdf', async (event, { filePath }) => {
  if (fs.existsSync(filePath)) {
    shell.openPath(filePath);
  }
});

ipcMain.handle('silent-print-pdf', async (event, { filePath }) => {
  if (fs.existsSync(filePath) && mainWindow) {
    // Silent print fallback
  }
});