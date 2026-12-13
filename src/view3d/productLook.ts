import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import { shapeFor } from '../core/product/cartoon';
import { backgroundOf, isPatterned, paletteFromPixels } from '../core/product/palette';
import type { ShownProduct } from '../core/room/products';
import { asPattern, type ProductLook } from './cartoonProduct';

// VIEW-05.5 / 05.6: reads a product's photo once and works out its cartoon colours, whether its
// middle is patterned, and (for rugs) the photo itself. Plain pixel maths on a small canvas.

const SAMPLE = 96;
/** The middle of the photo, as a share of its width and height, used for the pattern. */
const MIDDLE = 0.4;
/** Share of the photo's width and height left out on each side when reading its colours. */
const CENTRE_MARGIN = 0.15;

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function pixelsOf(img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number, size: number): { canvas: HTMLCanvasElement; data: Uint8ClampedArray } {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
  return { canvas, data: ctx.getImageData(0, 0, size, size).data };
}

const texture = (canvas: HTMLCanvasElement): Texture => {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  return t;
};

/** The look of a product from its pictures, or null when it has no usable photo. */
export async function lookOf(p: Pick<ShownProduct, 'pictures' | 'shape' | 'category' | 'widthMm' | 'heightMm' | 'name' | 'notes'>): Promise<ProductLook | null> {
  const rug = shapeFor(p) === 'rug';
  const url = (rug ? p.pictures.top ?? p.pictures.front : p.pictures.front ?? p.pictures.side ?? p.pictures.top);
  if (!url) return null;
  try {
    const img = await load(url);
    const w = img.naturalWidth, h = img.naturalHeight;
    // Photos taken at home have a room behind the product, so the colours come from the middle
    // of the photo, where the product is (background removal comes later, PROD-02.2).
    const whole = pixelsOf(img, 0, 0, w, h, SAMPLE);
    const centre = rug ? whole : pixelsOf(img, w * CENTRE_MARGIN, h * CENTRE_MARGIN, w * (1 - 2 * CENTRE_MARGIN), h * (1 - 2 * CENTRE_MARGIN), SAMPLE);
    const background = rug ? [] : backgroundOf(whole.data, SAMPLE);
    const fromCentre = paletteFromPixels(centre.data, SAMPLE, background);
    const fromWhole = paletteFromPixels(whole.data, SAMPLE, background);
    const colours = fromCentre && fromWhole ? { ...fromCentre, edge: fromWhole.edge } : fromCentre ?? fromWhole;
    if (!colours) return null;
    const mw = w * MIDDLE, mh = h * MIDDLE;
    const middle = pixelsOf(img, (w - mw) / 2, (h - mh) / 2, mw, mh, 128);
    const patterned = !rug && isPatterned(middle.data, background);
    let photo: Texture | null = null;
    if (rug) {
      const c = document.createElement('canvas');
      c.width = Math.min(w, 1024); c.height = Math.round((c.width * h) / w);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      photo = texture(c);
    }
    return { palette: { ...colours, patterned }, pattern: patterned ? asPattern(texture(middle.canvas)) : null, photo };
  } catch {
    return null;
  }
}

/** A key that changes when the pictures that decide the look change. */
export const lookKey = (p: Pick<ShownProduct, 'pictures' | 'shape' | 'category' | 'widthMm' | 'heightMm' | 'name' | 'notes'>) => `${shapeFor(p)}|${p.pictures.front ?? ''}|${p.pictures.top ?? ''}|${p.pictures.side ?? ''}`;

const shared = new Map<string, Promise<ProductLook | null>>();
/** lookOf, read once per set of pictures and shared by the 3D view and the details panel. */
export function lookOnce(p: Parameters<typeof lookOf>[0]): Promise<ProductLook | null> {
  const key = lookKey(p);
  let found = shared.get(key);
  if (!found) { found = lookOf(p); shared.set(key, found); }
  return found;
}
