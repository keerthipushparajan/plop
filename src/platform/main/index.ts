import { app, BrowserWindow, ipcMain, session } from 'electron';
import { join } from 'node:path';
import { SettingsStore } from './settingsStore';

// Journey tests point plop. at a throwaway app-data folder so they never touch real settings.
if (process.env.PLOP_USER_DATA) app.setPath('userData', process.env.PLOP_USER_DATA);

// APP-10: the opening sound plays before anyone has clicked anything.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// No background update checks for built-in browser parts (plop. makes no network requests).
app.commandLine.appendSwitch('disable-component-update');

const devServerUrl = process.env.ELECTRON_RENDERER_URL;

function region(): string {
  // PLOP_REGION lets tests pretend to be another country; otherwise the OS region setting.
  return process.env.PLOP_REGION ?? app.getLocaleCountryCode();
}

// plop. makes no network requests (CLAUDE.md 4.1). Only the local dev server is allowed,
// and only while developing.
function blockTheInternet(): void {
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (details, callback) => {
    const devHost = devServerUrl ? new URL(devServerUrl).host : null;
    const allowed = devHost !== null && new URL(details.url).host === devHost;
    callback({ cancel: !allowed });
  });
  // Electron fetches spell-check dictionaries from the internet on some systems. No thanks.
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setSpellCheckerDictionaryDownloadURL('file:///plop-no-downloads/');
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    title: 'plop.',
    backgroundColor: '#F0E6DA',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  win.once('ready-to-show', () => win.show());
  // Never navigate away from plop. or open new windows inside it.
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  if (devServerUrl) void win.loadURL(devServerUrl);
  else void win.loadFile(join(__dirname, '../renderer/index.html'));
}

void app.whenReady().then(() => {
  const settings = new SettingsStore(app.getPath('userData'), region());
  ipcMain.handle('settings:get', () => settings.load());
  ipcMain.handle('settings:save', (_event, input: unknown) => settings.save(input));
  blockTheInternet();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
