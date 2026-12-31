import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { LibraryStore } from './libraryStore';
import { LIBRARY_SCHEMA_VERSION } from '../../core/product/schema';

let root: string;
let photo: string;
let library: LibraryStore;
const chair = { name: 'Velvet armchair', category: 'Seating', shape: 'chair', widthMm: 800, depthMm: 820, heightMm: 780, price: { minor: 3200000, currency: 'INR' } };

beforeEach(() => {
  const base = mkdtempSync(join(tmpdir(), 'plop-lib-'));
  root = join(base, 'PLOP Library');
  photo = join(base, 'chair front.jpg');
  writeFileSync(photo, 'pretend jpeg');
  let tick = 0;
  library = new LibraryStore(() => root, () => new Date(Date.UTC(2026, 11, 12, 9, 0, tick++)));
});

describe('PROD-03 the shared library', () => {
  it('FIN-03.5 a sample is saved with its kind and sizes, and Edit product keeps it', async () => {
    const tile = { name: 'Green zellige', category: 'Finishes', shape: 'box', widthMm: 100, depthMm: 10, heightMm: 100, price: { minor: 320000, currency: 'INR' }, photos: { front: photo },
      sample: { kind: 'tile', widthMm: 100, lengthMm: 100, priceFor: 'box', perBox: 100 } };
    const a = await library.add(tile);
    expect(a.sample).toEqual({ kind: 'tile', widthMm: 100, lengthMm: 100, repeatMm: 0, priceFor: 'box', perBox: 100 });
    const withoutSample: Record<string, unknown> = { ...tile, name: 'Zellige', photos: { front: a.photos.front } };
    delete withoutSample.sample;
    await library.update(a.id, withoutSample);
    expect((await library.list())[0]!.sample?.kind).toBe('tile');
    const chairAdded = await library.add({ ...chair, photos: { front: photo } });
    expect(chairAdded.sample).toBeNull();
  });

  it('PROD-06.4 a link changes only "where it\'s from", keeps the shop name, and a bad or too long one changes nothing', async () => {
    const added = await library.add({ ...chair, from: 'West Elm', photos: { front: photo } });
    const linked = await library.setLink(added.id, 'www.shop.example/chair');
    expect(linked).toEqual({ ...added, from: 'West Elm https://www.shop.example/chair', updatedAt: linked.updatedAt });
    await expect(library.setLink(added.id, 'not a link')).rejects.toThrow();
    await expect(library.setLink(added.id, `https://shop.example/${'x'.repeat(500)}`)).rejects.toThrow();
    expect(await library.list()).toEqual([linked]);
    expect((await library.setLink(added.id, '')).from).toBe('West Elm');
  });

  it('FIN-01.2 favourite paint colours: newest first, the same colour once, forgotten on request, kept across projects', async () => {
    expect(await library.paintFavourites()).toEqual([]);
    await library.addPaintFavourite({ hex: '#F2E6D3', name: 'Oat milk' });
    await library.addPaintFavourite({ hex: '#2F6FDB', name: '' });
    const again = await library.addPaintFavourite({ hex: '#F2E6D3', name: 'Oat' });
    expect(again).toEqual([{ hex: '#F2E6D3', name: 'Oat' }, { hex: '#2F6FDB', name: '' }]);
    await expect(library.addPaintFavourite({ hex: 'blue' })).rejects.toThrow();
    expect(await library.removePaintFavourite('#2F6FDB')).toEqual([{ hex: '#F2E6D3', name: 'Oat' }]);
    // At most 24 are kept: with 24 saved, one more pushes the oldest out. (Written straight to the
    // file: 25 saves one by one took over 5 s on GitHub's Windows machine.)
    const file = JSON.parse(readFileSync(join(root, 'library.plop.json'), 'utf8'));
    file.paintFavourites = Array.from({ length: 24 }, (_, i) => ({ hex: `#0000${String(i).padStart(2, '0')}`, name: '' }));
    writeFileSync(join(root, 'library.plop.json'), JSON.stringify(file));
    const full = await library.addPaintFavourite({ hex: '#FFFFFF' });
    expect(full).toHaveLength(24);
    expect(full[0]!.hex).toBe('#FFFFFF');
    expect(full.some((f) => f.hex === '#000023')).toBe(false);
    expect(JSON.parse(readFileSync(join(root, 'library.plop.json'), 'utf8')).paintFavourites[0].hex).toBe('#FFFFFF');
  });

  it('VIEW-05.12 hand-picked cartoon colours are saved with the product, and {} goes back to the photo colours', async () => {
    const a = await library.add({ ...chair, photos: { front: photo } });
    expect(a.colours).toEqual({});
    await library.setColours(a.id, { main: '#2E6B4F', trim: '#3a230a' });
    expect((await library.list())[0]!.colours).toEqual({ main: '#2E6B4F', trim: '#3a230a' });
    await library.update(a.id, { ...chair, name: 'Green armchair', photos: { front: 'photos/chair front.jpg' } });
    expect((await library.list())[0]!.colours.main).toBe('#2E6B4F');
    expect((await library.duplicate(a.id)).colours.main).toBe('#2E6B4F');
    await expect(library.setColours(a.id, { main: 'green' })).rejects.toThrow();
    await library.setColours(a.id, {});
    expect((await library.list()).find((p) => p.id === a.id)!.colours).toEqual({});
  });

  it('PROD-05.4 adds many products in one save, all or none, each photo stored once', async () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ ...chair, name: `Chair ${i + 1}`, photos: { front: photo } }));
    const added = await library.addMany(many);
    expect(added).toHaveLength(25);
    const list = await library.list();
    expect(list.map((p) => p.name).slice(0, 3)).toEqual(['Chair 1', 'Chair 2', 'Chair 3']);
    expect(new Set(list.map((p) => p.photos.front))).toEqual(new Set(['photos/chair front.jpg']));
    expect(readdirSync(join(root, 'photos'))).toEqual(['chair front.jpg']);
    await expect(library.addMany([{ ...chair, name: 'Fine' }, { ...chair, name: '' }])).rejects.toThrow();
    expect(await library.list()).toHaveLength(25);
    await expect(library.addMany([])).rejects.toThrow();
  });

  it('PROD-02.7 own categories: added once (any case, never a built-in), renamed with their products, removed to Other', async () => {
    expect(await library.categories()).toEqual([]);
    expect(await library.addCategory('  Kids room ')).toEqual(['Kids room']);
    expect(await library.addCategory('kids ROOM')).toEqual(['Kids room']);
    expect(await library.addCategory('decor')).toEqual(['Kids room']);
    await expect(library.addCategory('')).rejects.toThrow();
    const a = await library.add({ ...chair, category: 'Kids room' });
    expect(a.category).toBe('Kids room');
    expect(await library.renameCategory('Kids room', 'Nursery')).toEqual(['Nursery']);
    expect((await library.list())[0]!.category).toBe('Nursery');
    await expect(library.renameCategory('Nursery', 'Seating')).rejects.toThrow();
    expect(await library.removeCategory('Nursery')).toEqual([]);
    expect((await library.list())[0]!.category).toBe('Other');
  });

  it('VIEW-05.12 a library saved by an older plop. (version 1) still opens and keeps a backup when saved', async () => {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(root, { recursive: true });
    writeFileSync(join(root, 'library.plop.json'), readFileSync(join(__dirname, '../../../tests/fixtures/library/library-v1.json'), 'utf8'));
    const [old] = await library.list();
    expect(old!.colours).toEqual({});
    await library.setColours(old!.id, { main: '#123456' });
    expect(readdirSync(join(root, 'backups')).length).toBe(1);
    expect(JSON.parse(readFileSync(join(root, 'library.plop.json'), 'utf8')).schemaVersion).toBe(LIBRARY_SCHEMA_VERSION);
  });

  it('PROD-01.2 saving a product copies its photo into the library and leaves the original alone', async () => {
    const saved = await library.add({ ...chair, photos: { front: photo } });
    expect(saved.photos.front).toBe('photos/chair front.jpg');
    expect(readFileSync(join(root, 'photos', 'chair front.jpg'), 'utf8')).toBe('pretend jpeg');
    expect(existsSync(photo)).toBe(true);
    expect((await library.list()).map((p) => p.name)).toEqual(['Velvet armchair']);
  });

  it('APP-09.3 the same photo used by two products is stored once', async () => {
    await library.add({ ...chair, photos: { front: photo } });
    await library.add({ ...chair, name: 'Velvet armchair, green', photos: { front: photo, side: photo } });
    expect(readdirSync(join(root, 'photos'))).toEqual(['chair front.jpg']);
  });

  it('PROD-03.5 duplicate makes a copy sharing the pictures; edit changes it; delete hides it but keeps it for rooms', async () => {
    const a = await library.add({ ...chair, photos: { front: photo } });
    const b = await library.duplicate(a.id);
    expect(b.name).toBe('Velvet armchair (copy)');
    expect(b.photos).toEqual(a.photos);
    const edited = await library.update(b.id, { ...chair, name: 'Green armchair', photos: b.photos });
    expect(edited.name).toBe('Green armchair');
    expect(edited.createdAt).toBe(b.createdAt);
    await library.setDeleted(a.id, true);
    const list = await library.list();
    expect(list.find((p) => p.id === a.id)?.deleted).toBe(true);
    await library.setDeleted(a.id, false);
    expect((await library.list()).find((p) => p.id === a.id)?.deleted).toBe(false);
  });

  it('keeps a few text-only backups of the library file, never pictures', async () => {
    for (let i = 0; i < 8; i++) await library.add({ ...chair, name: `Chair ${i}` });
    const backups = readdirSync(join(root, 'backups'));
    expect(backups).toHaveLength(5);
    expect(backups.every((b) => b.endsWith('.plop.json'))).toBe(true);
  });

  it('refuses bad input and photos outside the library', async () => {
    await expect(library.add({ ...chair, widthMm: 0 })).rejects.toThrow();
    await expect(library.add({ ...chair, photos: { front: '../secret.jpg' } })).rejects.toThrow();
    expect(() => library.photoPath('photos/../x.jpg')).toThrow();
  });
});
