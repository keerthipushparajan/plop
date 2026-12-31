import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { PickedPhoto, PlopBridge } from '../../core/bridge';

const platform: PlopBridge['platform'] = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';
const call = <T>(channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args) as Promise<T>;

const bridge: PlopBridge = {
  platform,
  getSettings: () => call('settings:get'),
  saveSettings: (settings) => call('settings:save', settings),
  pickProjectsFolder: () => call('settings:pickProjectsFolder'),
  projectsFolderShown: () => call('settings:projectsFolderShown'),
  saveNow: () => call('app:saveNow'),
  copyText: (text) => call('app:copyText', text),
  storage: {
    report: () => call('storage:report'),
    clearCache: () => call('storage:clearCache'),
  },
  session: {
    reopenProject: () => call('session:reopenProject'),
    setOpenProject: (folder) => call('session:setOpenProject', folder),
  },
  projects: {
    list: () => call('projects:list'),
    previewFolder: (name) => call('projects:previewFolder', name),
    create: (name) => call('projects:create', name),
    open: (folder) => call('projects:open', folder),
    rename: (folder, name) => call('projects:rename', folder, name),
    duplicate: (folder) => call('projects:duplicate', folder),
    backups: (folder) => call('projects:backups', folder),
    restore: (folder, file) => call('projects:restore', folder, file),
    updateDetails: (folder, details) => call('projects:updateDetails', folder, details),
    setCosts: (folder, costs) => call('projects:setCosts', folder, costs),
    saveExcel: (folder, room) => call('projects:saveExcel', folder, room),
    showDeliverables: (folder) => call('projects:showDeliverables', folder),
    moveToBin: (folder) => call('projects:moveToBin', folder),
    undoMoveToBin: (folder) => call('projects:undoMoveToBin', folder),
    showInFolder: (folder) => call('projects:showInFolder', folder),
    forget: (folder) => call('projects:forget', folder),
    remember: (entry) => call('projects:remember', entry),
    locate: (folder) => call('projects:locate', folder),
  },
  rooms: {
    list: (project) => call('rooms:list', project),
    create: (project, room) => call('rooms:create', project, room),
    load: (project, room) => call('rooms:load', project, room),
    save: (project, room, file) => call('rooms:save', project, room, file),
    rename: (project, room, name) => call('rooms:rename', project, room, name),
    duplicate: (project, room) => call('rooms:duplicate', project, room),
    moveToBin: (project, room) => call('rooms:moveToBin', project, room),
    undoMoveToBin: (project, room) => call('rooms:undoMoveToBin', project, room),
    importPhotos: (project, room, paths) => call('rooms:importPhotos', project, room, paths),
    photoThumbs: (project, room, files) => call('rooms:photoThumbs', project, room, files),
    photo: (project, room, file) => call('rooms:photo', project, room, file),
    saveBeforeAfter: (project, name, png) => call('rooms:saveBeforeAfter', project, name, png),
    story: (project, room) => call('rooms:story', project, room),
    saveStory: (project, room, story) => call('rooms:saveStory', project, room, story),
    saveDeck: (project, deck) => call('rooms:saveDeck', project, deck),
    saveRender: (project, name, png) => call('rooms:saveRender', project, name, png),
  },
  library: {
    list: () => call('library:list'),
    add: (input) => call('library:add', input),
    addMany: (inputs) => call('library:addMany', inputs),
    update: (id, input) => call('library:update', id, input),
    duplicate: (id) => call('library:duplicate', id),
    setDeleted: (id, deleted) => call('library:setDeleted', id, deleted),
    setLink: (id, link) => call('library:setLink', id, link),
    setColours: (id, colours) => call('library:setColours', id, colours),
    setPrice: (id, price) => call('library:setPrice', id, price),
    paintFavourites: () => call('library:paintFavourites'),
    addPaintFavourite: (fav) => call('library:addPaintFavourite', fav),
    removePaintFavourite: (hex) => call('library:removePaintFavourite', hex),
    categories: () => call('library:categories'),
    addCategory: (name) => call('library:addCategory', name),
    renameCategory: (from, to) => call('library:renameCategory', from, to),
    removeCategory: (name) => call('library:removeCategory', name),
    thumbs: (files) => call('library:thumbs', files),
    picture: (file) => call('library:picture', file),
    usage: () => call('library:usage'),
  },
  photos: {
    pick: (purpose) => call('photos:pick', purpose),
    fromCamera: (jpeg) => call('photos:taken', jpeg),
    large: (photo) => call('photos:large', photo),
    // Dropped files only reveal their path here, in the preload script.
    fromDrop: (files) => call('photos:preview', files.map((f) => webUtils.getPathForFile(f)).filter(Boolean)),
    // PROD-01.9: a pasted file from the computer has a path; a picture copied from a page or app doesn't.
    fromPaste: async (files) => {
      const paths = files.map((f) => webUtils.getPathForFile(f)).filter(Boolean);
      const loose = files.filter((f) => !webUtils.getPathForFile(f));
      const fromFiles: PickedPhoto[] = paths.length ? await call('photos:preview', paths) : [];
      const fromPictures: PickedPhoto[] = loose.length ? await call('photos:pasted', await Promise.all(loose.map(async (f) => ({ bytes: new Uint8Array(await f.arrayBuffer()), type: f.type })))) : [];
      return [...fromFiles, ...fromPictures];
    },
  },
};

contextBridge.exposeInMainWorld('plop', bridge);
