import { describe, expect, it } from 'vitest';
import { formatLength, formatPlanLength, parseLength } from './units';

const mm = (typed: string, system: 'metric' | 'imperial' = 'metric') => {
  const r = parseLength(typed, system);
  return r.ok ? r.mm : r.reason;
};

describe('spec 4.1 typing measurements the way people do', () => {
  it('4.1 metric with units', () => {
    expect(mm('3.2m')).toBe(3200);
    expect(mm('3.2 m')).toBe(3200);
    expect(mm('320 cm')).toBe(3200);
    expect(mm('320cm')).toBe(3200);
    expect(mm('3200 mm')).toBe(3200);
    expect(mm('2 metres')).toBe(2000);
    expect(mm('2 m 15 cm')).toBe(2150);
    expect(mm('2m 15')).toBe(2150);
  });
  it('4.1 a bare number uses the default unit: mm for metric, inches for imperial', () => {
    expect(mm('3200')).toBe(3200);
    expect(mm('12', 'imperial')).toBe(304.8);
  });
  it('PROD-05.6 inches on their own, in metric projects too', () => {
    for (const typed of ['54"', '54 inches', '54 inch', '54in', "54''", '54 in']) expect(parseLength(typed, 'metric')).toEqual({ ok: true, mm: 1371.6 });
  });

  it('4.1 feet and inches in all the usual spellings', () => {
    for (const typed of [`10' 6"`, `10'6"`, '10ft 6in', '10 ft 6 in', '10 feet 6 inches', `10' 6`, '10′ 6″']) {
      expect(mm(typed, 'imperial')).toBe(3200.4);
    }
    expect(mm(`5'`, 'metric')).toBe(1524);
    expect(mm('6 1/2 in')).toBe(165.1);
    expect(mm(`10' 6 1/2"`)).toBe(3213.1);
    expect(mm('6.5"')).toBe(165.1);
  });
  it('4.1 decimal commas and thousands separators', () => {
    expect(mm('3,2 m')).toBe(3200);
    expect(mm('1,200 mm')).toBe(1200);
    expect(mm('1,200')).toBe(1200);
  });
  it('4.1 tiny, huge and zero values', () => {
    expect(mm('0')).toBe(0);
    expect(mm('0.04 mm')).toBe(0);
    expect(mm('0.05 mm')).toBe(0.1);
    expect(mm('1000 m')).toBe(1_000_000);
  });
  it('4.1 rejects what it cannot read, without guessing', () => {
    expect(mm('')).toBe('empty');
    expect(mm('   ')).toBe('empty');
    expect(mm('-3 m')).toBe('negative');
    for (const bad of ['abc', '3 parsecs', '3..2 m', '1/0 in', 'm', '3 m 4 m 5 x']) expect(mm(bad)).toBe('unreadable');
  });
});

describe('spec 4.1 showing measurements', () => {
  it('4.1 metric shows the nearest millimetre', () => {
    expect(formatLength(900, 'metric')).toBe('900 mm');
    expect(formatLength(3200.4, 'metric')).toBe('3200 mm');
    expect(formatLength(0, 'metric')).toBe('0 mm');
  });
  it('4.1 imperial shows feet, inches and the nearest 1/8 inch', () => {
    expect(formatLength(3200.4, 'imperial')).toBe(`10' 6"`);
    expect(formatLength(900, 'imperial')).toBe(`2' 11 3/8"`);
    expect(formatLength(165.1, 'imperial')).toBe(`6 1/2"`);
    expect(formatLength(0, 'imperial')).toBe(`0"`);
    expect(formatLength(304.79, 'imperial')).toBe(`1' 0"`);
  });
  it('4.1 switching units and back never drifts', () => {
    for (const start of [900, 1234.5, 3200, 100]) {
      const shown = formatLength(start, 'metric');
      expect(Math.abs(mm(shown) as number - start)).toBeLessThanOrEqual(0.5);
    }
  });
});

describe('plan labels', () => {
  it('shows metres with two decimals on metric plans', () => {
    expect(formatPlanLength(4200, 'metric')).toBe('4.20 m');
    expect(formatPlanLength(3605, 'metric')).toBe('3.61 m');
  });
  it('shows feet and inches on imperial plans', () => {
    expect(formatPlanLength(3048, 'imperial')).toBe(`10' 0"`);
  });
});
