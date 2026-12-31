import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import {
  cartoonColoursSchema, moneySchema, categoryNameSchema, favouritePaintSchema, MAX_FAVOURITE_PAINTS, type FavouritePaint, emptyLibrary, PRODUCT_CATEGORIES, LIBRARY_FILE, libraryFileSchema, PHOTO_ANGLES, productInputSchema, productSchema,
  type LibraryFile, type PhotoAngle, type Product,
} from '../../core/product/schema';
import { readLink, withLink } from '../../core/product/link';
import { upgradeLibrary } from '../../core/product/migrations';
import { writeFileAtomic } from './atomicWrite';
import { checkPhotoPaths, copyPhotosInto, photoPath } from './photoStore';

// PROD-03: one library on the computer (Documents/PLOP Library by default), shared by every
// project. library.plop.json lists the products; photos/ holds their pictures, each stored
// once however many products use it (APP-09.3). Saving is atomic (CLAUDE.md 4.3), and a few
// text-only copies are kept in backups/ (never pictures, APP-09).

const KEEP_BACKUPS = 5;

/** PROD-05: the most products one Add many can add at once. */
export const MAX_ADD_MANY = 200;

export class LibraryStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly root: () => string, private readonly now: () => Date = () => new Date()) {}

  /** One change at a time, so two quick edits never overwrite each other. */
  private serial<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async read(): Promise<LibraryFile> {
    const text = await fs.readFile(join(this.root(), LIBRARY_FILE), 'utf8').catch(() => null);
    if (text === null) return emptyLibrary();
    return libraryFileSchema.parse(upgradeLibrary(JSON.parse(text)));
  }

  private async write(file: LibraryFile): Promise<void> {
    const root = this.root();
    const path = join(root, LIBRARY_FILE);
    const old = await fs.readFile(path, 'utf8').catch(() => null);
    if (old !== null) {
      const dir = join(root, 'backups');
      await fs.mkdir(dir, { recursive: true });
      await writeFileAtomic(join(dir, `library ${this.now().toISOString().replace(/[:.]/g, '-')}.plop.json`), old);
      const names = (await fs.readdir(dir)).filter((n) => n.startsWith('library ')).sort();
      for (const extra of names.slice(0, Math.max(0, names.length - KEEP_BACKUPS))) await fs.rm(join(dir, extra), { force: true });
    }
    await writeFileAtomic(path, JSON.stringify(libraryFileSchema.parse(file), null, 2));
  }

  /** Every product, including deleted ones (rooms may still use them). */
  async list(): Promise<Product[]> {
    return (await this.read()).products;
  }

  /** Copies new photos (absolute paths) in; keeps ones already in the library. */
  private async photos(input: Partial<Record<PhotoAngle, string>>): Promise<Partial<Record<PhotoAngle, string>>> {
    const root = this.root();
    const result: Partial<Record<PhotoAngle, string>> = {};
    for (const angle of PHOTO_ANGLES) {
      const value = input[angle];
      if (!value) continue;
      if (isAbsolute(value)) {
        const [checked] = await checkPhotoPaths([value]);
        if (!checked) continue;
        const [copied] = await copyPhotosInto(root, [checked]);
        if (copied) result[angle] = copied.file;
      } else {
        photoPath(root, value); // throws for anything outside photos/
        result[angle] = value;
      }
    }
    return result;
  }

  /** PROD-01: saves a new product. PROD-01.2: pictures are copied; originals untouched. */
  add(input: unknown): Promise<Product> {
    return this.serial(async () => {
      const parsed = productInputSchema.parse(input);
      const file = await this.read();
      const at = this.now().toISOString();
      const product: Product = { ...parsed, sample: parsed.sample ?? null, id: randomUUID(), photos: await this.photos(parsed.photos), colours: {}, createdAt: at, updatedAt: at, deleted: false };
      await this.write({ ...file, products: [product, ...file.products] });
      return product;
    });
  }

  /**
   * PROD-05.4: adds many products in one go (Add many products). Every one is checked first, so
   * either all are added or none are; the library is written (and backed up) once.
   */
  addMany(inputs: unknown): Promise<Product[]> {
    return this.serial(async () => {
      if (!Array.isArray(inputs) || inputs.length === 0 || inputs.length > MAX_ADD_MANY) throw new Error('Expected a list of products');
      const parsed = inputs.map((input) => productInputSchema.parse(input));
      const file = await this.read();
      const at = this.now().toISOString();
      const added: Product[] = [];
      for (const one of parsed) added.push({ ...one, sample: one.sample ?? null, id: randomUUID(), photos: await this.photos(one.photos), colours: {}, createdAt: at, updatedAt: at, deleted: false });
      // Newest first, as with one product; the batch keeps the order it was listed in.
      await this.write({ ...file, products: [...added, ...file.products] });
      return added;
    });
  }

  /** PROD-03.5: edit a product. */
  update(id: string, input: unknown): Promise<Product> {
    return this.serial(async () => {
      const parsed = productInputSchema.parse(input);
      const file = await this.read();
      const old = file.products.find((p) => p.id === id);
      if (!old) throw new Error('No such product');
      // FIN-03.5: Edit product sends no sample, so a sample keeps its own.
      const product: Product = { ...old, ...parsed, sample: parsed.sample === undefined ? old.sample : parsed.sample, photos: await this.photos(parsed.photos), updatedAt: this.now().toISOString() };
      await this.write({ ...file, products: file.products.map((p) => (p.id === id ? product : p)) });
      return product;
    });
  }

  /** PROD-03.5: "Velvet armchair (copy)", sharing the same pictures (never stored twice). */
  duplicate(id: string): Promise<Product> {
    return this.serial(async () => {
      const file = await this.read();
      const old = file.products.find((p) => p.id === id);
      if (!old) throw new Error('No such product');
      const at = this.now().toISOString();
      const copy: Product = { ...old, id: randomUUID(), name: `${old.name} (copy)`.slice(0, 120), createdAt: at, updatedAt: at, deleted: false };
      const index = file.products.indexOf(old);
      await this.write({ ...file, products: [...file.products.slice(0, index), copy, ...file.products.slice(index)] });
      return copy;
    });
  }

  /** PROD-03.5: deleting hides it from the library; rooms that use it keep it. `deleted: false` undoes. */
  setDeleted(id: string, deleted: boolean): Promise<void> {
    return this.serial(async () => {
      const file = await this.read();
      if (!file.products.some((p) => p.id === id)) throw new Error('No such product');
      await this.write({ ...file, products: file.products.map((p) => (p.id === id ? { ...p, deleted } : p)) });
    });
  }

  /** PROD-06.4: changes only the link in "where it's from", on the product as it is now. */
  setLink(id: string, typed: string): Promise<Product> {
    return this.serial(async () => {
      const link = readLink(typed);
      if (link === null) throw new Error('Not a link');
      const file = await this.read();
      const old = file.products.find((p) => p.id === id);
      if (!old) throw new Error('No such product');
      const from = withLink(old.from, link);
      if (from === old.from) return old;
      // Too long for the library is refused when the file is checked, before anything is written.
      const product = productSchema.parse({ ...old, from, updatedAt: this.now().toISOString() });
      await this.write({ ...file, products: file.products.map((p) => (p.id === id ? product : p)) });
      return product;
    });
  }

  /** VIEW-05.12: keeps cartoon colours picked by hand ({} goes back to the photo's colours). */
  setColours(id: string, colours: unknown): Promise<Product> {
    return this.serial(async () => {
      const parsed = cartoonColoursSchema.parse(colours);
      const file = await this.read();
      const old = file.products.find((p) => p.id === id);
      if (!old) throw new Error('No such product');
      const product: Product = { ...old, colours: parsed, updatedAt: this.now().toISOString() };
      await this.write({ ...file, products: file.products.map((p) => (p.id === id ? product : p)) });
      return product;
    });
  }

  /** COST-01.4: a price typed in the cost sheet, or null to take it off. */
  setPrice(id: string, price: unknown): Promise<Product> {
    return this.serial(async () => {
      const parsed = moneySchema.nullable().parse(price);
      const file = await this.read();
      const old = file.products.find((p) => p.id === id);
      if (!old) throw new Error('No such product');
      const product: Product = { ...old, price: parsed, updatedAt: this.now().toISOString() };
      await this.write({ ...file, products: file.products.map((p) => (p.id === id ? product : p)) });
      return product;
    });
  }

  /** FIN-01.2: favourite paint colours, newest first. */
  async paintFavourites(): Promise<FavouritePaint[]> {
    return (await this.read()).paintFavourites;
  }

  /** FIN-01.2: saves a favourite colour (the same colour again moves to the front, with its new name). Returns the list. */
  addPaintFavourite(input: unknown): Promise<FavouritePaint[]> {
    return this.serial(async () => {
      const fav = favouritePaintSchema.parse(input);
      const file = await this.read();
      const paintFavourites = [fav, ...file.paintFavourites.filter((f) => f.hex !== fav.hex)].slice(0, MAX_FAVOURITE_PAINTS);
      await this.write({ ...file, paintFavourites });
      return paintFavourites;
    });
  }

  /** FIN-01.2: forgets a favourite colour. Returns the list. */
  removePaintFavourite(hex: unknown): Promise<FavouritePaint[]> {
    return this.serial(async () => {
      const file = await this.read();
      const paintFavourites = file.paintFavourites.filter((f) => f.hex !== hex);
      await this.write({ ...file, paintFavourites });
      return paintFavourites;
    });
  }

  /** PROD-02.7: the user's own categories, in the order they were made. */
  async categories(): Promise<string[]> {
    return (await this.read()).categories;
  }

  /** PROD-02.7: adds an own category (a built-in or existing name, in any case, is not added twice). Returns the list. */
  addCategory(name: unknown): Promise<string[]> {
    return this.serial(async () => {
      const clean = categoryNameSchema.parse(name);
      const file = await this.read();
      const taken = [...PRODUCT_CATEGORIES, ...file.categories].some((c) => c.toLowerCase() === clean.toLowerCase());
      if (taken) return file.categories;
      const categories = [...file.categories, clean];
      await this.write({ ...file, categories });
      return categories;
    });
  }

  /** PROD-02.7: renames an own category, and every product in it. */
  renameCategory(from: unknown, to: unknown): Promise<string[]> {
    return this.serial(async () => {
      const old = categoryNameSchema.parse(from);
      const clean = categoryNameSchema.parse(to);
      const file = await this.read();
      if (!file.categories.includes(old)) throw new Error('No such category');
      const clash = [...PRODUCT_CATEGORIES, ...file.categories.filter((c) => c !== old)].some((c) => c.toLowerCase() === clean.toLowerCase());
      if (clash) throw new Error('That category already exists');
      const at = this.now().toISOString();
      const categories = file.categories.map((c) => (c === old ? clean : c));
      const products = file.products.map((p) => (p.category === old ? { ...p, category: clean, updatedAt: at } : p));
      await this.write({ ...file, categories, products });
      return categories;
    });
  }

  /** PROD-02.7: removes an own category; its products move to Other. */
  removeCategory(name: unknown): Promise<string[]> {
    return this.serial(async () => {
      const old = categoryNameSchema.parse(name);
      const file = await this.read();
      const at = this.now().toISOString();
      const categories = file.categories.filter((c) => c !== old);
      const products = file.products.map((p) => (p.category === old ? { ...p, category: 'Other', updatedAt: at } : p));
      await this.write({ ...file, categories, products });
      return categories;
    });
  }

  /** Where one of the library's photos is on disk. Throws for anything outside photos/. */
  photoPath(file: string): string {
    return photoPath(this.root(), file);
  }
}
