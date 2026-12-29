import type { Sample } from '../product/schema';
import { ANGLED_WASTE, cutLength, surfaceSize, WASTE, wallDrops, type FinishAmount, type Surface } from './finish';
import { areaMm2, walls } from './geometry';
import { paintAreaMm2, wallAreaNetMm2 } from './paint';
import type { LayingDesign, RoomFile, SurfaceFinish } from './schema';
import { secondShare } from './twoTile';

// FIN-03.4 / FIN-04.5 / FIN-05.6: how much of one sample a room needs, counting every wall, floor,
// ceiling and part of a wall it is on, as the first tile or as the second tile of a two-tile design.

/** Where a sample is used, for the sentence under the amount. */
export interface SampleUse { walls: number[]; floor: boolean; ceiling: boolean; areaWalls: number[]; designs: LayingDesign[] }

/** One tile's size as it is laid (a plank lies with its length across). */
export const tileOf = (s: Sample): { w: number; h: number } => (s.kind === 'wood' ? { w: s.lengthMm, h: s.widthMm } : { w: s.widthMm, h: s.lengthMm });

type Room = Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'finishes'>;

export function roomAmount(room: Room, productId: string, sample: Sample, sampleOf: (id: string) => Sample | undefined, priceMinor: number | null): FinishAmount & { use: SampleUse } {
  const use: SampleUse = { walls: [], floor: false, ceiling: false, areaWalls: [], designs: [] };
  let pieces = 0, area = 0;
  const lengths: number[] = [];
  const halfDrops: boolean[] = [];

  // One place: its size, the part of it that is covered, and the finish laid on it.
  const place = (f: SurfaceFinish | undefined, widthMm: number, heightMm: number, netMm2: number, wallpaperDrops: () => number[]) => {
    if (!f) return false;
    const first = f.productId === productId, asSecond = f.second?.productId === productId;
    if (!first && !asSecond) return false;
    use.designs.push(f.second ? 'straight' : f.design);
    if (sample.kind === 'wallpaper') {
      area += netMm2;
      for (const d of wallpaperDrops()) { lengths.push(cutLength(d, sample.repeatMm)); halfDrops.push(f.design === 'halfDrop'); }
      return true;
    }
    // A two-tile design is laid in the first tile's size; each tile counts its share of the pieces.
    const firstSample = sampleOf(f.productId) ?? sample;
    const cell = tileOf(firstSample);
    const share = f.second ? secondShare(widthMm, heightMm, cell, f.second.pattern, f.direction) : 0;
    const part = (first ? 1 - share : 0) + (asSecond ? share : 0);
    area += netMm2 * part;
    pieces += (netMm2 * part) / (cell.w * cell.h);
    return true;
  };

  for (const w of walls(room.shape)) {
    if (place(room.finishes.walls[String(w.index)], w.lengthMm, room.ceilingMm, paintAreaMm2(room, { kind: 'wall', index: w.index }), () => wallDrops(room, w.index, sample.widthMm))) use.walls.push(w.index);
  }
  for (const kind of ['floor', 'ceiling'] as const) {
    const s: Surface = { kind };
    const { widthMm, heightMm } = surfaceSize(room, s);
    const strips = () => Array.from({ length: Math.ceil(widthMm / sample.widthMm) }, () => heightMm);
    if (place(room.finishes[kind], widthMm, heightMm, areaMm2(room.shape), strips)) use[kind] = true;
  }
  for (const a of room.finishes.areas) {
    const strips = () => Array.from({ length: Math.ceil(a.widthMm / sample.widthMm) }, () => a.heightMm);
    if (place(a.finish, a.widthMm, a.heightMm, wallAreaNetMm2(room, a), strips)) use.areaWalls.push(a.wall);
  }

  if (sample.kind === 'wallpaper') {
    const half = sample.repeatMm > 0 ? sample.repeatMm / 2 : 0;
    const cuts = lengths.map((l, i) => l + (halfDrops[i] && i % 2 ? half : 0));
    let rolls = 0, left = 0;
    for (const c of cuts) {
      if (c > sample.lengthMm) { rolls += Math.ceil(c / sample.lengthMm); continue; }
      if (left < c) { rolls += 1; left = sample.lengthMm; }
      left -= c;
    }
    return { pieces: rolls, boxes: null, areaMm2: area, drops: cuts.length, costMinor: priceMinor === null ? null : rolls * priceMinor, use };
  }
  const angled = use.designs.some((d) => d === 'herringbone' || d === 'diagonal');
  const count = pieces > 0 ? Math.ceil(pieces * (1 + (angled ? ANGLED_WASTE : WASTE)) - 1e-9) : 0;
  const boxes = sample.priceFor === 'box' && sample.perBox ? Math.ceil(count / sample.perBox) : null;
  const costMinor = priceMinor === null ? null : boxes !== null ? boxes * priceMinor : count * priceMinor;
  return { pieces: count, boxes, areaMm2: area, drops: null, costMinor, use };
}
