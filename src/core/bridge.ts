import type { CartoonColours, FavouritePaint, Product, ProductInput } from './product/schema';
import type { DeckFile } from './deck/file';
import type { RoomStory } from './deck/story';
import type { Money } from './money';
import type { ProjectCosts, ProjectDetails, ProjectSummary } from './project';
import type { FixedFeature, Opening, RoomFile, RoomShape, RoomSummary, RoomType, Socket } from './room/schema';

export interface BackupInfo {
  file: string;
  savedAt: string;
}
import type { Settings } from './settings';

/** A "Remove from list" that can be undone (APP-07.3). */
export interface ForgottenProject {
  folder: string;
  lastOpenedAt: string;
}

// The small, named list of things the app window may ask of the computer (CLAUDE.md 11).
// The preload script provides it as window.plop; nothing else reaches the disk.
export interface PlopBridge {
  platform: 'windows' | 'mac' | 'linux';
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<Settings>;
  /** Asks where new projects should go. null when cancelled. */
  pickProjectsFolder(): Promise<string | null>;
  /** Where new projects go right now, for people to read. */
  projectsFolderShown(): Promise<string>;
  /** PROD-06.6: puts plain text on the clipboard. */
  copyText(text: string): Promise<void>;
  storage: {
    /** APP-09.4: bytes used, by group. */
    report(): Promise<Record<'photos' | 'design' | 'backups' | 'deliverables' | 'cache', number>>;
    clearCache(): Promise<void>;
  };
  /** APP-03.1: resolves once everything is safely on disk. */
  saveNow(): Promise<void>;
  session: {
    /** APP-03.3: the project to reopen after a crash, if any. */
    reopenProject(): Promise<string | null>;
    setOpenProject(folder: string | null): Promise<void>;
  };
  projects: {
    list(): Promise<ProjectSummary[]>;
    /** Where a new project called `name` would be saved, for the New project dialog. */
    previewFolder(name: string): Promise<string>;
    create(name: string): Promise<ProjectSummary>;
    open(folder: string): Promise<ProjectSummary>;
    rename(folder: string, name: string): Promise<ProjectSummary>;
    duplicate(folder: string): Promise<ProjectSummary>;
    backups(folder: string): Promise<BackupInfo[]>;
    restore(folder: string, backupFile: string): Promise<ProjectSummary>;
    updateDetails(folder: string, details: ProjectDetails): Promise<ProjectSummary>;
    /** COST-01.5 / COST-02.1: the budget and the paint prices. */
    setCosts(folder: string, costs: ProjectCosts): Promise<ProjectSummary>;
    /** COST-03.1: writes the cost sheet of one room (as it is open) or, with null, of the whole project; returns the file's name. */
    saveExcel(folder: string, room: string | null): Promise<string>;
    /** Opens the project's deliverables folder. */
    showDeliverables(folder: string): Promise<void>;
    /** Card disappears now; the folder goes to the Recycle Bin when Undo times out. */
    moveToBin(folder: string): Promise<void>;
    undoMoveToBin(folder: string): Promise<boolean>;
    showInFolder(folder: string): Promise<void>;
    forget(folder: string): Promise<ForgottenProject | null>;
    remember(entry: ForgottenProject): Promise<void>;
    /** Asks where a missing project went. null when cancelled or not a plop. project. */
    locate(folder: string): Promise<ProjectSummary | null | 'not-a-project'>;
  };
  /** PROJ-06 and ROOM-00: rooms inside a project, each its own folder. */
  rooms: {
    list(project: string): Promise<RoomSummary[]>;
    create(project: string, room: NewRoom): Promise<RoomSummary>;
    load(project: string, room: string): Promise<RoomFile>;
    save(project: string, room: string, file: RoomFile): Promise<RoomFile>;
    /** PROJ-06.5 to 06.7: rename, duplicate, and Recycle Bin with Undo. */
    rename(project: string, room: string, name: string): Promise<RoomSummary>;
    duplicate(project: string, room: string): Promise<RoomSummary>;
    moveToBin(project: string, room: string): Promise<void>;
    undoMoveToBin(project: string, room: string): Promise<boolean>;
    /** ROOM-06.1: copies chosen photos into the room's photos/ folder. */
    importPhotos(project: string, room: string, paths: string[]): Promise<{ file: string }[]>;
    /** Small previews of the room's own photos, by file. */
    photoThumbs(project: string, room: string, files: string[]): Promise<Record<string, string | null>>;
    /** PHOTO-01: one of the room's photos as it is on disk, and its lens (35 mm equivalent) if it says; null if it can't be read. */
    photo(project: string, room: string, file: string): Promise<{ bytes: Uint8Array; type: string; lensMm: number | null } | null>;
    /** DECK-01.2: the steps of how the room came together, or null when none were noted yet. */
    story(project: string, room: string): Promise<RoomStory | null>;
    saveStory(project: string, room: string, story: RoomStory): Promise<void>;
    /** DECK-01.7: makes the PowerPoint file in the project's deliverables/ folder; gives its name. */
    saveDeck(project: string, deck: DeckFile): Promise<string>;
    /** REND-04.7: saves a reveal picture (a PNG) in the project's renders/ folder; gives its file name. */
    saveRender(project: string, name: string, png: Uint8Array): Promise<string>;
    /** REND-03.3: the same for a before or after picture, in the project's deliverables/ folder. */
    saveBeforeAfter(project: string, name: string, png: Uint8Array): Promise<string>;
  };
  /** PROD-03: the product library shared by every project. */
  library: {
    /** Every product, deleted ones included (rooms may still use them). */
    list(): Promise<Product[]>;
    add(input: ProductInput): Promise<Product>;
    /** PROD-05.4: all of them or none, in one save. */
    addMany(inputs: ProductInput[]): Promise<Product[]>;
    update(id: string, input: ProductInput): Promise<Product>;
    duplicate(id: string): Promise<Product>;
    setDeleted(id: string, deleted: boolean): Promise<void>;
    /** PROD-06.4: puts a shop link in "where it's from" ('' takes it out); other words there stay. */
    setLink(id: string, link: string): Promise<Product>;
    /** VIEW-05.12: cartoon colours picked by hand; {} goes back to the photo's colours. */
    setColours(id: string, colours: CartoonColours): Promise<Product>;
    /** COST-01.4: a price typed in the cost sheet. */
    setPrice(id: string, price: Money | null): Promise<Product>;
    /** FIN-01.2: favourite paint colours, newest first; each change returns the new list. */
    paintFavourites(): Promise<FavouritePaint[]>;
    addPaintFavourite(fav: FavouritePaint): Promise<FavouritePaint[]>;
    removePaintFavourite(hex: string): Promise<FavouritePaint[]>;
    /** PROD-02.7: the user's own categories; each change returns the new list. */
    categories(): Promise<string[]>;
    addCategory(name: string): Promise<string[]>;
    renameCategory(from: string, to: string): Promise<string[]>;
    removeCategory(name: string): Promise<string[]>;
    /** Small previews of library photos, by file. */
    thumbs(files: string[]): Promise<Record<string, string | null>>;
    /** A larger version of one library photo, for the 3D view. */
    picture(file: string): Promise<string | null>;
    /** PROD-03.1: where each product is used, by product id: "Flat › Living room". */
    usage(): Promise<Record<string, string[]>>;
  };
  /** ROOM-06.1: choosing photos from the computer, or dropping them in. */
  photos: {
    pick(purpose?: 'room' | 'product' | 'emptied'): Promise<PickedPhoto[]>;
    fromDrop(files: File[]): Promise<PickedPhoto[]>;
    /** PROD-01.9: pictures pasted with Ctrl+V (Cmd+V on Mac): copied files or copied pictures. */
    fromPaste(files: File[]): Promise<PickedPhoto[]>;
    /** ROOM-06.3: a picture just taken with the camera (a JPEG). */
    fromCamera(jpeg: Uint8Array): Promise<PickedPhoto[]>;
    /** PROD-02.9: a larger preview of a chosen photo (absolute path) or a library photo ("photos/…"), for Tidy the cut-out. */
    large(photo: string): Promise<string | null>;
  };
}

/** Everything the add-a-room steps collect (ROOM-00). Photos are paths the person chose. */
export interface NewRoom {
  name: string;
  type: RoomType;
  shape: RoomShape;
  ceilingMm: number;
  openings?: Opening[];
  fixed?: FixedFeature[];
  sockets?: Socket[];
  /** ROOM-09.1: compass bearing wall A faces, or null when not set. */
  wallAFacesDeg?: number | null;
  photos?: string[];
}

/** A photo the person chose, before it is copied anywhere: its path, file name and a small preview. */
export interface PickedPhoto {
  path: string;
  name: string;
  /** A data: URL, or null when the picture couldn't be read. */
  thumb: string | null;
}

declare global {
  interface Window {
    plop: PlopBridge;
  }
}
