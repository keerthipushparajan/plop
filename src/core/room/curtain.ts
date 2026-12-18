import type { Sample } from '../product/schema';
import { curtainSchema, type Curtain, type CurtainLength, type Opening } from './schema';

// FIN-09: curtains on windows, doors and archways: where the rod goes, how long the curtain
// is, and how much fabric to buy. All in millimetres; heights from the finished floor.

/** FIN-09.6: the rod is this much wider than the opening on each side, and this much above it. */
export const ROD_EXTRA_MM = 150;
export const ROD_ABOVE_MM = 150;
/** The rod stays at least this far under the ceiling. */
export const ROD_UNDER_CEILING_MM = 20;
/** "To the floor" stops just short of it, so the fabric doesn't drag. */
export const FLOOR_GAP_MM = 10;
/** Window "Below the sill" hangs this far past the sill; door "Just above floor" stops this high. */
export const BELOW_SILL_MM = 200;
export const ABOVE_FLOOR_MM = 50;
/** FIN-09.7: fabric gathered to twice the rod's width, plus top and bottom hems on each drop. */
export const FULLNESS = 2;
export const HEMS_MM = 300;

type Hung = Pick<Opening, 'kind' | 'widthMm' | 'heightMm' | 'sillMm'>;

/** A new curtain with this fabric: a flowing pair to the floor, on the opening plus 15 cm each side. */
export const newCurtain = (fabricId: string): Curtain => curtainSchema.parse({ fabricId });

/** The bottom of the opening, from the floor (windows start at their sill; doors and archways at 0). */
const bottomOf = (o: Hung) => (o.kind === 'window' ? o.sillMm : 0);

/** FIN-09.6: the rod's height from the floor, kept under the ceiling. */
export function rodHeightMm(c: Pick<Curtain, 'rodAboveMm'>, o: Hung, ceilingMm: number): number {
  return Math.min(bottomOf(o) + o.heightMm + c.rodAboveMm, ceilingMm - ROD_UNDER_CEILING_MM);
}

export function rodWidthMm(c: Pick<Curtain, 'rodWidthMm'>, o: Hung): number {
  return c.rodWidthMm ?? o.widthMm + 2 * ROD_EXTRA_MM;
}

/** FIN-09.5: each quick length, from the rod down, for this opening. */
export function quickLength(which: Exclude<CurtainLength, 'typed'>, c: Pick<Curtain, 'rodAboveMm'>, o: Hung, ceilingMm: number): number {
  const rod = rodHeightMm(c, o, ceilingMm);
  const toFloor = rod - FLOOR_GAP_MM;
  if (o.kind === 'window') {
    if (which === 'sill') return Math.max(100, rod - o.sillMm);
    if (which === 'below') return Math.max(100, Math.min(toFloor, rod - o.sillMm + BELOW_SILL_MM));
    return toFloor;
  }
  // Doors and archways: the door's height, just above the floor, or to the floor.
  if (which === 'sill') return Math.max(100, Math.min(toFloor, o.heightMm));
  if (which === 'below') return Math.max(100, rod - ABOVE_FLOOR_MM);
  return toFloor;
}

/** The curtain's length from the rod down, never past the floor. */
export function curtainLengthMm(c: Curtain, o: Hung, ceilingMm: number): number {
  const rod = rodHeightMm(c, o, ceilingMm);
  const wanted = c.length === 'typed' && c.lengthMm ? c.lengthMm : quickLength(c.length === 'typed' ? 'floor' : c.length, c, o, ceilingMm);
  return Math.min(wanted, rod - FLOOR_GAP_MM);
}

/** FIN-09.7: drops of fabric across the rod, gathered to twice its width (a pair needs an even number). */
export function dropsFor(rodWidth: number, fabricWidthMm: number, panels: Curtain['panels']): number {
  const n = Math.max(1, Math.ceil((rodWidth * FULLNESS) / Math.max(1, fabricWidthMm) - 1e-9));
  return panels === 'pair' ? Math.max(2, n + (n % 2)) : n;
}

/** FIN-09.7: metres of fabric to buy (to the next 10 cm): each drop is the length plus hems. */
export function fabricMetres(rodWidth: number, lengthMm: number, fabric: Pick<Sample, 'widthMm'>, panels: Curtain['panels']): number {
  const mm = dropsFor(rodWidth, fabric.widthMm, panels) * (lengthMm + HEMS_MM);
  return Math.ceil(Math.round(mm) / 100 - 1e-9) / 10;
}
