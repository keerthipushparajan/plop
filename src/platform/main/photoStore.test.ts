import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkPhotoPaths, copyPhotosInto, photoPath } from './photoStore';

let base: string;
beforeEach(async () => { base = await mkdtemp(join(tmpdir(), 'plop-photos-')); });
afterEach(async () => { await rm(base, { recursive: true, force: true }); });

describe('ROOM-06 room photos', () => {
  it('ROOM-06.1 copies photos into photos/ and leaves the originals alone', async () => {
    const original = join(base, 'IMG 001.JPG');
    await writeFile(original, 'picture one');
    const room = join(base, 'room');
    expect(await copyPhotosInto(room, [original])).toEqual([{ file: 'photos/IMG 001.jpg' }]);
    expect(await readFile(join(room, 'photos', 'IMG 001.jpg'), 'utf8')).toBe('picture one');
    expect(await readFile(original, 'utf8')).toBe('picture one');
  });

  it('APP-09.3 the same picture is stored once, even under another name; a different picture with the same name gets its own', async () => {
    const a = join(base, 'a.jpg');
    const copy = join(base, 'copy of a.jpg');
    await writeFile(a, 'same');
    await writeFile(copy, 'same');
    const room = join(base, 'room');
    expect(await copyPhotosInto(room, [a, copy])).toEqual([{ file: 'photos/a.jpg' }]);
    expect(await copyPhotosInto(room, [copy])).toEqual([{ file: 'photos/a.jpg' }]);
    const other = join(base, 'other');
    await rm(other, { force: true, recursive: true });
    await import('node:fs/promises').then((f) => f.mkdir(other));
    await writeFile(join(other, 'a.jpg'), 'different');
    expect(await copyPhotosInto(room, [join(other, 'a.jpg')])).toEqual([{ file: 'photos/a (2).jpg' }]);
    expect((await readdir(join(room, 'photos'))).sort()).toEqual(['a (2).jpg', 'a.jpg']);
  });

  it('ROOM-06.1 only takes real picture files the person chose', async () => {
    await writeFile(join(base, 'notes.txt'), 'x');
    await writeFile(join(base, 'p.png'), 'x');
    expect(await checkPhotoPaths([join(base, 'notes.txt'), join(base, 'p.png'), join(base, 'missing.jpg'), 'relative.jpg', 42])).toEqual([join(base, 'p.png')]);
    await expect(checkPhotoPaths('nope')).rejects.toThrow();
  });

  it('photo entries from a room file cannot point outside the room', () => {
    expect(photoPath(join(base, 'room'), 'photos/a.jpg')).toBe(join(base, 'room', 'photos', 'a.jpg'));
    expect(() => photoPath(base, 'photos/../../secret.jpg')).toThrow();
    expect(() => photoPath(base, '../a.jpg')).toThrow();
    expect(() => photoPath(base, 'photos/a.exe')).toThrow();
  });
});
