import { describe, expect, it } from 'vitest';
import { parsePrice } from '../money';
import { settingsFromNotes, updatePicks } from './notes';
import { filterProducts, productSchema, type Product } from './schema';

const base: Product = productSchema.parse({
  id: 'a', name: 'Velvet armchair', category: 'Seating', shape: 'chair', widthMm: 800, depthMm: 820, heightMm: 780,
  notes: 'Deep velvet seat', createdAt: '2026-12-12T00:00:00Z', updatedAt: '2026-12-12T00:00:00Z',
});

describe('PROD-01 Add product', () => {
  it('PROD-01.1 a product needs a name and three sensible dimensions', () => {
    expect(productSchema.safeParse({ ...base, name: ' ' }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, widthMm: 0 }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, heightMm: 20001 }).success).toBe(false);
    expect(base.price).toBeNull();
    expect(base.photos).toEqual({});
  });

  it('PROD-01.4 "warm light, soft glow" picks warm and soft; "cool white, spotlight" picks cool and focused', () => {
    expect(settingsFromNotes('Warm light, soft glow, not harsh')).toEqual(expect.arrayContaining(['warm', 'soft', 'power']));
    expect(settingsFromNotes('Warm light, soft glow')).not.toContain('cool');
    expect(settingsFromNotes('cool white, spotlight')).toEqual(expect.arrayContaining(['cool', 'focused']));
    expect(settingsFromNotes('Two drawers at the front')).toContain('clear');
    expect(settingsFromNotes('Deep velvet seat')).toEqual([]);
  });

  it('PROD-01.4 warm and cool never both get picked: the first mentioned wins', () => {
    expect(settingsFromNotes('warm, or cool if you prefer')).toContain('warm');
    expect(settingsFromNotes('warm, or cool if you prefer')).not.toContain('cool');
  });

  it('PROD-01.4 what the person picked by hand stays when the notes change', () => {
    expect(updatePicks(['top', 'warm'], ['warm'], ['soft'])).toEqual(['top', 'soft']);
    expect(updatePicks(['warm'], ['warm'], ['warm'])).toEqual(['warm']);
  });

  it('PROD-01 prices are read the way people type them, in whole minor units', () => {
    expect(parsePrice('32,000', 'INR')).toEqual({ minor: 3200000, currency: 'INR' });
    expect(parsePrice('₹ 32,000.50', 'INR')).toEqual({ minor: 3200050, currency: 'INR' });
    expect(parsePrice('1.299,00', 'EUR')).toEqual({ minor: 129900, currency: 'EUR' });
    expect(parsePrice('£84', 'GBP')).toEqual({ minor: 8400, currency: 'GBP' });
    expect(parsePrice('500', 'JPY')).toEqual({ minor: 500, currency: 'JPY' });
    expect(parsePrice('', 'INR')).toBeNull();
    expect(parsePrice('abc', 'INR')).toBe('invalid');
    expect(parsePrice('1.234', 'GBP')).toBe('invalid');
  });
});

describe('PROD-03 library search', () => {
  const lamp = { ...base, id: 'b', name: 'Paper floor lamp', category: 'Lighting' as const, notes: 'Warm light, soft glow' };
  const gone = { ...base, id: 'c', name: 'Old chair', deleted: true };
  it('PROD-03.2 finds by name, notes or category, filters by category, and hides deleted products', () => {
    const all = [base, lamp, gone];
    expect(filterProducts(all, 'glow', 'All').map((p) => p.id)).toEqual(['b']);
    expect(filterProducts(all, 'velvet seat', 'All').map((p) => p.id)).toEqual(['a']);
    expect(filterProducts(all, '', 'Lighting').map((p) => p.id)).toEqual(['b']);
    expect(filterProducts(all, 'chair', 'All').map((p) => p.id)).toEqual(['a']);
  });
});
