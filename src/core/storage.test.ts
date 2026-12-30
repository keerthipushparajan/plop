import { describe, expect, it } from 'vitest';
import { formatBytes, storageGroup } from './storage';

describe('APP-09.4 Storage page groups and sizes', () => {
  it('APP-09.4 sorts project files into photos, design files, backups and deliverables', () => {
    expect(storageGroup('project.plop.json')).toBe('design');
    expect(storageGroup('rooms/Kitchen/room.plop.json')).toBe('design');
    expect(storageGroup('rooms/Kitchen/photos/IMG_0001.JPG')).toBe('photos');
    expect(storageGroup('renders/Kitchen reveal.png')).toBe('deliverables');
    expect(storageGroup('rooms/Kitchen/textures/tiles.png')).toBe('photos');
    expect(storageGroup('backups/2026-12-10T10-00-00.000Z.plop-backup.json')).toBe('backups');
    expect(storageGroup('deliverables/Before and after.jpg')).toBe('deliverables');
  });
  it('APP-09.4 sizes read naturally', () => {
    expect(formatBytes(0)).toBe('0 bytes');
    expect(formatBytes(1023)).toBe('1023 bytes');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(3.4 * 1024 * 1024)).toBe('3.4 MB');
    expect(formatBytes(500 * 1024 * 1024)).toBe('500 MB');
    expect(formatBytes(1.25 * 1024 ** 3)).toBe('1.3 GB');
  });
});
