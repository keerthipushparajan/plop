import { splitIntoPieces, type Pieces } from '../core/product/pieces';
import { applyStep, guessKeep, maskOfKeep, tidyGrid, type TidySteps } from '../core/product/tidy';

// PROD-02.9: a photo read on its tidy grid and split into pieces, with plop.'s automatic guess.
// Splitting takes a moment, so it is done once per photo and shared by Tidy the cut-out and the
// cartoon (in Add product and in the room). Kept in memory only, never written to disk (APP-09).

export interface PhotoPieces {
  img: HTMLImageElement;
  w: number;
  h: number;
  px: Uint8ClampedArray;
  pieces: Pieces;
  /** The automatic guess: 1 for each small piece that is kept. */
  guess: Uint8Array;
}

/** Photos kept split at once (a room's products, plus the one being tidied). */
const KEEP_AT_MOST = 40;
const cache = new Map<string, Promise<PhotoPieces>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/** The photo's pixels at exactly w by h. */
export function pixelsAt(img: CanvasImageSource, w: number, h: number): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h).data;
}

/** The photo at `url`, split into pieces (read once and shared). */
export function photoPieces(url: string): Promise<PhotoPieces> {
  let found = cache.get(url);
  if (found) { cache.delete(url); cache.set(url, found); return found; }
  found = loadImage(url).then((img) => {
    const { w, h } = tidyGrid(img.naturalWidth, img.naturalHeight);
    const px = pixelsAt(img, w, h);
    const pieces = splitIntoPieces(px, w, h);
    return { img, w, h, px, pieces, guess: guessKeep(px, pieces) };
  });
  found.catch(() => cache.delete(url));
  cache.set(url, found);
  while (cache.size > KEEP_AT_MOST) cache.delete(cache.keys().next().value!);
  return found;
}

/** PROD-02.9.6: the kept pieces after the steps, replayed on the automatic guess. */
export function keepAfter(base: PhotoPieces, steps: TidySteps): Uint8Array {
  let keep: Uint8Array = base.guess.slice();
  for (const step of steps) keep = applyStep(base.px, base.pieces, keep, step);
  return keep;
}

/** The tidied cut-out of the photo at `url` on its tidy grid, or null when it was never tidied. */
export async function tidiedOf(url: string, steps: TidySteps | undefined): Promise<{ mask: Uint8Array; w: number; h: number } | null> {
  if (!steps?.length) return null;
  const base = await photoPieces(url);
  return { mask: maskOfKeep(base.pieces, keepAfter(base, steps)), w: base.w, h: base.h };
}
