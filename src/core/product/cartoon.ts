import { cornerDims, type Corner, type CornerReading } from './corner';
import { kindFromWords } from './words';
import { CARTOON_COLOUR_ROLES, isBuiltInCategory, type BuiltInCategory, type CartoonColourRole, type ProductCategory, type ProductShape } from './schema';

// VIEW-05.8: the cartoon version of a product, as a list of simple rounded parts that together
// fill exactly the product's typed size (VIEW-05.7). Pure data, in millimetres.
//
// Coordinates are the product's own: x to its right (as you face its front), y up from the
// floor, z towards its front. The product's footprint runs from -width/2 to width/2 in x and
// -depth/2 to depth/2 in z; its height from 0 to height.

/** What a part is coloured with: the photo's main colour, its second colour, its darker trim,
 *  its lightest colour (lamp shades, bedding), the colour round its outer edge (frames), or the
 *  photo itself (rugs, the picture in wall art), or mirror glass (always a pale silvery blue). */
export type PartRole = 'main' | 'accent' | 'trim' | 'light' | 'edge' | 'photo' | 'glass';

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
  /** A 'photo' part shows the picture once on its front (wall art) instead of on its top (rugs). */
  photoOnFront?: boolean;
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
  /** VIEW-05.19: an L-shaped sofa's own measurements, and what its photos show. */
  corner?: Corner | null;
  reading?: CornerReading | null;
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

/**
 * VIEW-05.19: an L-shaped sofa. The sofa runs along the back, its long part comes forward at one
 * end, lower than the arms. Built with the long part on the left, then mirrored for the right.
 */
function cornerSofa(w: number, d: number, h: number, c: Corner, read?: CornerReading | null): CartoonPart[] {
  const seatTop = c.seatHeightMm, long = c.longWidthMm, deep = c.seatDepthMm;
  const legH = clamp(h * (read?.legHeight ?? 0.14), 0, seatTop * 0.45);
  const armTop = clamp(h * (read?.armHeight ?? 0.85), seatTop + (h - seatTop) * 0.3, h);
  const arm = Math.min(clamp(w * 0.05, 60, 160), long * 0.4), back = Math.min(clamp(deep * 0.15, 50, 150), deep * 0.3);
  const baseTop = legH + (seatTop - legH) * 0.5, z0 = -d / 2;
  const at = (x0: number, x1: number, y0: number, y1: number, za: number, zb: number, round: number, role: PartRole = 'main') =>
    box([(x0 + x1) / 2, (y0 + y1) / 2, (za + zb) / 2], [x1 - x0, y1 - y0, zb - za], role, round, role === 'main');
  const l = -w / 2, r = w / 2, inner = l + long;
  const seats = clamp(Math.round((r - arm - inner) / 620), 1, 8), sw = (r - arm - inner) / seats;
  const soft = Math.min(clamp(deep * 0.2, 60, 200), (deep - back) * 0.4);
  const parts: CartoonPart[] = [
    // The base, the back and the two arms.
    at(l, inner, legH, baseTop, z0, d / 2, 40), at(inner, r, legH, baseTop, z0, z0 + deep, 40),
    at(l, r, legH, armTop, z0, z0 + back, 40),
    at(l, l + arm, legH, armTop, z0, z0 + deep, 40), at(r - arm, r, legH, armTop, z0, z0 + deep, 40),
    // The seats: one long cushion, then the rest side by side, each with its back cushion.
    at(l + 5, inner - 5, baseTop, seatTop, z0 + back, d / 2 - 5, 50),
    at(l + arm, inner - 5, seatTop, h, z0 + back * 0.6, z0 + back + soft, 60),
  ];
  for (let i = 0; i < seats; i++) {
    const x = inner + sw * i;
    parts.push(at(x + 5, x + sw - 5, baseTop, seatTop, z0 + back, z0 + deep - 5, 50), at(x + 5, x + sw - 5, seatTop, h, z0 + back * 0.6, z0 + back + soft, 60));
  }
  // A small cushion at each end.
  const pillow = Math.min(340, (h - seatTop) * 0.85, long * 0.5);
  if (pillow > 120 && deep - back - soft > 150) for (const x of [l + arm + 10, r - arm - 10 - pillow]) parts.push(at(x, x + pillow, seatTop, seatTop + pillow, z0 + back + soft - 20, z0 + back + soft + 90, 45, 'accent'));
  if (legH > 0) {
    const t = clamp(w * 0.018, 25, 50), leg = (x: number, z: number) => cylinder([x, legH / 2, z], [t, legH, t], 'trim');
    parts.push(leg(l + 2 * t, d / 2 - 2 * t), leg(inner - 2 * t, d / 2 - 2 * t), leg(inner + 2 * t, z0 + deep - 2 * t), leg(r - 2 * t, z0 + deep - 2 * t), leg(l + 2 * t, z0 + 2 * t), leg(r - 2 * t, z0 + 2 * t));
  }
  return c.longSide === 'left' ? parts : parts.map((p) => ({ ...p, at: [-p.at[0], p.at[1], p.at[2]] as CartoonPart['at'] }));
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

// PROD-02.6 (0.17.0): wall things and soft things. Wall things are thin, with their back
// against z = -depth/2, so they sit flush when pushed to a wall.

function mirror(w: number, d: number, h: number): CartoonPart[] {
  const frame = clamp(Math.min(w, h) * 0.07, 15, 80);
  const glassT = Math.max(d * 0.4, 2);
  const parts: CartoonPart[] = [box([0, h / 2, -glassT / 2], [w, h, d - glassT], 'edge', Math.min(frame / 2, 20))];
  parts.push(box([0, h / 2, d / 2 - glassT / 2], [w - 2 * frame, h - 2 * frame, glassT], 'glass', 0));
  // Two cheerful highlight streaks, the classic cartoon mirror shine.
  const gw = w - 2 * frame, gh = h - 2 * frame;
  if (gw > 120 && gh > 120) {
    parts.push(box([-gw * 0.18, h / 2 + gh * 0.12, d / 2 - 0.5], [gw * 0.08, gh * 0.4, 1], 'light', 0));
    parts.push(box([-gw * 0.05, h / 2 + gh * 0.18, d / 2 - 0.5], [gw * 0.04, gh * 0.25, 1], 'light', 0));
  }
  return parts;
}

function wallArt(w: number, d: number, h: number): CartoonPart[] {
  const frame = clamp(Math.min(w, h) * 0.05, 10, 60);
  const face = Math.max(d * 0.3, 2);
  return [
    box([0, h / 2, -face / 2], [w, h, d - face], 'edge', Math.min(frame / 3, 10)),
    { ...box([0, h / 2, d / 2 - face / 2], [w - 2 * frame, h - 2 * frame, face], 'photo', 0), photoOnFront: true },
  ];
}

function plant(w: number, d: number, h: number): CartoonPart[] {
  const potH = Math.min(clamp(h * 0.32, 40, 600), h * 0.5);
  const potW = Math.min(w, d) * 0.6;
  const leavesH = h - potH;
  return [
    cylinder([0, potH / 2, 0], [potW, potH, potW], 'accent'),
    // A round bush of leaves, with two smaller tufts either side, filling the whole size.
    box([0, potH + leavesH / 2, 0], [w * 0.7, leavesH, d], 'main', Math.min(w * 0.35, leavesH / 2, d / 2)),
    ...[-1, 1].map((s) => box([s * w * 0.3, potH + leavesH * 0.4, 0], [w * 0.4, leavesH * 0.6, d * 0.6], 'main', Math.min(w * 0.2, leavesH * 0.3, d * 0.3))),
  ];
}

function curtain(w: number, d: number, h: number): CartoonPart[] {
  const rod = Math.min(clamp(h * 0.015, 15, 35), h * 0.2);
  const rodD = Math.min(rod, d * 0.3);
  const folds = clamp(Math.round(w / 180), 3, 24);
  const fw = w / folds;
  const hang = Math.max(h - rod, 1);
  // The rod along the top, at the back (a slim rounded bar; cylinders here only stand upright).
  const parts: CartoonPart[] = [box([0, h - rod / 2, -d / 2 + rodD / 2], [w, rod, rodD], 'trim', rod / 2 - 1)];
  // Pleats: every other one stands forward, which reads as soft folds.
  for (let i = 0; i < folds; i++) {
    const fd = Math.max((d - rodD) * (i % 2 === 0 ? 1 : 0.6), 1);
    parts.push(box([-w / 2 + fw * (i + 0.5), hang / 2, d / 2 - fd / 2], [fw, hang, fd], 'main', Math.min(fw / 2, fd / 2) - 1, true));
  }
  return parts;
}

function cushion(w: number, d: number, h: number): CartoonPart[] {
  return [box([0, h / 2, 0], [w, h, d], 'main', Math.min(w, h, d) * 0.4, true)];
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

/** VIEW-05.19: a product's L-shape when it is an L-shaped sofa: the floor it really covers, for the plan and the fit checks. */
export function cornerFor(p: Omit<CartoonInput, 'reading'>): Corner | undefined {
  return shapeFor(p) === 'lsofa' ? cornerDims(p, p.corner) : undefined;
}

/** The cartoon parts of a product, together exactly its size. */
export function cartoonParts(input: CartoonInput): CartoonPart[] {
  const { category, widthMm: w, depthMm: d, heightMm: rawH } = input;
  const shape = shapeFor(input);
  const h = Math.max(rawH, 5);
  // Too small or flat for its furniture shape to make sense: a plain rounded block of its size.
  const detailed = !['rug', 'round', 'box', 'mirror', 'art', 'curtain', 'cushion'].includes(shape);
  // Asking for a "Box" again here would pick the furniture shape from its category once more, for
  // ever: that crashed plop. while a small size was being typed (PROD-02.11).
  switch (detailed && (h < 150 || w < 150 || d < 100) ? 'box' : shape) {
    case 'sofa': return sofa(w, d, h);
    case 'lsofa': return cornerSofa(w, d, h, cornerDims({ widthMm: w, depthMm: d, heightMm: h }, input.corner, input.reading), input.reading);
    case 'chair': return d > 650 && h < 1000 ? sofa(w, d, h) : diningChair(w, d, h);
    case 'table': return table(w, d, h);
    case 'bed': return bed(w, d, h);
    case 'shelf': return shelf(w, d, h);
    case 'lamp': return lamp(w, d, h);
    case 'rug': return [box([0, h / 2, 0], [w, h, d], 'photo', Math.min(30, h / 2))];
    case 'round': return [cylinder([0, h / 2, 0], [w, h, d], 'main')];
    case 'mirror': return mirror(w, d, h);
    case 'art': return wallArt(w, d, h);
    case 'plant': return plant(w, d, h);
    case 'curtain': return curtain(w, d, h);
    case 'cushion': return cushion(w, d, h);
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
export const CATEGORY_COLOURS: Record<BuiltInCategory, string> = {
  Seating: '#7FA37E', Tables: '#C9965C', Storage: '#9C6B45', Beds: '#E8B4A0', Rugs: '#E7C873',
  Lighting: '#F4E3B5', Decor: '#C46A42', Other: '#A8A29A',
};
/** PROD-02.7: the user's own categories share Other's colour. */
export const categoryColour = (c: ProductCategory): string => CATEGORY_COLOURS[isBuiltInCategory(c) ? c : 'Other'];

/**
 * VIEW-05.12: the colours a product's cartoon actually uses, in the order they are offered for
 * picking. A rug's photo top counts as its main colour.
 */
export function colourRolesOf(input: CartoonInput): CartoonColourRole[] {
  const used = new Set<string>(cartoonParts(input).map((part) => (part.role === 'photo' ? 'main' : part.role)));
  return CARTOON_COLOUR_ROLES.filter((role) => used.has(role));
}
