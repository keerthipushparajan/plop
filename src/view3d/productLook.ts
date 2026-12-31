import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import { shapeFor } from '../core/product/cartoon';
import { backgroundOf, isPatterned, paletteFromPixels } from '../core/product/palette';
import { readCorner, type CornerReading } from '../core/product/corner';
import { flatColours, outlineFromMask, outlineOf, type Holes, type Outline } from '../core/product/silhouette';
import { cutOut, middleOf } from '../core/product/cutout';
import { resampleMask } from '../core/product/tidy';
import { tidiedOf } from './photoPieces';
import type { ShownProduct } from '../core/room/products';
import { fabricOf, legColour, type PhotoOutline } from './cornerLook';
import { asPattern, type ProductLook } from './cartoonProduct';

// VIEW-05.5 / 05.6: reads a product's photo once and works out its cartoon colours, whether its
// middle is patterned, and (for rugs) the photo itself. Plain pixel maths on a small canvas.

const SAMPLE = 96;
/** The middle of the photo, as a share of its width and height, used for the pattern. */
const MIDDLE = 0.4;
/** Share of the photo's width and height left out on each side when reading its colours. */
const CENTRE_MARGIN = 0.15;
/** VIEW-05.16: the outline is read on a grid this many cells along the photo's longer side. */
const OUTLINE_GRID = 88;
/** The cartoon-coloured photo is at most this many pixels along its longer side. */
const TEXTURE_MAX = 512;

/** The photo drawn at a size, as RGBA bytes (and its canvas). */
function scaled(img: HTMLImageElement, longest: number, blurPx = 0): { canvas: HTMLCanvasElement; data: ImageData } {
  const s = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(4, Math.round(img.naturalWidth * s));
  canvas.height = Math.max(4, Math.round(img.naturalHeight * s));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  if (blurPx) ctx.filter = `blur(${blurPx}px)`;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, data: ctx.getImageData(0, 0, canvas.width, canvas.height) };
}

type Tidied = Awaited<ReturnType<typeof tidiedOf>>;

/** VIEW-05.16: the outline of a photo, read on a small grid (PROD-02.9: from its tidied cut-out, when it has one). */
function outlineOfImage(img: HTMLImageElement, tidied: Tidied, holes: Holes) {
  const { data } = scaled(img, OUTLINE_GRID);
  if (tidied) return outlineFromMask(resampleMask(tidied.mask, tidied.w, tidied.h, data.width, data.height), data.width, data.height, holes);
  return outlineOf(data.data, data.width, data.height, holes);
}

/** PROD-02.9: the photo's pixels with everything outside the tidied cut-out made see-through. */
function withMask(px: Uint8ClampedArray, size: number, tidied: NonNullable<Tidied>): Uint8ClampedArray {
  const copy = Uint8ClampedArray.from(px);
  const mask = resampleMask(tidied.mask, tidied.w, tidied.h, size, size);
  for (let k = 0; k < size * size; k++) if (!mask[k]) copy[k * 4 + 3] = 0;
  return copy;
}

/** VIEW-05.16: the photo in a few flat cartoon colours, as a texture. */
function cartoonTexture(img: HTMLImageElement, outline: Outline): Texture {
  const { canvas, data } = scaled(img, TEXTURE_MAX, 2);
  flatColours(data.data, undefined, resampleMask(outline.mask, outline.w, outline.h, data.width, data.height));
  canvas.getContext('2d')!.putImageData(data, 0, 0);
  return texture(canvas);
}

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

type LookInput = Pick<ShownProduct, 'pictures' | 'shape' | 'category' | 'widthMm' | 'heightMm' | 'name' | 'notes' | 'cutouts'>;

/** The look of a product from its pictures, or null when it has no usable photo. */
export async function lookOf(p: LookInput): Promise<ProductLook | null> {
  const rug = shapeFor(p) === 'rug';
  // PROD-02.6: wall art shows its whole picture in its frame, like a rug shows its top.
  const art = shapeFor(p) === 'art';
  const url = (rug ? p.pictures.top ?? p.pictures.front : p.pictures.front ?? p.pictures.side ?? p.pictures.top);
  if (!url) return null;
  try {
    const img = await load(url);
    const w = img.naturalWidth, h = img.naturalHeight;
    // Photos taken at home have a room behind the product. PROD-02.8: the product is cut out of
    // the photo first, so its colours come from the product alone; the middle of the cut-out
    // gives the main colours and the whole cut-out its edge colour.
    const whole = pixelsOf(img, 0, 0, w, h, SAMPLE);
    // PROD-02.9: a cut-out tidied by hand is used as it is.
    const tidiedFront = rug || art || url !== p.pictures.front ? null : await tidiedOf(url, p.cutouts?.front);
    const product = rug ? whole.data : tidiedFront ? withMask(whole.data, SAMPLE, tidiedFront) : cutOut(whole.data, SAMPLE, SAMPLE);
    const centre = rug ? { data: product, size: SAMPLE } : middleOf(product, SAMPLE, CENTRE_MARGIN);
    const background = rug ? [] : backgroundOf(whole.data, SAMPLE);
    const fromCentre = paletteFromPixels(centre.data, centre.size, background);
    const fromWhole = paletteFromPixels(product, SAMPLE, background);
    const colours = fromCentre && fromWhole ? { ...fromCentre, edge: fromWhole.edge } : fromCentre ?? fromWhole;
    if (!colours) return null;
    const mw = w * MIDDLE, mh = h * MIDDLE;
    const middle = pixelsOf(img, (w - mw) / 2, (h - mh) / 2, mw, mh, 128);
    const patterned = !rug && isPatterned(middle.data, background);
    let photo: Texture | null = null;
    if (rug || art) {
      const c = document.createElement('canvas');
      c.width = Math.min(w, 1024); c.height = Math.round((c.width * h) / w);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      photo = texture(c);
    }
    // VIEW-05.19: an L-shaped sofa is built from its measurements; its photos give its proportions,
    // the colour of its legs and a clean patch of its fabric.
    if (shapeFor(p) === 'lsofa') {
      const seen = await cornerPhotos(p);
      const legs = legColour(seen.side) ?? legColour(seen.front);
      const patch = fabricOf(seen.side, 'depthMm', background) ?? fabricOf(seen.front, 'widthMm', background);
      return {
        palette: { ...colours, patterned: !!patch, ...(legs ? { trim: legs } : {}) }, photo: null, shape: null,
        pattern: patch ? asPattern(texture(patch.canvas)) : null,
        corner: { reading: readCorner(seen.front?.outline ?? null, seen.side?.outline ?? null), fabric: patch },
      };
    }
    // VIEW-05.16: the shape from the front photo's outline (and the side photo's, when there is one).
    let shape: ProductLook['shape'] = null;
    if (!rug && !art && p.pictures.front) {
      // VIEW-05.17: a mirror's frame holds its glass, so its outline has no holes.
      const holes: Holes = shapeFor(p) === 'mirror' ? 'all' : 'small';
      const front = outlineOfImage(img, tidiedFront, holes);
      if (front) {
        const sideImg = p.pictures.side ? await load(p.pictures.side).catch(() => null) : null;
        const tidiedSide = sideImg && p.pictures.side ? await tidiedOf(p.pictures.side, p.cutouts?.side).catch(() => null) : null;
        shape = { front, side: sideImg ? outlineOfImage(sideImg, tidiedSide, holes) : null, texture: cartoonTexture(img, front) };
      }
    }
    return { palette: { ...colours, patterned }, pattern: patterned ? asPattern(texture(middle.canvas)) : null, photo, shape };
  } catch {
    return null;
  }
}

/** VIEW-05.19: the outlines of the front and side photos, each with its photo. */
async function cornerPhotos(p: Pick<LookInput, 'pictures' | 'cutouts'>): Promise<Record<'front' | 'side', PhotoOutline | null>> {
  const one = async (angle: 'front' | 'side'): Promise<PhotoOutline | null> => {
    const url = p.pictures[angle];
    if (!url) return null;
    try {
      const img = await load(url);
      const outline = outlineOfImage(img, await tidiedOf(url, p.cutouts?.[angle]), 'small');
      return outline && { img, outline };
    } catch { return null; }
  };
  return { front: await one('front'), side: await one('side') };
}

/** VIEW-05.19b: what the photos say about an L-shaped sofa (for filling in its measurements, and for telling that it is one). */
export async function cornerReadingOf(p: Pick<LookInput, 'pictures' | 'cutouts'>): Promise<CornerReading> {
  const { front, side } = await cornerPhotos(p);
  return readCorner(front?.outline ?? null, side?.outline ?? null);
}

/** A key that changes when the pictures that decide the look change. */
export const lookKey = (p: LookInput) => `${shapeFor(p)}|${p.pictures.front ?? ''}|${p.pictures.top ?? ''}|${p.pictures.side ?? ''}|${JSON.stringify(p.cutouts ?? {})}`;

const shared = new Map<string, Promise<ProductLook | null>>();
/** lookOf, read once per set of pictures and shared by the 3D view and the details panel. */
export function lookOnce(p: Parameters<typeof lookOf>[0]): Promise<ProductLook | null> {
  const key = lookKey(p);
  let found = shared.get(key);
  if (!found) { found = lookOf(p); shared.set(key, found); }
  return found;
}
