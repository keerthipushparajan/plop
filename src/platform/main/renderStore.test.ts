import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { saveRenderInto } from './renderStore';

const png = (last: number) => Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, last]);

describe('saving a reveal picture', () => {
  it('REND-04.7 saves a PNG with a name that works everywhere, and never writes over an older one', async () => {
    const dir = join(await mkdtemp(join(tmpdir(), 'plop-render-')), 'renders');
    expect(await saveRenderInto(dir, 'Mum: "den" reveal, midday', png(1))).toBe('Mum den reveal, midday.png');
    expect(await saveRenderInto(dir, 'Mum: "den" reveal, midday', png(2))).toBe('Mum den reveal, midday (2).png');
    expect([...(await readFile(join(dir, 'Mum den reveal, midday.png')))]).toEqual([...png(1)]);
    expect((await readdir(dir)).length).toBe(2);
  });

  it('REND-04.7 refuses anything that is not a PNG', async () => {
    const dir = join(await mkdtemp(join(tmpdir(), 'plop-render-')), 'renders');
    await expect(saveRenderInto(dir, 'x', new Uint8Array([1, 2, 3]))).rejects.toThrow();
    await expect(saveRenderInto(dir, 'x', 'hello')).rejects.toThrow();
  });
});
