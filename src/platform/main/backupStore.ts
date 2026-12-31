import { promises as fs } from 'node:fs';
import { dirname, join, normalize, relative, sep } from 'node:path';
import { z } from 'zod';
import { backupFileName, backupsToRemove, backupTime } from '../../core/backups';
import { STORY_FILE } from '../../core/deck/story';
import { PROJECT_FILE } from '../../core/project';
import { writeFileAtomic } from './atomicWrite';

// APP-04: a backup is one small text file holding every design file of a project at one
// moment (project.plop.json, and each room's room.plop.json and story.plop.json). Never pictures (APP-09).

const bundleSchema = z.object({
  kind: z.literal('plop-backup'),
  version: z.literal(1),
  savedAt: z.string(),
  /** Paths relative to the project folder, always with "/" (CLAUDE.md 6.4). */
  files: z.record(z.string(), z.string()),
});

export interface BackupInfo {
  file: string;
  savedAt: string;
}

async function designFiles(folder: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  try {
    files[PROJECT_FILE] = await fs.readFile(join(folder, PROJECT_FILE), 'utf8');
  } catch {
    return files;
  }
  const rooms = await fs.readdir(join(folder, 'rooms')).catch(() => [] as string[]);
  for (const room of rooms) {
    const file = join(folder, 'rooms', room, 'room.plop.json');
    const text = await fs.readFile(file, 'utf8').catch(() => null);
    if (text === null) continue;
    files[`rooms/${room}/room.plop.json`] = text;
    // DECK-01.2: the steps go with the room, so a restored room has its own story back.
    const story = await fs.readFile(join(folder, 'rooms', room, STORY_FILE), 'utf8').catch(() => null);
    if (story !== null) files[`rooms/${room}/${STORY_FILE}`] = story;
  }
  return files;
}

/** Copies the current design files into backups/, then tidies old backups. */
export async function takeBackup(folder: string, now: Date): Promise<void> {
  const files = await designFiles(folder);
  if (Object.keys(files).length === 0) return;
  const dir = join(folder, 'backups');
  await fs.mkdir(dir, { recursive: true });
  const bundle = { kind: 'plop-backup', version: 1, savedAt: now.toISOString(), files };
  await writeFileAtomic(join(dir, backupFileName(now)), JSON.stringify(bundle));
  const existing = await fs.readdir(dir);
  for (const old of backupsToRemove(existing, now)) await fs.rm(join(dir, old), { force: true });
}

/** APP-04.2: newest first. */
export async function listBackups(folder: string): Promise<BackupInfo[]> {
  const names = await fs.readdir(join(folder, 'backups')).catch(() => [] as string[]);
  return names
    .map((file) => ({ file, time: backupTime(file) }))
    .filter((b): b is { file: string; time: Date } => b.time !== null)
    .sort((a, b) => b.time.getTime() - a.time.getTime())
    .map((b) => ({ file: b.file, savedAt: b.time.toISOString() }));
}

/**
 * APP-04.2: puts a backup's design files back. The current state is backed up first, so a
 * restore can itself be undone by restoring that newer backup.
 */
export async function restoreBackup(folder: string, file: string, now: Date, keepName: string): Promise<void> {
  if (backupTime(file) === null || file.includes('/') || file.includes('\\')) throw new Error('Not a backup');
  const bundle = bundleSchema.parse(JSON.parse(await fs.readFile(join(folder, 'backups', file), 'utf8')));
  await takeBackup(folder, now);
  for (const [path, text] of Object.entries(bundle.files)) {
    const target = normalize(join(folder, ...path.split('/')));
    const rel = relative(folder, target);
    if (rel.startsWith('..') || rel.split(sep)[0] === 'backups') continue; // never write outside the project
    let contents = text;
    // The folder's name is the project's name (PROJ-02.1), so a restore keeps today's name.
    if (path === PROJECT_FILE) contents = `${JSON.stringify({ ...JSON.parse(text), name: keepName }, null, 2)}\n`;
    await fs.mkdir(dirname(target), { recursive: true });
    await writeFileAtomic(target, contents);
  }
}
