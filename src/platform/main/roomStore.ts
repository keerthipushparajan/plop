import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { cleanFolderName, uniqueFolderName } from '../../core/folderName';
import { PROJECT_FILE, projectFileSchema, type ProjectFile } from '../../core/project';
import { areaMm2 } from '../../core/room/geometry';
import { z } from 'zod';
import { fixedFeatureSchema, newRoomFile, openingSchema, ROOM_FILE, ROOM_TYPES, roomShapeSchema, ROOM_SUBFOLDERS, roomFileSchema, socketSchema, type RoomFile, type RoomSummary } from '../../core/room/schema';
import type { NewRoom } from '../../core/bridge';
import { checkPhotoPaths, copyPhotosInto, photoPath } from './photoStore';
import { writeFileAtomic } from './atomicWrite';
import { takeBackup } from './backupStore';

// Rooms inside a project (PROJ-06.1): each room is its own folder in the project's rooms/
// folder, holding room.plop.json and photos/. The project file lists room folders in order.

const newRoomSchema = z.object({
  name: z.string().max(200), type: z.enum(ROOM_TYPES), shape: roomShapeSchema, ceilingMm: z.number().finite().positive(),
  openings: z.array(openingSchema).default([]), fixed: z.array(fixedFeatureSchema).default([]), sockets: z.array(socketSchema).default([]),
  photos: z.array(z.string()).default([]),
});
export type { NewRoom };

export interface RoomStoreOptions {
  /** Runs work one at a time, shared with the project store so files never race. */
  serial: <T>(work: () => Promise<T>) => Promise<T>;
  wallThicknessMm: () => number;
  now?: () => Date;
  newId?: () => string;
}

/** A room folder name coming from the window must be a plain name, never a path. */
function safeRoomFolder(name: string): string {
  if (!name || cleanFolderName(name) !== name || name === '.' || name === '..') throw new Error('Not a room folder');
  return name;
}

export class RoomStore {
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(private readonly options: RoomStoreOptions) {
    this.now = options.now ?? (() => new Date());
    this.newId = options.newId ?? (() => crypto.randomUUID());
  }

  private async readProject(project: string): Promise<ProjectFile> {
    return projectFileSchema.parse(JSON.parse(await fs.readFile(join(project, PROJECT_FILE), 'utf8')));
  }

  private async readRoom(project: string, room: string): Promise<RoomFile> {
    const path = join(project, 'rooms', safeRoomFolder(room), ROOM_FILE);
    return roomFileSchema.parse(JSON.parse(await fs.readFile(path, 'utf8')));
  }

  private summary(folder: string, room: RoomFile): RoomSummary {
    return { folder, name: room.name, type: room.type, shape: room.shape, areaMm2: areaMm2(room.shape) };
  }

  /** PROJ-06.1: the project's rooms in order. A room whose folder has gone is skipped. */
  list(project: string): Promise<RoomSummary[]> {
    return this.options.serial(async () => {
      const file = await this.readProject(project);
      const rooms: RoomSummary[] = [];
      for (const folder of file.rooms) {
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
          wallThicknessMm: this.options.wallThicknessMm(), createdAt: this.now().toISOString(),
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

  /** Where one of a room's photos is on disk. Throws for anything outside the room's photos/. */
  photoPath(project: string, folder: string, file: string): string {
    return photoPath(join(project, 'rooms', safeRoomFolder(folder)), file);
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
}
