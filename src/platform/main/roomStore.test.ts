import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PROJECT_FILE, PROJECT_SCHEMA_VERSION } from '../../core/project';
import { ROOM_FILE, ROOM_SCHEMA_VERSION } from '../../core/room/schema';
import { ProjectStore } from './projectStore';
import { RoomStore } from './roomStore';

let base: string;
let projects: ProjectStore;
let rooms: RoomStore;
let project: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'plop-rooms-'));
  let clock = Date.parse('2026-12-10T10:00:00Z');
  let id = 0;
  const now = () => new Date((clock += 60_000));
  projects = new ProjectStore({ projectsRoot: () => join(base, 'PLOP Projects'), appData: join(base, 'appdata'), trash: async () => undefined, defaults: () => ({ unitSystem: 'metric', currency: 'INR' }), now, newId: () => `p-${++id}` });
  rooms = new RoomStore({ serial: (work) => projects.serial(work), wallThicknessMm: () => 120, now, newId: () => `r-${++id}` });
  project = (await projects.create('Our flat')).folder;
});
afterEach(async () => { await rm(base, { recursive: true, force: true }); });

const living = { name: 'Living room', type: 'living' as const, shape: { kind: 'rectangle' as const, lengthMm: 4200, widthMm: 3600 }, ceilingMm: 2400 };

describe('PROJ-06 rooms inside a project', () => {
  it('PROJ-06.1 each room is its own folder in rooms/, with photos/ and room.plop.json', async () => {
    const room = await rooms.create(project, living);
    expect(room.folder).toBe('Living room');
    expect(existsSync(join(project, 'rooms', 'Living room', 'photos'))).toBe(true);
    const file = JSON.parse(await readFile(join(project, 'rooms', 'Living room', ROOM_FILE), 'utf8'));
    expect(file).toMatchObject({ schemaVersion: ROOM_SCHEMA_VERSION, name: 'Living room', type: 'living', ceilingMm: 2400, wallThicknessMm: 120 });
    const projectFile = JSON.parse(await readFile(join(project, PROJECT_FILE), 'utf8'));
    expect(projectFile.rooms).toEqual(['Living room']);
    expect((await projects.list())[0]!.rooms).toBe(1);
  });

  it('PROJ-05.2 adding a room to a project from an older plop. backs its old file up first', async () => {
    const file = join(project, PROJECT_FILE);
    const old = { ...JSON.parse(await readFile(file, 'utf8')), schemaVersion: 1 };
    delete old.rates;
    await writeFile(file, JSON.stringify(old));
    await rooms.create(project, living);
    expect(JSON.parse(await readFile(file, 'utf8'))).toMatchObject({ schemaVersion: PROJECT_SCHEMA_VERSION, rates: {}, rooms: ['Living room'] });
    const [name] = await readdir(join(project, 'backups'));
    const kept = JSON.parse(await readFile(join(project, 'backups', name!), 'utf8'));
    expect(JSON.parse(kept.files[PROJECT_FILE])).toEqual(old);
  });

  it('lists rooms in the order they were added, with their floor area', async () => {
    await rooms.create(project, living);
    await rooms.create(project, { ...living, name: 'Bedroom', type: 'bedroom' });
    const list = await rooms.list(project);
    expect(list.map((r) => r.name)).toEqual(['Living room', 'Bedroom']);
    expect(list[0]!.areaMm2).toBe(4200 * 3600);
  });

  it('gives two rooms with the same name their own folders', async () => {
    await rooms.create(project, living);
    expect((await rooms.create(project, living)).folder).toBe('Living room (2)');
  });

  it('cleans room names that are not valid folder names', async () => {
    expect((await rooms.create(project, { ...living, name: 'Kids: room?' })).folder).toBe('Kids room');
  });

  it('refuses a room folder that is a path', async () => {
    await expect(rooms.load(project, '../../elsewhere')).rejects.toThrow();
  });

  it('refuses a room that is not a valid room', async () => {
    await expect(rooms.create(project, { ...living, ceilingMm: -5 })).rejects.toThrow();
  });
});

describe('APP-03 / APP-04 saving rooms', () => {
  it('saves a change and backs up what was there', async () => {
    const { folder } = await rooms.create(project, living);
    const room = await rooms.load(project, folder);
    const before = (await readdir(join(project, 'backups'))).length;
    await rooms.save(project, folder, { ...room, ceilingMm: 2700 });
    expect((await rooms.load(project, folder)).ceilingMm).toBe(2700);
    expect((await readdir(join(project, 'backups'))).length).toBe(before + 1);
  });

  it('APP-04.3 saving the same thing again writes no backup', async () => {
    const { folder } = await rooms.create(project, living);
    const room = await rooms.load(project, folder);
    const before = (await readdir(join(project, 'backups'))).length;
    await rooms.save(project, folder, room);
    expect((await readdir(join(project, 'backups'))).length).toBe(before);
  });

  it('refuses to save something that is not a room', async () => {
    const { folder } = await rooms.create(project, living);
    await expect(rooms.save(project, folder, { name: 'oops' })).rejects.toThrow();
  });
});

describe('ROOM-00 everything from the add-a-room steps is saved', () => {
  it('saves doors, features and sockets, locks fixed features (FIX-01.2) and copies photos in (ROOM-06.1)', async () => {
    const { writeFile } = await import('node:fs/promises');
    const photo = join(base, 'IMG_1.jpg');
    await writeFile(photo, 'a photo');
    const door = { id: 'd1', kind: 'door' as const, wall: 2, fromCornerMm: 300, widthMm: 900, heightMm: 2100, sillMm: 0, hinge: 'left' as const, swing: 'in' as const, glass: true, hidden: false, locked: false };
    const ac = { id: 'f1', kind: 'other' as const, name: 'AC unit', wall: 1, fromCornerMm: 0, widthMm: 900, depthMm: 250, heightMm: 300, fromFloorMm: 2100, outMm: 0, hidden: false, locked: false };
    const light = { id: 's1', kind: 'light' as const, count: 1, place: { on: 'ceiling' as const, alongMm: 2100, outMm: 1800 }, hidden: false, locked: false };
    const made = await rooms.create(project, { ...living, openings: [door], fixed: [ac], sockets: [light], photos: [photo, join(base, 'not-there.jpg')], wallAFacesDeg: 270 });
    const room = await rooms.load(project, made.folder);
    // ROOM-09.1: the direction given while adding the room is saved with it.
    expect(room.wallAFacesDeg).toBe(270);
    expect(room.openings).toEqual([door]);
    expect(room.fixed).toEqual([{ ...ac, locked: true }]);
    expect(room.sockets).toEqual([light]);
    expect(room.photos).toEqual([{ file: 'photos/IMG_1.jpg' }]);
    expect(await readFile(join(project, 'rooms', made.folder, 'photos', 'IMG_1.jpg'), 'utf8')).toBe('a photo');
    expect(await rooms.importPhotos(project, made.folder, [photo])).toEqual([{ file: 'photos/IMG_1.jpg' }]);
    expect(() => rooms.photoPath(project, made.folder, 'photos/../../x.jpg')).toThrow();
    // PHOTO-01: a photo's own bytes, only from the room's photos folder.
    await expect(rooms.photo(project, made.folder, 'photos/../../x.jpg')).rejects.toThrow();
    expect(await rooms.photo(project, made.folder, 'photos/gone.jpg')).toBeNull();
  });
});

describe('PROJ-06.5 to 06.7 rename, duplicate and Recycle Bin', () => {
  const projectRooms = async () => JSON.parse(await readFile(join(project, PROJECT_FILE), 'utf8')).rooms;

  it('PROJ-06.5 rename changes the name and the folder together, and same names get (2)', async () => {
    await rooms.create(project, living);
    await rooms.create(project, { ...living, name: 'Bedroom' });
    const renamed = await rooms.rename(project, 'Living room', 'Lounge');
    expect(renamed).toMatchObject({ folder: 'Lounge', name: 'Lounge' });
    expect(await projectRooms()).toEqual(['Lounge', 'Bedroom']);
    expect(existsSync(join(project, 'rooms', 'Living room'))).toBe(false);
    expect(JSON.parse(await readFile(join(project, 'rooms', 'Lounge', ROOM_FILE), 'utf8')).name).toBe('Lounge');
    expect((await rooms.rename(project, 'Lounge', 'bedroom')).folder).toBe('bedroom (2)');
  });

  it('PROJ-06.5 a change of upper/lower case only renames the folder too', async () => {
    await rooms.create(project, living);
    expect((await rooms.rename(project, 'Living room', 'Living Room')).folder).toBe('Living Room');
    expect(await readdir(join(project, 'rooms'))).toEqual(['Living Room']);
  });

  it('PROJ-06.6 duplicate copies everything as "Name (2)", straight after the original, with a new id', async () => {
    await rooms.create(project, living);
    await rooms.create(project, { ...living, name: 'Bedroom' });
    const copy = await rooms.duplicate(project, 'Living room');
    expect(copy).toMatchObject({ folder: 'Living room (2)', name: 'Living room (2)', areaMm2: 4200 * 3600 });
    expect(await projectRooms()).toEqual(['Living room', 'Living room (2)', 'Bedroom']);
    const a = JSON.parse(await readFile(join(project, 'rooms', 'Living room', ROOM_FILE), 'utf8'));
    const b = JSON.parse(await readFile(join(project, 'rooms', 'Living room (2)', ROOM_FILE), 'utf8'));
    expect(b.id).not.toBe(a.id);
    expect(b.shape).toEqual(a.shape);
    expect(existsSync(join(project, 'rooms', 'Living room (2)', 'photos'))).toBe(true);
  });

  it('PROJ-06.7 a binned room leaves the list at once, Undo brings it back, otherwise it goes to the bin', async () => {
    const binned: string[] = [];
    rooms = new RoomStore({ serial: (work) => projects.serial(work), wallThicknessMm: () => 120, trash: async (f) => { binned.push(f); }, undoWindowMs: 20 });
    await rooms.create(project, living);
    await rooms.create(project, { ...living, name: 'Bedroom' });

    rooms.scheduleTrash(project, 'Bedroom');
    expect((await rooms.list(project)).map((r) => r.name)).toEqual(['Living room']);
    expect(rooms.cancelTrash(project, 'Bedroom')).toBe(true);
    expect((await rooms.list(project)).map((r) => r.name)).toEqual(['Living room', 'Bedroom']);

    rooms.scheduleTrash(project, 'Bedroom');
    await new Promise((r) => setTimeout(r, 60));
    await rooms.flushTrash();
    expect(binned).toEqual([join(project, 'rooms', 'Bedroom')]);
    expect(await projectRooms()).toEqual(['Living room']);
  });

  it('PROJ-06.7 closing plop. during the Undo window still bins the room', async () => {
    const binned: string[] = [];
    rooms = new RoomStore({ serial: (work) => projects.serial(work), wallThicknessMm: () => 120, trash: async (f) => { binned.push(f); }, undoWindowMs: 60_000 });
    await rooms.create(project, living);
    rooms.scheduleTrash(project, 'Living room');
    await rooms.flushTrash();
    expect(binned).toHaveLength(1);
    expect(await projectRooms()).toEqual([]);
  });

  it('PROJ-06.7 closing plop. while a Recycle Bin move is under way waits for it to finish', async () => {
    const binned: string[] = [];
    const slowTrash = async (f: string) => { await new Promise((r) => setTimeout(r, 80)); binned.push(f); };
    rooms = new RoomStore({ serial: (work) => projects.serial(work), wallThicknessMm: () => 120, trash: slowTrash, undoWindowMs: 5 });
    await rooms.create(project, living);
    rooms.scheduleTrash(project, 'Living room');
    await new Promise((r) => setTimeout(r, 30)); // the Undo window has ended and the move has started
    await rooms.flushTrash();
    expect(binned).toHaveLength(1);
  });

  it('refuses a room folder that is really a path', async () => {
    await expect(rooms.rename(project, '../x', 'y')).rejects.toThrow();
    expect(() => rooms.scheduleTrash(project, '..')).toThrow();
  });
});

describe('room file upgrades (CLAUDE.md 7)', () => {
  it('PROJ-05.2 an old room (schema 1) opens with no products, after a backup is taken first', async () => {
    const { writeFile } = await import('node:fs/promises');
    await rooms.create(project, living);
    const fixture = await readFile(join(__dirname, '../../../tests/fixtures/rooms/room-v1.json'), 'utf8');
    await writeFile(join(project, 'rooms', 'Living room', ROOM_FILE), fixture);
    const before = (await readdir(join(project, 'backups')).catch(() => [] as string[])).length;
    const room = await rooms.load(project, 'Living room');
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.products).toEqual([]);
    const backups = await readdir(join(project, 'backups'));
    expect(backups.length).toBeGreaterThan(before);
    const newest = backups.sort().at(-1)!;
    const bundle = JSON.parse(await readFile(join(project, 'backups', newest), 'utf8'));
    expect(JSON.parse(bundle.files['rooms/Living room/room.plop.json']).schemaVersion).toBe(1);
    expect((await rooms.list(project))[0]!.productIds).toEqual([]);
  });
});
