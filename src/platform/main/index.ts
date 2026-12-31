import type { ProjectCosts, ProjectDetails } from '../../core/project';
import { app, BrowserWindow, clipboard, dialog, ipcMain, nativeImage, session, shell, systemPreferences } from 'electron';
import { promises as fs } from 'node:fs';
import { basename, delimiter, isAbsolute, join, relative, sep } from 'node:path';
import { cleanFolderName, uniqueFolderName } from '../../core/folderName';
import type { ForgottenProject, PickedPhoto } from '../../core/bridge';
import { LibraryStore } from './libraryStore';
import { checkPhotoPaths, PHOTO_EXTENSIONS, savePastedPhoto, saveTakenPhoto } from './photoStore';
import { ProjectStore } from './projectStore';
import { RoomStore, type NewRoom } from './roomStore';
import { SessionStore } from './sessionStore';
import { storageReport } from './storageReport';
import { SettingsStore } from './settingsStore';
import { DELIVERABLES, saveCostFile } from './costFile';
import { saveDeck } from './deckFile';

/** A small preview of a photo as a data: URL, made in memory and never written to disk (APP-09). */
function thumbnail(path: string, width = 360): string | null {
  const image = nativeImage.createFromPath(path);
  if (image.isEmpty()) return null;
  return (image.getSize().width > width ? image.resize({ width, quality: 'good' }) : image).toDataURL();
}

/** COST-03.2: a small picture for the Excel file, twice the size it is shown at so it stays sharp. */
function smallPicture(path: string): { png: Uint8Array; width: number; height: number } | null {
  const image = nativeImage.createFromPath(path);
  if (image.isEmpty()) return null;
  const { width, height } = image.getSize();
  const small = Math.max(width, height) > 96 ? image.resize({ ...(width >= height ? { width: 96 } : { height: 96 }), quality: 'good' }) : image;
  return { png: small.toPNG(), ...small.getSize() };
}

/** PROD-03: Documents/PLOP Library. PLOP_LIBRARY_DIR lets journey tests use a throwaway one. */
const libraryRoot = () => process.env.PLOP_LIBRARY_DIR ?? join(app.getPath('documents'), 'PLOP Library');
const previews = (paths: string[]): PickedPhoto[] => paths.map((path) => ({ path, name: basename(path), thumb: thumbnail(path) }));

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
  // ROOM-06.3: the camera (never the microphone) for Take a picture, only in plop.'s own window.
  // Everything else a page could ask for is refused.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => {
    const kinds = permission === 'media' && 'mediaTypes' in details ? details.mediaTypes ?? [] : [];
    if (!details.isMainFrame || kinds.length !== 1 || kinds[0] !== 'video') { callback(false); return; }
    // On a Mac the system asks once too. A pretend camera (journey tests) needs no asking.
    if (process.platform !== 'darwin' || app.commandLine.hasSwitch('use-fake-device-for-media-stream')) { callback(true); return; }
    systemPreferences.askForMediaAccess('camera').then(callback, () => callback(false));
  });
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

let chosenProjectsFolder: string | null = null;
function projectsRoot(): string {
  // Settings can choose another folder (APP-05). PLOP_PROJECTS_DIR lets journey tests use a throwaway one.
  return chosenProjectsFolder ?? process.env.PLOP_PROJECTS_DIR ?? join(app.getPath('documents'), 'PLOP Projects');
}

/** "Documents › PLOP Projects › Our flat" rather than a raw path. */
function shownPath(full: string): string {
  const home = app.getPath('home');
  const shown = full.startsWith(home) ? relative(home, full) : full;
  return shown.split(sep).filter(Boolean).join(' › ');
}

// PROJ-03.1: always the Recycle Bin / Trash, never a permanent delete. Journey tests use a
// stand-in bin folder because test computers may not have a working Recycle Bin.
async function moveToRecycleBin(folder: string): Promise<void> {
  const testBin = process.env.PLOP_TEST_TRASH;
  if (testBin) {
    await fs.mkdir(testBin, { recursive: true });
    await fs.rename(folder, join(testBin, `${Date.now()}-${Math.random().toString(36).slice(2)}`));
    return;
  }
  await shell.trashItem(folder);
}

let projects: ProjectStore | undefined;
let sessionState: SessionStore | undefined;
let roomsForQuit: RoomStore | undefined;
let quitting = false;

void app.whenReady().then(() => {
  const settings = new SettingsStore(app.getPath('userData'), region());
  // New projects start with the person's current unit and currency (spec 4.1, 4.3).
  let lastSettings: { unitSystem?: 'metric' | 'imperial'; currency?: string } = {};
  let wallThicknessMm = 100;
  const remember = (s: { unitSystem: 'metric' | 'imperial'; currency: string; projectsFolder: string | null; wallThicknessMm: number }) => {
    lastSettings = { unitSystem: s.unitSystem, currency: s.currency };
    wallThicknessMm = s.wallThicknessMm;
    chosenProjectsFolder = s.projectsFolder;
  };
  projects = new ProjectStore({
    projectsRoot,
    appData: app.getPath('userData'),
    trash: moveToRecycleBin,
    defaults: () => ({ unitSystem: 'metric', currency: 'USD', ...lastSettings }),
  });
  void settings.load().then(remember);
  const store = projects;
  const rooms = new RoomStore({ serial: (work) => store.serial(work), wallThicknessMm: () => wallThicknessMm, trash: moveToRecycleBin });
  roomsForQuit = rooms;
  const sessionStore = new SessionStore(app.getPath('userData'));
  sessionState = sessionStore;

  ipcMain.handle('settings:get', () => settings.load());
  ipcMain.handle('settings:save', async (_event, input: unknown) => {
    const saved = await settings.save(input);
    remember(saved);
    return saved;
  });
  ipcMain.handle('settings:projectsFolderShown', () => shownPath(projectsRoot()));
  ipcMain.handle('settings:pickProjectsFolder', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const options = { title: 'where should new projects go?', defaultPath: projectsRoot(), properties: ['openDirectory' as const, 'createDirectory' as const] };
    const picked = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    return picked.canceled ? null : (picked.filePaths[0] ?? null);
  });

  const text = (value: unknown): string => {
    if (typeof value !== 'string') throw new Error('Expected text');
    return value;
  };
  ipcMain.handle('session:reopenProject', () => sessionStore.reopen);
  ipcMain.handle('session:setOpenProject', (_e, folder: unknown) => sessionStore.setOpenProject(folder === null ? null : text(folder)));
  ipcMain.handle('app:saveNow', () => store.idle());
  ipcMain.handle('app:copyText', (_e, words: unknown) => { clipboard.writeText(text(words)); });
  // APP-09.2: PLOP's own cache lives in app data, never in projects.
  const ownCache = join(app.getPath('userData'), 'plop-cache');
  const cacheFolders = () => ['Cache', 'Code Cache', 'GPUCache', 'DawnGraphiteCache', 'DawnWebGPUCache'].map((n) => join(app.getPath('userData'), n)).concat(ownCache);
  ipcMain.handle('storage:report', async () => {
    const folders = (await store.list()).filter((p) => !p.missing).map((p) => p.folder);
    return storageReport(folders, cacheFolders());
  });
  ipcMain.handle('storage:clearCache', async () => {
    await session.defaultSession.clearCache();
    await session.defaultSession.clearCodeCaches({});
    await fs.rm(ownCache, { recursive: true, force: true });
  });
  ipcMain.handle('projects:list', () => store.list());
  ipcMain.handle('rooms:list', (_e, project: unknown) => rooms.list(text(project)));
  ipcMain.handle('rooms:create', (_e, project: unknown, room: NewRoom) => rooms.create(text(project), room));
  ipcMain.handle('rooms:load', (_e, project: unknown, room: unknown) => rooms.load(text(project), text(room)));
  ipcMain.handle('rooms:rename', (_e, project: unknown, room: unknown, name: unknown) => rooms.rename(text(project), text(room), text(name)));
  ipcMain.handle('rooms:duplicate', (_e, project: unknown, room: unknown) => rooms.duplicate(text(project), text(room)));
  ipcMain.handle('rooms:moveToBin', (_e, project: unknown, room: unknown) => rooms.scheduleTrash(text(project), text(room)));
  ipcMain.handle('rooms:undoMoveToBin', (_e, project: unknown, room: unknown) => rooms.cancelTrash(text(project), text(room)));
  ipcMain.handle('rooms:save', (_e, project: unknown, room: unknown, file: unknown) => rooms.save(text(project), text(room), file));
  ipcMain.handle('rooms:importPhotos', (_e, project: unknown, room: unknown, paths: unknown) => rooms.importPhotos(text(project), text(room), paths));
  ipcMain.handle('rooms:saveBeforeAfter', (_e, project: unknown, name: unknown, png: unknown) => rooms.saveRender(text(project), text(name), png, DELIVERABLES));
  ipcMain.handle('rooms:story', (_e, project: unknown, room: unknown) => rooms.story(text(project), text(room)));
  ipcMain.handle('rooms:saveStory', (_e, project: unknown, room: unknown, story: unknown) => rooms.saveStory(text(project), text(room), story));
  ipcMain.handle('rooms:saveDeck', (_e, project: unknown, deck: unknown) => rooms.into(text(project), DELIVERABLES, (dir) => saveDeck(dir, deck)));
  ipcMain.handle('rooms:saveRender', (_e, project: unknown, name: unknown, png: unknown) => rooms.saveRender(text(project), text(name), png));
  ipcMain.handle('rooms:photoThumbs', (_e, project: unknown, room: unknown, files: unknown) => {
    const list = Array.isArray(files) ? files.filter((f): f is string => typeof f === 'string') : [];
    return Object.fromEntries(list.map((f) => {
      try { return [f, thumbnail(rooms.photoPath(text(project), text(room), f))]; } catch { return [f, null]; }
    }));
  });
  ipcMain.handle('rooms:photo', (_e, project: unknown, room: unknown, file: unknown) => rooms.photo(text(project), text(room), text(file)));
  // ROOM-06.1. PLOP_TEST_PHOTOS lets journey tests "choose" photos without the system dialog.
  const library = new LibraryStore(libraryRoot);
  ipcMain.handle('library:list', () => library.list());
  ipcMain.handle('library:add', (_e, input: unknown) => library.add(input));
  ipcMain.handle('library:addMany', (_e, inputs: unknown) => library.addMany(inputs));
  ipcMain.handle('library:update', (_e, id: unknown, input: unknown) => library.update(text(id), input));
  ipcMain.handle('library:duplicate', (_e, id: unknown) => library.duplicate(text(id)));
  ipcMain.handle('library:setLink', (_e, id: unknown, link: unknown) => library.setLink(text(id), text(link)));
  ipcMain.handle('library:setColours', (_e, id: unknown, colours: unknown) => library.setColours(text(id), colours));
  ipcMain.handle('library:setPrice', (_e, id: unknown, price: unknown) => library.setPrice(text(id), price));
  ipcMain.handle('library:paintFavourites', () => library.paintFavourites());
  ipcMain.handle('library:addPaintFavourite', (_e, fav: unknown) => library.addPaintFavourite(fav));
  ipcMain.handle('library:removePaintFavourite', (_e, hex: unknown) => library.removePaintFavourite(hex));
  ipcMain.handle('library:categories', () => library.categories());
  ipcMain.handle('library:addCategory', (_e, name: unknown) => library.addCategory(name));
  ipcMain.handle('library:renameCategory', (_e, from: unknown, to: unknown) => library.renameCategory(from, to));
  ipcMain.handle('library:removeCategory', (_e, name: unknown) => library.removeCategory(name));
  ipcMain.handle('library:setDeleted', (_e, id: unknown, deleted: unknown) => library.setDeleted(text(id), deleted === true));
  ipcMain.handle('library:thumbs', (_e, files: unknown) => {
    const list = Array.isArray(files) ? files.filter((f): f is string => typeof f === 'string') : [];
    return Object.fromEntries(list.map((f) => {
      try { return [f, thumbnail(library.photoPath(f))]; } catch { return [f, null]; }
    }));
  });
  // PROD-03.1: which projects and rooms use each product, e.g. "Flat › Living room".
  ipcMain.handle('library:usage', async () => {
    const used: Record<string, string[]> = {};
    for (const p of await store.list()) {
      if (p.missing || p.tooNew) continue;
      const list = await rooms.list(p.folder).catch(() => []);
      for (const r of list) for (const id of new Set([...r.productIds, ...(r.finishIds ?? [])])) (used[id] ??= []).push(`${p.name} › ${r.name}`);
    }
    return used;
  });
  ipcMain.handle('library:picture', (_e, file: unknown) => {
    try { return thumbnail(library.photoPath(text(file)), 1024); } catch { return null; }
  });
  ipcMain.handle('photos:pick', async (event, purpose: unknown) => {
    const testPhotos = process.env.PLOP_TEST_PHOTOS;
    let chosen: string[];
    if (testPhotos) chosen = testPhotos.split(delimiter);
    else {
      const win = BrowserWindow.fromWebContents(event.sender);
      const options = { title: purpose === 'product' ? 'add photos of the product' : purpose === 'emptied' ? 'choose the emptied picture' : 'add photos of the room', properties: ['openFile' as const, ...(purpose === 'emptied' ? [] : ['multiSelections' as const])], filters: [{ name: 'photos', extensions: PHOTO_EXTENSIONS.map((e) => e.slice(1)) }] };
      const picked = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
      if (picked.canceled) return [];
      chosen = picked.filePaths;
    }
    return previews(await checkPhotoPaths(chosen));
  });
  // PROD-02.9: the same 1024-pixel preview the room's 3D view uses, so a tidied cut-out matches there.
  ipcMain.handle('photos:large', async (_e, photo: unknown) => {
    const value = text(photo);
    try {
      if (!isAbsolute(value)) return thumbnail(library.photoPath(value), 1024);
      const [ok] = await checkPhotoPaths([value]);
      return ok ? thumbnail(ok, 1024) : null;
    } catch { return null; }
  });
  ipcMain.handle('photos:preview', async (_e, paths: unknown) => previews(await checkPhotoPaths(paths)));
  // PROD-01.9: pictures pasted from the clipboard, kept in PLOP's own cache until saved to the library.
  ipcMain.handle('photos:pasted', async (_e, pictures: unknown) => {
    if (!Array.isArray(pictures)) return [];
    const saved: string[] = [];
    for (const p of pictures.slice(0, 4)) {
      const path = await savePastedPhoto(join(ownCache, 'pasted'), (p as { bytes?: unknown })?.bytes, (p as { type?: unknown })?.type);
      if (path) saved.push(path);
    }
    return previews(await checkPhotoPaths(saved));
  });
  // ROOM-06.3: a picture taken with the camera, kept in PLOP's own cache until the room has its copy.
  ipcMain.handle('photos:taken', async (_e, jpeg: unknown) => {
    const path = await saveTakenPhoto(join(ownCache, 'camera'), jpeg, new Date());
    return path ? previews([path]) : [];
  });
  ipcMain.handle('projects:backups', (_e, folder: unknown) => store.backups(text(folder)));
  ipcMain.handle('projects:restore', (_e, folder: unknown, file: unknown) => store.restore(text(folder), text(file)));
  ipcMain.handle('projects:previewFolder', async (_e, name: unknown) => {
    const root = projectsRoot();
    const taken = await fs.readdir(root).catch(() => [] as string[]);
    return shownPath(join(root, uniqueFolderName(cleanFolderName(text(name)), taken)));
  });
  ipcMain.handle('projects:create', (_e, name: unknown) => store.create(text(name)));
  ipcMain.handle('projects:open', (_e, folder: unknown) => store.open(text(folder)));
  ipcMain.handle('projects:rename', (_e, folder: unknown, name: unknown) => store.rename(text(folder), text(name)));
  ipcMain.handle('projects:updateDetails', (_e, folder: unknown, details: ProjectDetails) =>
    store.updateDetails(text(folder), { unitSystem: details?.unitSystem, currency: text(details?.currency), rates: details?.rates ?? {} }));
  ipcMain.handle('projects:setCosts', (_e, folder: unknown, costs: ProjectCosts) =>
    store.updateDetails(text(folder), { budget: costs?.budget ?? null, paintPrices: costs?.paintPrices ?? {} }));
  ipcMain.handle('projects:saveExcel', async (_e, folder: unknown, room: unknown) => {
    const project = (await store.list()).find((p) => p.folder === folder && !p.missing && !p.tooNew);
    if (!project) throw new Error('Project not found');
    const picture = (photo: string) => { try { return smallPicture(library.photoPath(photo)); } catch { return null; } };
    return saveCostFile({ project, rooms, library, picture, now: new Date() }, room === null ? null : text(room));
  });
  ipcMain.handle('projects:showDeliverables', async (_e, folder: unknown) => {
    const project = (await store.list()).find((p) => p.folder === folder);
    if (!project) return;
    const dir = join(project.folder, DELIVERABLES);
    await fs.mkdir(dir, { recursive: true });
    // Journey tests have no file manager to open.
    if (!process.env.PLOP_USER_DATA) await shell.openPath(dir);
  });
  ipcMain.handle('projects:duplicate', (_e, folder: unknown) => store.duplicate(text(folder)));
  ipcMain.handle('projects:moveToBin', (_e, folder: unknown) => store.scheduleTrash(text(folder)));
  ipcMain.handle('projects:undoMoveToBin', (_e, folder: unknown) => store.cancelTrash(text(folder)));
  ipcMain.handle('projects:showInFolder', async (_e, folder: unknown) => {
    await shell.openPath(text(folder));
  });
  ipcMain.handle('projects:forget', (_e, folder: unknown) => store.forget(text(folder)));
  ipcMain.handle('projects:remember', (_e, entry: ForgottenProject) => store.remember({ folder: text(entry?.folder), lastOpenedAt: text(entry?.lastOpenedAt) }));
  ipcMain.handle('projects:locate', async (event, folder: unknown) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const options = { title: 'find the project folder', properties: ['openDirectory' as const] };
    const picked = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    const chosen = picked.filePaths[0];
    if (picked.canceled || !chosen) return null;
    return (await store.locate(text(folder), chosen)) ?? 'not-a-project';
  });

  blockTheInternet();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// A project or room waiting out its Undo window still goes to the Recycle Bin when plop. closes.
app.on('before-quit', (event) => {
  if (quitting || !projects) return;
  event.preventDefault();
  quitting = true;
  void Promise.all([projects.flushTrash(), roomsForQuit?.flushTrash()]).then(() => sessionState?.closedNormally()).finally(() => app.quit());
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
