import { describe, expect, it } from 'vitest';
import { openingSchema, placedProductSchema } from '../core/room/schema';
import { storyPlanSvg, type PlanThing } from './storyPlan';

const colours = { floor: 'F', wall: 'W', line: 'L', faint: 'G', mark: 'M', paper: 'P' };
const shape = { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 } as const;
const thing = (id: string, xMm: number, yMm: number): PlanThing => ({ placed: placedProductSchema.parse({ id, productId: id, xMm, yMm }), footprint: { widthMm: 800, depthMm: 400, round: false }, colour: `colour-${id}` });
const door = openingSchema.parse({ id: 'd', kind: 'door', wall: 1, fromCornerMm: 500, widthMm: 900, heightMm: 2000 });

describe('DECK-01.5 the plan on a slide', () => {
  it('DECK-01.5 a move shows where it was and an arrow to where it is', () => {
    const { svg, width, height } = storyPlanSvg({ shape, openings: [door], things: [thing('a', 3000, -2000), thing('b', 1000, -1500)], fresh: ['a'], was: thing('a', 1000, -500) }, colours);
    expect([width, height]).toEqual([4360, 3360]);
    expect(svg).toContain('data-arrow=""');
    expect(svg).toMatch(/M600 700L1400 700L1400 300L600 300Z"[^>]*stroke="G"[^>]*stroke-dasharray/);
    expect(svg.match(/stroke="M"/g)!.length).toBe(2);
    expect(svg).not.toMatch(/NaN|undefined/);
  });
  it('DECK-01.5 without a move there is no arrow', () => {
    expect(storyPlanSvg({ shape, openings: [], things: [thing('a', 3000, -2000)], fresh: ['a'], was: null }, colours).svg).not.toContain('data-arrow');
  });
});
