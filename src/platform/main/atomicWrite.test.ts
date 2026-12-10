import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeFileAtomic } from './atomicWrite';

describe('APP-03.2 saving never leaves a half-written file', () => {
  let dir: string;
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'plop-atomic-')); });
  afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

  it('APP-03.2 writes a new file and leaves no temporary files behind', async () => {
    const file = join(dir, 'nested', 'settings.json');
    await writeFileAtomic(file, '{"a":1}');
    expect(await readFile(file, 'utf8')).toBe('{"a":1}');
    expect(await readdir(join(dir, 'nested'))).toEqual(['settings.json']);
  });

  it('APP-03.2 replaces an existing file completely', async () => {
    const file = join(dir, 'settings.json');
    await writeFile(file, 'old contents that are longer than the new ones');
    await writeFileAtomic(file, 'new');
    expect(await readFile(file, 'utf8')).toBe('new');
  });

  it('APP-03.2 leaves what was there untouched, and no temporary file, if the save cannot finish', async () => {
    // A folder where the file should go makes the final step fail, like an interrupted save.
    const blocked = join(dir, 'room.plop.json');
    await writeFileAtomic(join(blocked, 'keep.txt'), 'keep');
    await expect(writeFileAtomic(blocked, 'new')).rejects.toThrow();
    expect(await readFile(join(blocked, 'keep.txt'), 'utf8')).toBe('keep');
    expect((await readdir(dir)).filter((n) => n.endsWith('.tmp'))).toEqual([]);
  });
});
