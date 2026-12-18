import { describe, expect, it } from 'vitest';
import { curtainLengthMm, dropsFor, fabricMetres, newCurtain, quickLength, rodHeightMm, rodWidthMm } from './curtain';
import type { Opening } from './schema';

const window1 = { kind: 'window', widthMm: 1200, heightMm: 1400, sillMm: 900 } as Pick<Opening, 'kind' | 'widthMm' | 'heightMm' | 'sillMm'>;
const door = { kind: 'door', widthMm: 900, heightMm: 2100, sillMm: 0 } as Pick<Opening, 'kind' | 'widthMm' | 'heightMm' | 'sillMm'>;

describe('FIN-09 curtains', () => {
  it('FIN-09.6 the rod is 15 cm wider each side and 15 cm above the opening, kept under the ceiling', () => {
    const c = newCurtain('linen');
    expect(rodWidthMm(c, window1)).toBe(1500);
    expect(rodHeightMm(c, window1, 2600)).toBe(2450);
    expect(rodHeightMm(c, door, 2200)).toBe(2180);
    expect(rodWidthMm({ ...c, rodWidthMm: 2000 }, window1)).toBe(2000);
  });

  it('FIN-09.5 quick lengths from the rod: to the sill, below the sill, to the floor; for a door: door height, just above floor, floor', () => {
    const c = newCurtain('linen');
    expect(quickLength('sill', c, window1, 2600)).toBe(1550);
    expect(quickLength('below', c, window1, 2600)).toBe(1750);
    expect(quickLength('floor', c, window1, 2600)).toBe(2440);
    expect(quickLength('sill', c, door, 2600)).toBe(2100);
    expect(quickLength('below', c, door, 2600)).toBe(2200);
    expect(quickLength('floor', c, door, 2600)).toBe(2240);
  });

  it('FIN-09.5 a typed length is used as typed, but never past the floor', () => {
    const c = { ...newCurtain('linen'), length: 'typed' as const, lengthMm: 1800 };
    expect(curtainLengthMm(c, window1, 2600)).toBe(1800);
    expect(curtainLengthMm({ ...c, lengthMm: 4000 }, window1, 2600)).toBe(2440);
    expect(curtainLengthMm(newCurtain('linen'), window1, 2600)).toBe(2440);
  });

  it('FIN-09.7 fabric is gathered to twice the rod width; a pair has an even number of drops; length plus hems', () => {
    // 1.5 m rod × 2 = 3 m of 1.4 m fabric: 3 drops, 4 for a pair; each 2.44 + 0.3 m.
    expect(dropsFor(1500, 1400, 'one')).toBe(3);
    expect(dropsFor(1500, 1400, 'pair')).toBe(4);
    expect(fabricMetres(1500, 2440, { widthMm: 1400 }, 'pair')).toBe(11);
    // A wide sheer (2.8 m) needs 2 drops for the pair.
    expect(fabricMetres(1500, 2440, { widthMm: 2800 }, 'pair')).toBe(5.5);
    expect(fabricMetres(1500, 1555, { widthMm: 1400 }, 'one')).toBe(5.6);
  });
});
