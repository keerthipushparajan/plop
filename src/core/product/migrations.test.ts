import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { upgradeLibrary } from './migrations';
import { LIBRARY_SCHEMA_VERSION, libraryFileSchema } from './schema';

describe('library migrations (CLAUDE.md 7)', () => {
  it('VIEW-05.12 a version 1 library opens, with no hand-picked colours yet', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/library/library-v1.json'), 'utf8'));
    const file = libraryFileSchema.parse(upgradeLibrary(old));
    expect(file.schemaVersion).toBe(LIBRARY_SCHEMA_VERSION);
    expect(file.products[0]!.colours).toEqual({});
    expect(file.products[0]!.name).toBe('Velvet armchair');
    expect(file.products[0]!.photos.front).toBe('photos/chair front.jpg');
  });

  it('leaves a current library as it is', () => {
    const now = { schemaVersion: LIBRARY_SCHEMA_VERSION, products: [] };
    expect(upgradeLibrary(now)).toEqual(now);
  });

  it('a library from a newer plop. is refused, not overwritten', () => {
    expect(() => libraryFileSchema.parse(upgradeLibrary({ schemaVersion: 99, products: [] }))).toThrow();
  });
});
