import { describe, expect, it } from 'vitest';
import { arrangeFlowers, FLOWER_COLOURS, FLOWER_SWATCHES, riseMm, takesFlowers, withKind } from './flowers';
import { FLOWER_KINDS, FLOWER_SIZES, flowersSchema } from './schema';

const decor = (name: string, notes = '', category = 'Decor') => takesFlowers({ name, notes, category });
const opening = { xMm: 0, zMm: 0, rimMm: 300, acrossMm: 100 };

describe('PLACE-11.4 which products take flowers', () => {
  it('PLACE-11.4 a name with vase, jar, jug or bottle counts, whatever its category', () => {
    for (const name of ['Red vase', 'Ginger jars', 'Milk JUG', 'Old bottle']) expect(decor(name, '', 'Other')).toBe('vase');
  });
  it('PLACE-11.4 notes count when the name says nothing else; a table or lamp stays what it is', () => {
    expect(decor('Blue ceramic', 'a tall vase from the market', 'Other')).toBe('vase');
    expect(decor('Side table', 'looks good with a vase', 'Tables')).toBeNull();
    expect(decor('Jug lamp', '', 'Lighting')).toBeNull();
    expect(decor('Jarrah bench', '', 'Seating')).toBeNull();
  });
  it('PLACE-11.4 any other Decor product only offers them', () => {
    expect(decor('Brass bowl')).toBe('decor');
    expect(decor('Linen sofa', '', 'Seating')).toBeNull();
  });
});

describe('PLACE-11.2 kind, size and colour', () => {
  it('PLACE-11.2a the first kind goes in at Medium in its usual colour', () => {
    expect(withKind(undefined, 'roses')).toEqual({ kind: 'roses', size: 'medium', hex: FLOWER_COLOURS.roses });
  });
  it('PLACE-11.2a changing kind keeps the size and a hand-picked colour, but not the old kind\'s usual one', () => {
    expect(withKind({ kind: 'roses', size: 'tall', hex: FLOWER_COLOURS.roses }, 'pampas')).toEqual({ kind: 'pampas', size: 'tall', hex: FLOWER_COLOURS.pampas });
    expect(withKind({ kind: 'roses', size: 'small', hex: '#123456' }, 'tulips')).toEqual({ kind: 'tulips', size: 'small', hex: '#123456' });
  });
  it('PLACE-11.2 every usual colour is a swatch and saves cleanly', () => {
    for (const kind of FLOWER_KINDS) {
      expect(FLOWER_SWATCHES).toContain(FLOWER_COLOURS[kind]);
      expect(flowersSchema.parse(withKind(undefined, kind))).toEqual(withKind(undefined, kind));
    }
  });
});

describe('PLACE-11.3 standing in the opening', () => {
  it('PLACE-11.3a Small, Medium and Tall rise about 0.5, 0.9 and 1.5 of the vase, within limits', () => {
    expect(FLOWER_SIZES.map((s) => riseMm(s, 300))).toEqual([150, 270, 450]);
    expect(FLOWER_SIZES.map((s) => riseMm(s, 1))).toEqual([60, 100, 160]);
    expect(FLOWER_SIZES.map((s) => riseMm(s, 20000))).toEqual([350, 600, 900]);
  });
  it('PLACE-11.3 every stem starts inside the opening, ends above the rim and never above the asked height', () => {
    for (const kind of FLOWER_KINDS) for (const size of FLOWER_SIZES) for (const [h, across] of [[5, 5], [120, 30], [300, 100], [900, 400]] as const) {
      const o = { xMm: 20, zMm: -10, rimMm: h, acrossMm: across };
      const a = arrangeFlowers({ kind, size }, h, o);
      expect(a.stems.length).toBeGreaterThanOrEqual(3);
      for (const s of a.stems) {
        expect(Math.hypot(s.from[0] - 20, s.from[2] + 10)).toBeLessThanOrEqual(across / 2);
        expect(s.to[1]).toBeGreaterThan(h);
        expect(s.to[1]).toBeLessThanOrEqual(h + riseMm(size, h));
        expect(Math.hypot(...s.facing)).toBeCloseTo(1);
        expect(s.facing[1]).toBeGreaterThan(0);
      }
    }
  });
  it('PLACE-11.3a a narrow neck holds fewer stems than a wide one', () => {
    const count = (acrossMm: number) => arrangeFlowers({ kind: 'roses', size: 'medium' }, 300, { ...opening, acrossMm }).stems.length;
    expect(count(25)).toBe(3);
    expect(count(400)).toBe(12);
  });
  it('PLACE-11.3 the same flowers are drawn the same way every time', () => {
    const f = { kind: 'daisies', size: 'tall' } as const;
    expect(arrangeFlowers(f, 300, opening)).toEqual(arrangeFlowers(f, 300, opening));
  });
});
