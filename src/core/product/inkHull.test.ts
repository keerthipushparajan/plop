import { describe, expect, it } from 'vitest';
import { inkHull, softenNormals, surfaceNormals } from './inkHull';
import { outlineFromMask, ROUND_SECTION, shapeFromOutline } from './silhouette';

/** A vase-like outline with a slightly ragged edge, like a real cut-out. */
function raggedVase() {
  const w = 120, h = 160, mask = new Uint8Array(w * h);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 11; y < 150; y++) {
    const r = 20 + 30 * Math.sin((Math.PI * (y - 10)) / 140), left = Math.floor(random() * 2), right = Math.floor(random() * 2);
    for (let x = Math.round(60 - r) + left; x <= Math.round(60 + r) - right; x++) mask[y * w + x] = 1;
  }
  return shapeFromOutline(outlineFromMask(mask, w, h)!, null, 180, 180, 420, ROUND_SECTION);
}

/** Triangles of the outline that face the other way from the same triangle of the cartoon: each shows as a dark speck. */
function folds(positions: ArrayLike<number>, hull: ArrayLike<number>, indices: ArrayLike<number>): number {
  const facing = (p: ArrayLike<number>, t: number) => {
    const a = indices[t]! * 3, b = indices[t + 1]! * 3, c = indices[t + 2]! * 3;
    const u = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!], v = [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!];
    return [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
  };
  let n = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const s = facing(positions, t), k = facing(hull, t);
    if (s[0]! * k[0]! + s[1]! * k[1]! + s[2]! * k[2]! < 0) n++;
  }
  return n;
}

describe('VIEW-05.18 the ink outline shows only round the edge', () => {
  it('VIEW-05.18 surface directions point out of the shape', () => {
    const shape = raggedVase();
    const n = surfaceNormals(shape.positions, shape.indices);
    // The point nearest the front middle faces the viewer.
    let best = 0;
    for (let k = 0; k < shape.positions.length; k += 3) if (shape.positions[k + 2]! > shape.positions[best + 2]!) best = k;
    expect(n[best + 2]).toBeGreaterThan(0.9);
    const soft = softenNormals(n, shape.indices);
    expect(Math.hypot(soft[best]!, soft[best + 1]!, soft[best + 2]!)).toBeCloseTo(1, 5);
  });

  it('VIEW-05.18 a round product with a ragged cut-out gets no ink specks', () => {
    const shape = raggedVase();
    const plain = folds(shape.positions, inkHull(shape.positions, shape.indices, 10, 0), shape.indices);
    const soft = folds(shape.positions, inkHull(shape.positions, shape.indices, 10), shape.indices);
    // Pushed out along the exact surface direction, the outline folds in many places (the bug).
    expect(plain).toBeGreaterThan(20);
    expect(soft).toBe(0);
  });
});
