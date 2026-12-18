import { describe, expect, it } from 'vitest';
import { litresFor, newPaint, onAllWalls, paintAreaMm2, paintOf, tidyHex, withPaint } from './paint';
import type { Opening, RoomFile } from './schema';

const room = (openings: Partial<Opening>[] = []) => ({
  shape: { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 },
  ceilingMm: 2500,
  openings: openings.map((o, i) => ({ id: `o${i}`, kind: 'door', wall: 0, fromCornerMm: 0, widthMm: 900, heightMm: 2000, sillMm: 0, hinge: 'left', swing: 'in', hidden: false, locked: false, ...o })),
}) as Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings'>;

describe('FIN-01 paint colours', () => {
  it('FIN-01.1 a typed HEX code is read with or without # and in short form', () => {
    expect(tidyHex('#f2e6d3')).toBe('#F2E6D3');
    expect(tidyHex('f2e6d3')).toBe('#F2E6D3');
    expect(tidyHex(' #abc ')).toBe('#AABBCC');
    expect(tidyHex('#12345')).toBeNull();
    expect(tidyHex('oat milk')).toBeNull();
  });

  it('FIN-01.4 one wall at a time, all walls in one go, and paint taken off again', () => {
    const oat = newPaint('#F2E6D3', 'Oat milk');
    let paint = withPaint({ walls: {} }, { kind: 'wall', index: 1 }, oat);
    expect(paintOf(paint, { kind: 'wall', index: 1 })?.name).toBe('Oat milk');
    expect(paintOf(paint, { kind: 'wall', index: 0 })).toBeUndefined();
    paint = onAllWalls(paint, room(), { ...oat, finish: 'satin' });
    expect(Object.keys(paint.walls).sort()).toEqual(['0', '1', '2', '3']);
    expect(Object.values(paint.walls).every((p) => p.finish === 'satin')).toBe(true);
    paint = withPaint(paint, { kind: 'floor' }, newPaint('#335577'));
    paint = withPaint(paint, { kind: 'wall', index: 2 }, undefined);
    expect(Object.keys(paint.walls).sort()).toEqual(['0', '1', '3']);
    expect(paintOf(withPaint(paint, { kind: 'floor' }, undefined), { kind: 'floor' })).toBeUndefined();
  });
});

describe('FIN-02 paint finish and quantity', () => {
  it('FIN-02.1 a new paint is matte, two coats, 10 m² a litre', () => {
    expect(newPaint('#ffffff')).toEqual({ hex: '#FFFFFF', name: '', finish: 'matte', coats: 2, coverageM2: 10 });
  });

  it('FIN-02.2 a wall\'s area leaves out its doors and windows; floor and ceiling are the room\'s area', () => {
    expect(paintAreaMm2(room(), { kind: 'wall', index: 0 })).toBe(4000 * 2500);
    const withDoor = room([{ wall: 0 }, { kind: 'window', wall: 0, fromCornerMm: 2000, widthMm: 1200, heightMm: 1200, sillMm: 900 }, { wall: 1 }]);
    expect(paintAreaMm2(withDoor, { kind: 'wall', index: 0 })).toBe(4000 * 2500 - 900 * 2000 - 1200 * 1200);
    expect(paintAreaMm2(withDoor, { kind: 'floor' })).toBe(4000 * 3000);
    expect(paintAreaMm2(withDoor, { kind: 'ceiling' })).toBe(4000 * 3000);
    expect(paintAreaMm2(room(), { kind: 'wall', index: 9 })).toBe(0);
  });

  it('FIN-02.2 an opening running past the wall\'s end or the ceiling only counts where it is on the wall', () => {
    const odd = room([{ fromCornerMm: 3500, widthMm: 1000, heightMm: 3000 }]);
    expect(paintAreaMm2(odd, { kind: 'wall', index: 0 })).toBe(4000 * 2500 - 500 * 2500);
  });

  it('FIN-02.2 litres = area × coats ÷ coverage plus 10%, rounded up to the next 0.1 litre', () => {
    // 10 m², 2 coats, 10 m²/L: 2 L + 10% = 2.2 L exactly (no rounding up from float dust).
    expect(litresFor(10e6, { coats: 2, coverageM2: 10 })).toBe(2.2);
    // 11.3 m², 2 coats: 2.486 L -> 2.5 L.
    expect(litresFor(11.3e6, { coats: 2, coverageM2: 10 })).toBe(2.5);
    expect(litresFor(11.3e6, { coats: 1, coverageM2: 12 })).toBe(1.1);
    expect(litresFor(0, { coats: 2, coverageM2: 10 })).toBe(0);
  });
});
