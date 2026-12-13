import { z } from 'zod';

// PROD-01 to PROD-03: a product in the shared library. Lengths in millimetres (CLAUDE.md 9.1),
// money in whole minor units with its currency (CLAUDE.md 9.4). Photo paths are relative to
// the library folder and always use "/" (CLAUDE.md 6.4).

export const LIBRARY_SCHEMA_VERSION = 2;
export const LIBRARY_FILE = 'library.plop.json';

export const PRODUCT_CATEGORIES = ['Seating', 'Tables', 'Storage', 'Beds', 'Rugs', 'Lighting', 'Decor', 'Other'] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

/** PROD-02: the simple shape the photos are wrapped onto. */
export const PRODUCT_SHAPES = ['box', 'sofa', 'chair', 'table', 'bed', 'rug', 'shelf', 'lamp', 'round'] as const;
export type ProductShape = (typeof PRODUCT_SHAPES)[number];

export const PHOTO_ANGLES = ['front', 'side', 'back', 'top'] as const;
export type PhotoAngle = (typeof PHOTO_ANGLES)[number];

/** VIEW-05.12: the cartoon colours that can be picked by hand (main, second, trim, light, frame). */
export const CARTOON_COLOUR_ROLES = ['main', 'accent', 'trim', 'light', 'edge'] as const;
export type CartoonColourRole = (typeof CARTOON_COLOUR_ROLES)[number];
export const cartoonColoursSchema = z.partialRecord(z.enum(CARTOON_COLOUR_ROLES), z.string().regex(/^#[0-9a-f]{6}$/i));
export type CartoonColours = z.infer<typeof cartoonColoursSchema>;

/** PROD-01.4: settings that notes can pre-select. */
export const PRODUCT_SETTINGS = ['power', 'clear', 'top', 'warm', 'neutral', 'cool', 'soft', 'focused', 'bright', 'dim'] as const;
export type ProductSetting = (typeof PRODUCT_SETTINGS)[number];

/** PROD-01.1 limits: 1 mm to 20 m on each side. */
export const MIN_PRODUCT_MM = 1;
export const MAX_PRODUCT_MM = 20000;

const length = z.number().min(MIN_PRODUCT_MM).max(MAX_PRODUCT_MM);

export const moneySchema = z.object({ minor: z.number().int().min(0), currency: z.string().length(3) });

export const productSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  category: z.enum(PRODUCT_CATEGORIES),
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
  createdAt: z.string(),
  updatedAt: z.string(),
  /** PROD-03.5: deleted from the library, but kept so rooms that use it still show it. */
  deleted: z.boolean().default(false),
});
export type Product = z.infer<typeof productSchema>;

export const libraryFileSchema = z.object({
  schemaVersion: z.literal(LIBRARY_SCHEMA_VERSION),
  products: z.array(productSchema),
});
export type LibraryFile = z.infer<typeof libraryFileSchema>;

/** What the Add product steps send. Photos are either already in the library ("photos/…") or absolute paths to copy in. */
export const productInputSchema = productSchema.pick({
  name: true, category: true, shape: true, widthMm: true, depthMm: true, heightMm: true, price: true, from: true, notes: true, settings: true,
}).extend({ photos: z.partialRecord(z.enum(PHOTO_ANGLES), z.string()).default({}) });
export type ProductInput = z.input<typeof productInputSchema>;

export const emptyLibrary = (): LibraryFile => ({ schemaVersion: LIBRARY_SCHEMA_VERSION, products: [] });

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
