import { describe, expect, it } from 'vitest';
import { PRODUCT_CATEGORIES, PRODUCT_SHAPES } from './schema';
import { cartoonParts, colourRolesOf, partsBounds, shapeFor } from './cartoon';
import { backgroundOf, isPatterned, paletteFromPixels, retroGrade } from './palette';

const sizes: [number, number, number][] = [[2100, 920, 820], [820, 840, 800], [450, 500, 900], [1100, 600, 420], [1600, 2000, 1100], [900, 320, 1800], [420, 420, 1500], [2000, 1400, 10], [60, 60, 60], [5000, 3000, 2400]];

describe('VIEW-05.7 cartoon products are true to size', () => {
  for (const shape of PRODUCT_SHAPES) {
    it(`VIEW-05.7 every ${shape} fills exactly its width, depth and height`, () => {
      for (const [w, d, h] of sizes) {
        const parts = cartoonParts({ shape, category: 'Other', widthMm: w, depthMm: d, heightMm: h });
        expect(parts.length).toBeGreaterThan(0);
        const { min, max } = partsBounds(parts);
        const hh = Math.max(h, 5);
        expect(min[0]).toBeCloseTo(-w / 2, 0); expect(max[0]).toBeCloseTo(w / 2, 0);
        expect(min[2]).toBeCloseTo(-d / 2, 0); expect(max[2]).toBeCloseTo(d / 2, 0);
        expect(min[1]).toBeCloseTo(0, 0); expect(max[1]).toBeCloseTo(hh, 0);
        for (const p of parts) expect(p.size.every((s) => s > 0)).toBe(true);
      }
    });
  }

  it('PROD-02.11 any size draws, down to the 1 mm there is while typing 1200, for every shape, category and name', () => {
    for (const shape of PRODUCT_SHAPES) for (const category of PRODUCT_CATEGORIES) for (const name of ['', 'Side table', 'Bedside lamp']) {
      for (const [widthMm, depthMm, heightMm] of [[1, 800, 800], [800, 1, 800], [800, 800, 5], [120, 120, 400], [1, 1, 20000]] as const) {
        const parts = cartoonParts({ shape, category, name, widthMm, depthMm, heightMm });
        expect(parts.length).toBeGreaterThan(0);
        expect(parts.every((p) => [...p.at, ...p.size, p.roundMm].every(Number.isFinite))).toBe(true);
      }
    }
    // Too small for a chair: a plain block of exactly its size.
    expect(partsBounds(cartoonParts({ shape: 'box', category: 'Seating', widthMm: 120, depthMm: 300, heightMm: 400 }))).toEqual({ min: [-60, 0, -150], max: [60, 400, 150] });
  });
  it('VIEW-05.8 a deep, low chair is an armchair; a tall, shallow one a dining chair', () => {
    const arm = cartoonParts({ shape: 'chair', category: 'Seating', widthMm: 820, depthMm: 840, heightMm: 800 });
    const dining = cartoonParts({ shape: 'chair', category: 'Seating', widthMm: 450, depthMm: 500, heightMm: 900 });
    expect(arm.length).toBeGreaterThan(dining.length);
    expect(dining.filter((p) => p.form === 'cylinder')).toHaveLength(4);
  });

  it('VIEW-05.8 a product left as a plain Box gets a furniture shape from its category', () => {
    const f = (category: 'Seating' | 'Tables' | 'Beds' | 'Rugs' | 'Lighting' | 'Storage' | 'Decor', w: number, h: number) => shapeFor({ shape: 'box', category, widthMm: w, heightMm: h });
    expect(f('Seating', 2100, 820)).toBe('sofa');
    expect(f('Seating', 800, 800)).toBe('chair');
    expect(f('Tables', 1100, 420)).toBe('table');
    expect(f('Beds', 1600, 1100)).toBe('bed');
    expect(f('Rugs', 2000, 10)).toBe('rug');
    expect(f('Lighting', 420, 1500)).toBe('lamp');
    expect(f('Storage', 900, 1800)).toBe('shelf');
    expect(f('Storage', 1600, 750)).toBe('box');
    expect(f('Decor', 300, 300)).toBe('box');
    expect(shapeFor({ shape: 'table', category: 'Seating', widthMm: 500, heightMm: 500 })).toBe('table');
  });

  it('VIEW-05.6 rugs carry their photo; sofas have patterned fabric', () => {
    expect(cartoonParts({ shape: 'rug', category: 'Rugs', widthMm: 2000, depthMm: 1400, heightMm: 10 })[0]!.role).toBe('photo');
    expect(cartoonParts({ shape: 'sofa', category: 'Seating', widthMm: 2100, depthMm: 920, heightMm: 820 }).some((p) => p.patterned)).toBe(true);
  });
});

/** RGBA pixels: `n` of each colour. */
function pixels(...runs: [number, [number, number, number]][]): number[] {
  return runs.flatMap(([n, [r, g, b]]) => Array.from({ length: n }, () => [r, g, b, 255]).flat());
}

describe('VIEW-05.5 colours come from the photo', () => {
  it('VIEW-05.5 ignores the white background and finds the main, accent, trim and light colours', () => {
    const p = paletteFromPixels(pixels([500, [255, 255, 255]], [300, [62, 107, 79]], [60, [231, 184, 74]], [30, [40, 30, 20]]))!;
    expect(p.main).toBe('#3e6b4f');
    expect(p.accent).toBe('#e7b84a');
    expect(p.trim).toBe('#281e14');
    expect(p.light).toBe('#e7b84a');
  });

  it('VIEW-05.5 a shelf frame takes the colour round the edge, even when its openings cover more of the photo', () => {
    // 20 x 20 photo: white background, a walnut frame 2 px thick round a cream inside.
    const px: number[] = [];
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
      const inProduct = x >= 2 && x < 18 && y >= 1 && y < 19;
      const inside = x >= 4 && x < 16 && y >= 3 && y < 17;
      px.push(...(!inProduct ? [255, 255, 255] : inside ? [239, 230, 216] : [110, 74, 46]), 255);
    }
    const p = paletteFromPixels(px, 20)!;
    expect(p.main).toBe('#efe6d8');
    expect(p.edge).toBe('#6e4a2e');
  });

  it('VIEW-05.5 a photo taken at home: the wall and floor round the product are left out', () => {
    // 20 x 20: beige wall on top, brown floor below, a blue sofa in the middle.
    const px: number[] = [];
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
      const sofa = x >= 5 && x < 15 && y >= 8 && y < 15;
      px.push(...(sofa ? [47, 93, 138] : y < 14 ? [216, 203, 182] : [156, 122, 85]), 255);
    }
    const bg = backgroundOf(px, 20);
    expect(bg).toHaveLength(2);
    const p = paletteFromPixels(px, 20, bg)!;
    expect(p.main).toBe('#2f5d8a');
    expect(isPatterned(px, bg)).toBe(false);
    expect(backgroundOf(pixels([400, [255, 255, 255]]), 20)).toEqual([]);
  });

  it('VIEW-05.5 a photo that is all background gives no palette', () => {
    expect(paletteFromPixels(pixels([100, [250, 250, 250]]))).toBeNull();
  });

  it('VIEW-05.6 stripes are a pattern; a plain fabric is not', () => {
    expect(isPatterned(pixels([50, [200, 54, 28]], [50, [242, 227, 198]]))).toBe(true);
    expect(isPatterned(pixels([95, [62, 107, 79]], [5, [70, 115, 85]]))).toBe(false);
  });
});

describe('VIEW-05.4 retro colour grade', () => {
  const hue = (c: string) => {
    const n = parseInt(c.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
  };
  it('VIEW-05.4 lifts colour a little but keeps the hue, so a green stays the same green', () => {
    for (const c of ['#3e6b4f', '#d9a23a', '#c8361c', '#2f6fdb', '#6e4a2e']) {
      const g = retroGrade(c);
      expect(Math.abs(hue(g) - hue(c))).toBeLessThan(0.03);
      expect(g).not.toBe(c);
    }
  });
  it('VIEW-05.4 greys stay grey and bad input is left alone', () => {
    expect(retroGrade('#808080')).toMatch(/^#(8[0-9a-f])\1\1$/);
    expect(retroGrade('teal')).toBe('teal');
  });
});

describe('VIEW-05.12 colours that can be picked', () => {
  it('offers only the colours the cartoon uses', () => {
    const base = { category: 'Seating' as const, widthMm: 2000, depthMm: 900, heightMm: 850 };
    expect(colourRolesOf({ ...base, shape: 'sofa' })).toContain('main');
    expect(colourRolesOf({ ...base, shape: 'sofa' })).toContain('trim');
    expect(colourRolesOf({ ...base, shape: 'rug', category: 'Rugs', heightMm: 10 })).toEqual(['main']);
    expect(colourRolesOf({ ...base, shape: 'box', category: 'Decor', widthMm: 100, heightMm: 100, depthMm: 50 })).toEqual(['main']);
    expect(colourRolesOf({ ...base, shape: 'shelf', category: 'Storage', widthMm: 800, depthMm: 350, heightMm: 1800 })).toContain('edge');
  });
});
