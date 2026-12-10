import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PROJECT_FILE } from '../../core/project';
import { ROOM_FILE } from '../../core/room/schema';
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
    expect(file).toMatchObject({ schemaVersion: 1, name: 'Living room', type: 'living', ceilingMm: 2400, wallThicknessMm: 120 });
    const projectFile = JSON.parse(await readFile(join(project, PROJECT_FILE), 'utf8'));
    expect(projectFile.rooms).toEqual(['Living room']);
    expect((await projects.list())[0]!.rooms).toBe(1);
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
    const door = { id: 'd1', kind: 'door' as const, wall: 2, fromCornerMm: 300, widthMm: 900, heightMm: 2100, sillMm: 0, hinge: 'left' as const, swing: 'in' as const, hidden: false, locked: false };
    const ac = { id: 'f1', kind: 'other' as const, name: 'AC unit', wall: 1, fromCornerMm: 0, widthMm: 900, depthMm: 250, heightMm: 300, fromFloorMm: 2100, hidden: false, locked: false };
    const light = { id: 's1', kind: 'light' as const, count: 1, place: { on: 'ceiling' as const, alongMm: 2100, outMm: 1800 }, hidden: false, locked: false };
    const made = await rooms.create(project, { ...living, openings: [door], fixed: [ac], sockets: [light], photos: [photo, join(base, 'not-there.jpg')] });
    const room = await rooms.load(project, made.folder);
    expect(room.openings).toEqual([door]);
    expect(room.fixed).toEqual([{ ...ac, locked: true }]);
    expect(room.sockets).toEqual([light]);
    expect(room.photos).toEqual([{ file: 'photos/IMG_1.jpg' }]);
    expect(await readFile(join(project, 'rooms', made.folder, 'photos', 'IMG_1.jpg'), 'utf8')).toBe('a photo');
    expect(await rooms.importPhotos(project, made.folder, [photo])).toEqual([{ file: 'photos/IMG_1.jpg' }]);
    expect(() => rooms.photoPath(project, made.folder, 'photos/../../x.jpg')).toThrow();
  });
});
