import { promises as fs } from 'node:fs';
import { join, parse } from 'node:path';
import { cleanFolderName, uniqueFolderName } from '../../core/folderName';
import { writeFileAtomic } from './atomicWrite';

// REND-04.7: reveal pictures the person chose to save, in the project's renders/ folder.

export const RENDER_FOLDER = 'renders';
const MAX_BYTES = 60 * 1024 * 1024;
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Saves the picture under a name nothing else has yet; gives that file name. */
export async function saveRenderInto(dir: string, name: string, png: unknown): Promise<string> {
  if (!(png instanceof Uint8Array) || png.length > MAX_BYTES || PNG.some((b, i) => png[i] !== b)) throw new Error('Not a picture');
  await fs.mkdir(dir, { recursive: true });
  const taken = (await fs.readdir(dir)).map((n) => parse(n).name);
  const file = `${uniqueFolderName(cleanFolderName(name, 'reveal'), taken)}.png`;
  await writeFileAtomic(join(dir, file), png);
  return file;
}
