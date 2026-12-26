const { app, BrowserWindow, dialog, ipcMain, session, shell, systemPreferences, Menu } = require('electron');

// Keep the Chromium storage path used by previous releases.
const smokeTest = process.argv.includes('--smoke-test');
const userData = (smokeTest && app.commandLine.getSwitchValue('user-data-dir')) || app.getPath('userData');
app.setName('My Dex');
app.setPath('userData', userData);

if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}

app.on('second-instance', () => {
  const [window] = BrowserWindow.getAllWindows();
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
});

const { open, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { createWorker } = require('tesseract.js');
const expansions = require('./cardmarket-expansions.json');
const pokedex = require('./pokedex.json');

const page = pathToFileURL(join(__dirname, 'index.html')).href;
const catalogs = new Map();
let worker;

async function request(language, path) {
  if (!['de', 'en'].includes(language)) throw Error('Ungültige Kartensprache.');
  const response = await fetch(`https://api.tcgdex.net/v2/${language}/cards${path}`, {
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) throw Error(`TCGdex meldet HTTP ${response.status}.`);
  return response.json();
}

function catalog(language) {
  if (!catalogs.has(language)) {
    catalogs.set(language, request(language, '').catch(error => {
      catalogs.delete(language);
      throw error;
    }));
  }
  return catalogs.get(language);
}

function handle(channel, action) {
  ipcMain.handle(channel, (event, ...args) => {
    if (event.senderFrame?.url !== page) throw Error('Ungültige Anfrage.');
    return action(...args);
  });
}

handle('reference-image', async ({ language, id }) => {
  const match = (await catalog(language)).find(card => card.id === id);
  if (!match?.image) return null;
  const url = new URL(match.image + '/low.webp');
  if (url.origin !== 'https://assets.tcgdex.net') return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(4500), redirect: 'error' });
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
});
handle('catalog', catalog);
handle('export-binder', async (name, xml) => {
  if (typeof name !== 'string' || typeof xml !== 'string' ||
      Buffer.byteLength(xml) > 10_000_000) throw Error('Der XML-Export ist ungültig oder zu groß.');
  const filename = name.slice(0, 60).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  const result = await dialog.showSaveDialog(BrowserWindow.getFocusedWindow(), {
    defaultPath: 'Binder-' + filename + '.xml',
    filters: [{ name: 'Binder-XML', extensions: ['xml'] }]
  });
  if (result.canceled) return false;
  await writeFile(result.filePath, xml, 'utf8');
  return true;
});
handle('import-binder', async () => {
  const result = await dialog.showOpenDialog(BrowserWindow.getFocusedWindow(), {
    properties: ['openFile'],
    filters: [{ name: 'Binder-XML', extensions: ['xml'] }]
  });
  if (result.canceled) return null;
  const file = await open(result.filePaths[0], 'r');
  try {
    const bytes = Buffer.alloc(10_000_001);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    if (bytesRead >= bytes.length) throw Error('Die XML-Datei ist größer als 10 MB.');
    return bytes.toString('utf8', 0, bytesRead);
  } finally {
    await file.close();
  }
});
handle('app-version', () => app.getVersion());
handle('camera-access', () => process.platform === 'darwin'
  ? systemPreferences.askForMediaAccess('camera') : true);
handle('expansions', () => expansions);
handle('pokedex', () => pokedex);
handle('card', (language, id) => request(language, '/' + encodeURIComponent(id)));
handle('ocr', async (regions, language) => {
  if (!Array.isArray(regions) || regions.length !== 6 ||
      regions.some(image => !(image instanceof Uint8Array) || image.length > 5_000_000)) {
    throw Error('Ungültiges Bild.');
  }
  if (worker) throw Error('Ein Scan läuft bereits.');
  worker = createWorker(language === 'de' ? 'deu+eng' : 'eng', 1, {
    cachePath: app.getPath('userData')
  });
  try {
    const engine = await worker;
    const [title, nameLine, footer, leftNumber, rightNumber, full] = regions;
    const read = async (image, mode) => {
      const { data } = await engine.recognize(Buffer.from(image), { tessedit_pageseg_mode: mode });
      return data.text;
    };
    return {
      title: await read(title, '11'),
      nameLine: await read(nameLine, '7'),
      footer: await read(footer, '11'),
      numberAreas: [await read(leftNumber, '6'), await read(rightNumber, '6')],
      full: await read(full, '11')
    };
  } finally {
    try {
      await (await worker).terminate();
    } finally {
      worker = undefined;
    }
  }
});

app.whenReady().then(() => {
  const desktop = session.defaultSession;
  desktop.setPermissionCheckHandler((contents, permission, origin, details) =>
    contents?.getURL() === page && permission === 'media' && details.mediaType === 'video');
  desktop.setPermissionRequestHandler((contents, permission, callback, details) =>
    callback(contents.getURL() === page && permission === 'media' &&
      details.mediaTypes?.length === 1 && details.mediaTypes[0] === 'video'));
  const window = new BrowserWindow({
    width: 1300, height: 900, minWidth: 760, minHeight: 650,
    backgroundColor: '#f5f4ed', autoHideMenuBar: true,
    ...(process.platform === 'win32' && {
      titleBarStyle: 'hidden',
      titleBarOverlay: { color: '#4f593c', symbolColor: '#ffffff', height: 44 }
    }),
    ...(process.platform === 'darwin' && {
      titleBarStyle: 'hidden',
      trafficLightPosition: { x: 14, y: 15 }
    }),
    webPreferences: { preload: join(__dirname, 'preload.cjs'), sandbox: true }
  });
  handle('title-bar-color', color => {
    if (process.platform !== 'win32' || typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)) return;
    window.setTitleBarOverlay({ color });
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    const marketplaceProduct = /^https:\/\/(?:www\.cardmarket\.com\/(?:en|de)\/Pokemon\/Products\?idProduct=|www\.tcgplayer\.com\/product\/)[1-9]\d{0,14}$/;
    if (marketplaceProduct.test(url) || url === 'https://pokemondb.net/sprites') {
      shell.openExternal(url).catch(error => {
        dialog.showErrorBox(app.getName(), error.message);
      });
    }
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.loadFile('index.html');

  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
      { role: 'help', submenu: [{
        label: 'Updates / Releases',
        click: () => shell.openExternal('https://github.com/bittox/Cardscanner_win/releases/latest')
          .catch(error => dialog.showErrorBox(app.getName(), error.message))
      }] }
    ]));
  }
  // Squirrel.Mac requires a distribution-signed app. Ad-hoc builds can
  // download updates manually through the native Help menu.
  const canAutoUpdate = process.platform === 'win32' ||
    (process.platform === 'darwin' && require('./package.json').macAutoUpdate === true);
  if (app.isPackaged && canAutoUpdate && !smokeTest) {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.disableWebInstaller = true;
    autoUpdater.on('error', error => console.error('Automatic update:', error.message));
    autoUpdater.checkForUpdatesAndNotify().catch(() => {
      // The updater emits the error above. Offline starts still open normally.
    });
  }
});
app.on('window-all-closed', () => app.quit());
