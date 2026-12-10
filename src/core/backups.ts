// APP-04: which backups to keep. Backups are small text files named by the moment they
// were taken. Keep the newest 10, plus the newest one from each of the last 7 days.

export const KEEP_RECENT = 10;
export const KEEP_DAYS = 7;
export const BACKUP_SUFFIX = '.plop-backup.json';

/** A file name that sorts by time and is valid on Windows and Mac (no colons). */
export function backupFileName(at: Date): string {
  return `${at.toISOString().replace(/:/g, '-')}${BACKUP_SUFFIX}`;
}

/** Reads the time back out of a backup's file name; null for anything else. */
export function backupTime(fileName: string): Date | null {
  if (!fileName.endsWith(BACKUP_SUFFIX)) return null;
  const stamp = fileName.slice(0, -BACKUP_SUFFIX.length);
  const iso = stamp.replace(/^(\d{4}-\d{2}-\d{2}T\d{2})-(\d{2})-(\d{2}(?:\.\d+)?Z)$/, '$1:$2:$3');
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : time;
}

/** Returns the backup file names to delete. Days are counted in the computer's time zone. */
export function backupsToRemove(fileNames: readonly string[], now: Date): string[] {
  const dated = fileNames
    .map((name) => ({ name, time: backupTime(name) }))
    .filter((b): b is { name: string; time: Date } => b.time !== null)
    .sort((a, b) => b.time.getTime() - a.time.getTime());
  const keep = new Set(dated.slice(0, KEEP_RECENT).map((b) => b.name));
  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const oldestDay = today - (KEEP_DAYS - 1) * 86_400_000;
  const seenDays = new Set<string>();
  for (const b of dated) {
    if (b.time.getTime() < oldestDay) continue;
    const key = dayKey(b.time);
    if (!seenDays.has(key)) {
      seenDays.add(key);
      keep.add(b.name);
    }
  }
  return dated.filter((b) => !keep.has(b.name)).map((b) => b.name);
}
