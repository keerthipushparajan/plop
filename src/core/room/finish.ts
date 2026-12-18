import type { Sample } from '../product/schema';
import { floorOutline, walls } from './geometry';
import { paintAreaMm2, type PaintSurface } from './paint';
import type { LayingDesign, LayingDirection, RoomFile, RoomFinishes, SurfaceFinish } from './schema';

// FIN-03 / FIN-04: wallpaper, tiles and wood on a room's walls, floor and ceiling: where each
// piece goes (so the 3D view can draw the real sample at its true size) and how many to buy.
//
// Coordinates: a surface is a flat rectangle `widthMm` × `heightMm`. On a wall, x runs along
// the wall from its starting corner (left to right as seen from inside) and y up from the floor.
// On the floor and ceiling, x and y are the plan's, measured from the outline's lower-left corner.

export type Surface = PaintSurface;

/** FIN-04.2: the designs each kind can be laid in (in the order the panel shows them). */
export const DESIGNS_FOR: Record<'tile' | 'wood' | 'wallpaper', readonly LayingDesign[]> = {
  tile: ['straight', 'brick', 'herringbone', 'diagonal'],
  wood: ['straight', 'brick', 'herringbone'],
  wallpaper: ['straight', 'halfDrop'],
};

/** FIN-03.4: tiles and planks bought on top of the area, for cuts (more for angled designs). */
export const WASTE = 0.1;
export const ANGLED_WASTE = 0.15;
/** FIN-03.4: wallpaper trimmed off each drop, top and bottom together. */
export const DROP_TRIM_MM = 100;
/** The gap drawn between tiles (grout) and planks, in millimetres. */
export const GROUT_MM: Record<'tile' | 'wood' | 'wallpaper', number> = { tile: 3, wood: 1.5, wallpaper: 0 };

export function finishOf(finishes: RoomFinishes, s: Surface): SurfaceFinish | undefined {
  return s.kind === 'wall' ? finishes.walls[String(s.index)] : finishes[s.kind];
}

/** The room's finishes with one surface changed (undefined takes it off, and the paint shows again). */
export function withFinish(finishes: RoomFinishes, s: Surface, value: SurfaceFinish | undefined): RoomFinishes {
  if (s.kind === 'wall') {
    const next = { ...finishes.walls };
    if (value) next[String(s.index)] = value; else delete next[String(s.index)];
    return { ...finishes, walls: next };
  }
  const next = { ...finishes };
  if (value) next[s.kind] = value; else delete next[s.kind];
  return next;
}

/** FIN-04.1: this finish on every wall. */
export function finishOnAllWalls(finishes: RoomFinishes, room: Pick<RoomFile, 'shape'>, value: SurfaceFinish): RoomFinishes {
  return { ...finishes, walls: Object.fromEntries(walls(room.shape).map((w) => [String(w.index), { ...value }])) };
}

/** True when every wall has this product laid the same way. */
export function onEveryWall(finishes: RoomFinishes, room: Pick<RoomFile, 'shape'>, value: SurfaceFinish): boolean {
  return walls(room.shape).every((w) => JSON.stringify(finishes.walls[String(w.index)]) === JSON.stringify(value));
}

/** The flat rectangle a surface covers, in mm (see the coordinates note above). */
export function surfaceSize(room: Pick<RoomFile, 'shape' | 'ceilingMm'>, s: Surface): { widthMm: number; heightMm: number; minX: number; minY: number } {
  if (s.kind === 'wall') {
    const w = walls(room.shape).find((x) => x.index === s.index);
    return { widthMm: w?.lengthMm ?? 0, heightMm: room.ceilingMm, minX: 0, minY: 0 };
  }
  const pts = floorOutline(room.shape);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  return { widthMm: Math.max(...xs) - minX, heightMm: Math.max(...ys) - minY, minX, minY };
}

/** One piece (tile, plank or wallpaper pattern) on a surface: its centre, size, and turn in degrees (anticlockwise). */
export interface Piece { x: number; y: number; w: number; h: number; angleDeg: number }

/**
 * FIN-04.2: where every piece goes on a `widthMm` × `heightMm` surface. `piece` is one piece as
 * the sample shows it (w across, h up). Vertical turns planks and tiles a quarter turn.
 * Pieces may hang over the edges; the view clips them, as a fitter cuts them.
 */
export function layPieces(widthMm: number, heightMm: number, piece: { w: number; h: number }, design: LayingDesign, direction: LayingDirection = 'horizontal'): Piece[] {
  if (!(widthMm > 0 && heightMm > 0 && piece.w > 0 && piece.h > 0)) return [];
  const turn = direction === 'vertical' ? 90 : 0;
  const out: Piece[] = [];
  const cx = widthMm / 2, cy = heightMm / 2;
  // Pieces turned a quarter (vertical, straight or brick) swap the sizes they take up.
  const [w, h] = turn ? [piece.h, piece.w] : [piece.w, piece.h];

  if (design === 'straight' || design === 'brick' || design === 'halfDrop') {
    if (design === 'halfDrop') {
      // Wallpaper: drops side by side from the left corner; every other drop slides down half a pattern.
      for (let col = 0; col * piece.w < widthMm; col++) {
        const shift = col % 2 ? piece.h / 2 : 0;
        for (let y = -shift; y < heightMm; y += piece.h) out.push({ x: col * piece.w + piece.w / 2, y: y + piece.h / 2, w: piece.w, h: piece.h, angleDeg: 0 });
      }
      return out;
    }
    // Straight and brick start from the bottom left, as a fitter starts from the floor and a corner.
    // Brick shifts every other row (horizontal) or column (vertical) by half a piece.
    for (let row = -1; row * h < heightMm; row++) {
      for (let col = -1; col * w < widthMm; col++) {
        const x = col * w + (design === 'brick' && !turn && row % 2 ? w / 2 : 0) + w / 2;
        const y = row * h + (design === 'brick' && turn && col % 2 ? h / 2 : 0) + h / 2;
        if (x - w / 2 >= widthMm || x + w / 2 <= 0 || y - h / 2 >= heightMm || y + h / 2 <= 0) continue;
        out.push({ x, y, w: piece.w, h: piece.h, angleDeg: turn });
      }
    }
    return out;
  }

  // Diagonal and herringbone are laid on a grid turned 45°, centred on the surface.
  const reach = Math.hypot(widthMm, heightMm) / 2 + Math.max(piece.w, piece.h);
  const turned = (px: number, py: number, deg: number) => {
    const r = (deg * Math.PI) / 180;
    return [cx + px * Math.cos(r) - py * Math.sin(r), cy + px * Math.sin(r) + py * Math.cos(r)] as const;
  };
  const near = (x: number, y: number, size: number) => x + size > 0 && x - size < widthMm && y + size > 0 && y - size < heightMm;

  if (design === 'diagonal') {
    const n = Math.ceil(reach / Math.min(piece.w, piece.h)) + 1;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const [x, y] = turned(i * piece.w, j * piece.h, 45 + turn);
      if (near(x, y, Math.max(piece.w, piece.h))) out.push({ x, y, w: piece.w, h: piece.h, angleDeg: 45 + turn });
    }
    return out;
  }

  // Herringbone: planks long side `L`, short side `s`. In a grid turned 45° they form a staircase
  // of a lying plank and a standing plank, repeating every (s, s) and (L, -L); turned back, the
  // staircase becomes the familiar zigzag running across (horizontal) or up (vertical).
  const L = Math.max(piece.w, piece.h), s = Math.min(piece.w, piece.h);
  const lying = piece.w >= piece.h ? 0 : 90; // the sample's long side lies along x when turned this much
  const base = 45 + turn;
  const ni = Math.ceil((2 * reach) / s) + 2, nj = Math.ceil((2 * reach) / L) + 2;
  for (let i = -ni; i <= ni; i++) for (let j = -nj; j <= nj; j++) {
    const ox = i * s + j * L, oy = i * s - j * L;
    for (const [px, py, extra] of [[ox + L / 2, oy + s / 2, 0], [ox + L + s / 2, oy + s - L / 2, 90]] as const) {
      const [x, y] = turned(px, py, base);
      if (near(x, y, L)) out.push({ x, y, w: piece.w, h: piece.h, angleDeg: base + extra + lying });
    }
  }
  return out;
}

export interface FinishAmount {
  /** Tiles, planks or (wallpaper) rolls needed. */
  pieces: number;
  /** Boxes, when the sample is sold by the box. */
  boxes: number | null;
  /** Area covered, in mm². */
  areaMm2: number;
  /** Wallpaper: how many drops. */
  drops: number | null;
  /** Price in minor units, when the sample has a price. */
  costMinor: number | null;
}

/** FIN-03.4: wallpaper drops for one wall, each the length it needs (doors and windows that span a whole drop are left out). */
export function wallDrops(room: Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings'>, wallIndex: number, rollWidthMm: number): number[] {
  const wall = walls(room.shape).find((w) => w.index === wallIndex);
  if (!wall || rollWidthMm <= 0) return [];
  const drops: number[] = [];
  for (let x0 = 0; x0 < wall.lengthMm - 1; x0 += rollWidthMm) {
    const x1 = Math.min(wall.lengthMm, x0 + rollWidthMm);
    // An opening that spans the whole drop leaves only the wallpaper above and below it.
    const covered = room.openings
      .filter((o) => o.wall === wallIndex && !o.hidden && o.fromCornerMm <= x0 && o.fromCornerMm + o.widthMm >= x1)
      .reduce((sum, o) => sum + Math.max(0, Math.min(o.sillMm + o.heightMm, room.ceilingMm) - o.sillMm), 0);
    const need = room.ceilingMm - covered;
    if (need > 0) drops.push(need);
  }
  return drops;
}

/** A drop's length to cut from the roll: its height plus trimming, rounded up to whole pattern repeats. */
export function cutLength(needMm: number, repeatMm: number): number {
  const raw = needMm + DROP_TRIM_MM;
  return repeatMm > 0 ? Math.ceil(raw / repeatMm - 1e-9) * repeatMm : raw;
}

/** FIN-03.4: how much of a sample the given surfaces need, all together (one buy, one waste allowance). */
export function amountFor(room: Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings'>, surfaces: readonly Surface[], sample: Sample, designs: readonly LayingDesign[], priceMinor: number | null): FinishAmount {
  const areaMm2 = surfaces.reduce((sum, s) => sum + paintAreaMm2(room, s), 0);
  if (sample.kind === 'wallpaper') {
    // Drop by drop: walls are papered in drops the roll's width; ceilings in strips across them.
    const lengths = surfaces.flatMap((s) => {
      if (s.kind === 'wall') return wallDrops(room, s.index, sample.widthMm);
      const { widthMm, heightMm } = surfaceSize({ ...room }, s);
      return Array.from({ length: Math.ceil(widthMm / sample.widthMm) }, () => heightMm);
    }).map((need) => cutLength(need, sample.repeatMm));
    // Half-drop patterns need half a repeat more on every other drop.
    const halfDrop = designs.includes('halfDrop') && sample.repeatMm > 0 ? sample.repeatMm / 2 : 0;
    const cuts = lengths.map((l, i) => l + (i % 2 ? halfDrop : 0));
    let rolls = 0, left = 0;
    for (const c of cuts) {
      if (c > sample.lengthMm) { rolls += Math.ceil(c / sample.lengthMm); continue; }
      if (left < c) { rolls += 1; left = sample.lengthMm; }
      left -= c;
    }
    return { pieces: rolls, boxes: null, areaMm2, drops: cuts.length, costMinor: priceMinor === null ? null : rolls * priceMinor };
  }
  const angled = designs.some((d) => d === 'herringbone' || d === 'diagonal');
  const pieceArea = sample.widthMm * sample.lengthMm;
  const pieces = areaMm2 > 0 ? Math.ceil((areaMm2 / pieceArea) * (1 + (angled ? ANGLED_WASTE : WASTE)) - 1e-9) : 0;
  const boxes = sample.priceFor === 'box' && sample.perBox ? Math.ceil(pieces / sample.perBox) : null;
  const costMinor = priceMinor === null ? null : boxes !== null ? boxes * priceMinor : pieces * priceMinor;
  return { pieces, boxes, areaMm2, drops: null, costMinor };
}
