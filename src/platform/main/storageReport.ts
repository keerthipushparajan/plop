import { promises as fs } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { STORAGE_GROUPS, storageGroup, type StorageGroup } from '../../core/storage';

export type StorageReport = Record<StorageGroup | 'cache', number>;

async function walk(folder: string, visit: (path: string, bytes: number) => void): Promise<void> {
  const entries = await fs.readdir(folder, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) await walk(path, visit);
    else if (entry.isFile()) visit(path, (await fs.stat(path).catch(() => ({ size: 0 }))).size);
  }
}

export async function folderSize(folder: string): Promise<number> {
  let total = 0;
  await walk(folder, (_p, bytes) => { total += bytes; });
  return total;
}

/** APP-09.4: space used by the given projects, plus PLOP's own cache folders. */
export async function storageReport(projectFolders: readonly string[], cacheFolders: readonly string[]): Promise<StorageReport> {
  const report = Object.fromEntries([...STORAGE_GROUPS, 'cache'].map((g) => [g, 0])) as StorageReport;
  for (const project of projectFolders) {
    await walk(project, (path, bytes) => {
      report[storageGroup(relative(project, path).split(sep).join('/'))] += bytes;
    });
  }
  for (const cache of cacheFolders) report.cache += await folderSize(cache);
  return report;
}
