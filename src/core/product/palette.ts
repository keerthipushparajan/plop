// VIEW-05.4 / 05.5 / 05.6: the colours of a product, taken from its photo with plain maths
// (no AI). Pixels are RGBA bytes, as a canvas gives them.

export interface Palette {
  /** The colour covering most of the product. */
  main: string;
  /** The next most common colour (cushions, duvet). */
  accent: string;
  /** The darkest common colour (legs, frames, trim). */
  trim: string;
  /** The lightest common colour (lamp shades, bedding). */
  light: string;
  /** The colour round the product's outer edge (shelf and cabinet frames). */
  edge: string;
  /** VIEW-05.6: the middle of the photo is patterned, so its patch is repeated on the fabric. */
  patterned: boolean;
}

type Rgb = [number, number, number];

/** Near-white (or see-through) pixels are the photo's background, not the product. */
const isWhite = (r: number, g: number, b: number, a: number) => a < 200 || (r > 236 && g > 236 && b > 236);

/** Colours that are the photo's background: near-white always, plus any `extra` (see backgroundOf). */
let backgrounds: readonly Rgb[] = [];
const isBackground = (r: number, g: number, b: number, a: number) =>
  isWhite(r, g, b, a) || backgrounds.some((c) => Math.hypot(r - c[0], g - c[1], b - c[2]) < 36);

/**
 * VIEW-05.5: a photo taken at home has a wall or floor round the product. The colours that cover
 * most of the photo's outer border (a fifth or more of it each, up to two) are taken as its
 * background and left out. Returns them as hex colours; a white background gives none.
 */
export function backgroundOf(pixels: ArrayLike<number>, size: number): string[] {
  const ring: number[] = [];
  const band = Math.max(1, Math.round(size * 0.06));
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const x = (i / 4) % size, y = Math.floor(i / 4 / size);
    if (x < band || y < band || x >= size - band || y >= size - band) ring.push(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!, pixels[i + 3]!);
  }
  return groups(ring).filter((g) => g.share >= 0.2).slice(0, 2).map((g) => hex(g.colour));
}

const toRgb = (c: string): Rgb => { const n = parseInt(c.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Runs `f` with `extra` colours treated as background too. */
function withBackground<T>(extra: readonly string[], f: () => T): T {
  const before = backgrounds;
  backgrounds = extra.map(toRgb);
  try { return f(); } finally { backgrounds = before; }
}

const hex = ([r, g, b]: Rgb) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const brightness = ([r, g, b]: Rgb) => 0.3 * r + 0.59 * g + 0.11 * b;

interface Group { n: number; sum: Rgb }

/** Groups similar colours (8 steps per channel) and returns them, biggest first, as averages. */
function groups(pixels: ArrayLike<number>): { colour: Rgb; share: number }[] {
  const found = new Map<number, Group>();
  let total = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!, a = pixels[i + 3]!;
    if (isBackground(r, g, b, a)) continue;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const grp = found.get(key) ?? { n: 0, sum: [0, 0, 0] };
    grp.n++; grp.sum[0] += r; grp.sum[1] += g; grp.sum[2] += b;
    found.set(key, grp);
    total++;
  }
  return [...found.values()].sort((x, y) => y.n - x.n)
    .map((grp) => ({ colour: grp.sum.map((v) => v / grp.n) as Rgb, share: grp.n / Math.max(total, 1) }));
}

/**
 * The pixels near the product's outer edge: inside the box round everything that isn't
 * background, within `band` (a share of that box) of its sides. `size` is the photo's width
 * in pixels (the sample is square).
 */
function edgePixels(pixels: ArrayLike<number>, size: number, band = 0.1): number[] {
  let x0 = size, y0 = size, x1 = -1, y1 = -1;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (isBackground(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!, pixels[i + 3]!)) continue;
    const x = (i / 4) % size, y = Math.floor(i / 4 / size);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const bx = Math.max(1, (x1 - x0) * band), by = Math.max(1, (y1 - y0) * band);
  const out: number[] = [];
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const x = (i / 4) % size, y = Math.floor(i / 4 / size);
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    if (x - x0 < bx || x1 - x < bx || y - y0 < by || y1 - y < by) out.push(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!, pixels[i + 3]!);
  }
  return out;
}

/**
 * The product's palette from its photo's pixels (a square sample, `size` pixels wide), or null
 * when the photo is all background.
 */
export function paletteFromPixels(pixels: ArrayLike<number>, size = Math.round(Math.sqrt(pixels.length / 4)), background: readonly string[] = []): Omit<Palette, 'patterned'> | null {
  return withBackground(background, () => paletteOf(pixels, size));
}

function paletteOf(pixels: ArrayLike<number>, size: number): Omit<Palette, 'patterned'> | null {
  const all = groups(pixels).filter((g) => g.share >= 0.01);
  if (!all.length) return null;
  const main = all[0]!.colour;
  // The accent is the biggest colour that is clearly different from the main one.
  const far = (c: Rgb) => Math.hypot(c[0] - main[0], c[1] - main[1], c[2] - main[2]) > 40;
  const common = all.slice(0, 6).map((g) => g.colour);
  const trim = common.reduce((a, c) => (brightness(c) < brightness(a) ? c : a));
  const light = common.reduce((a, c) => (brightness(c) > brightness(a) ? c : a));
  // The accent is the biggest colour clearly different from the main one, but not the dark trim
  // (legs make a gloomy cushion); with none, a lighter shade of the main colour.
  const accent = all.find((g) => far(g.colour) && brightness(g.colour) > brightness(trim) + 25)?.colour
    ?? (main.map((v) => v + (255 - v) * 0.35) as Rgb);
  const edge = groups(edgePixels(pixels, size))[0]?.colour ?? main;
  return { main: hex(main), accent: hex(accent), trim: hex(trim), light: hex(light), edge: hex(edge) };
}

/**
 * VIEW-05.6: is this patch (the middle of the photo) patterned? True when two clearly
 * different colours each cover a good part of it, as stripes, prints and weaves do.
 */
export function isPatterned(pixels: ArrayLike<number>, background: readonly string[] = []): boolean {
  const all = withBackground(background, () => groups(pixels));
  if (all.length < 2) return false;
  const first = all[0]!;
  const second = all.find((g) => Math.hypot(g.colour[0] - first.colour[0], g.colour[1] - first.colour[1], g.colour[2] - first.colour[2]) > 60);
  return !!second && second.share >= 0.08 && first.share <= 0.9;
}

/**
 * VIEW-05.4: PLOP's retro colour grade. A gentle lift in colour and brightness that keeps the
 * colour itself (the hue) exactly, so a green sofa stays the same green, just a touch sunnier.
 */
export function retroGrade(colour: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(colour);
  if (!m) return colour;
  const n = parseInt(m[1]!, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) as Rgb;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  const s2 = Math.min(1, s * 1.15);
  const l2 = Math.min(0.92, l + (1 - l) * 0.06);
  const q = l2 < 0.5 ? l2 * (1 + s2) : l2 + s2 - l2 * s2;
  const p = 2 * l2 - q;
  const tone = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    return u < 1 / 6 ? p + (q - p) * 6 * u : u < 1 / 2 ? q : u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p;
  };
  return hex([tone(h + 1 / 3) * 255, tone(h) * 255, tone(h - 1 / 3) * 255]);
}
