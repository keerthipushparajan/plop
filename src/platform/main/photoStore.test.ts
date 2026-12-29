import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkPhotoPaths, copyPhotosInto, photoPath, saveTakenPhoto } from './photoStore';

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

describe('PROD-01.9 pasted photos', () => {
  it('a pasted picture is saved once into the cache folder; other kinds and huge ones are refused', async () => {
    const { mkdtempSync, readdirSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join: j } = await import('node:path');
    const { savePastedPhoto, MAX_PASTED_BYTES } = await import('./photoStore');
    const dir = j(mkdtempSync(j(tmpdir(), 'plop-paste-')), 'pasted');
    const bytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    const a = await savePastedPhoto(dir, bytes, 'image/png');
    const b = await savePastedPhoto(dir, bytes, 'image/png');
    expect(a).toMatch(/pasted [0-9a-f]{16}\.png$/);
    expect(b).toBe(a);
    expect(readdirSync(dir)).toHaveLength(1);
    expect(await savePastedPhoto(dir, bytes, 'image/gif')).toBeNull();
    expect(await savePastedPhoto(dir, 'not bytes', 'image/png')).toBeNull();
    expect(await savePastedPhoto(dir, new Uint8Array(MAX_PASTED_BYTES + 1), 'image/png')).toBeNull();
  });
});

describe('ROOM-06.3 pictures taken with the camera', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const now = new Date(2026, 11, 26, 9, 5, 7);
  it('keeps a JPEG, named by when it was taken; two in the same second both stay', async () => {
    const one = await saveTakenPhoto(base, jpeg, now);
    const two = await saveTakenPhoto(base, jpeg, now);
    expect(one).toBe(join(base, 'Camera 2026-12-26 09.05.07.jpg'));
    expect(two).not.toBe(one);
    expect(await checkPhotoPaths([one, two])).toHaveLength(2);
  });
  it('refuses anything that is not a JPEG', async () => {
    expect(await saveTakenPhoto(base, new Uint8Array([1, 2, 3, 4, 5]), now)).toBeNull();
    expect(await saveTakenPhoto(base, 'text', now)).toBeNull();
    expect(await readdir(base)).toEqual([]);
  });
});
