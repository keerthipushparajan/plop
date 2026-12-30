import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { basename, extname, isAbsolute, join, parse } from 'node:path';
import { cleanFolderName, uniqueFolderName } from '../../core/folderName';

// ROOM-06.1: room photos are copied into the room's photos/ folder; the originals are never
// touched. APP-09.3: the same picture is never stored twice in a room, so each copy is
// matched by a fingerprint of its content, not by its name.

export const PHOTO_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
export const PHOTO_FOLDER = 'photos';

const isPhotoName = (name: string) => (PHOTO_EXTENSIONS as readonly string[]).includes(extname(name).toLowerCase());

/** Only real picture files the person chose: absolute paths to existing files with a photo extension. */
export async function checkPhotoPaths(input: unknown): Promise<string[]> {
  if (!Array.isArray(input)) throw new Error('Expected a list of photos');
  const ok: string[] = [];
  for (const path of input) {
    if (typeof path !== 'string' || !isAbsolute(path) || !isPhotoName(path)) continue;
    const stat = await fs.stat(path).catch(() => null);
    if (stat?.isFile()) ok.push(path);
  }
  return ok;
}

// PROD-05: adding many products copies many photos, and each copy compares against every photo
// already there. Fingerprints are remembered by path, size and change time, so each picture is
// read once per run of plop. instead of once per product added.
const prints = new Map<string, string>();
async function fingerprint(path: string): Promise<string> {
  const stat = await fs.stat(path);
  const key = `${path}|${stat.size}|${stat.mtimeMs}`;
  const known = prints.get(key);
  if (known) return known;
  const print = createHash('sha256').update(await fs.readFile(path)).digest('hex');
  if (prints.size > 5000) prints.clear();
  prints.set(key, print);
  return print;
}

/**
 * Copies photos into `roomDir/photos/` and returns their paths relative to the room folder
 * (always with "/", CLAUDE.md 6.4). A photo already there (same content) is reused.
 */
export async function copyPhotosInto(roomDir: string, paths: string[]): Promise<{ file: string }[]> {
  const dir = join(roomDir, PHOTO_FOLDER);
  await fs.mkdir(dir, { recursive: true });
  const names = await fs.readdir(dir);
  const known = new Map<string, string>();
  for (const name of names) if (isPhotoName(name)) known.set(await fingerprint(join(dir, name)), name);
  const result: { file: string }[] = [];
  for (const path of paths) {
    const print = await fingerprint(path);
    let name = known.get(print);
    if (!name) {
      // "a (2).jpg", not "a.jpg (2)": names are made unique without their extension.
      const stem = cleanFolderName(parse(basename(path)).name, 'photo');
      name = uniqueFolderName(stem, names.map((n) => parse(n).name)) + extname(path).toLowerCase();
      await fs.copyFile(path, join(dir, name));
      names.push(name);
      known.set(print, name);
    }
    const file = `${PHOTO_FOLDER}/${name}`;
    if (!result.some((r) => r.file === file)) result.push({ file });
  }
  return result;
}

/** A photo entry from a room file must stay inside that room's photos/ folder. */
export function photoPath(roomDir: string, file: string): string {
  const [folder, name, ...rest] = file.split('/');
  if (folder !== PHOTO_FOLDER || !name || rest.length || cleanFolderName(name) !== name || !isPhotoName(name)) throw new Error('Not a room photo');
  return join(roomDir, PHOTO_FOLDER, name);
}

/** The kind of picture a photo file is, by its name. */
export const photoType = (file: string) => Object.keys(PASTED_TYPES).find((type) => PASTED_TYPES[type] === extname(file).toLowerCase()) ?? 'image/jpeg';

/** PROD-01.9: pasted pictures larger than this are refused. */
export const MAX_PASTED_BYTES = 40 * 1024 * 1024;
const PASTED_TYPES: Record<string, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };

/**
 * PROD-01.9: a picture pasted from the clipboard (copied from a web page or another app) has no
 * file of its own, so it is written into `dir` (PLOP's own cache, APP-09.2), named by its
 * content so pasting the same picture twice keeps one file. Returns its path, or null when it
 * isn't a PNG, JPEG or WebP picture or is too big. Adding the product then copies it into the
 * library as usual.
 */
export async function savePastedPhoto(dir: string, bytes: unknown, type: unknown): Promise<string | null> {
  if (!(bytes instanceof Uint8Array) || typeof type !== 'string') return null;
  const ext = PASTED_TYPES[type.toLowerCase()];
  if (!ext || bytes.length === 0 || bytes.length > MAX_PASTED_BYTES) return null;
  await fs.mkdir(dir, { recursive: true });
  const path = join(dir, `pasted ${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}${ext}`);
  const exists = await fs.stat(path).then(() => true, () => false);
  if (!exists) await fs.writeFile(path, bytes);
  return path;
}

/**
 * ROOM-06.3: a picture just taken with the camera, kept in `dir` (PLOP's own cache) until it is
 * copied into the room like any chosen photo. Named by when it was taken, in local time.
 */
export async function saveTakenPhoto(dir: string, jpeg: unknown, now: Date): Promise<string | null> {
  if (!(jpeg instanceof Uint8Array) || jpeg.length < 4 || jpeg.length > MAX_PASTED_BYTES) return null;
  // Every JPEG starts with these three bytes.
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) return null;
  const two = (n: number) => String(n).padStart(2, '0');
  const stem = `Camera ${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}.${two(now.getSeconds())}`;
  await fs.mkdir(dir, { recursive: true });
  const names = (await fs.readdir(dir)).map((n) => parse(n).name);
  const path = join(dir, `${uniqueFolderName(stem, names)}.jpg`);
  await fs.writeFile(path, jpeg);
  return path;
}
