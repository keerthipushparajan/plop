import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { cleanFolderName, uniqueFolderName } from '../../core/folderName';
import { PROJECT_FILE, PROJECT_SCHEMA_VERSION, projectFileSchema, type ProjectFile } from '../../core/project';
import { isOlderProject, upgradeProject } from '../../core/projectMigrations';
import { areaMm2 } from '../../core/room/geometry';
import { z } from 'zod';
import { favouriteRoom, usedIn } from '../../core/room/options';
import { roomVersion, upgradeRoom } from '../../core/room/migrations';
import { ROOM_SCHEMA_VERSION, fixedFeatureSchema, newRoomFile, openingSchema, ROOM_FILE, ROOM_TYPES, roomShapeSchema, ROOM_SUBFOLDERS, roomFileSchema, socketSchema, type RoomFile, type RoomSummary } from '../../core/room/schema';
import { usedProducts } from '../../core/room/usedProducts';
import type { NewRoom } from '../../core/bridge';
import { lensOf } from '../../core/photo/exif';
import { checkPhotoPaths, copyPhotosInto, photoPath, photoType } from './photoStore';
import { writeFileAtomic } from './atomicWrite';
import { RENDER_FOLDER, saveRenderInto } from './renderStore';
import { takeBackup } from './backupStore';
import { readStory, writeStory } from './storyStore';
import type { RoomStory } from '../../core/deck/story';

// Rooms inside a project (PROJ-06.1): each room is its own folder in the project's rooms/
// folder, holding room.plop.json and photos/. The project file lists room folders in order.

const newRoomSchema = z.object({
  name: z.string().max(200), type: z.enum(ROOM_TYPES), shape: roomShapeSchema, ceilingMm: z.number().finite().positive(),
  openings: z.array(openingSchema).default([]), fixed: z.array(fixedFeatureSchema).default([]), sockets: z.array(socketSchema).default([]),
  photos: z.array(z.string()).default([]),
  wallAFacesDeg: z.number().min(0).lt(360).nullable().default(null),
});
export type { NewRoom };

export interface RoomStoreOptions {
  /** Runs work one at a time, shared with the project store so files never race. */
  serial: <T>(work: () => Promise<T>) => Promise<T>;
  wallThicknessMm: () => number;
  /** Moves a folder to the Recycle Bin / Trash. */
  trash?: (folder: string) => Promise<void>;
  /** How long Undo is offered before a binned room really goes (APP-07.3). */
  undoWindowMs?: number;
  now?: () => Date;
  newId?: () => string;
}

/** A room folder name coming from the window must be a plain name, never a path. */
const sameName = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

function safeRoomFolder(name: string): string {
  if (!name || cleanFolderName(name) !== name || name === '.' || name === '..') throw new Error('Not a room folder');
  return name;
}

export class RoomStore {
  private readonly now: () => Date;
  private readonly newId: () => string;
  /** Rooms on their way to the Recycle Bin, by project folder + room folder, while Undo is offered. */
  private readonly pendingTrash = new Map<string, { project: string; folder: string; timer: NodeJS.Timeout }>();
  /** Recycle Bin moves already under way, so closing plop. waits for them too. */
  private readonly trashing = new Set<Promise<void>>();

  constructor(private readonly options: RoomStoreOptions) {
    this.now = options.now ?? (() => new Date());
    this.newId = options.newId ?? (() => crypto.randomUUID());
  }

  private async readProject(project: string): Promise<ProjectFile> {
    return projectFileSchema.parse(upgradeProject(JSON.parse(await fs.readFile(join(project, PROJECT_FILE), 'utf8'))));
  }

  private async readRoom(project: string, room: string): Promise<RoomFile> {
    const path = join(project, 'rooms', safeRoomFolder(room), ROOM_FILE);
    const raw: unknown = JSON.parse(await fs.readFile(path, 'utf8'));
    const version = roomVersion(raw);
    // CLAUDE.md 7.4: an older room is backed up before it is upgraded. A newer one fails to
    // parse below, so it is never written over.
    if (version !== null && version < ROOM_SCHEMA_VERSION) await takeBackup(project, this.now());
    return roomFileSchema.parse(upgradeRoom(raw));
  }

  private async writeProject(project: string, file: ProjectFile): Promise<void> {
    // CLAUDE.md 7.4: a file from an older plop. is backed up before it is upgraded.
    const current = await fs.readFile(join(project, PROJECT_FILE), 'utf8').catch(() => '');
    if (isOlderProject(current, PROJECT_SCHEMA_VERSION)) await takeBackup(project, this.now());
    await writeFileAtomic(join(project, PROJECT_FILE), `${JSON.stringify(projectFileSchema.parse(file), null, 2)}\n`);
  }

  private async writeRoom(project: string, folder: string, room: RoomFile): Promise<void> {
    await writeFileAtomic(join(project, 'rooms', safeRoomFolder(folder), ROOM_FILE), `${JSON.stringify(room, null, 2)}\n`);
  }

  private summary(folder: string, room: RoomFile): RoomSummary {
    return { folder, name: room.name, type: room.type, shape: room.shape, areaMm2: areaMm2(room.shape), ...usedIn(room), favourite: usedProducts(favouriteRoom(room)) };
  }

  /** PROJ-06.1: the project's rooms in order. A room whose folder has gone is skipped. */
  list(project: string): Promise<RoomSummary[]> {
    return this.options.serial(async () => {
      const file = await this.readProject(project);
      const rooms: RoomSummary[] = [];
      for (const folder of file.rooms) {
        if (this.pendingTrash.has(join(project, folder))) continue;
        const room = await this.readRoom(project, folder).catch(() => null);
        if (room) rooms.push(this.summary(folder, room));
      }
      return rooms;
    });
  }

  /** ROOM-00: makes rooms/<name>/ with photos/ and room.plop.json, and adds it to the project. */
  create(project: string, typed: NewRoom): Promise<RoomSummary> {
    return this.options.serial(async () => {
      const input = newRoomSchema.parse(typed);
      const file = await this.readProject(project);
      const roomsDir = join(project, 'rooms');
      await fs.mkdir(roomsDir, { recursive: true });
      const folder = uniqueFolderName(cleanFolderName(input.name), await fs.readdir(roomsDir));
      await fs.mkdir(join(roomsDir, folder));
      for (const sub of ROOM_SUBFOLDERS) await fs.mkdir(join(roomsDir, folder, sub));
      const photos = await copyPhotosInto(join(roomsDir, folder), await checkPhotoPaths(input.photos));
      const room = roomFileSchema.parse({
        ...newRoomFile({
          id: this.newId(), name: input.name.trim() || folder, type: input.type, shape: input.shape, ceilingMm: input.ceilingMm,
          wallThicknessMm: this.options.wallThicknessMm(), createdAt: this.now().toISOString(), wallAFacesDeg: input.wallAFacesDeg,
        }),
        openings: input.openings,
        // FIX-01.2: once the room is made, fixed features are locked so they can't be knocked by accident.
        fixed: input.fixed.map((f) => ({ ...f, locked: true })),
        sockets: input.sockets,
        photos,
      });
      await writeFileAtomic(join(roomsDir, folder, ROOM_FILE), `${JSON.stringify(room, null, 2)}\n`);
      await takeBackup(project, this.now());
      const next = projectFileSchema.parse({ ...file, rooms: [...file.rooms, folder] });
      await writeFileAtomic(join(project, PROJECT_FILE), `${JSON.stringify(next, null, 2)}\n`);
      return this.summary(folder, room);
    });
  }

  /** ROOM-06.1: copies photos the person chose into the room; returns entries for the room file. */
  importPhotos(project: string, folder: string, paths: unknown): Promise<{ file: string }[]> {
    return this.options.serial(async () => copyPhotosInto(join(project, 'rooms', safeRoomFolder(folder)), await checkPhotoPaths(paths)));
  }

  /** REND-04.7: a reveal picture, in the project's renders/ folder. Never writes over an older one. */
  saveRender(project: string, name: string, png: unknown, into: string = RENDER_FOLDER): Promise<string> {
    return this.options.serial(async () => {
      // Only into a real plop. project.
      await this.readProject(project);
      return saveRenderInto(join(project, into), name, png);
    });
  }

  /** Where one of a room's photos is on disk. Throws for anything outside the room's photos/. */
  photoPath(project: string, folder: string, file: string): string {
    return photoPath(join(project, 'rooms', safeRoomFolder(folder)), file);
  }

  /** PHOTO-01: a room photo's own bytes, read only. Null when it isn't there any more. */
  async photo(project: string, folder: string, file: string): Promise<{ bytes: Uint8Array; type: string; lensMm: number | null } | null> {
    const path = this.photoPath(project, folder, file);
    try {
      const bytes = new Uint8Array(await fs.readFile(path));
      return { bytes, type: photoType(file), lensMm: lensOf(bytes) };
    } catch { return null; }
  }

  load(project: string, folder: string): Promise<RoomFile> {
    return this.options.serial(() => this.readRoom(project, folder));
  }

  /**
   * APP-03 / APP-04.3: saves a room. Saving the same thing again writes nothing; a real
   * change takes a backup of what was there first.
   */
  save(project: string, folder: string, input: unknown): Promise<RoomFile> {
    return this.options.serial(async () => {
      const room = roomFileSchema.parse(input);
      const current = await this.readRoom(project, folder);
      if (isDeepStrictEqual(current, room)) return current;
      await takeBackup(project, this.now());
      await writeFileAtomic(join(project, 'rooms', safeRoomFolder(folder), ROOM_FILE), `${JSON.stringify(room, null, 2)}\n`);
      return room;
    });
  }

  /** DECK-01.2: the room's steps, in their own file beside it. */
  story(project: string, folder: string): Promise<RoomStory | null> {
    return this.options.serial(() => readStory(join(project, 'rooms', safeRoomFolder(folder))));
  }
  saveStory(project: string, folder: string, story: unknown): Promise<void> {
    return this.options.serial(() => writeStory(join(project, 'rooms', safeRoomFolder(folder)), story));
  }

  /** DECK-01.7: runs `write` with a folder of a real plop. project. */
  into<T>(project: string, folder: string, write: (dir: string) => Promise<T>): Promise<T> {
    return this.options.serial(async () => { await this.readProject(project); return write(join(project, folder)); });
  }

  /** PROJ-06.5: the room's name and its folder change together. */
  rename(project: string, folder: string, typedName: string): Promise<RoomSummary> {
    return this.options.serial(async () => {
      const room = await this.readRoom(project, folder);
      const file = await this.readProject(project);
      const roomsDir = join(project, 'rooms');
      const others = (await fs.readdir(roomsDir)).filter((n) => !sameName(n, folder));
      const target = uniqueFolderName(cleanFolderName(typedName, room.name), others);
      if (target !== folder) {
        // A change of upper/lower case only needs a stop in between on Windows and Mac.
        const temp = `.${target}.renaming-${this.newId()}`;
        await fs.rename(join(roomsDir, folder), join(roomsDir, temp));
        await fs.rename(join(roomsDir, temp), join(roomsDir, target));
      }
      const renamed = roomFileSchema.parse({ ...room, name: typedName.trim() || room.name });
      await takeBackup(project, this.now());
      await this.writeRoom(project, target, renamed);
      await this.writeProject(project, { ...file, rooms: file.rooms.map((r) => (r === folder ? target : r)) });
      return this.summary(target, renamed);
    });
  }

  /** PROJ-06.6: copies the whole room as "Name (2)", straight after the original. */
  duplicate(project: string, folder: string): Promise<RoomSummary> {
    return this.options.serial(async () => {
      const room = await this.readRoom(project, folder);
      const file = await this.readProject(project);
      const roomsDir = join(project, 'rooms');
      const base = cleanFolderName(room.name);
      const target = uniqueFolderName(base, await fs.readdir(roomsDir));
      await fs.cp(join(roomsDir, folder), join(roomsDir, target), { recursive: true, errorOnExist: true, force: false });
      const copy = roomFileSchema.parse({ ...room, id: this.newId(), name: room.name + target.slice(base.length), createdAt: this.now().toISOString() });
      await this.writeRoom(project, target, copy);
      const at = file.rooms.indexOf(folder);
      const list = [...file.rooms];
      list.splice(at < 0 ? list.length : at + 1, 0, target);
      await this.writeProject(project, { ...file, rooms: list });
      return this.summary(target, copy);
    });
  }

  /** PROJ-06.7: the card goes at once; the folder goes to the Recycle Bin when Undo is no longer offered. */
  scheduleTrash(project: string, folder: string): void {
    safeRoomFolder(folder);
    this.cancelTrash(project, folder);
    const key = join(project, folder);
    const timer = setTimeout(() => void this.trashNow(key), this.options.undoWindowMs ?? 5000);
    this.pendingTrash.set(key, { project, folder, timer });
  }

  cancelTrash(project: string, folder: string): boolean {
    const key = join(project, folder);
    const pending = this.pendingTrash.get(key);
    if (pending) clearTimeout(pending.timer);
    return this.pendingTrash.delete(key);
  }

  private trashNow(key: string): Promise<void> {
    const pending = this.pendingTrash.get(key);
    if (!pending) return Promise.resolve();
    clearTimeout(pending.timer);
    this.pendingTrash.delete(key);
    const { project, folder } = pending;
    const work = this.options.serial(async () => {
      const file = await this.readProject(project);
      await takeBackup(project, this.now());
      await this.writeProject(project, { ...file, rooms: file.rooms.filter((r) => r !== folder) });
      await (this.options.trash ?? (() => Promise.resolve()))(join(project, 'rooms', folder));
    });
    // Remembered until done, so closing plop. mid-move still waits for it (flushTrash).
    this.trashing.add(work);
    void work.finally(() => this.trashing.delete(work)).catch(() => undefined);
    return work;
  }

  /** Called when plop. closes, so a pending Recycle Bin move still happens. */
  async flushTrash(): Promise<void> {
    await Promise.all([...[...this.pendingTrash.keys()].map((key) => this.trashNow(key)), ...this.trashing]);
  }
}
