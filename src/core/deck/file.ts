import { z } from 'zod';

// DECK-01.7: what the window hands over to be made into a PowerPoint file.
const MAX_BYTES = 40 * 1024 * 1024;
const starts = (bytes: Uint8Array, with_: number[]) => with_.every((b, i) => bytes[i] === b);
const picture = (magic: number[]) => z.object({
  bytes: z.instanceof(Uint8Array).refine((b) => b.length <= MAX_BYTES && starts(b, magic), 'Not a picture'),
  width: z.number().int().positive(), height: z.number().int().positive(),
});
export const jpegSchema = picture([0xff, 0xd8, 0xff]);
export const pngSchema = picture([0x89, 0x50, 0x4e, 0x47]);
export type Picture = z.infer<typeof jpegSchema>;

/** A very long name is cut, never a reason not to make the deck. */
const upTo = (n: number) => z.string().transform((s) => s.slice(0, n));
const words = { title: upTo(200), line: upTo(400) };
export const deckFileSchema = z.object({
  /** The room's name as typed, for the file's name. */
  room: upTo(200),
  wordmark: pngSchema,
  cover: z.object({ ...words, picture: jpegSchema }),
  steps: z.array(z.object({ ...words, picture: jpegSchema, plan: pngSchema, was: jpegSchema.nullable() })).max(300),
  end: z.object({ ...words, before: jpegSchema, after: jpegSchema }),
});
export type DeckFile = z.infer<typeof deckFileSchema>;
