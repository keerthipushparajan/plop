import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { noEdits, STORY_FILE, type RoomStory } from '../../core/deck/story';
import { restoreBackup, takeBackup, listBackups } from './backupStore';
import { readStory, writeStory } from './storyStore';

const story: RoomStory = { schemaVersion: 1, options: { first: { base: null, notes: [], deck: { ...noEdits(), off: ['paint'] } } } };
async function roomDir() {
  const dir = await mkdtemp(join(tmpdir(), 'plop-story-'));
  await writeFile(join(dir, 'room.plop.json'), '{}');
  return dir;
}

describe('DECK-01.2 the steps are kept beside the room', () => {
  it('DECK-01.2 comes back as it was saved; a room without any has none', async () => {
    const dir = await roomDir();
    expect(await readStory(dir)).toBeNull();
    await writeStory(dir, story);
    expect(await readStory(dir)).toEqual(story);
    expect((await readdir(dir)).sort()).toEqual(['room.plop.json', STORY_FILE]);
  });
  it('DECK-01.2 a damaged file never stops the room opening', async () => {
    const dir = await roomDir();
    await writeFile(join(dir, STORY_FILE), '{"schemaVersion":1,"opt');
    expect(await readStory(dir)).toBeNull();
  });
  it('DECK-01.2 one from a newer plop. is left alone (CLAUDE.md 7.4)', async () => {
    const dir = await roomDir(), newer = '{"schemaVersion":99}';
    await writeFile(join(dir, STORY_FILE), newer);
    await expect(writeStory(dir, story)).rejects.toThrow('newer');
    expect(await readFile(join(dir, STORY_FILE), 'utf8')).toBe(newer);
  });
  it('DECK-01.2 goes into the backups and comes back with them', async () => {
    const project = await mkdtemp(join(tmpdir(), 'plop-story-')), dir = join(project, 'rooms', 'Den');
    await mkdir(dir, { recursive: true });
    await writeFile(join(project, 'project.plop.json'), '{}');
    await writeFile(join(dir, 'room.plop.json'), '{}');
    await writeStory(dir, story);
    await takeBackup(project, new Date(2026, 11, 30));
    await writeStory(dir, { schemaVersion: 1, options: {} });
    await restoreBackup(project, (await listBackups(project))[0]!.file, new Date(2026, 11, 31), 'Our flat');
    expect(await readStory(dir)).toEqual(story);
  });
  it('DECK-01.2 is never written where there is no room', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'plop-story-'));
    await expect(writeStory(dir, story)).rejects.toThrow();
    expect(await readdir(dir)).toEqual([]);
  });
});
