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
