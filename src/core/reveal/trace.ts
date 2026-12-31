import type { Bvh } from './bvh';
import type { RevealScene } from './scene';

// REND-04.2: follows light backwards from the camera (path tracing). For every dot of the picture
// a ray goes into the room; where it lands we add the light arriving from the windows, the sun and
// the lamps, then follow a bounce to pick up light reflected off the walls, floor and furniture.
// Averaging many such rays gives soft shadows and coloured light bouncing, as in a photograph.
//
// The light on a surface is kept apart from the surface's own colour, so smoothing the grain
// (denoise.ts) never blurs a pattern, a tile joint or a product's photo.

/** What the tracer adds up for each dot; three numbers each unless said. Divide by `samples`. */
export interface Tally {
  /** Light falling on the surface (without its own colour). */
  light: Float32Array;
  /** Shine and reflections. */
  shine: Float32Array;
  /** The surface's own colour, and light it gives off itself. */
  colour: Float32Array;
  glow: Float32Array;
  /** Which way it faces, and how far away it is (one number); how much of the dot is room, not background (one). */
  normal: Float32Array;
  depth: Float32Array;
  cover: Float32Array;
  /** How much of the dot is window glass (one). It is put in after developing, so its edges stay smooth. */
  glass: Float32Array;
  /** Sum of the brightness squared (one number), to know how grainy it still is. */
  square: Float32Array;
  /** REND-03.4: how much of the dot is something the design doesn't change (one), seen straight, not in a mirror. */
  kept: Float32Array;
}

export function newTally(dots: number): Tally {
  const three = () => new Float32Array(dots * 3), one = () => new Float32Array(dots);
  return { light: three(), shine: three(), colour: three(), glow: three(), normal: three(), depth: one(), cover: one(), glass: one(), square: one(), kept: one() };
}

const BOUNCES = 4;
const NEAR = 0.6;
const FAR = 1e9;
/** A single ray brighter than this (against the window's own brightness) is held back, so no white specks. */
const TOO_BRIGHT = 6;
const TO_LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

export function makeTracer(scene: RevealScene, bvh: Bvh) {
  const { positions: P, normals: N, uvs: UV, material: MAT, owner: OWN, cutAway: CUT, materials, textures, windows, lamps, sun, fill, beyond, camera: cam } = scene;
  const { bounds: B, count: CNT, link: LNK, axis: AX, order: ORD } = bvh;
  const isWindow = Uint8Array.from(materials, (m) => (m.window ? 1 : 0));
  const stack = new Uint32Array(96);
  // The latest hit.
  let hitT = 0, hitTri = -1, hitU = 0, hitV = 0;

  /** The nearest triangle along a ray, leaving out cut-away walls when `eye`, and one product when `skip` >= 0. */
  const hit = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number, eye: boolean, any: boolean, skip: number): boolean => {
    hitT = far; hitTri = -1;
    if (!CNT.length) return false;
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let top = 0, node = 0;
    for (;;) {
      const b = node * 6;
      const x0 = (B[b]! - ox) * ix, x1 = (B[b + 3]! - ox) * ix, y0 = (B[b + 1]! - oy) * iy, y1 = (B[b + 4]! - oy) * iy, z0 = (B[b + 2]! - oz) * iz, z1 = (B[b + 5]! - oz) * iz;
      const near = Math.max(x0 < x1 ? x0 : x1, y0 < y1 ? y0 : y1, z0 < z1 ? z0 : z1, 0);
      const farther = Math.min(x0 > x1 ? x0 : x1, y0 > y1 ? y0 : y1, z0 > z1 ? z0 : z1, hitT);
      if (near <= farther * 1.0000004 + 1e-4) {
        const c = CNT[node]!;
        if (c === 0) {
          const k = AX[node]!, back = k === 0 ? dx < 0 : k === 1 ? dy < 0 : dz < 0;
          if (back) { stack[top++] = node + 1; node = LNK[node]!; } else { stack[top++] = LNK[node]!; node = node + 1; }
          continue;
        }
        for (let i = LNK[node]!, e = i + c; i < e; i++) {
          const t = ORD[i]!;
          if ((eye && CUT[t]) || (skip >= 0 && OWN[t] === skip)) continue;
          const p = t * 9;
          const ax = P[p]!, ay = P[p + 1]!, az = P[p + 2]!;
          const e1x = P[p + 3]! - ax, e1y = P[p + 4]! - ay, e1z = P[p + 5]! - az, e2x = P[p + 6]! - ax, e2y = P[p + 7]! - ay, e2z = P[p + 8]! - az;
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-9 && det < 1e-9) continue;
          const inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az;
          const u = (sx * px + sy * py + sz * pz) * inv;
          if (u < 0 || u > 1) continue;
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < 0 || u + v > 1) continue;
          const d = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (d > NEAR && d < hitT) { hitT = d; hitTri = t; hitU = u; hitV = v; if (any) return true; }
        }
      }
      if (top === 0) return hitTri >= 0;
      node = stack[--top]!;
    }
  };

  // What the latest hit looks like: its own colour, the way it faces (smoothed), and the flat face.
  let cr = 0, cg = 0, cb = 0, glass = false, nx = 0, ny = 0, nz = 0, gx = 0, gy = 0, gz = 0;
  const lookAt = (t: number, u: number, v: number, dx: number, dy: number, dz: number, smooth: boolean) => {
    const m = materials[MAT[t]!]!, w = 1 - u - v;
    cr = m.colour[0]; cg = m.colour[1]; cb = m.colour[2]; glass = false;
    if (m.texture >= 0) {
      const tx = textures[m.texture]!, q = t * 6;
      let s = w * UV[q]! + u * UV[q + 2]! + v * UV[q + 4]!, r = 1 - (w * UV[q + 1]! + u * UV[q + 3]! + v * UV[q + 5]!);
      if (tx.repeat) { s -= Math.floor(s); r -= Math.floor(r); }
      const D = tx.data, X = s * tx.w - 0.5, Y = r * tx.h - 0.5;
      const at = (x: number, y: number) => {
        const xx = tx.repeat ? ((x % tx.w) + tx.w) % tx.w : x < 0 ? 0 : x >= tx.w ? tx.w - 1 : x;
        const yy = tx.repeat ? ((y % tx.h) + tx.h) % tx.h : y < 0 ? 0 : y >= tx.h ? tx.h - 1 : y;
        return (yy * tx.w + xx) * 4;
      };
      const x0 = Math.floor(X), y0 = Math.floor(Y);
      glass = !!m.mirrorNormal && D[at(Math.round(X), Math.round(Y)) + 3] === 0;
      if (smooth) {
        const fx = X - x0, fy = Y - y0, a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
        const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
        cr *= wa * TO_LINEAR[D[a]!]! + wb * TO_LINEAR[D[b]!]! + wc * TO_LINEAR[D[c]!]! + wd * TO_LINEAR[D[d]!]!;
        cg *= wa * TO_LINEAR[D[a + 1]!]! + wb * TO_LINEAR[D[b + 1]!]! + wc * TO_LINEAR[D[c + 1]!]! + wd * TO_LINEAR[D[d + 1]!]!;
        cb *= wa * TO_LINEAR[D[a + 2]!]! + wb * TO_LINEAR[D[b + 2]!]! + wc * TO_LINEAR[D[c + 2]!]! + wd * TO_LINEAR[D[d + 2]!]!;
      } else {
        const a = at(Math.round(X), Math.round(Y));
        cr *= TO_LINEAR[D[a]!]!; cg *= TO_LINEAR[D[a + 1]!]!; cb *= TO_LINEAR[D[a + 2]!]!;
      }
    }
    // Nothing real reflects every bit of light.
    cr = Math.min(0.9, cr); cg = Math.min(0.9, cg); cb = Math.min(0.9, cb);
    const p = t * 9;
    const e1x = P[p + 3]! - P[p]!, e1y = P[p + 4]! - P[p + 1]!, e1z = P[p + 5]! - P[p + 2]!, e2x = P[p + 6]! - P[p]!, e2y = P[p + 7]! - P[p + 1]!, e2z = P[p + 8]! - P[p + 2]!;
    gx = e1y * e2z - e1z * e2y; gy = e1z * e2x - e1x * e2z; gz = e1x * e2y - e1y * e2x;
    let l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    gx /= l; gy /= l; gz /= l;
    nx = w * N[p]! + u * N[p + 3]! + v * N[p + 6]!; ny = w * N[p + 1]! + u * N[p + 4]! + v * N[p + 7]!; nz = w * N[p + 2]! + u * N[p + 5]! + v * N[p + 8]!;
    l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (l > 1e-6) { nx /= l; ny /= l; nz /= l; } else { nx = gx; ny = gy; nz = gz; }
    // Both faces towards where we look from.
    if (gx * dx + gy * dy + gz * dz > 0) { gx = -gx; gy = -gy; gz = -gz; }
    if (nx * gx + ny * gy + nz * gz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    if (nx * dx + ny * dy + nz * dz > -0.02) { nx = gx; ny = gy; nz = gz; }
  };

  let seed = 1;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };

  const windowTotal = windows.reduce((s, w) => s + w.area, 0);
  const lampTotal = lamps.reduce((s, l) => s + l.power[0] + l.power[1] + l.power[2], 0);
  let lr = 0, lg = 0, lb = 0;
  /** Light arriving straight from a window, the sun and a lamp at a point facing n; into lr, lg, lb. */
  const kinds = (windowTotal > 0 ? 1 : 0) + (sun ? 1 : 0) + (lampTotal > 0 ? 1 : 0);
  /** `one`: asks only one kind of light, picked at random, and counts it for all of them (further bounces matter less). */
  const lightAt = (x: number, y: number, z: number, nx: number, ny: number, nz: number, r1: number, r2: number, one: boolean) => {
    lr = lg = lb = 0;
    let ask = one ? Math.floor(random() * kinds) : 0;
    if (windowTotal > 0 && (!one || kinds < 2 || ask-- === 0)) {
      let pick = random() * windowTotal, i = 0;
      while (i < windows.length - 1 && pick > windows[i]!.area) pick -= windows[i++]!.area;
      const w = windows[i]!;
      const dx = w.corner[0] + w.u[0] * r1 + w.v[0] * r2 - x, dy = w.corner[1] + w.u[1] * r1 + w.v[1] * r2 - y, dz = w.corner[2] + w.u[2] * r1 + w.v[2] * r2 - z;
      const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
      const here = (dx * nx + dy * ny + dz * nz) / d, there = -(dx * w.normal[0] + dy * w.normal[1] + dz * w.normal[2]) / d;
      if (here > 0 && there > 0 && !hit(x, y, z, dx / d, dy / d, dz / d, d - 2, false, true, -1)) {
        const g = Math.min(4, (here * there * windowTotal) / (Math.PI * d2));
        lr += g * w.emit[0]; lg += g * w.emit[1]; lb += g * w.emit[2];
      }
    }
    if (sun && (!one || kinds < 2 || ask-- === 0)) {
      // A slightly blurred sun, for soft shadow edges.
      let dx = sun.to[0] + (random() - 0.5) * 0.035, dy = sun.to[1] + (random() - 0.5) * 0.035, dz = sun.to[2] + (random() - 0.5) * 0.035;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
      const here = dx * nx + dy * ny + dz * nz;
      // It counts when the first thing towards the sun is a window.
      if (here > 0 && hit(x, y, z, dx, dy, dz, FAR, false, false, -1) && isWindow[MAT[hitTri]!]) { lr += here * sun.light[0]; lg += here * sun.light[1]; lb += here * sun.light[2]; }
    }
    if (lampTotal > 0 && (!one || kinds < 2 || ask === 0)) {
      let pick = random() * lampTotal, i = 0;
      const size = (k: number) => lamps[k]!.power[0] + lamps[k]!.power[1] + lamps[k]!.power[2];
      while (i < lamps.length - 1 && pick > size(i)) pick -= size(i++);
      const a = lamps[i]!, share = size(i) / lampTotal;
      const c = 1 - 2 * random(), s = Math.sqrt(1 - c * c), f = 2 * Math.PI * random();
      const dx = a.at[0] + a.radius * s * Math.cos(f) - x, dy = a.at[1] + a.radius * c - y, dz = a.at[2] + a.radius * s * Math.sin(f) - z;
      const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), here = (dx * nx + dy * ny + dz * nz) / d;
      if (here > 0 && !hit(x, y, z, dx / d, dy / d, dz / d, d, false, true, a.owner)) {
        const g = here / (Math.max(d2, a.radius * a.radius * 4) * share);
        lr += g * a.power[0]; lg += g * a.power[1]; lb += g * a.power[2];
      }
    }
    if (one && kinds > 1) { lr *= kinds; lg *= kinds; lb *= kinds; }
  };

  let ox = 0, oy = 0, oz = 0, dx = 0, dy = 0, dz = 0;
  /** Turns (dx, dy, dz) into a random direction leaving a matt surface facing n. */
  const scatter = (nx: number, ny: number, nz: number, r1: number, r2: number) => {
    const c = 1 - 2 * r1, s = Math.sqrt(Math.max(0, 1 - c * c)), f = 2 * Math.PI * r2;
    dx = nx + s * Math.cos(f); dy = ny + c; dz = nz + s * Math.sin(f);
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= l; dy /= l; dz /= l;
  };
  const reflect = (nx: number, ny: number, nz: number, rough: number) => {
    const d = 2 * (dx * nx + dy * ny + dz * nz);
    dx -= d * nx; dy -= d * ny; dz -= d * nz;
    if (rough > 0) {
      const a = rough * rough, c = 1 - 2 * random(), s = Math.sqrt(1 - c * c), f = 2 * Math.PI * random(), k = a * Math.sqrt(random()) * 1.4;
      dx += k * s * Math.cos(f); dy += k * c; dz += k * s * Math.sin(f);
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
      const out = dx * gx + dy * gy + dz * gz;
      if (out < 0.01) { dx += (0.02 - out) * gx; dy += (0.02 - out) * gy; dz += (0.02 - out) * gz; }
    }
  };

  let pr = 0, pg = 0, pb = 0;
  /** Light coming back along the ray (ox.. dx..), after more bounces; into pr, pg, pb. `sees` counts windows it runs into. */
  const follow = (bounces: number, sees: boolean) => {
    pr = pg = pb = 0;
    let tr = 1, tg = 1, tb = 1;
    for (let b = 0; b < bounces; b++) {
      if (!hit(ox, oy, oz, dx, dy, dz, FAR, false, false, -1)) { pr += tr * beyond[0]; pg += tg * beyond[1]; pb += tb * beyond[2]; return; }
      const t = hitTri, m = materials[MAT[t]!]!;
      ox += dx * hitT; oy += dy * hitT; oz += dz * hitT;
      if (m.window) { if (sees) { pr += tr * m.emit[0]; pg += tg * m.emit[1]; pb += tb * m.emit[2]; } return; }
      lookAt(t, hitU, hitV, dx, dy, dz, false);
      if (glass) { reflect(m.mirrorNormal![0], m.mirrorNormal![1], m.mirrorNormal![2], 0); tr *= 0.9; tg *= 0.92; tb *= 0.91; sees = true; continue; }
      pr += tr * m.emit[0] * cr; pg += tg * m.emit[1] * cg; pb += tb * m.emit[2] * cb;
      tr *= cr; tg *= cg; tb *= cb;
      ox += gx * 0.4; oy += gy * 0.4; oz += gz * 0.4;
      lightAt(ox, oy, oz, nx, ny, nz, random(), random(), b > 0);
      pr += tr * lr; pg += tg * lg; pb += tb * lb;
      // Dark paths rarely matter: most stop early, the rest count for more.
      if (b > 0) { const keep = Math.min(0.95, Math.max(tr, tg, tb)); if (random() > keep) return; tr /= keep; tg /= keep; tb /= keep; }
      sees = false;
      scatter(nx, ny, nz, random(), random());
    }
    pr += tr * fill[0]; pg += tg * fill[1]; pb += tb * fill[2];
  };

  /** Adds `samples` rays to every dot in the rows y0 to y1 of a w by h picture; the tally holds only those rows. */
  const rows = (w: number, h: number, y0: number, y1: number, first: number, samples: number, tally: Tally) => {
    for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
      const i = (y - y0) * w + x, i3 = i * 3;
      seed = (Math.imul(y * w + x + 1, 0x9e3779b1) ^ 0x5bd1e995) | 0 || 1;
      random(); random();
      // The same evenly spread pattern for every dot, started somewhere else in each.
      const a0 = random(), a1 = random(), a2 = random(), a3 = random(), a4 = random(), a5 = random();
      seed = (seed ^ Math.imul(first + 1, 0x85ebca6b)) | 0 || 1;
      for (let s = first; s < first + samples; s++) {
        const jx = (a0 + s * 0.7548776662) % 1, jy = (a1 + s * 0.5698402910) % 1;
        const u1 = (a2 + s * 0.8191725134) % 1, u2 = (a3 + s * 0.6710436067) % 1, v1 = (a4 + s * 0.8566748839) % 1, v2 = (a5 + s * 0.7338918566) % 1;
        const sx = (2 * (x + jx) / w - 1) * cam.tanX, sy = (1 - 2 * (y + jy) / h) * cam.tanY;
        dx = cam.forward[0] + cam.right[0] * sx + cam.up[0] * sy; dy = cam.forward[1] + cam.right[1] * sx + cam.up[1] * sy; dz = cam.forward[2] + cam.right[2] * sx + cam.up[2] * sy;
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
        [ox, oy, oz] = cam.at;
        let far = 0, tint = 1, eye = true;
        // Through mirrors to the first real surface.
        for (let mirrors = 0; ; mirrors++) {
          if (!hit(ox, oy, oz, dx, dy, dz, FAR, eye, false, -1)) { if (!eye) { tally.cover[i]!++; tally.depth[i]! += far + 9000; tally.glow[i3]! += tint * beyond[0]; tally.glow[i3 + 1]! += tint * beyond[1]; tally.glow[i3 + 2]! += tint * beyond[2]; } break; }
          const t = hitTri, m = materials[MAT[t]!]!;
          far += hitT;
          ox += dx * hitT; oy += dy * hitT; oz += dz * hitT;
          lookAt(t, hitU, hitV, dx, dy, dz, true);
          if (glass && mirrors < 3) { const n = m.mirrorNormal!; reflect(n[0], n[1], n[2], 0); tint *= 0.92; eye = false; ox += n[0] * 45; oy += n[1] * 45; oz += n[2] * 45; continue; }
          tally.cover[i]!++;
          tally.depth[i]! += far;
          if (m.keep && eye) tally.kept[i]!++;
          if (m.window) { tally.glass[i]!++; break; }
          tally.normal[i3]! += nx; tally.normal[i3 + 1]! += ny; tally.normal[i3 + 2]! += nz;
          tally.glow[i3]! += tint * m.emit[0] * cr; tally.glow[i3 + 1]! += tint * m.emit[1] * cg; tally.glow[i3 + 2]! += tint * m.emit[2] * cb;
          tally.colour[i3]! += tint * cr; tally.colour[i3 + 1]! += tint * cg; tally.colour[i3 + 2]! += tint * cb;
          const fx = nx, fy = ny, fz = nz;
          const px = ox + gx * 0.4, py = oy + gy * 0.4, pz = oz + gz * 0.4;
          if (m.coat > 0) {
            const c = Math.max(0, -(dx * nx + dy * ny + dz * nz)), strength = m.coat * (0.04 + 0.96 * (1 - c) ** 5 * (1 - m.rough * 0.7));
            const chance = Math.min(1, 0.25 + strength);
            if (random() < chance) {
              const kx = dx, ky = dy, kz = dz;
              ox = px; oy = py; oz = pz;
              reflect(nx, ny, nz, m.rough);
              follow(3, true);
              const k = (tint * strength) / chance;
              tally.shine[i3]! += Math.min(TOO_BRIGHT, pr) * k; tally.shine[i3 + 1]! += Math.min(TOO_BRIGHT, pg) * k; tally.shine[i3 + 2]! += Math.min(TOO_BRIGHT, pb) * k;
              dx = kx; dy = ky; dz = kz;
            }
          }
          ox = px; oy = py; oz = pz;
          lightAt(ox, oy, oz, fx, fy, fz, u1, u2, false);
          let r = lr, g = lg, b = lb;
          scatter(fx, fy, fz, v1, v2);
          follow(BOUNCES - 1, false);
          const most = Math.max(pr, pg, pb), hold = most > TOO_BRIGHT ? TOO_BRIGHT / most : 1;
          r += pr * hold; g += pg * hold; b += pb * hold;
          tally.light[i3]! += r; tally.light[i3 + 1]! += g; tally.light[i3 + 2]! += b;
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          tally.square[i]! += lum * lum;
          break;
        }
      }
    }
  };
  return { rows, hit: (o: readonly number[], d: readonly number[], eye = false) => (hit(o[0]!, o[1]!, o[2]!, d[0]!, d[1]!, d[2]!, FAR, eye, false, -1) ? { distance: hitT, triangle: hitTri } : null) };
}
