import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { freshSandbox, type Sandbox } from './launch';
import { png } from './testPhoto';

// J10: a made-up flat with two rooms, saved by an older plop. (room files of schema 12, project 2),
// so these journeys also open old files (PROJ-05.2).

const at = '2026-12-30T09:00:00.000Z';
type Extra = Record<string, unknown>;
const product = (id: string, name: string, minor: number | null, more: Extra = {}) => ({
  id, name, category: 'Seating', shape: 'sofa', widthMm: 1800, depthMm: 850, heightMm: 800, price: minor === null ? null : { minor, currency: 'INR' },
  from: '', notes: '', settings: [], photos: { front: `photos/${id}.png` }, createdAt: at, updatedAt: at, deleted: false, ...more,
});
const sample = (kind: string, widthMm: number, lengthMm: number): Extra => ({ category: 'Finishes', shape: 'box', sample: { kind, widthMm, lengthMm, priceFor: kind === 'wallpaper' ? 'roll' : kind === 'fabric' ? 'metre' : 'piece' } });
const COLOURS: Record<string, [number, number, number]> = { green: [95, 123, 29], grey: [169, 164, 156], table: [185, 143, 99], paper: [201, 213, 195], linen: [234, 217, 184], bed: [80, 110, 170] };
const placed = (id: string, productId: string, xMm: number, yMm: number) => ({ id, productId, xMm, yMm });
const room = (id: string, name: string, more: Extra) => ({
  schemaVersion: 12, id, name, type: 'living', shape: { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 }, ceilingMm: 2600, wallThicknessMm: 100, createdAt: at, ...more,
});
const paint = (hex: string, name: string) => ({ hex, name, finish: 'matte', coats: 2, coverageM2: 10 });

export function costSandbox(budgetMinor: number | null = null): Sandbox & { flat: string; library: string } {
  const box = freshSandbox({ welcomeDone: true });
  const library = join(box.projects, '..', 'PLOP Library'), flat = join(box.projects, 'Our flat');
  mkdirSync(join(library, 'photos'), { recursive: true });
  for (const [id, c] of Object.entries(COLOURS)) {
    writeFileSync(join(library, 'photos', `${id}.png`), png(240, 160, (x, y) => (id === 'paper' || id === 'linen' || (x > 20 && x < 220 && y > 30 && y < 140) ? ((x >> 4) + (y >> 4)) % 2 && id === 'paper' ? [127, 154, 118] : c : [250, 250, 250])));
  }
  writeFileSync(join(library, 'library.plop.json'), JSON.stringify({ schemaVersion: 6, categories: [], paintFavourites: [], products: [
    product('green', 'Olive velvet sofa', 6850000, { from: 'https://example.com/olive-sofa' }), product('grey', 'Grey linen sofa', 4290000),
    product('table', 'Oak coffee table', null, { category: 'Tables', shape: 'round', widthMm: 800, depthMm: 800, heightMm: 400 }),
    product('paper', 'Sage wave wallpaper', 280000, { widthMm: 530, ...sample('wallpaper', 530, 10000) }),
    product('linen', 'Oat linen', 65000, sample('fabric', 1400, 1000)),
    product('bed', 'Blue bed', 3900000, { category: 'Beds', shape: 'bed', depthMm: 2000 }),
  ] }));
  for (const folder of ['Living room', 'Bedroom']) mkdirSync(join(flat, 'rooms', folder, 'photos'), { recursive: true });
  writeFileSync(join(flat, 'project.plop.json'), JSON.stringify({ schemaVersion: 2, id: 'p', name: 'Our flat', createdAt: at, unitSystem: 'metric', currency: 'INR', rooms: ['Living room', 'Bedroom'], cardColour: 1, rates: {},
    ...(budgetMinor === null ? {} : { schemaVersion: 3, budget: { minor: budgetMinor, currency: 'INR' }, paintPrices: {} }) }));
  writeFileSync(join(flat, 'rooms', 'Living room', 'room.plop.json'), JSON.stringify(room('r1', 'Living room', {
    openings: [{ id: 'w1', kind: 'window', wall: 1, fromCornerMm: 1100, widthMm: 1400, heightMm: 1300, sillMm: 900 }],
    products: [placed('s1', 'green', 2100, -500), placed('t1', 'table', 2100, -1800)],
    paint: { walls: { 1: paint('#B4C2A6', 'sage'), 2: paint('#B4C2A6', 'sage'), 3: paint('#B4C2A6', 'sage') } },
    finishes: { walls: { 0: { productId: 'paper', design: 'straight', direction: 'vertical', second: null } }, areas: [] },
    curtains: { w1: { fabricId: 'linen' } },
  })));
  writeFileSync(join(flat, 'rooms', 'Bedroom', 'room.plop.json'), JSON.stringify(room('r2', 'Bedroom', { type: 'bedroom', products: [placed('b1', 'bed', 2000, -1200)] })));
  return { ...box, flat, library };
}

export const openFlat = (page: Page) => page.getByRole('button', { name: /Our flat/ }).first().click();
export const savedRoom = (flat: string, name: string) => JSON.parse(readFileSync(join(flat, 'rooms', name, 'room.plop.json'), 'utf8'));
export const savedJson = (...path: string[]) => JSON.parse(readFileSync(join(...path), 'utf8'));
/** "₹68,500.00" in some text, in paise. */
export const paise = (text: string) => Math.round(Number(/₹([\d,]+\.\d\d)/.exec(text)![1]!.replace(/,/g, '')) * 100);
