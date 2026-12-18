import { layPieces, type Piece } from './finish';
import type { LayingDirection, TwoTilePattern } from './schema';

// FIN-04.3: two tiles in one design, laid straight in the first tile's size from the bottom left
// corner (as layPieces lays them). A checkerboard swaps tile every other piece; a border is one row
// of the second tile round the edge of the surface. Coordinates as in finish.ts.

/** The space one piece takes up on the surface (a quarter turn swaps its sides). */
export function cellOf(piece: { w: number; h: number }, direction: LayingDirection): { w: number; h: number } {
  return direction === 'vertical' ? { w: piece.h, h: piece.w } : { w: piece.w, h: piece.h };
}

/** True when this piece (from layPieces, straight) is the second tile. */
export function isSecond(p: Piece, cell: { w: number; h: number }, widthMm: number, heightMm: number, pattern: TwoTilePattern): boolean {
  const col = Math.round((p.x - cell.w / 2) / cell.w), row = Math.round((p.y - cell.h / 2) / cell.h);
  if (pattern === 'checker') return (((col + row) % 2) + 2) % 2 === 1;
  // A border piece touches an edge of the surface (a cut piece at the far edge counts too).
  return col <= 0 || row <= 0 || p.x + cell.w / 2 >= widthMm - 0.5 || p.y + cell.h / 2 >= heightMm - 0.5;
}

/** FIN-04.5: the share of a surface's pieces that are the second tile (0 to 1). */
export function secondShare(widthMm: number, heightMm: number, piece: { w: number; h: number }, pattern: TwoTilePattern, direction: LayingDirection = 'horizontal'): number {
  const pieces = layPieces(widthMm, heightMm, piece, 'straight', direction);
  if (!pieces.length) return 0;
  const cell = cellOf(piece, direction);
  return pieces.filter((p) => isSecond(p, cell, widthMm, heightMm, pattern)).length / pieces.length;
}
