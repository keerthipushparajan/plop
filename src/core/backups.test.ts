import { describe, expect, it } from 'vitest';
import { backupFileName, backupsToRemove, backupTime } from './backups';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('APP-04.1 backups keep the last 10 saves plus one a day for 7 days', () => {
  it('APP-04.1 backup names are valid on Windows and read back to the same moment', () => {
    const time = new Date('2026-12-10T15:42:07.123Z');
    const name = backupFileName(time);
    expect(name).not.toMatch(/[<>:"/\\|?*]/);
    expect(backupTime(name)?.toISOString()).toBe(time.toISOString());
    expect(backupTime('notes.txt')).toBeNull();
  });

  it('APP-04.1 keeps everything while there are 10 or fewer', () => {
    const names = Array.from({ length: 10 }, (_, i) => backupFileName(at(10, 9, i)));
    expect(backupsToRemove(names, at(10, 12))).toEqual([]);
  });

  it('APP-04.1 keeps the newest 10 saves, and the newest of each of the last 7 days', () => {
    const today = Array.from({ length: 15 }, (_, i) => backupFileName(at(10, 9, i)));
    const earlierDays = [9, 8, 7, 6, 5, 4].flatMap((d) => [backupFileName(at(d, 10)), backupFileName(at(d, 18))]);
    const tooOld = [backupFileName(at(3, 18)), backupFileName(at(1, 9))];
    const removed = new Set(backupsToRemove([...today, ...earlierDays, ...tooOld], at(10, 12)));

    const kept = [...today, ...earlierDays, ...tooOld].filter((n) => !removed.has(n));
    expect(kept).toEqual(expect.arrayContaining(today.slice(5))); // newest 10 of today
    for (const d of [9, 8, 7, 6, 5, 4]) expect(kept).toContain(backupFileName(at(d, 18))); // newest of each day
    for (const d of [9, 8, 7, 6, 5, 4]) expect(removed).toContain(backupFileName(at(d, 10)));
    for (const old of tooOld) expect(removed).toContain(old);
    expect(kept).toHaveLength(16);
  });

  it('APP-04.1 ignores files that are not backups', () => {
    expect(backupsToRemove(['readme.txt', 'photo.jpg'], at(10, 12))).toEqual([]);
  });
});
