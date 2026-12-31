import { z } from 'zod';
import { curtainSchema, placedProductSchema, roomDesignSchema, roomFinishesSchema, roomPaintSchema, type PlacedProduct, type RoomDesign, type RoomFile } from '../room/schema';

// DECK-01.2: how a room came together, noted while it is designed. A note holds only what one
// step changed, so the design at any step is worked out by adding the notes up. It is kept in its
// own small text file beside the room, one story for each design option.

export const STORY_FILE = 'story.plop.json';
export const STORY_SCHEMA_VERSION = 1;

/** What a step changed. A product that was taken away is null; paint, finishes and curtains are whole. */
export const designChangeSchema = z.object({
  products: z.record(z.string(), placedProductSchema.nullable()).default({}),
  paint: roomPaintSchema.optional(),
  finishes: roomFinishesSchema.optional(),
  curtains: z.record(z.string(), curtainSchema).optional(),
});
export type DesignChange = z.infer<typeof designChangeSchema>;

export const noteSchema = z.object({ id: z.string().min(1), /** When it last changed, in milliseconds. */ at: z.number(), change: designChangeSchema });
export type Note = z.infer<typeof noteSchema>;

/** DECK-01.3 / 01.4: what the person changed about the steps. Steps are named by their id (steps.ts). */
export const deckEditsSchema = z.object({
  off: z.array(z.string()).default([]),
  words: z.record(z.string(), z.object({ title: z.string().max(200).optional(), line: z.string().max(400).optional() })).default({}),
  order: z.array(z.string()).default([]),
  /** Where a product stood before, as the person remembers it. */
  earlier: z.array(z.object({ id: z.string().min(1), placedId: z.string().min(1), xMm: z.number().finite(), yMm: z.number().finite(), turnDeg: z.number().finite(), fromFloorMm: z.number().min(0).max(20000) })).default([]),
});
export type DeckEdits = z.infer<typeof deckEditsSchema>;
export type EarlierSpot = DeckEdits['earlier'][number];
export const noEdits = (): DeckEdits => ({ off: [], words: {}, order: [], earlier: [] });

export const optionStorySchema = z.object({
  /** What was already there when plop. began noting; null when it was there from the start. */
  base: roomDesignSchema.nullable(),
  notes: z.array(noteSchema).default([]),
  deck: deckEditsSchema.default(noEdits),
});
export type OptionStory = z.infer<typeof optionStorySchema>;

export const roomStorySchema = z.object({ schemaVersion: z.literal(STORY_SCHEMA_VERSION), options: z.record(z.string(), optionStorySchema) });
export type RoomStory = z.infer<typeof roomStorySchema>;

export const emptyDesign = (): RoomDesign => ({ products: [], paint: { walls: {} }, finishes: { walls: {}, areas: [] }, curtains: {} });
export const designOf = ({ products, paint, finishes, curtains }: RoomDesign): RoomDesign => ({ products, paint, finishes, curtains });

/** Changes this close together to the same product are one step: putting it in and finding its place. */
export const SAME_MOVE_MS = 2 * 60_000;
/** And for paint and the rest, where trying a few colours is one step. */
export const SAME_LOOK_MS = 10 * 60_000;
/** Less than this, without turning, isn't a move worth a slide. */
export const NUDGE_MM = 150;
const NUDGE_DEG = 10;

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function changeBetween(before: RoomDesign, after: RoomDesign): DesignChange | null {
  const products: DesignChange['products'] = {}, was = new Map(before.products.map((p) => [p.id, p])), is = new Set(after.products.map((p) => p.id));
  for (const p of after.products) if (!same(was.get(p.id), p)) products[p.id] = p;
  for (const p of before.products) if (!is.has(p.id)) products[p.id] = null;
  const change: DesignChange = { products };
  if (!same(before.paint, after.paint)) change.paint = after.paint;
  if (!same(before.finishes, after.finishes)) change.finishes = after.finishes;
  if (!same(before.curtains, after.curtains)) change.curtains = after.curtains;
  return Object.keys(products).length || change.paint || change.finishes || change.curtains ? change : null;
}

export function withChange(design: RoomDesign, change: DesignChange): RoomDesign {
  const known = new Set(design.products.map((p) => p.id));
  const kept = design.products.flatMap((p) => { const now = change.products[p.id]; return now === null ? [] : [now ?? p]; });
  const fresh = Object.values(change.products).filter((p): p is PlacedProduct => !!p && !known.has(p.id));
  return { products: [...kept, ...fresh], paint: change.paint ?? design.paint, finishes: change.finishes ?? design.finishes, curtains: change.curtains ?? design.curtains };
}

/** The design after the first `count` notes (all of them when left out). */
export const designAt = (story: OptionStory, count = story.notes.length): RoomDesign => story.notes.slice(0, count).reduce((d, n) => withChange(d, n.change), story.base ?? emptyDesign());

/** What a person would say happened between two designs; small nudges and hiding or locking are left out. */
export interface Happened {
  in: string[]; out: string[]; moved: string[];
  light: string[]; flowers: string[];
  paint: boolean; finishes: boolean; curtains: boolean;
}

const turnBetween = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
export const isMove = (a: PlacedProduct, b: PlacedProduct) =>
  Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm, a.fromFloorMm - b.fromFloorMm) >= NUDGE_MM || turnBetween(a.turnDeg, b.turnDeg) >= NUDGE_DEG;

export function happened(before: RoomDesign, after: RoomDesign): Happened {
  const was = new Map(before.products.map((p) => [p.id, p])), is = new Set(after.products.map((p) => p.id));
  const both = after.products.flatMap((p) => { const old = was.get(p.id); return old && old !== p ? [[old, p] as const] : []; });
  const which = (changed: (a: PlacedProduct, b: PlacedProduct) => boolean) => both.filter(([a, b]) => changed(a, b)).map(([, b]) => b.id);
  return {
    in: after.products.filter((p) => !was.has(p.id)).map((p) => p.id),
    out: before.products.filter((p) => !is.has(p.id)).map((p) => p.id),
    moved: which(isMove),
    light: which((a, b) => !same(a.light, b.light)),
    flowers: which((a, b) => !same(a.flowers, b.flowers)),
    paint: !same(before.paint, after.paint), finishes: !same(before.finishes, after.finishes), curtains: !same(before.curtains, after.curtains),
  };
}

const touched = (h: Happened) => [...h.in, ...h.out, ...h.moved, ...h.light, ...h.flowers];
const looks = (h: Happened) => h.paint || h.finishes || h.curtains;
const nothing = (h: Happened) => !touched(h).length && !looks(h);

/** Is this the same step going on, rather than a new one? */
function goesOn(last: Happened, now: Happened, gapMs: number): boolean {
  if (looks(now)) return !touched(now).length && !touched(last).length && gapMs <= SAME_LOOK_MS && (last.curtains ? !now.paint && !now.finishes : !now.curtains);
  const lights = (h: Happened) => h.light.length > 0 && h.light.length === touched(h).length && !looks(h);
  if (lights(now) && lights(last)) return gapMs <= SAME_LOOK_MS;
  const ids = new Set(touched(last));
  return !now.in.length && gapMs <= SAME_MOVE_MS && touched(now).every((id) => ids.has(id));
}

/** One change that isn't a step of its own: it belongs to whatever came last. */
function absorb(story: OptionStory, change: DesignChange): OptionStory {
  const last = story.notes.at(-1);
  if (!last) return story.base ? { ...story, base: withChange(story.base, change) } : story;
  const prior = designAt(story, story.notes.length - 1), all = changeBetween(prior, withChange(withChange(prior, last.change), change));
  return { ...story, notes: [...story.notes.slice(0, -1), { ...last, change: all ?? { products: {} } }] };
}

/** DECK-01.2: the story once the design went from `before` to `after`. */
export function noteChange(story: OptionStory, before: RoomDesign, after: RoomDesign, at: number, id: string): OptionStory {
  const change = changeBetween(before, after);
  if (!change) return story;
  const now = happened(before, after);
  if (nothing(now)) return absorb(story, change);
  const last = story.notes.at(-1);
  if (last) {
    const earlier = { ...story, notes: story.notes.slice(0, -1) }, prior = designAt(earlier);
    if (goesOn(happened(prior, before), now, at - last.at)) {
      const all = changeBetween(prior, after);
      // Tried and taken away again at once, or put back where it was: that was never a step.
      if (!all) return earlier;
      return nothing(happened(prior, after)) ? absorb(earlier, all) : { ...earlier, notes: [...earlier.notes, { ...last, at, change: all }] };
    }
  }
  return { ...story, notes: [...story.notes, { id, at, change }] };
}

/** A story for a design whose steps weren't noted, or one that has fallen behind it (an older backup put back, say). */
function caughtUp(story: OptionStory | undefined, design: RoomDesign, at: number, id: string): OptionStory {
  if (!story) return { base: changeBetween(emptyDesign(), design) ? designOf(design) : null, notes: [], deck: noEdits() };
  return noteChange(story, designAt(story), design, at, id);
}

/** The room's story as it opens, whether or not there is a file for it yet. */
export function openStory(saved: RoomStory | null, room: RoomFile, at: number, newId: () => string): RoomStory {
  const { list, openId } = room.options, options: RoomStory['options'] = {};
  for (const o of list) options[o.id] = caughtUp(saved?.options[o.id], o.id === openId ? room : o.design ?? emptyDesign(), at, newId());
  return { schemaVersion: STORY_SCHEMA_VERSION, options };
}

/** The story after one edit of the room. Undo doesn't come here: it goes back to the story as it was. */
export function nextStory(story: RoomStory, before: RoomFile, after: RoomFile, at: number, newId: () => string): RoomStory {
  const from = before.options.openId, to = after.options.openId;
  const options = { ...story.options };
  // OPT-01.4: a new option is a copy of the one that was open, so it shares the steps so far.
  for (const o of after.options.list) if (!options[o.id] && options[from]) options[o.id] = { ...options[from], deck: noEdits() };
  for (const id of Object.keys(options)) if (!after.options.list.some((o) => o.id === id)) delete options[id];
  const now = options[to];
  if (from === to && now) options[to] = noteChange(now, before, after, at, newId());
  return { ...story, options };
}
