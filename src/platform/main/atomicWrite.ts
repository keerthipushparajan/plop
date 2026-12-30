import { promises as fs } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { randomUUID } from 'node:crypto';

/**
 * Writes a file so that it is either the old version or the complete new version, never
 * half-written (CLAUDE.md 4.3): write a temporary file next to it, flush it to disk, then
 * rename it over the old one. Rename is atomic on the same drive on Windows and Mac.
 */
export async function writeFileAtomic(filePath: string, contents: string | Uint8Array): Promise<void> {
  const dir = dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const temp = join(dir, `.${basename(filePath)}.${randomUUID()}.tmp`);
  const handle = await fs.open(temp, 'w');
  try {
    await (typeof contents === 'string' ? handle.writeFile(contents, 'utf8') : handle.writeFile(contents));
    await handle.sync();
  } finally {
    await handle.close();
  }
  try {
    await fs.rename(temp, filePath);
  } catch (error) {
    await fs.rm(temp, { force: true });
    throw error;
  }
}
