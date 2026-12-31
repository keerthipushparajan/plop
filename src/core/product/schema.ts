import { z } from 'zod';
import { cornerSchema } from './corner';
import { tidyStepsSchema } from './tidy';

// PROD-01 to PROD-03: a product in the shared library. Lengths in millimetres (CLAUDE.md 9.1),
// money in whole minor units with its currency (CLAUDE.md 9.4). Photo paths are relative to
// the library folder and always use "/" (CLAUDE.md 6.4).

export const LIBRARY_SCHEMA_VERSION = 7;
export const LIBRARY_FILE = 'library.plop.json';

/** PROD-01.7: the categories every library starts with. */
export const PRODUCT_CATEGORIES = ['Seating', 'Tables', 'Storage', 'Beds', 'Rugs', 'Lighting', 'Decor', 'Other'] as const;
export type BuiltInCategory = (typeof PRODUCT_CATEGORIES)[number];
/** PROD-02.7: a built-in category, or one the user made ("Kids' room", "Outdoor"). */
export type ProductCategory = string;
export const MAX_CATEGORY_LENGTH = 40;
export const categoryNameSchema = z.string().trim().min(1).max(MAX_CATEGORY_LENGTH);
export const isBuiltInCategory = (c: string): c is BuiltInCategory => (PRODUCT_CATEGORIES as readonly string[]).includes(c);

/** PROD-02: the simple shape the photos are wrapped onto. */
/** PROD-02.6 (0.17.0): mirror, art, plant, curtain and cushion. */
/** VIEW-05.19 (0.47.0): lsofa, an L-shaped sofa. */
export const PRODUCT_SHAPES = ['box', 'sofa', 'lsofa', 'chair', 'table', 'bed', 'rug', 'shelf', 'lamp', 'round', 'mirror', 'art', 'plant', 'curtain', 'cushion'] as const;
export type ProductShape = (typeof PRODUCT_SHAPES)[number];

export const PHOTO_ANGLES = ['front', 'side', 'back', 'top'] as const;
export type PhotoAngle = (typeof PHOTO_ANGLES)[number];

/** VIEW-05.12: the cartoon colours that can be picked by hand (main, second, trim, light, frame). */
export const CARTOON_COLOUR_ROLES = ['main', 'accent', 'trim', 'light', 'edge'] as const;
export type CartoonColourRole = (typeof CARTOON_COLOUR_ROLES)[number];
export const cartoonColoursSchema = z.partialRecord(z.enum(CARTOON_COLOUR_ROLES), z.string().regex(/^#[0-9a-f]{6}$/i));
export type CartoonColours = z.infer<typeof cartoonColoursSchema>;

/** PROD-02.9: the photos whose cut-out can be tidied (the ones the cartoon is shaped from). */
export const TIDY_ANGLES = ['front', 'side'] as const;
export type TidyAngle = (typeof TIDY_ANGLES)[number];
export const cutoutsSchema = z.partialRecord(z.enum(TIDY_ANGLES), tidyStepsSchema);
export type Cutouts = z.infer<typeof cutoutsSchema>;

/** PROD-01.4: settings that notes can pre-select. */
export const PRODUCT_SETTINGS = ['power', 'clear', 'top', 'warm', 'neutral', 'cool', 'soft', 'focused', 'bright', 'dim'] as const;
export type ProductSetting = (typeof PRODUCT_SETTINGS)[number];

/** PROD-01.1 limits: 1 mm to 20 m on each side. */
export const MIN_PRODUCT_MM = 1;
export const MAX_PRODUCT_MM = 20000;

const length = z.number().min(MIN_PRODUCT_MM).max(MAX_PRODUCT_MM);

export const moneySchema = z.object({ minor: z.number().int().min(0), currency: z.string().length(3) });

/**
 * FIN-03 / FIN-03.5 (library schema 6): a sample of a finish (a tile, a plank, a wallpaper roll)
 * or of a curtain (fabric, rod, rod ends). Its photo is the "front" photo, taken straight on.
 * widthMm/lengthMm are one piece: a tile's width and height, a plank's width and length, a
 * roll's width and length, a fabric's width (length unused), a rod's longest length.
 */
export const SAMPLE_KINDS = ['tile', 'wood', 'wallpaper', 'fabric', 'rod', 'rodEnds'] as const;
export type SampleKind = (typeof SAMPLE_KINDS)[number];
/** FIN-03.2: what the price is for. */
export const PRICE_UNITS = ['piece', 'box', 'roll', 'metre', 'pair'] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];
export const sampleSchema = z.object({
  kind: z.enum(SAMPLE_KINDS),
  widthMm: length,
  lengthMm: length,
  /** Wallpaper: the pattern repeat (0 for none). */
  repeatMm: z.number().min(0).max(MAX_PRODUCT_MM).default(0),
  priceFor: z.enum(PRICE_UNITS).default('piece'),
  /** Pieces in a box, when the price is per box. */
  perBox: z.number().int().min(1).max(10000).nullable().default(null),
});
export type Sample = z.infer<typeof sampleSchema>;
/** FIN-03: samples are listed under their own category in the library. */
export const SAMPLE_CATEGORY = 'Finishes';

export const productSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  category: categoryNameSchema,
  shape: z.enum(PRODUCT_SHAPES),
  widthMm: length,
  depthMm: length,
  heightMm: length,
  price: moneySchema.nullable().default(null),
  from: z.string().max(500).default(''),
  notes: z.string().max(2000).default(''),
  settings: z.array(z.enum(PRODUCT_SETTINGS)).default([]),
  photos: z.partialRecord(z.enum(PHOTO_ANGLES), z.string()).default({}),
  /** VIEW-05.12: cartoon colours picked by hand; any role left out comes from the photo. */
  colours: cartoonColoursSchema.default({}),
  /** PROD-02.9.6: Tidy the cut-out choices per photo, as steps (never a picture). Only the front and side photos shape the cartoon. */
  cutouts: cutoutsSchema.default({}),
  createdAt: z.string(),
  updatedAt: z.string(),
  /** PROD-03.5: deleted from the library, but kept so rooms that use it still show it. */
  deleted: z.boolean().default(false),
  /** FIN-03 (library schema 6): a finish or curtain sample; null for furniture and decor. */
  sample: sampleSchema.nullable().default(null),
  /** VIEW-05.19 (library schema 7): an L-shaped sofa's own measurements; null for everything else. */
  corner: cornerSchema.nullable().default(null),
});
export type Product = z.infer<typeof productSchema>;

/** FIN-01.2: a favourite paint colour, kept across all projects. */
export const favouritePaintSchema = z.object({ hex: z.string().regex(/^#[0-9A-F]{6}$/), name: z.string().max(60).default('') });
export type FavouritePaint = z.infer<typeof favouritePaintSchema>;
/** FIN-01.2: how many favourite colours are kept (newest first). */
export const MAX_FAVOURITE_PAINTS = 24;

export const libraryFileSchema = z.object({
  schemaVersion: z.literal(LIBRARY_SCHEMA_VERSION),
  /** PROD-02.7: the user's own categories, in the order they were made. */
  categories: z.array(categoryNameSchema).default([]),
  /** FIN-01.2 (library schema 5): favourite paint colours, newest first. */
  paintFavourites: z.array(favouritePaintSchema).max(MAX_FAVOURITE_PAINTS).default([]),
  products: z.array(productSchema),
});
export type LibraryFile = z.infer<typeof libraryFileSchema>;

/** What the Add product steps send. Photos are either already in the library ("photos/…") or absolute paths to copy in. */
export const productInputSchema = productSchema.pick({
  name: true, category: true, shape: true, widthMm: true, depthMm: true, heightMm: true, price: true, from: true, notes: true, settings: true, cutouts: true, corner: true,
}).extend({
  photos: z.partialRecord(z.enum(PHOTO_ANGLES), z.string()).default({}),
  /** FIN-03.5: left out when editing keeps the product's own sample (Edit product never changes it). */
  sample: sampleSchema.nullable().optional(),
});
export type ProductInput = z.input<typeof productInputSchema>;

export const emptyLibrary = (): LibraryFile => ({ schemaVersion: LIBRARY_SCHEMA_VERSION, categories: [], paintFavourites: [], products: [] });

export const isSample = (p: Pick<Product, 'sample'>): boolean => p.sample !== null && p.sample !== undefined;

/** PROD-03.2: search by name, category, notes, where it's from; filter by category. */
export function filterProducts(products: readonly Product[], search: string, category: ProductCategory | 'All'): Product[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return products.filter((p) => {
    if (p.deleted) return false;
    if (category !== 'All' && p.category !== category) return false;
    const text = `${p.name} ${p.category} ${p.notes} ${p.from}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
