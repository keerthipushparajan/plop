import { describe, expect, it } from 'vitest';
import { shapeFor } from './cartoon';
import { isCurtainName, kindFromWords } from './words';

describe('VIEW-05.13 the product\'s words choose its cartoon shape', () => {
  it.each([
    ['Leopard side table', 'table', 'Tables'],
    ['Vallain Antique Gold Finish Accent Table', 'table', 'Tables'],
    ['Bedside table', 'table', 'Tables'],
    ['Brass table lamp', 'lamp', 'Lighting'],
    ['Jute rug', 'rug', 'Rugs'],
    ['Sofa bed', 'bed', 'Beds'],
    ['Linen 3 seater sofa', 'sofa', 'Seating'],
    ['L-shaped sofa', 'lsofa', 'Seating'],
    ['Maroon L shape sofa', 'lsofa', 'Seating'],
    ['Velvet sofa, L-shaped', 'lsofa', 'Seating'],
    ['Corner sofa', 'lsofa', 'Seating'],
    ['L-shaped sofa bed', 'lsofa', 'Seating'],
    ['Grey sectional', 'lsofa', 'Seating'],
    ['L-shaped desk', 'table', 'Tables'],
    ['Side table for corner sofa', 'table', 'Tables'],
    ['Small sofa', 'sofa', 'Seating'],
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

  it('PROD-02.6 mirrors, wall art, curtains, cushions and plants are recognised by their words', () => {
    expect(kindFromWords('Arched brass mirror')?.shape).toBe('mirror');
    expect(kindFromWords('Dressing table mirror')?.shape).toBe('mirror');
    expect(kindFromWords('Botanical print')?.shape).toBe('art');
    expect(kindFromWords('Linen curtains')?.shape).toBe('curtain');
    expect(kindFromWords('Mustard cushion')?.shape).toBe('cushion');
    expect(kindFromWords('Monstera in a pot')?.shape).toBe('plant');
    expect(kindFromWords('Ceramic vase')?.shape).toBe('round');
    expect(kindFromWords('Wall lamp')?.shape).toBe('lamp');
    expect(kindFromWords('Bedside table')?.shape).toBe('table');
  });

  it('FIN-09.14 curtain names are recognised; rods, tie-backs and blinds are not curtains', () => {
    for (const n of ['Linen curtains', 'Velvet drapes', 'White sheers', 'Curtain']) expect(isCurtainName(n), n).toBe(true);
    for (const n of ['Curtain rod', 'Brass curtain rings', 'Curtain tie-backs', 'Roman blinds', 'Velvet sofa', '']) expect(isCurtainName(n), n).toBe(false);
  });
});
