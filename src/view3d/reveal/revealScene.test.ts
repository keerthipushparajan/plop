import { PerspectiveCamera, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import type { ShownProduct } from '../../core/room/products';
import type { RoomColours, Room3D } from '../buildRoom';
import { fromThree, toThree } from '../adapter';
import { outlineFromMask } from '../../core/product/silhouette';
import type { ProductLook } from '../cartoonProduct';
import { onPhoto, viewOf } from '../../core/photo/match';
import { aim } from './revealFrom';
import { revealScene } from './revealScene';

const colours = Object.fromEntries(['ink', 'cobalt', 'tomato', 'butter', 'paper', 'floor', 'floorSelected', 'wall', 'wallSide', 'ceiling', 'window', 'door', 'archway', 'fixed', 'warning'].map((k) => [k, '#888888'])) as unknown as RoomColours;
const room: Room3D = {
  shape: { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 }, ceilingMm: 2400, fixed: [], sockets: [],
  openings: [{ id: 'w', kind: 'window', wall: 0, fromCornerMm: 1000, widthMm: 1200, heightMm: 1100, sillMm: 900, hinge: 'left', swing: 'in', locked: false, hidden: false, glass: false }] as unknown as Room3D['openings'],
};
const product = (id: string, shape: ShownProduct['shape'], o: Partial<ShownProduct>): ShownProduct => ({
  id, name: id, xMm: 2000, yMm: -1800, fromFloorMm: 0, turnDeg: 0, widthMm: 1000, depthMm: 500, heightMm: 800, shape, category: 'Other', round: false, flat: false, pictures: {}, ...o,
});
const products: ShownProduct[] = [
  product('sofa', 'sofa', { widthMm: 2100, depthMm: 900, heightMm: 820, xMm: 2100, yMm: -3000, turnDeg: 180 }),
  product('table', 'table', { widthMm: 900, depthMm: 600, heightMm: 450, turnDeg: 30 }),
  product('mirror', 'mirror', { widthMm: 760, depthMm: 40, heightMm: 1370, fromFloorMm: 600, xMm: 4180, yMm: -1200, turnDeg: 90, mount: 'wall' }),
  product('rug', 'rug', { widthMm: 2400, depthMm: 1600, heightMm: 12, flat: true }),
  // Shaped from its own photo: a thin top on two legs, like a console seen from the front.
  product('console', 'table', { widthMm: 1140, depthMm: 350, heightMm: 810, xMm: 3000, yMm: -400, turnDeg: 0 }),
  product('box', 'box', { widthMm: 333, depthMm: 222, heightMm: 111, xMm: 500, yMm: -500, turnDeg: 45 }),
];

const W = 60, H = 44;
const consoleMask = Uint8Array.from({ length: W * H }, (_, i) => { const x = i % W, y = Math.floor(i / W); return x > 1 && x < 58 && y > 1 && y < 42 && (y < 6 || (x > 5 && x < 11) || (x > 48 && x < 54)) ? 1 : 0; });
const texture = new Texture();
const consoleLook = { palette: { main: '#808080', accent: '#a0a0a0', trim: '#202020', light: '#f0f0f0', edge: '#606060', patterned: false }, pattern: null, photo: null, shape: { front: outlineFromMask(consoleMask, W, H), side: null, texture } } as unknown as ProductLook;
const itsPhoto = { texture: { w: 1, h: 1, data: new Uint8ClampedArray([90, 60, 40, 255]), repeat: false }, mirror: false };

const camera = new PerspectiveCamera(50, 1.3, 50, 400000);
camera.position.copy(toThree([2100, -9000], 1500));
camera.lookAt(toThree([2100, -1800], 1500));

describe('the reveal scene', () => {
  const scene = revealScene({ room, products, look: (p) => (p.id === 'console' ? consoleLook : null), photo: (p) => (p.id === 'console' ? itsPhoto : null), image: () => null, colours, camera, showCeiling: true, hour: 13 });
  /** Every corner of one owner's triangles, in plan coordinates. */
  const points = (owner: number) => [...scene.owner].flatMap((o, i) => (o === owner ? [0, 3, 6].map((k) => fromThree({ x: scene.positions[i * 9 + k]!, y: scene.positions[i * 9 + k + 1]!, z: scene.positions[i * 9 + k + 2]! })) : []));

  it.each(products.map((p, i) => [p.id, p, i] as const))('REND-04.8 the %s is where it was put, at its typed width, depth and height', (_id, p, i) => {
    const a = (-p.turnDeg * Math.PI) / 180;
    const own = points(i).map(([x, y, z]) => [(x - p.xMm) * Math.cos(a) - (y - p.yMm) * Math.sin(a), (x - p.xMm) * Math.sin(a) + (y - p.yMm) * Math.cos(a), z - p.fromFloorMm]);
    expect(own.length).toBeGreaterThan(0);
    const span = (k: number) => [Math.min(...own.map((q) => q[k]!)), Math.max(...own.map((q) => q[k]!))] as const;
    const wanted = [[-p.widthMm / 2, p.widthMm / 2], [-p.depthMm / 2, p.depthMm / 2], [0, p.heightMm]] as const;
    wanted.forEach((w, k) => w.forEach((edge, e) => expect(Math.abs(span(k)[e]! - edge), `${'width depth height'.split(' ')[k]} side ${e}`).toBeLessThan(1)));
  });

  it('REND-04.8 the window\'s glass is the typed size, and daylight comes through it', () => {
    expect(scene.windows).toHaveLength(1);
    expect(Math.hypot(...scene.windows[0]!.u)).toBeCloseTo(1200, 3);
    expect(scene.windows[0]!.v[1]).toBeCloseTo(1100, 3);
  });
});

describe('the picture for a room photo', () => {
  const size = { width: 900, height: 1600 }, taken = { at: [2000, -3300, 1500] as const, turnDeg: 78, pitchDeg: -6, rollDeg: 3, focalPx: 1100 };
  const eye = new PerspectiveCamera(50, 1, 50, 400000), v = viewOf(taken, size);
  aim(eye, v, size.width / size.height);
  const input = { room: { ...room, paint: { walls: { '0': { hex: '#C08030', name: '', finish: 'matte' as const, coats: 2, coverageM2: 10 } } } }, products, look: () => null, photo: () => null, image: () => null, colours, camera: eye, showCeiling: true, hour: 13, forPhoto: true };

  it('REND-03.1 the camera sees every spot exactly where the photo does, tilted hand included', () => {
    for (const p of [[1000, 0, 900], [2200, 0, 2000], [3000, -500, 0], [1500, -900, 2400]] as const) {
      const q = toThree([p[0], p[1]], p[2]).project(eye), mine = onPhoto(taken, size, p)!;
      expect(((q.x + 1) / 2) * size.width).toBeCloseTo(mine[0], 2);
      expect(((1 - q.y) / 2) * size.height).toBeCloseTo(mine[1], 2);
    }
  });
  it('REND-03.4 marks what the design leaves alone: not the painted wall, not the products', () => {
    const scene = revealScene(input);
    expect([...scene.owner].every((o, i) => o < 0 || !scene.materials[scene.material[i]!]!.keep)).toBe(true);
    const fresh = [...scene.owner].flatMap((o, i) => (o < 0 && !scene.materials[scene.material[i]!]!.keep ? [scene.positions[i * 9 + 2]!] : []));
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((z) => Math.abs(z) < 1), 'only wall a is new').toBe(true);
    expect([...revealScene({ ...input, bare: true }).owner].every((o) => o < 0)).toBe(true);
    expect(revealScene({ ...input, forPhoto: false }).materials.some((m) => m.keep)).toBe(false);
  });
});
