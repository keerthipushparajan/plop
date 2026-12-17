import { areaMm2, walls } from './geometry';
import { paintSchema, type Paint, type RoomFile, type RoomPaint } from './schema';

// FIN-01 / FIN-02: paint on a room's walls, floor and ceiling, and how much of it to buy.
// Areas are worked out from the room model (CLAUDE.md 4.4), in square millimetres, and shown
// in square metres.

export type PaintSurface = { kind: 'wall'; index: number } | { kind: 'floor' } | { kind: 'ceiling' };

/** FIN-02.2: paint bought on top of what the area needs, for the roller and touch-ups. */
export const PAINT_WASTE = 0.1;

/** A new paint: matte, two coats, 10 m² a litre, unless the person changes them. */
export function newPaint(hex: string, name = ''): Paint {
  return paintSchema.parse({ hex: tidyHex(hex) ?? '#FFFFFF', name });
}

/** "#abc", "aabbcc" or "#AABBCC" as "#AABBCC"; anything else null. */
export function tidyHex(typed: string): string | null {
  const t = typed.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(t)) return `#${t.split('').map((c) => c + c).join('')}`.toUpperCase();
  if (/^[0-9a-f]{6}$/i.test(t)) return `#${t}`.toUpperCase();
  return null;
}

export function paintOf(paint: RoomPaint, s: PaintSurface): Paint | undefined {
  return s.kind === 'wall' ? paint.walls[String(s.index)] : paint[s.kind];
}

/** The room's paint with one surface changed (undefined takes the paint off). */
export function withPaint(paint: RoomPaint, s: PaintSurface, value: Paint | undefined): RoomPaint {
  if (s.kind === 'wall') {
    const next = { ...paint.walls };
    if (value) next[String(s.index)] = value; else delete next[String(s.index)];
    return { ...paint, walls: next };
  }
  const next = { ...paint };
  if (value) next[s.kind] = value; else delete next[s.kind];
  return next;
}

/** FIN-01.4: this paint on every wall of the room. */
export function onAllWalls(paint: RoomPaint, room: Pick<RoomFile, 'shape'>, value: Paint): RoomPaint {
  return { ...paint, walls: Object.fromEntries(walls(room.shape).map((w) => [String(w.index), { ...value }])) };
}

/** FIN-02.2: the area to paint, in mm²: a wall less its doors, windows and archways; the floor; the ceiling. */
export function paintAreaMm2(room: Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings'>, s: PaintSurface): number {
  if (s.kind !== 'wall') return areaMm2(room.shape);
  const wall = walls(room.shape).find((w) => w.index === s.index);
  if (!wall) return 0;
  const holes = room.openings
    .filter((o) => o.wall === s.index)
    .reduce((sum, o) => {
      // Only the part of an opening that is on the wall counts.
      const width = Math.max(0, Math.min(o.fromCornerMm + o.widthMm, wall.lengthMm) - Math.max(0, o.fromCornerMm));
      const height = Math.max(0, Math.min(o.sillMm + o.heightMm, room.ceilingMm) - o.sillMm);
      return sum + width * height;
    }, 0);
  return Math.max(0, wall.lengthMm * room.ceilingMm - holes);
}

/** FIN-02.2: litres = area × coats ÷ coverage, plus 10%, rounded up to the next 0.1 litre. */
export function litresFor(areaMm2Value: number, paint: Pick<Paint, 'coats' | 'coverageM2'>): number {
  const m2 = areaMm2Value / 1e6;
  const exact = (m2 * paint.coats / paint.coverageM2) * (1 + PAINT_WASTE);
  // Work in tenths, and forgive floating-point dust before rounding up.
  return Math.ceil(Math.round(exact * 1e6) / 1e5) / 10;
}
