import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { storageReport } from './storageReport';

describe('APP-09.4 how much space plop. uses', () => {
  let base: string;
  beforeEach(async () => { base = await mkdtemp(join(tmpdir(), 'plop-storage-')); });
  afterEach(async () => { await rm(base, { recursive: true, force: true }); });

  it('APP-09.4 adds up photos, design files, backups, deliverables and cache', async () => {
    const p = join(base, 'Our flat');
    await mkdir(join(p, 'rooms', 'Kitchen', 'photos'), { recursive: true });
    await mkdir(join(p, 'backups'));
    await mkdir(join(p, 'deliverables'));
    await writeFile(join(p, 'project.plop.json'), 'x'.repeat(100));
    await writeFile(join(p, 'rooms', 'Kitchen', 'room.plop.json'), 'x'.repeat(50));
    await writeFile(join(p, 'rooms', 'Kitchen', 'photos', 'a.jpg'), 'x'.repeat(1000));
    await writeFile(join(p, 'backups', 'b.plop-backup.json'), 'x'.repeat(30));
    await writeFile(join(p, 'deliverables', 'costs.xlsx'), 'x'.repeat(7));
    const cache = join(base, 'cache');
    await mkdir(join(cache, 'thumbs'), { recursive: true });
    await writeFile(join(cache, 'thumbs', 't.png'), 'x'.repeat(5));

    expect(await storageReport([p, join(base, 'missing project')], [cache, join(base, 'no cache')])).toEqual({
      photos: 1000, design: 150, backups: 30, deliverables: 7, cache: 5,
    });
  });
});
