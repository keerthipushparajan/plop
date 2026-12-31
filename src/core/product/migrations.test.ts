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

  it('PROD-02.7 a version 2 library opens, with no own categories yet and its picked colours kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/library/library-v2.json'), 'utf8'));
    const file = libraryFileSchema.parse(upgradeLibrary(old));
    expect(file.schemaVersion).toBe(LIBRARY_SCHEMA_VERSION);
    expect(file.categories).toEqual([]);
    expect(file.products[0]!.colours).toEqual({ main: '#c46a42' });
  });

  it('PROD-02.9.6 a version 3 library opens, with no tidied cut-outs yet and its own categories kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/library/library-v3.json'), 'utf8'));
    const file = libraryFileSchema.parse(upgradeLibrary(old));
    expect(file.schemaVersion).toBe(LIBRARY_SCHEMA_VERSION);
    expect(file.products[0]!.cutouts).toEqual({});
    expect(file.categories).toEqual(["Kids' room"]);
    expect(file.products[0]!.category).toBe("Kids' room");
  });

  it('leaves a current library as it is', () => {
    const now = { schemaVersion: LIBRARY_SCHEMA_VERSION, categories: [], products: [] };
    expect(upgradeLibrary(now)).toEqual(now);
  });

  it('a library from a newer plop. is refused, not overwritten', () => {
    expect(() => libraryFileSchema.parse(upgradeLibrary({ schemaVersion: 99, products: [] }))).toThrow();
  });
  it('FIN-01.2 a version 4 library opens with no favourite colours yet, its tidied cut-outs kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/library/library-v4.json'), 'utf8'));
    const file = libraryFileSchema.parse(upgradeLibrary(old));
    expect(file.schemaVersion).toBe(LIBRARY_SCHEMA_VERSION);
    expect(file.paintFavourites).toEqual([]);
    expect(file.products[0]!.cutouts).toEqual(old.products[0].cutouts);
    expect(file.categories).toEqual(old.categories);
  });
  it('FIN-03 a version 5 library opens with every product as furniture or decor (no sample), favourites kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/library/library-v5.json'), 'utf8'));
    const file = libraryFileSchema.parse(upgradeLibrary(old));
    expect(file.schemaVersion).toBe(LIBRARY_SCHEMA_VERSION);
    expect(file.products.every((p) => p.sample === null)).toBe(true);
    expect(file.paintFavourites).toEqual(old.paintFavourites);
    expect(file.products[0]!.cutouts).toEqual(old.products[0].cutouts);
  });
  it('VIEW-05.19f a version 6 library opens with no L-shaped measurements, everything else kept', () => {
    const old = JSON.parse(readFileSync(join(__dirname, '../../../tests/fixtures/library/library-v6.json'), 'utf8'));
    const file = libraryFileSchema.parse(upgradeLibrary(old));
    expect(file.schemaVersion).toBe(LIBRARY_SCHEMA_VERSION);
    expect(file.products[0]).toEqual({ ...old.products[0], corner: null });
    expect(file.paintFavourites).toEqual(old.paintFavourites);
  });
});
