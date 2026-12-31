import { largestSquare, legRows } from '../core/product/corner';
import { isPatterned } from '../core/product/palette';
import type { Outline } from '../core/product/silhouette';

// VIEW-05.19: the colours of an L-shaped sofa that its photos show but the usual palette misses:
// its legs, and a clean patch of its fabric without seams or background.

export interface PhotoOutline { img: HTMLImageElement; outline: Outline }

const PATCH = 128;
/** The patch keeps this far (a share of its size) away from the product's edge. */
const PATCH_MARGIN = 0.12;
const LEG_SAMPLE = 400;

function pixels(img: HTMLImageElement, sx: number, sy: number, sw: number, sh: number, w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return { canvas, data: ctx.getImageData(0, 0, w, h).data };
}

/** The fabric, when it is patterned: the biggest clean square of the product, and how much of its width it covers. */
export function fabricOf<A extends 'widthMm' | 'depthMm'>(photo: PhotoOutline | null, across: A, background: readonly string[]): { canvas: HTMLCanvasElement; across: A; share: number } | null {
  if (!photo) return null;
  const { img, outline: o } = photo, square = largestSquare(o), m = square.size * PATCH_MARGIN, size = square.size - 2 * m;
  if (size < 4) return null;
  const kx = img.naturalWidth / o.w, ky = img.naturalHeight / o.h;
  const { canvas, data } = pixels(img, (square.x + m) * kx, (square.y + m) * ky, size * kx, size * ky, PATCH, PATCH);
  return isPatterned(data, background) ? { canvas, across, share: size / (o.box.x1 - o.box.x0 + 1) } : null;
}

/** The colour of the legs under the product: the most colourful part of what shows there, past its blurred edges. */
export function legColour(photo: PhotoOutline | null): string | null {
  if (!photo) return null;
  const { img, outline: o } = photo, rows = legRows(o);
  if (rows < 2) return null;
  const s = Math.min(1, LEG_SAMPLE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
  const { data } = pixels(img, 0, 0, img.naturalWidth, img.naturalHeight, w, h);
  const found: { rgb: [number, number, number]; far: number }[] = [];
  // The background right under the sofa, between its legs.
  const corner = [data[0]!, data[1]!, data[2]!];
  const y0 = Math.ceil(((o.box.y1 + 1 - rows * 0.8) * h) / o.h), y1 = Math.floor(((o.box.y1 + 1) * h) / o.h);
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
    if (!o.mask[Math.min(o.h - 1, Math.floor((y * o.h) / h)) * o.w + Math.min(o.w - 1, Math.floor((x * o.w) / w))]) continue;
    const i = (y * w + x) * 4, rgb: [number, number, number] = [data[i]!, data[i + 1]!, data[i + 2]!];
    found.push({ rgb, far: Math.hypot(rgb[0] - corner[0]!, rgb[1] - corner[1]!, rgb[2] - corner[2]!) });
  }
  // The edge of a thin leg is half background: keep the half that is furthest from it.
  const sure = found.filter((f) => f.far > 50).sort((a, b) => b.far - a.far);
  const kept = sure.slice(0, Math.ceil(sure.length / 2));
  if (kept.length < 6) return null;
  return '#' + [0, 1, 2].map((c) => kept.map((f) => f.rgb[c]!).sort((a, b) => a - b)[Math.floor(kept.length / 2)]!.toString(16).padStart(2, '0')).join('');
}
