import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PROJECT_FILE, PROJECT_SCHEMA_VERSION } from '../../core/project';
import { ProjectStore } from './projectStore';

let base: string;
let root: string;
let trashed: string[];
let clock: number;
let store: ProjectStore;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'plop-store-'));
  root = join(base, 'PLOP Projects');
  trashed = [];
  clock = Date.parse('2026-12-10T10:00:00Z');
  let id = 0;
  store = new ProjectStore({
    projectsRoot: () => root,
    appData: join(base, 'appdata'),
    trash: async (folder) => {
      const bin = join(base, 'bin');
      await mkdir(bin, { recursive: true });
      await rename(folder, join(bin, `${trashed.length}`));
      trashed.push(folder);
    },
    defaults: () => ({ unitSystem: 'metric', currency: 'INR' }),
    now: () => new Date((clock += 60_000)),
    newId: () => `id-${++id}`,
  });
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(base, { recursive: true, force: true });
});

const readJson = async (folder: string) => JSON.parse(await readFile(join(folder, PROJECT_FILE), 'utf8'));

describe('PROJ-01 create a project', () => {
  it('PROJ-01.1 creates a safely named folder with the standard subfolders and project file', async () => {
    const p = await store.create('Our flat: "new"');
    expect(p.folder).toBe(join(root, 'Our flat new'));
    expect((await readdir(p.folder)).sort()).toEqual(['backups', 'deliverables', PROJECT_FILE, 'rooms'].sort());
    const file = await readJson(p.folder);
    expect(file).toMatchObject({ schemaVersion: PROJECT_SCHEMA_VERSION, name: 'Our flat new', unitSystem: 'metric', currency: 'INR', rooms: [] });
  });

  it('PROJ-01.2 a second project with the same name gets " (2)"', async () => {
    await store.create('Our flat');
    const second = await store.create('our flat');
    expect(second.folder).toBe(join(root, 'our flat (2)'));
    expect(second.name).toBe('our flat (2)');
  });
});

describe('APP-01 Home list', () => {
  it('APP-01.2 lists projects, and opening one moves it to the front', async () => {
    const a = await store.create('A');
    await store.create('B');
    await store.open(a.folder);
    const list = (await store.list()).sort((x, y) => y.lastOpenedAt.localeCompare(x.lastOpenedAt));
    expect(list.map((p) => p.name)).toEqual(['A', 'B']);
  });

  it('APP-01.2 finds projects copied into the projects folder by hand', async () => {
    const p = await store.create('Original');
    const copy = join(root, 'Copied by hand');
    await mkdir(copy);
    await writeFile(join(copy, PROJECT_FILE), JSON.stringify({ ...(await readJson(p.folder)), id: 'x', name: 'Copied by hand' }));
    expect((await store.list()).map((x) => x.name).sort()).toEqual(['Copied by hand', 'Original']);
  });

  it('APP-01.3 a folder that has gone missing shows as missing, and can be found again', async () => {
    const p = await store.create('Old flat');
    const moved = join(base, 'elsewhere', 'Old flat');
    await mkdir(join(base, 'elsewhere'));
    await rename(p.folder, moved);
    expect((await store.list()).find((x) => x.folder === p.folder)?.missing).toBe(true);
    const found = await store.locate(p.folder, moved);
    expect(found).toMatchObject({ folder: moved, missing: false, name: 'Old flat' });
    expect((await store.list()).map((x) => x.folder)).toEqual([moved]);
  });

  it('APP-01.3 locating a folder that is not a plop. project is refused', async () => {
    const p = await store.create('Old flat');
    await mkdir(join(base, 'random'));
    expect(await store.locate(p.folder, join(base, 'random'))).toBeNull();
  });

  it('APP-01.3 and APP-07.3 "Remove from list" deletes nothing, and Undo brings it back', async () => {
    const p = await store.create('Old flat');
    await rm(p.folder, { recursive: true });
    const entry = await store.forget(p.folder);
    expect(await store.list()).toEqual([]);
    await store.remember(entry!);
    expect((await store.list())[0]?.folder).toBe(p.folder);
  });
});

describe('PROJ-02 rename and duplicate', () => {
  it('PROJ-02.1 renaming changes the name and the folder together', async () => {
    const p = await store.create('Our flat');
    const r = await store.rename(p.folder, 'Chennai flat');
    expect(r.folder).toBe(join(root, 'Chennai flat'));
    expect(existsSync(p.folder)).toBe(false);
    expect((await readJson(r.folder)).name).toBe('Chennai flat');
    expect((await store.list()).map((x) => x.name)).toEqual(['Chennai flat']);
  });

  it('PROJ-02.1 renaming only the upper/lower case works', async () => {
    const p = await store.create('our flat');
    const r = await store.rename(p.folder, 'Our Flat');
    expect(r.name).toBe('Our Flat');
    expect(await readdir(root)).toEqual(['Our Flat']);
  });

  it('PROJ-02.1 renaming to a taken name adds " (2)"', async () => {
    await store.create('Studio');
    const p = await store.create('Flat');
    expect((await store.rename(p.folder, 'studio')).name).toBe('studio (2)');
  });

  it('PROJ-02.2 duplicating copies everything except backups', async () => {
    const p = await store.create('Our flat');
    await writeFile(join(p.folder, 'backups', 'old.json'), '{}');
    await mkdir(join(p.folder, 'rooms', 'Kitchen'));
    await writeFile(join(p.folder, 'rooms', 'Kitchen', 'room.plop.json'), '{}');
    const copy = await store.duplicate(p.folder);
    expect(copy.name).toBe('Our flat (2)');
    expect(await readdir(join(copy.folder, 'rooms'))).toEqual(['Kitchen']);
    expect(await readdir(join(copy.folder, 'backups'))).toEqual([]);
    expect((await readJson(copy.folder)).id).not.toBe((await readJson(p.folder)).id);
  });
});

describe('APP-05.1 project details', () => {
  it('APP-05.1 a project keeps its own unit and currency', async () => {
    const p = await store.create('Our flat');
    const updated = await store.updateDetails(p.folder, { unitSystem: 'imperial', currency: 'GBP', rates: {} });
    expect(updated).toMatchObject({ unitSystem: 'imperial', currency: 'GBP' });
    expect(await readJson(p.folder)).toMatchObject({ unitSystem: 'imperial', currency: 'GBP' });
  });
  it('APP-05.1 an unknown currency is refused and nothing changes', async () => {
    const p = await store.create('Our flat');
    await expect(store.updateDetails(p.folder, { unitSystem: 'metric', currency: 'XXX', rates: {} })).rejects.toThrow();
    expect((await readJson(p.folder)).currency).toBe('INR');
  });
});

describe('APP-05.3 exchange rates', () => {
  it('APP-05.3 a project keeps the rates typed for it, and refuses one it cannot read', async () => {
    const p = await store.create('Our flat');
    const rates = { INR: { one: 'GBP', equals: '120' } };
    expect(await store.updateDetails(p.folder, { unitSystem: 'metric', currency: 'GBP', rates })).toMatchObject({ currency: 'GBP', rates });
    expect((await store.list())[0]).toMatchObject({ rates });
    await expect(store.updateDetails(p.folder, { unitSystem: 'metric', currency: 'USD', rates: { INR: { one: 'USD', equals: 'lots' } } })).rejects.toThrow();
    expect(await readJson(p.folder)).toMatchObject({ currency: 'GBP', rates });
  });
});

describe('PROJ-03 and APP-07.3 Recycle Bin with Undo', () => {
  it('PROJ-03.1 the folder goes to the Recycle Bin after the Undo window, never deleted permanently', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const p = await store.create('Our flat');
    store.scheduleTrash(p.folder, 5000);
    expect(await store.list()).toEqual([]);
    expect(existsSync(p.folder)).toBe(true);
    await vi.advanceTimersByTimeAsync(5000);
    await store.list();
    expect(trashed).toEqual([p.folder]);
    expect(existsSync(p.folder)).toBe(false);
  });

  it('APP-07.3 Undo within the window leaves the project exactly as it was', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const p = await store.create('Our flat');
    store.scheduleTrash(p.folder, 5000);
    expect(store.cancelTrash(p.folder)).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(trashed).toEqual([]);
    expect((await store.list()).map((x) => x.folder)).toEqual([p.folder]);
  });

  it('PROJ-03.1 closing plop. during the Undo window still moves it to the Recycle Bin', async () => {
    const p = await store.create('Our flat');
    store.scheduleTrash(p.folder, 60_000);
    await store.flushTrash();
    expect(trashed).toEqual([p.folder]);
  });
});

describe('APP-04 backups', () => {
  it('APP-04.1 each change to a project keeps a text-only backup of what was there before', async () => {
    const p = await store.create('Our flat');
    expect(await store.backups(p.folder)).toEqual([]);
    await store.updateDetails(p.folder, { unitSystem: 'imperial', currency: 'GBP', rates: {} });
    await store.updateDetails(p.folder, { unitSystem: 'metric', currency: 'EUR', rates: {} });
    const list = await store.backups(p.folder);
    expect(list).toHaveLength(2);
    for (const name of await readdir(join(p.folder, 'backups'))) expect(name.endsWith('.plop-backup.json')).toBe(true);
  });

  it('APP-04.1 saving the same thing again makes no new backup', async () => {
    const p = await store.create('Our flat');
    await store.updateDetails(p.folder, { unitSystem: 'metric', currency: 'INR', rates: {} });
    expect(await store.backups(p.folder)).toEqual([]);
  });

  it('APP-04.2 restoring puts the old design back, and is itself undoable', async () => {
    const p = await store.create('Our flat');
    await store.updateDetails(p.folder, { unitSystem: 'imperial', currency: 'GBP', rates: {} });
    const [beforeChange] = await store.backups(p.folder);
    const restored = await store.restore(p.folder, beforeChange!.file);
    expect(restored).toMatchObject({ unitSystem: 'metric', currency: 'INR', name: 'Our flat' });
    const after = await store.backups(p.folder);
    expect(after).toHaveLength(2);
    const undone = await store.restore(p.folder, after[0]!.file);
    expect(undone).toMatchObject({ unitSystem: 'imperial', currency: 'GBP' });
  });

  it('APP-04.2 restoring keeps the project name that matches its folder', async () => {
    const p = await store.create('Our flat');
    await store.updateDetails(p.folder, { unitSystem: 'imperial', currency: 'GBP', rates: {} });
    const renamed = await store.rename(p.folder, 'Chennai flat');
    const oldest = (await store.backups(renamed.folder)).at(-1)!;
    expect((await store.restore(renamed.folder, oldest.file)).name).toBe('Chennai flat');
  });

  it('APP-04.2 a backup name that tries to leave the folder is refused', async () => {
    const p = await store.create('Our flat');
    await expect(store.restore(p.folder, '../../settings.json')).rejects.toThrow();
  });
});

describe('PROJ-05 projects from other versions', () => {
  it('PROJ-05.2 a project saved by this version (format 1, kept as a fixture forever) opens', async () => {
    const folder = join(root, 'Fixture flat');
    await mkdir(join(folder, 'rooms'), { recursive: true });
    await writeFile(join(folder, PROJECT_FILE), await readFile(join(__dirname, '../../../tests/fixtures/projects/v1/project.plop.json'), 'utf8'));
    const list = await store.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: 'Fixture flat', missing: false, tooNew: false, currency: 'INR' });
    expect((await store.open(folder)).name).toBe('Fixture flat');
    // Looking changes nothing; the first real change backs the old file up first, a rename included.
    expect(await store.backups(folder)).toEqual([]);
    const renamed = await store.rename(folder, 'Fixture home');
    const [backup] = await store.backups(renamed.folder);
    expect((await readJson(renamed.folder)).schemaVersion).toBe(PROJECT_SCHEMA_VERSION);
    expect((await store.restore(renamed.folder, backup!.file)).name).toBe('Fixture home');
  });

  it('PROJ-05.3 a project from a newer plop. is shown, refused politely, and never changed', async () => {
    const folder = join(root, 'From the future');
    await mkdir(folder, { recursive: true });
    const text = JSON.stringify({ schemaVersion: 99, name: 'From the future', somethingNew: true });
    await writeFile(join(folder, PROJECT_FILE), text);
    const [card] = await store.list();
    expect(card).toMatchObject({ tooNew: true, missing: false });
    await expect(store.open(folder)).rejects.toThrow('newer');
    await expect(store.rename(folder, 'x')).rejects.toThrow();
    expect(await readFile(join(folder, PROJECT_FILE), 'utf8')).toBe(text);
  });
});
