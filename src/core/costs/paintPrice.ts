import { z } from 'zod';
import { moneySchema } from '../product/schema';
import type { Paint } from '../room/schema';

// COST-01.5: paint has no product in the library, so its price lives with the project: what one
// tin holds and what it costs, for each colour and finish.

export const paintPriceSchema = z.object({ litres: z.number().min(0.1).max(1000), price: moneySchema.nullable() });
export type PaintPrice = z.infer<typeof paintPriceSchema>;
/** By `paintKey`. */
export const paintPricesSchema = z.record(z.string(), paintPriceSchema);
export type PaintPrices = z.infer<typeof paintPricesSchema>;

/** The tin a paint starts with, until its size is typed. */
export const START_TIN: PaintPrice = { litres: 4, price: null };

/** The same colour in another finish is another tin. */
export const paintKey = (p: Pick<Paint, 'hex' | 'finish'>): string => `${p.hex} ${p.finish}`;
