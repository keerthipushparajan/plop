import { kindFromWords } from './words';
import { CARTOON_COLOUR_ROLES, type CartoonColourRole, type ProductCategory, type ProductShape } from './schema';

// VIEW-05.8: the cartoon version of a product, as a list of simple rounded parts that together
// fill exactly the product's typed size (VIEW-05.7). Pure data, in millimetres.
//
// Coordinates are the product's own: x to its right (as you face its front), y up from the
// floor, z towards its front. The product's footprint runs from -width/2 to width/2 in x and
// -depth/2 to depth/2 in z; its height from 0 to height.

/** What a part is coloured with: the photo's main colour, its second colour, its darker trim,
 *  its lightest colour (lamp shades, bedding), the colour round its outer edge (frames), or the
 *  photo itself (rugs). */
export type PartRole = 'main' | 'accent' | 'trim' | 'light' | 'edge' | 'photo';

export interface CartoonPart {
  form: 'box' | 'cylinder';
  /** Centre of the part. */
  at: [number, number, number];
  /** Full size along x, y, z. A cylinder stands upright: x is its width, z its depth. */
  size: [number, number, number];
  /** Corner rounding of a box (0 for a sharp box). */
  roundMm: number;
  role: PartRole;
  /** The main fabric, where a photo's pattern is repeated (VIEW-05.6). */
  patterned?: boolean;
}

export interface CartoonInput {
  shape: ProductShape;
  category: ProductCategory;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  /** VIEW-05.13: the product's name and notes, whose words can choose a Box product's shape. */
  name?: string;
  notes?: string;
}

const box = (at: [number, number, number], rawSize: [number, number, number], role: PartRole, roundMm = 0, patterned = false): CartoonPart => {
  const size = rawSize.map((s) => Math.max(1, s)) as [number, number, number];
  return { form: 'box', at, size, roundMm: Math.max(0, Math.min(roundMm, ...size.map((s) => s / 2 - 0.5))), role, ...(patterned ? { patterned } : {}) };
};
const cylinder = (at: [number, number, number], size: [number, number, number], role: PartRole): CartoonPart => ({ form: 'cylinder', at, size, roundMm: 0, role });

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Four legs in the corners, inset a little, `h` tall. */
function legs(w: number, d: number, h: number, thick: number, role: PartRole = 'trim'): CartoonPart[] {
  const ix = w / 2 - thick, iz = d / 2 - thick;
  return [-1, 1].flatMap((sx) => [-1, 1].map((sz) => cylinder([sx * ix, h / 2, sz * iz], [thick, h, thick], role)));
}

function sofa(w: number, d: number, h: number): CartoonPart[] {
  const legH = clamp(h * 0.12, 0, 120);
  const seatTop = clamp(h * 0.52, legH + 60, h - 40);
  const arm = clamp(w * 0.09, 60, 200);
  const armTop = clamp(h * 0.75, seatTop, h);
  const back = clamp(d * 0.24, 60, 260);
  const cushionH = clamp((seatTop - legH) * 0.3, 30, 120);
  const baseTop = seatTop - cushionH;
  const inner = Math.max(w - 2 * arm, 1);
  const parts: CartoonPart[] = [
    box([0, (legH + baseTop) / 2, 0], [w, baseTop - legH, d], 'main', 60, true),
    box([0, (baseTop + h) / 2, -d / 2 + back / 2], [inner, h - baseTop, back], 'main', 70, true),
    ...[-1, 1].map((s) => box([s * (w / 2 - arm / 2), (legH + armTop) / 2, 0], [arm, armTop - legH, d], 'main', 60, true)),
  ];
  const seats = inner > 1500 ? 3 : inner > 700 ? 2 : 1;
  const cw = inner / seats;
  const seatD = d - back;
  for (let i = 0; i < seats; i++) parts.push(box([-inner / 2 + cw * (i + 0.5), baseTop + cushionH / 2, d / 2 - seatD / 2], [cw - 20, cushionH, seatD - 10], 'main', 45, true));
  // One accent cushion, the cheerful touch from the mockup.
  const pillowH = Math.min(260, (h - seatTop) * 0.8);
  if (inner > 500 && pillowH > 120 && seatD > 200) parts.push(box([-inner / 2 + Math.min(220, cw / 2), seatTop + pillowH / 2, -d / 2 + back + 70], [Math.min(380, cw * 0.7), pillowH, 120], 'accent', 50));
  if (legH > 0) parts.push(...legs(w, d, legH, clamp(w * 0.03, 25, 50)));
  return parts;
}

function diningChair(w: number, d: number, h: number): CartoonPart[] {
  const seatTop = clamp(h * 0.52, 200, h - 60);
  const seatT = clamp(seatTop * 0.1, 25, 60);
  const legT = clamp(w * 0.07, 20, 45);
  const backT = clamp(d * 0.08, 20, 50);
  return [
    ...legs(w, d, seatTop - seatT, legT),
    box([0, seatTop - seatT / 2, 0], [w, seatT, d], 'main', 15, true),
    box([0, (seatTop + h) / 2, -d / 2 + backT / 2], [w, h - seatTop, backT], 'main', 20, true),
  ];
}

function table(w: number, d: number, h: number): CartoonPart[] {
  const top = clamp(h * 0.08, 20, 50);
  return [box([0, h - top / 2, 0], [w, top, d], 'main', 12), ...legs(w, d, h - top, clamp(Math.min(w, d) * 0.06, 25, 60), 'trim')];
}

function bed(w: number, d: number, h: number): CartoonPart[] {
  // Headboard at the back; the mattress and duvet stay low, as beds do.
  const head = clamp(d * 0.05, 40, 100);
  const frameTop = Math.min(h, clamp(h * 0.3, 150, 350));
  const mattress = Math.min(h - frameTop, 220);
  const mTop = frameTop + Math.max(mattress, 0);
  const bodyD = d - head;
  const parts: CartoonPart[] = [
    box([0, h / 2, -d / 2 + head / 2], [w, h, head], 'main', 40, true),
    box([0, frameTop / 2, head / 2], [w, frameTop, bodyD], 'main', 30, true),
  ];
  if (mattress > 20) {
    parts.push(box([0, frameTop + mattress / 2, head / 2], [w - 40, mattress, bodyD - 20], 'light', 60));
    // Duvet over the front two thirds, in the accent colour.
    const duvetD = bodyD * 0.68;
    parts.push(box([0, mTop - mattress * 0.25, d / 2 - duvetD / 2 - 5], [w - 20, mattress * 0.5, duvetD], 'accent', 40));
    const pillows = w > 1100 ? 2 : 1;
    const pw = (w - 120) / pillows;
    const pd = Math.min(300, bodyD * 0.3);
    for (let i = 0; i < pillows; i++) parts.push(box([-w / 2 + 60 + pw * (i + 0.5), Math.min(h, mTop + 60) - 60, -d / 2 + head + 20 + pd / 2], [pw - 40, 120, pd], 'light', 50));
  }
  return parts;
}

function shelf(w: number, d: number, h: number): CartoonPart[] {
  const t = clamp(Math.min(w, d) * 0.06, 15, 35);
  const levels = clamp(Math.round(h / 380), 2, 7);
  const parts: CartoonPart[] = [
    ...[-1, 1].map((s) => box([s * (w / 2 - t / 2), h / 2, 0], [t, h, d], 'edge', 4)),
    // The back: wood outside, the photo's main colour (what shows through the openings) inside.
    box([0, h / 2, -d / 2 + t / 8], [w - 2 * t, h, t / 4], 'edge', 0),
    box([0, h / 2, -d / 2 + (3 * t) / 8], [w - 2 * t, h, t / 4], 'main', 0),
  ];
  for (let i = 0; i <= levels; i++) {
    const y = t / 2 + (i * (h - t)) / levels;
    parts.push(box([0, y, 0], [w - 2 * t, t, d], 'edge', 3));
  }
  return parts;
}

function lamp(w: number, d: number, h: number): CartoonPart[] {
  const base = clamp(h * 0.02, 15, 40);
  const shadeH = clamp(h * 0.27, 60, 450);
  const pole = clamp(Math.min(w, d) * 0.06, 12, 30);
  return [
    cylinder([0, base / 2, 0], [w * 0.7, base, d * 0.7], 'trim'),
    cylinder([0, (base + h - shadeH) / 2, 0], [pole, Math.max(h - shadeH - base, 1), pole], 'trim'),
    cylinder([0, h - shadeH / 2, 0], [w, shadeH, d], 'light'),
  ];
}

/**
 * VIEW-05.8: a product left as a plain "Box" (the Add product default) still gets a furniture
 * shape, picked from its category and proportions.
 */
export function shapeFor({ shape, category, widthMm: w, heightMm: h, name = '', notes = '' }: Pick<CartoonInput, 'shape' | 'category' | 'widthMm' | 'heightMm' | 'name' | 'notes'>): ProductShape {
  if (shape !== 'box') return shape;
  // VIEW-05.13: the product's own words come before its category ("side table" left on Seating).
  const fromWords = kindFromWords(name, notes);
  if (fromWords) return fromWords.shape === 'shelf' && h <= w ? 'box' : fromWords.shape;
  switch (category) {
    case 'Seating': return w > 1300 ? 'sofa' : 'chair';
    case 'Tables': return 'table';
    case 'Beds': return 'bed';
    case 'Rugs': return 'rug';
    case 'Lighting': return h > 2 * w ? 'lamp' : 'round';
    case 'Storage': return h > w ? 'shelf' : 'box';
    default: return 'box';
  }
}

/** The cartoon parts of a product, together exactly its size. */
export function cartoonParts(input: CartoonInput): CartoonPart[] {
  const { category, widthMm: w, depthMm: d, heightMm: rawH } = input;
  const shape = shapeFor(input);
  const h = Math.max(rawH, 5);
  // Too small or flat for its furniture shape to make sense: a plain rounded block of its size.
  const detailed = !['rug', 'round', 'box'].includes(shape);
  if (detailed && (h < 150 || w < 150 || d < 100)) return cartoonParts({ shape: 'box', category, widthMm: w, depthMm: d, heightMm: h, name: '', notes: '' });
  switch (shape) {
    case 'sofa': return sofa(w, d, h);
    case 'chair': return d > 650 && h < 1000 ? sofa(w, d, h) : diningChair(w, d, h);
    case 'table': return table(w, d, h);
    case 'bed': return bed(w, d, h);
    case 'shelf': return shelf(w, d, h);
    case 'lamp': return lamp(w, d, h);
    case 'rug': return [box([0, h / 2, 0], [w, h, d], 'photo', Math.min(30, h / 2))];
    case 'round': return [cylinder([0, h / 2, 0], [w, h, d], 'main')];
    case 'box':
    default:
      return [box([0, h / 2, 0], [w, h, d], category === 'Rugs' ? 'photo' : 'main', Math.min(w, d, h) * 0.08, true)];
  }
}

/** The smallest box around all parts, as [min, max] corners. Used to prove VIEW-05.7. */
export function partsBounds(parts: readonly CartoonPart[]): { min: [number, number, number]; max: [number, number, number] } {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) for (let i = 0; i < 3; i++) {
    min[i] = Math.min(min[i]!, p.at[i]! - p.size[i]! / 2);
    max[i] = Math.max(max[i]!, p.at[i]! + p.size[i]! / 2);
  }
  return { min, max };
}

/** A cheerful colour for each category, for products without photos (VIEW-05.8). */
export const CATEGORY_COLOURS: Record<ProductCategory, string> = {
  Seating: '#7FA37E', Tables: '#C9965C', Storage: '#9C6B45', Beds: '#E8B4A0', Rugs: '#E7C873',
  Lighting: '#F4E3B5', Decor: '#C46A42', Other: '#A8A29A',
};

/**
 * VIEW-05.12: the colours a product's cartoon actually uses, in the order they are offered for
 * picking. A rug's photo top counts as its main colour.
 */
export function colourRolesOf(input: CartoonInput): CartoonColourRole[] {
  const used = new Set(cartoonParts(input).map((part) => (part.role === 'photo' ? 'main' : part.role)));
  return CARTOON_COLOUR_ROLES.filter((role) => used.has(role));
}
