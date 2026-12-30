import { describe, expect, it } from 'vitest';
import { costProducts, costRoom } from '../../../tests/fixtures/costRoom';
import { addOption, openOption } from '../room/options';
import { budgetIn, budgetUse, compareLines, lineTotal, roomCosts, type CostContext } from './costs';
import { lineName, lineNote, quantityText, unitText } from './words';

const products = new Map(costProducts.map((p) => [p.id, p]));
const context: CostContext = { products, currency: 'INR', rates: { GBP: { one: 'GBP', equals: '120' } }, paintPrices: { '#F2E6D3 matte': { litres: 2, price: { minor: 120000, currency: 'INR' } } } };
const lineOf = (key: string, c = roomCosts(costRoom(), context)) => c.lines.find((l) => l.key === key)!;

describe('COST-01 the cost sheet', () => {
  it('COST-01.1 lists each product once with how many, the price for one and the total', () => {
    expect(lineOf('chair')).toMatchObject({ tenths: 20, unit: 'each', totalMinor: 2500100 });
    expect(lineOf('sofa').totalMinor).toBe(6000000);
    expect(roomCosts(costRoom(), context).lines.map((l) => l.key)).toEqual(['sofa', 'chair', 'lamp', 'rug', 'tile', 'paint #F2E6D3 matte', 'paint #F2E6D3 gloss', 'linen', 'rod']);
  });
  it('COST-01.2 what has no price is listed, counted and never adds anything', () => {
    const c = roomCosts(costRoom(), context);
    expect(lineOf('rug')).toMatchObject({ totalMinor: null, missing: 'price' });
    expect(c.noPrice).toBe(2); // the rug and the gloss paint
    expect(c.totalMinor).toBe(c.lines.reduce((n, l) => n + (l.totalMinor ?? 0), 0));
  });
  it('APP-05.3 a price in another currency converts, or is left out when there is no rate', () => {
    expect(lineOf('lamp').totalMinor).toBe(600000);
    const c = roomCosts(costRoom(), { ...context, rates: {} });
    expect(lineOf('lamp', c)).toMatchObject({ totalMinor: null, missing: 'rate' });
    expect(c.noRate).toBe(1);
  });
  it('COST-01.5 paint is bought in whole tins, one line for each colour and finish', () => {
    // Walls a and c: 2 × 4 × 2.4 m = 19.2 m², two coats at 10 m² a litre with a tenth spare = 4.3 litres, so three 2-litre tins.
    expect(lineOf('paint #F2E6D3 matte')).toMatchObject({ tenths: 30, unit: 'tin', totalMinor: 360000, paint: { litres: 4.3 } });
    expect(lineOf('paint #F2E6D3 gloss')).toMatchObject({ tenths: 10, missing: 'price', paint: { tin: { litres: 4, price: null } } });
    expect(lineName(lineOf('paint #F2E6D3 matte'))).toBe('oat milk, matte');
    expect(lineNote(lineOf('paint #F2E6D3 matte'))).toBe('needs 4.3 litres, walls a and c');
  });
  it('COST-01.5 paint under wallpaper, tiles or wood is not bought', () => {
    const room = costRoom();
    room.finishes.walls = { 3: { productId: 'tile', design: 'straight', direction: 'horizontal', second: null } };
    expect(lineOf('paint #F2E6D3 gloss', roomCosts(room, context))).toBeUndefined();
  });
  it('COST-05.4 tiles, curtain fabric and rods are in the total too', () => {
    expect(lineOf('tile').tenths).toBeGreaterThanOrEqual(480);
    expect(lineNote(lineOf('tile'))).toBe('the floor');
    expect(lineOf('linen').unit).toBe('metre');
    expect(lineOf('linen').tenths).toBeGreaterThan(0);
    expect(lineNote(lineOf('linen'))).toBe('the window');
    expect(lineOf('rod')).toMatchObject({ tenths: 10, totalMinor: 150000 });
  });
  it('COST-01.1 half a paisa rounds up, as Excel does', () => {
    expect(lineTotal(5, 1)).toBe(1);
    expect(lineTotal(112, 90005)).toBe(1008056);
    expect(quantityText(112)).toBe('11.2');
    expect([unitText('roll', 10), unitText('roll', 20)]).toEqual(['roll', 'rolls']);
  });
  it('an empty room costs nothing', () => {
    const room = { ...costRoom(), products: [], paint: { walls: {} }, finishes: { walls: {}, areas: [] }, curtains: {} };
    expect(roomCosts(room, context)).toEqual({ lines: [], totalMinor: 0, noPrice: 0, noRate: 0 });
  });
});

describe('COST-02 the budget', () => {
  it('COST-05.1 says how much is used, never 100% while some is left', () => {
    expect(budgetUse(50, 200)).toMatchObject({ percent: 25, over: false, leftMinor: 150 });
    expect(budgetUse(1999, 2000).percent).toBe(99);
    expect(budgetUse(2000, 2000)).toMatchObject({ percent: 100, over: false, leftMinor: 0 });
    expect(budgetUse(2001, 2000)).toMatchObject({ percent: 101, over: true, leftMinor: -1 });
    expect(budgetUse(0, 0)).toMatchObject({ percent: 0, over: false });
  });
  it('COST-02.1 follows the project when its currency changes', () => {
    expect(budgetIn({ minor: 100000, currency: 'GBP' }, 'INR', context.rates)).toEqual({ minor: 12000000, currency: 'INR' });
    expect(budgetIn({ minor: 100000, currency: 'USD' }, 'INR', context.rates)).toBeNull();
    expect(budgetIn(null, 'INR', {})).toBeNull();
  });
});

describe('COST-04 comparing design options', () => {
  it('COST-04.2 shows what differs and adds up what is the same', () => {
    let room = addOption(costRoom(), 'b', 'option b');
    room = { ...room, products: room.products.filter((p) => p.productId !== 'sofa' && p.id !== 'p1') };
    const [b, a] = [room, openOption(room, 'first')].map((r) => roomCosts(r, context));
    const { different, same } = compareLines([a!, b!]);
    expect(different.map((d) => [d.key, ...d.each.map((l) => l?.tenths ?? 0)])).toEqual([['sofa', 10, 0], ['chair', 20, 10]]);
    expect(same.count).toBe(7);
    expect(a!.totalMinor - b!.totalMinor).toBe(6000000 + 1250050);
    expect(same.eachMinor[0]).toBe(same.eachMinor[1]);
  });
});
