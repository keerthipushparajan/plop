import { z } from 'zod';

// room.plop.json: one per room folder, inside the project's rooms/ folder (PROJ-06.1, spec 5a).
// All lengths are millimetres; angles are degrees (CLAUDE.md 9). schemaVersion goes up by
// one whenever this shape changes, with a migration (CLAUDE.md 7).
//
// The whole Phase 2 room shape is defined here at once (shapes, openings, fixed features,
// sockets and lights, photos) so that later room-builder steps add screens, not file changes.
//
// Walls are numbered 0, 1, 2… (shown as A, B, C…) clockwise from the top-left corner.
// "From the corner" is measured from a wall's own start corner, which is the left-hand
// corner when you stand inside the room facing that wall.

export const ROOM_SCHEMA_VERSION = 15;
export const ROOM_FILE = 'room.plop.json';
export const ROOM_SUBFOLDERS = ['photos'] as const;

export const ROOM_TYPES = ['living', 'bedroom', 'kitchen', 'bathroom', 'dining', 'study', 'kids', 'other'] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

const mm = z.number().finite().nonnegative();
const id = z.string().min(1);
const wallIndex = z.number().int().nonnegative();

/** ROOM-01: four straight walls. Length runs along walls A and C, width along B and D. */
const rectangle = z.object({ kind: z.literal('rectangle'), lengthMm: mm, widthMm: mm });
/** ROOM-02: six walls A..F walked clockwise from the top-left; the notch is at the top right. */
const lShape = z.object({ kind: z.literal('l-shape'), wallsMm: z.array(mm).length(6) });
/** ROOM-03 / ROOM-04: walk round clockwise; each wall's length, then the corner after it. */
const wallByWall = z.object({
  kind: z.literal('walls'),
  walls: z.array(z.object({ lengthMm: mm, cornerDeg: z.number().gt(0).lt(360) })).min(3).max(40),
  drawn: z.boolean().default(false),
  /** ROOM-03.7: the side from the last wall's end back to the first corner has no wall (an open side). */
  openSide: z.boolean().optional(),
});
export const roomShapeSchema = z.discriminatedUnion('kind', [rectangle, lShape, wallByWall]);
export type RoomShape = z.infer<typeof roomShapeSchema>;

export const OPENING_KINDS = ['door', 'window', 'archway'] as const;
export const FIXED_KINDS = ['radiator', 'column', 'beam', 'chimney', 'cupboard', 'other'] as const;
export const SOCKET_KINDS = ['power', 'light', 'switch', 'tv', 'network', 'phone', 'other'] as const;

const viewState = { hidden: z.boolean().default(false), locked: z.boolean().default(false) };

/** OPEN-01..03. Doors and archways stand on the floor; windows have a sill height. */
export const openingSchema = z.object({
  id,
  kind: z.enum(OPENING_KINDS),
  wall: wallIndex,
  fromCornerMm: mm,
  widthMm: mm,
  heightMm: mm,
  sillMm: mm.default(0),
  hinge: z.enum(['left', 'right']).default('left'),
  swing: z.enum(['in', 'out']).default('in'),
  /** OPEN-01.3 (schema 12): a glass or balcony door, which lets daylight in like a window. */
  glass: z.boolean().default(false),
  ...viewState,
});

/** FIX-01. "other" is the user's own kind, with their own name (for example an AC unit). */
export const fixedFeatureSchema = z.object({
  id,
  kind: z.enum(FIXED_KINDS),
  name: z.string().default(''),
  wall: wallIndex,
  fromCornerMm: mm,
  widthMm: mm,
  depthMm: mm,
  heightMm: mm,
  fromFloorMm: mm.default(0),
  /** FIX-01.3 (schema 12): how far out from its wall a beam hangs or a column stands (FIX-01.4); 0 is against the wall. */
  outMm: mm.default(0),
  ...viewState,
});

/** SOCK-01. On a wall, or on the ceiling measured along wall A and out from it. */
export const socketSchema = z.object({
  id,
  kind: z.enum(SOCKET_KINDS),
  count: z.number().int().min(1).max(12),
  place: z.discriminatedUnion('on', [
    z.object({ on: z.literal('wall'), wall: wallIndex, fromCornerMm: mm, fromFloorMm: mm }),
    z.object({ on: z.literal('ceiling'), alongMm: z.number().finite(), outMm: z.number().finite() }),
  ]),
  ...viewState,
});

/**
 * PLACE-01: a library product placed in the room. x and y are the centre of its footprint in
 * plan coordinates (x right, y up, millimetres). turnDeg turns it anticlockwise as seen from
 * above; at 0 its front faces down the plan (towards -y), so its back is against wall A.
 */
/** LIGHT-01.0 (schema 7): the bulb of a light placed in the room. */
export const placedLightSchema = z.object({
  on: z.boolean().default(true),
  lumens: z.number().int().min(50).max(10000),
  kelvin: z.number().int().min(1000).max(10000),
});
export type PlacedLight = z.infer<typeof placedLightSchema>;

/** PLACE-11 (schema 11): generic flowers standing in a vase. Colours are #RRGGBB in capitals. */
export const FLOWER_KINDS = ['roses', 'tulips', 'daisies', 'leafy', 'pampas'] as const;
export type FlowerKind = (typeof FLOWER_KINDS)[number];
export const FLOWER_SIZES = ['small', 'medium', 'tall'] as const;
export type FlowerSize = (typeof FLOWER_SIZES)[number];
export const flowersSchema = z.object({
  kind: z.enum(FLOWER_KINDS),
  size: z.enum(FLOWER_SIZES).default('medium'),
  hex: z.string().regex(/^#[0-9A-F]{6}$/),
});
export type Flowers = z.infer<typeof flowersSchema>;

export const placedProductSchema = z.object({
  id,
  productId: z.string().min(1),
  xMm: z.number().finite(),
  yMm: z.number().finite(),
  fromFloorMm: z.number().min(0).max(20000).default(0),
  turnDeg: z.number().finite().default(0),
  /** PLACE-05 (schema 5): stands on the floor, hangs flush on a wall, or hangs from the ceiling. */
  mount: z.enum(['floor', 'wall', 'ceiling']).default('floor'),
  /** FIT (schema 3): warnings the person said are fine ("I know, that's fine"), by warning key. */
  dismissed: z.array(z.string()).default([]),
  /** LIGHT-01 (schema 7): a light's own bulb; left out, it has the bulb a new light starts with. */
  light: placedLightSchema.optional(),
  /** PLACE-11 (schema 11): the flowers in a vase; left out, it has none. */
  flowers: flowersSchema.optional(),
  ...viewState,
});
export type PlacedProduct = z.infer<typeof placedProductSchema>;

/** FIN-02.1: how shiny a paint is, from flat chalk to shiny gloss. */
export const PAINT_FINISHES = ['chalk', 'matte', 'eggshell', 'satin', 'gloss'] as const;
export type PaintFinish = (typeof PAINT_FINISHES)[number];

/** FIN-01 / FIN-02 (schema 6): one surface's paint. Colours are #RRGGBB in capitals. */
export const paintSchema = z.object({
  hex: z.string().regex(/^#[0-9A-F]{6}$/),
  name: z.string().max(60).default(''),
  finish: z.enum(PAINT_FINISHES).default('matte'),
  coats: z.number().int().min(1).max(4).default(2),
  /** Square metres one litre covers (the tin says). */
  coverageM2: z.number().min(1).max(30).default(10),
});
export type Paint = z.infer<typeof paintSchema>;

/**
 * FIN-01 (schema 6): paint on each wall (by wall number as text: "0" is wall A), the floor
 * and the ceiling. A surface with no paint keeps the room's own colours.
 */
export const roomPaintSchema = z.object({
  walls: z.record(z.string().regex(/^\d+$/), paintSchema).default({}),
  floor: paintSchema.optional(),
  ceiling: paintSchema.optional(),
});
export type RoomPaint = z.infer<typeof roomPaintSchema>;

/** FIN-04.2: how tiles, planks or wallpaper are laid. */
export const LAYING_DESIGNS = ['straight', 'brick', 'herringbone', 'diagonal', 'halfDrop'] as const;
export type LayingDesign = (typeof LAYING_DESIGNS)[number];
/** FIN-04.2: which way planks and tiles run. */
export const LAYING_DIRECTIONS = ['horizontal', 'vertical'] as const;
export type LayingDirection = (typeof LAYING_DIRECTIONS)[number];

/** FIN-04.3 (schema 10): two tiles in one design. */
export const TWO_TILE_PATTERNS = ['checker', 'border'] as const;
export type TwoTilePattern = (typeof TWO_TILE_PATTERNS)[number];

/** FIN-03 / FIN-04 (schema 8): a tile, wood or wallpaper sample from the library covering one surface. */
export const surfaceFinishSchema = z.object({
  productId: z.string().min(1),
  design: z.enum(LAYING_DESIGNS).default('straight'),
  direction: z.enum(LAYING_DIRECTIONS).default('horizontal'),
  /** FIN-04.3 (schema 10): a second tile as a checkerboard or a border, laid straight in the first tile's size. */
  second: z.object({ productId: z.string().min(1), pattern: z.enum(TWO_TILE_PATTERNS) }).nullable().default(null),
});
export type SurfaceFinish = z.infer<typeof surfaceFinishSchema>;

/**
 * FIN-05 (schema 10): part of a wall with its own finish. `fromCornerMm` is along the wall from
 * its starting corner (the left as seen from inside), `fromFloorMm` up from the floor.
 */
export const wallAreaSchema = z.object({
  id,
  wall: z.number().int().min(0),
  fromCornerMm: z.number().min(0),
  fromFloorMm: z.number().min(0),
  widthMm: z.number().min(10),
  heightMm: z.number().min(10),
  finish: surfaceFinishSchema,
});
export type WallArea = z.infer<typeof wallAreaSchema>;

/** FIN-04.1 (schema 8): finishes on each wall (by wall number as text), the floor and the ceiling. They cover the paint, which is kept. */
export const roomFinishesSchema = z.object({
  walls: z.record(z.string().regex(/^\d+$/), surfaceFinishSchema).default({}),
  floor: surfaceFinishSchema.optional(),
  ceiling: surfaceFinishSchema.optional(),
  /** FIN-05 (schema 10): areas on walls, drawn over the wall's paint or finish (one per wall for now). */
  areas: z.array(wallAreaSchema).default([]),
});
export type RoomFinishes = z.infer<typeof roomFinishesSchema>;

/** FIN-09.5: the quick lengths (from the rod), or a typed one. */
export const CURTAIN_LENGTHS = ['sill', 'below', 'floor', 'typed'] as const;
export type CurtainLength = (typeof CURTAIN_LENGTHS)[number];

/**
 * FIN-09 (schema 9): a curtain hung on a window, door or archway. Fabric, rod and rod ends are
 * library samples. A double curtain (FIN-09.9) has a back layer hanging straight behind on its
 * own rod. Lengths are from the rod down; a quick length follows the opening if it changes.
 */
export const curtainSchema = z.object({
  fabricId: z.string().min(1),
  backFabricId: z.string().min(1).nullable().default(null),
  panels: z.enum(['pair', 'one']).default('pair'),
  length: z.enum(CURTAIN_LENGTHS).default('floor'),
  /** Only used when `length` is "typed". */
  lengthMm: z.number().min(100).max(20000).nullable().default(null),
  tie: z.enum(['flowing', 'tied']).default('flowing'),
  rodId: z.string().min(1).nullable().default(null),
  endsId: z.string().min(1).nullable().default(null),
  /** FIN-09.6: null is the opening plus 15 cm each side. */
  rodWidthMm: z.number().min(100).max(20000).nullable().default(null),
  rodAboveMm: z.number().min(0).max(2000).default(150),
});
export type Curtain = z.infer<typeof curtainSchema>;

const share = z.number().min(0).max(1);
/**
 * PHOTO-01 (schema 14): where a room photo was taken from, as the corners marked on it. Places on
 * the photo are shares of its width and height. The camera itself is worked out from these and the
 * room's measurements every time, so correcting a wall never leaves an old one behind.
 */
/** PHOTO-03: how the things in a photo are cleared out: painted over, or with a copy emptied in another app. */
export const emptyingSchema = z.discriminatedUnion('way', [
  z.object({
    way: z.literal('clear'),
    /** What was painted, in order; `size` is the brush's width, against the photo's width. */
    strokes: z.array(z.object({ rub: z.boolean(), size: share, points: z.array(z.tuple([share, share])).min(1) })),
  }),
  z.object({
    way: z.literal('copy'),
    /** The emptied picture, in the room's photos/ folder. */
    file: z.string().min(1),
    /** Where each dot of the photo is in the copy (core/photo/lineUp.ts). */
    by: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()]),
  }),
]);
export type Emptying = z.infer<typeof emptyingSchema>;
export type Stroke = Extract<Emptying, { way: 'clear' }>['strokes'][number];

export const photoMatchSchema = z.object({
  /** The wall straight ahead in the photo. */
  facing: wallIndex,
  /** `spot` names a corner of the room or of an opening (core/photo/spots.ts). */
  marks: z.array(z.object({ spot: z.string().min(1), x: share, y: share })).default([]),
  /** Spots that can't be seen in this photo. */
  skipped: z.array(z.string()).default([]),
  /** How far the person has got: marking corners, saying what is in front, clearing things out, or done. */
  step: z.enum(['marking', 'framing', 'clearing', 'ready']).default('marking'),
  /** PHOTO-01.6: the part of the photo that shows the room, when something is in front of it. */
  frame: z.array(z.tuple([share, share])).min(3).nullable().default(null),
  /** PHOTO-03 (schema 15): how it is emptied, or null when nothing is. */
  empty: emptyingSchema.nullable().default(null),
});
export type PhotoMatch = z.infer<typeof photoMatchSchema>;

/** OPT-01.4: everything that can differ between the design options of one room. */
export const roomDesignSchema = z.object({
  products: z.array(placedProductSchema).default([]),
  paint: roomPaintSchema.default({ walls: {} }),
  finishes: roomFinishesSchema.default({ walls: {}, areas: [] }),
  curtains: z.record(z.string(), curtainSchema).default({}),
});
export type RoomDesign = z.infer<typeof roomDesignSchema>;

/**
 * OPT-01 (schema 13): one design option. The option that is open has no design of its own here:
 * its products, paint, finishes and curtains are the room's (so everything that reads a room
 * reads the open option), and are put away in `design` when another one is opened.
 */
export const roomOptionSchema = z.object({ id, name: z.string().min(1).max(60), design: roomDesignSchema.nullable() });
export type RoomOption = z.infer<typeof roomOptionSchema>;
export const roomOptionsSchema = z.object({
  openId: id,
  /** COST-05.4 / OPT-01.5: the only option that counts in the project's total. */
  favouriteId: id,
  list: z.array(roomOptionSchema).min(1),
});
export type RoomOptions = z.infer<typeof roomOptionsSchema>;
/** Every room starts with one option, which is open and the favourite. */
export const firstOption = (): RoomOptions => ({ openId: 'first', favouriteId: 'first', list: [{ id: 'first', name: 'option a', design: null }] });

export const roomFileSchema = z.object({
  schemaVersion: z.literal(ROOM_SCHEMA_VERSION),
  id,
  name: z.string().min(1),
  type: z.enum(ROOM_TYPES),
  shape: roomShapeSchema,
  ceilingMm: mm,
  /** ROOM-05.3: only affects the outside view; inside measurements never change. */
  wallThicknessMm: mm,
  openings: z.array(openingSchema).default([]),
  fixed: z.array(fixedFeatureSchema).default([]),
  sockets: z.array(socketSchema).default([]),
  /** ROOM-06: paths relative to the room folder, always with "/". */
  photos: z.array(z.object({ file: z.string().min(1), match: photoMatchSchema.optional() })).default([]),
  /** PLACE-01 (schema 2): products from the library placed in this room. */
  products: z.array(placedProductSchema).default([]),
  /** FIN-01 (schema 6): paint on the walls, floor and ceiling. */
  paint: roomPaintSchema.default({ walls: {} }),
  /** LIGHT-02.3 (schema 7): compass bearing wall A faces (0 north, 90 east), or null if not set. */
  wallAFacesDeg: z.number().min(0).lt(360).nullable().default(null),
  /** FIN-03 / FIN-04 (schema 8): wallpaper, tiles and wood on the walls, floor and ceiling. */
  finishes: roomFinishesSchema.default({ walls: {}, areas: [] }),
  /** FIN-09 (schema 9): curtains, by the id of the window, door or archway they hang on. */
  curtains: z.record(z.string(), curtainSchema).default({}),
  /** OPT-01 (schema 13): the room's design options. */
  options: roomOptionsSchema.default(firstOption),
  createdAt: z.string(),
});
export type RoomFile = z.infer<typeof roomFileSchema>;
export type Opening = z.infer<typeof openingSchema>;
export type FixedFeature = z.infer<typeof fixedFeatureSchema>;
export type Socket = z.infer<typeof socketSchema>;

/** What the Project screen needs to draw one room card. */
export interface RoomSummary {
  folder: string;
  name: string;
  type: RoomType;
  shape: RoomShape;
  areaMm2: number;
  /** Library products placed in the room (PLACE-01), for "used in". Every design option counts. */
  productIds: string[];
  /** FIN-03: library samples (wallpaper, tiles, wood) on its walls, floor and ceiling, for "used in". */
  finishIds?: string[];
  /** FIN-09: the fabrics, rods and rod ends of its curtains. */
  curtainIds?: string[];
  /** OPT-01.5: only what the favourite design option uses, for whole-project lists (PROD-06.8). */
  favourite?: Required<Pick<RoomSummary, 'productIds' | 'finishIds' | 'curtainIds'>>;
}

export function newRoomFile(input: { id: string; name: string; type: RoomType; shape: RoomShape; ceilingMm: number; wallThicknessMm: number; createdAt: string; wallAFacesDeg?: number | null }): RoomFile {
  return { schemaVersion: ROOM_SCHEMA_VERSION, openings: [], fixed: [], sockets: [], photos: [], products: [], paint: { walls: {} }, wallAFacesDeg: null, finishes: { walls: {}, areas: [] }, curtains: {}, options: firstOption(), ...input };
}
