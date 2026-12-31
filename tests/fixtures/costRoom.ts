import { productSchema, type Product } from '../../src/core/product/schema';
import { newRoomFile, roomFileSchema, type RoomFile } from '../../src/core/room/schema';

// A made-up room and library for the cost tests: 4 × 3 m, 2.4 m high, one of each kind of thing that costs money.

const at = '2026-12-30T09:00:00.000Z';
const make = (id: string, name: string, price: [number, string] | null, more: object = {}): Product =>
  productSchema.parse({ id, name, category: 'Other', shape: 'box', widthMm: 500, depthMm: 500, heightMm: 500, price: price && { minor: price[0], currency: price[1] }, createdAt: at, updatedAt: at, ...more });
const sample = (kind: string, widthMm: number, lengthMm: number, more: object = {}) => ({ category: 'Finishes', sample: { kind, widthMm, lengthMm, ...more } });

export const costProducts = [
  make('sofa', 'Big sofa', [6000000, 'INR'], { from: 'the shop, https://example.com/sofa.' }),
  make('chair', 'Chair', [1250050, 'INR']),
  make('lamp', 'Lamp', [5000, 'GBP']),
  make('rug', 'Rug', null),
  make('tile', 'Floor tile', [8000, 'INR'], sample('tile', 500, 500)),
  make('linen', 'Linen', [90005, 'INR'], sample('fabric', 1400, 1000)),
  make('rod', 'Rod', [150000, 'INR'], sample('rod', 1000, 30)),
];

const paint = { hex: '#F2E6D3', name: 'oat milk', finish: 'matte' };
export const costRoom = (): RoomFile => roomFileSchema.parse({
  ...newRoomFile({ id: 'r1', name: 'Living room', type: 'living', shape: { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 }, ceilingMm: 2400, wallThicknessMm: 100, createdAt: at }),
  openings: [{ id: 'w1', kind: 'window', wall: 1, fromCornerMm: 500, widthMm: 1200, heightMm: 1200, sillMm: 900 }],
  products: ['sofa', 'chair', 'chair', 'lamp', 'rug'].map((productId, i) => ({ id: `p${i}`, productId, xMm: 500 + i * 600, yMm: 500 })),
  paint: { walls: { 0: paint, 2: paint, 3: { ...paint, finish: 'gloss' } } },
  finishes: { floor: { productId: 'tile' } },
  curtains: { w1: { fabricId: 'linen', rodId: 'rod' } },
});
