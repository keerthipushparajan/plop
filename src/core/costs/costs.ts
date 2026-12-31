import type { Money } from '../money';
import type { Product, Sample } from '../product/schema';
import { priceIn, type Rates } from '../rates';
import { curtainLengthMm, fabricMetres, rodWidthMm } from '../room/curtain';
import { roomAmount } from '../room/finishAmount';
import { walls } from '../room/geometry';
import { usedProducts } from '../room/usedProducts';
import { litresForCoats, paintAreaMm2, paintOf, type PaintSurface } from '../room/paint';
import type { Opening, Paint, RoomFile } from '../room/schema';
import { paintKey, START_TIN, type PaintPrice, type PaintPrices } from './paintPrice';

// COST-01: what a room costs, line by line, worked out from the room and never stored. The
// running total, the cost sheet, comparing options and the Excel file all use this, so they
// can't disagree. Money is whole minor units in the project's currency.

export type CostUnit = 'each' | 'tile' | 'plank' | 'box' | 'roll' | 'metre' | 'pair' | 'tin';

/** Where a sample or a paint goes in the room. */
export interface CostPlaces { walls: number[]; floor: boolean; ceiling: boolean; parts: number[]; openings: Opening['kind'][] }

export interface CostLine {
  /** The product's id, or "paint " and the paint's key. */
  key: string;
  name: string;
  /** Null when the library no longer knows it, and for paint. */
  product: Product | null;
  paint: (Pick<Paint, 'hex' | 'name' | 'finish'> & { key: string; litres: number; tin: PaintPrice }) | null;
  /** How many, in tenths: fabric is sold in 10 cm steps (11.2 m is 112). */
  tenths: number;
  unit: CostUnit;
  places: CostPlaces | null;
  /** For one, in the project's currency; null when there is none, or no rate for it. */
  price: Money | null;
  totalMinor: number | null;
  /** COST-01.2 / APP-05.3d: why it isn't in the total. */
  missing: 'price' | 'rate' | null;
}

export interface RoomCosts { lines: CostLine[]; totalMinor: number; noPrice: number; noRate: number }

export interface CostContext {
  /** Products as they are in the library, with the prices as they were typed. */
  products: ReadonlyMap<string, Product>;
  currency: string;
  rates: Rates;
  paintPrices: PaintPrices;
}

const nowhere = (): CostPlaces => ({ walls: [], floor: false, ceiling: false, parts: [], openings: [] });

/** Exact for money: tenths × minor units is a whole number, rounded half up as Excel does. */
export const lineTotal = (tenths: number, minor: number): number => Math.floor((tenths * minor + 5) / 10);

/** COST-05.4: rods needed, and metres of each fabric, for the curtains that hang on something. */
function curtainNeeds(room: RoomFile, sampleOf: (id: string) => Sample | undefined) {
  const needs = new Map<string, { tenths: number; places: CostPlaces }>();
  const need = (id: string | null, tenths: number, kind: Opening['kind']) => {
    if (!id) return;
    const was = needs.get(id) ?? { tenths: 0, places: nowhere() };
    needs.set(id, { tenths: was.tenths + tenths, places: { ...was.places, openings: [...was.places.openings, kind] } });
  };
  for (const [openingId, c] of Object.entries(room.curtains)) {
    const o = room.openings.find((x) => x.id === openingId);
    if (!o) continue;
    const rod = rodWidthMm(c, o), length = curtainLengthMm(c, o, room.ceilingMm);
    const metres = (id: string, panels: 'pair' | 'one') => { const s = sampleOf(id); return s ? Math.round(fabricMetres(rod, length, s, panels) * 10) : 0; };
    need(c.fabricId, metres(c.fabricId, c.panels), o.kind);
    if (c.backFabricId) need(c.backFabricId, metres(c.backFabricId, 'one'), o.kind);
    need(c.rodId, c.backFabricId ? 20 : 10, o.kind);
    need(c.endsId, 10, o.kind);
  }
  return needs;
}

/** COST-01.5: each paint's litres over every surface it shows on. Under wallpaper, tiles or wood it isn't bought. */
function paintNeeds(room: RoomFile): { paint: Paint; litres: number; places: CostPlaces }[] {
  const found = new Map<string, { paint: Paint; coatsM2: number; places: CostPlaces }>();
  const surfaces: PaintSurface[] = [...walls(room.shape).map((w) => ({ kind: 'wall' as const, index: w.index })), { kind: 'floor' }, { kind: 'ceiling' }];
  for (const s of surfaces) {
    const paint = paintOf(room.paint, s);
    const covered = s.kind === 'wall' ? room.finishes.walls[String(s.index)] : room.finishes[s.kind];
    if (!paint || covered) continue;
    const was = found.get(paintKey(paint)) ?? { paint, coatsM2: 0, places: nowhere() };
    was.coatsM2 += (paintAreaMm2(room, s) / 1e6) * (paint.coats / paint.coverageM2);
    if (s.kind === 'wall') was.places.walls.push(s.index); else was.places[s.kind] = true;
    found.set(paintKey(paint), was);
  }
  return [...found.values()].map(({ paint, coatsM2, places }) => ({ paint, places, litres: litresForCoats(coatsM2) }));
}

/** COST-01.1 / 01.6: everything in the room as it is open now, each thing once, with its cost. */
export function roomCosts(room: RoomFile, { products, currency, rates, paintPrices }: CostContext): RoomCosts {
  const sampleOf = (id: string) => products.get(id)?.sample ?? undefined;
  const lines: CostLine[] = [];
  const add = (line: Pick<CostLine, 'key' | 'name' | 'product' | 'paint' | 'tenths' | 'unit' | 'places'>, typed: Money | null) => {
    if (line.tenths <= 0) return;
    const price = typed && priceIn(typed, currency, rates);
    lines.push({ ...line, price, totalMinor: price && lineTotal(line.tenths, price.minor), missing: price ? null : typed ? 'rate' : 'price' });
  };
  const used = usedProducts(room);

  const count = new Map<string, number>();
  for (const id of used.productIds) count.set(id, (count.get(id) ?? 0) + 1);
  for (const [id, n] of count) {
    const product = products.get(id) ?? null;
    add({ key: id, name: product?.name ?? '?', product, paint: null, tenths: n * 10, unit: 'each', places: null }, product?.price ?? null);
  }

  for (const id of new Set(used.finishIds)) {
    const product = products.get(id);
    const sample = product?.sample;
    if (!product || !sample) continue;
    const a = roomAmount(room, id, sample, sampleOf, null);
    const unit: CostUnit = sample.kind === 'wallpaper' ? 'roll' : a.boxes !== null ? 'box' : sample.kind === 'wood' ? 'plank' : 'tile';
    add({ key: id, name: product.name, product, paint: null, tenths: (a.boxes ?? a.pieces) * 10, unit,
      places: { walls: a.use.walls, floor: a.use.floor, ceiling: a.use.ceiling, parts: a.use.areaWalls, openings: [] } }, product.price);
  }

  for (const { paint, litres, places } of paintNeeds(room)) {
    const key = paintKey(paint);
    const tin = paintPrices[key] ?? START_TIN;
    add({ key: `paint ${key}`, name: paint.name, product: null, paint: { hex: paint.hex, name: paint.name, finish: paint.finish, key, litres, tin },
      tenths: Math.ceil(litres / tin.litres - 1e-9) * 10, unit: 'tin', places }, tin.price);
  }

  for (const [id, { tenths, places }] of curtainNeeds(room, sampleOf)) {
    const product = products.get(id);
    if (!product?.sample) continue;
    const unit: CostUnit = product.sample.kind === 'fabric' ? 'metre' : product.sample.kind === 'rodEnds' ? 'pair' : 'each';
    add({ key: id, name: product.name, product, paint: null, tenths, unit, places }, product.price);
  }

  return {
    lines,
    totalMinor: lines.reduce((n, l) => n + (l.totalMinor ?? 0), 0),
    noPrice: lines.filter((l) => l.missing === 'price').length,
    // Two of the same lamp are two things left out, as when they were placed one by one.
    noRate: lines.reduce((n, l) => n + (l.missing !== 'rate' ? 0 : l.unit === 'each' ? l.tenths / 10 : 1), 0),
  };
}

/** COST-02.1: the budget in the project's currency, or null when there is none (or no rate for it). */
export const budgetIn = (budget: Money | null, currency: string, rates: Rates): Money | null => budget && priceIn(budget, currency, rates);

export interface BudgetUse { budgetMinor: number; percent: number; over: boolean; leftMinor: number }
/** COST-05.1: how much is used. The percentage never says 100 while something is left, or when it is over. */
export function budgetUse(spentMinor: number, budgetMinor: number): BudgetUse {
  const over = spentMinor > budgetMinor;
  const exact = budgetMinor > 0 ? (spentMinor / budgetMinor) * 100 : spentMinor > 0 ? 100 : 0;
  const percent = over ? Math.max(101, Math.round(exact)) : spentMinor < budgetMinor ? Math.min(99, Math.round(exact)) : 100;
  return { budgetMinor, percent: budgetMinor === 0 && spentMinor === 0 ? 0 : percent, over, leftMinor: budgetMinor - spentMinor };
}

/** COST-04: two or more rooms' lines side by side: what differs, and what is the same in each. */
export function compareLines(costs: readonly RoomCosts[]): { different: { key: string; line: CostLine; each: (CostLine | null)[] }[]; same: { count: number; eachMinor: number[] } } {
  const keys = [...new Set(costs.flatMap((c) => c.lines.map((l) => l.key)))];
  const rows = keys.map((key) => { const each = costs.map((c) => c.lines.find((l) => l.key === key) ?? null); return { key, each, line: each.find((l) => l !== null)! }; });
  const isSame = (r: (typeof rows)[number]) => r.each.every((l) => l !== null && l.tenths === r.line.tenths);
  const same = rows.filter(isSame);
  return { different: rows.filter((r) => !isSame(r)), same: { count: same.length, eachMinor: costs.map((_, i) => same.reduce((n, r) => n + (r.each[i]?.totalMinor ?? 0), 0)) } };
}
