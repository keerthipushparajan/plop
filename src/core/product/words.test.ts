import { describe, expect, it } from 'vitest';
import { shapeFor } from './cartoon';
import { kindFromWords } from './words';

describe('VIEW-05.13 the product\'s words choose its cartoon shape', () => {
  it.each([
    ['Leopard side table', 'table', 'Tables'],
    ['Vallain Antique Gold Finish Accent Table', 'table', 'Tables'],
    ['Bedside table', 'table', 'Tables'],
    ['Brass table lamp', 'lamp', 'Lighting'],
    ['Jute rug', 'rug', 'Rugs'],
    ['Sofa bed', 'bed', 'Beds'],
    ['Linen 3 seater sofa', 'sofa', 'Seating'],
    ['Cane armchair', 'chair', 'Seating'],
    ['Pouf', 'round', 'Seating'],
    ['Oak bookcase', 'shelf', 'Storage'],
    ['Teak wardrobe', 'box', 'Storage'],
  ])('%s is a %s', (name, shape, category) => {
    expect(kindFromWords(name)).toEqual({ shape, category });
  });

  it('the name comes first, then the notes; nothing matching gives null', () => {
    expect(kindFromWords('Ziggy', 'a little side table')).toEqual({ shape: 'table', category: 'Tables' });
    expect(kindFromWords('Ziggy', 'nice')).toBeNull();
    expect(kindFromWords('Tablet stand')).toBeNull();
  });

  it('Keerthi\'s side table left on Box and Seating is drawn as a table; a shape picked by hand always wins', () => {
    const table = { category: 'Seating' as const, widthMm: 500, heightMm: 600, name: 'Leopard side table' };
    expect(shapeFor({ ...table, shape: 'box' })).toBe('table');
    expect(shapeFor({ ...table, shape: 'chair' })).toBe('chair');
    expect(shapeFor({ ...table, shape: 'box', name: 'Ziggy' })).toBe('chair');
  });
});
