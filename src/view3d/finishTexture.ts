import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import { GROUT_MM, layPieces } from '../core/room/finish';
import type { Sample } from '../core/product/schema';
import type { LayingDesign, LayingDirection, PaintFinish, TwoTilePattern } from '../core/room/schema';
import { cellOf, isSecond } from '../core/room/twoTile';

// FIN-03.1 / FIN-04.2: the real sample photo laid piece by piece over a whole surface at its true
// size, as one picture the surface wears. Pieces hanging over the edge are cut off by the canvas,
// as a fitter cuts them.

/** A finish ready to draw: its sample, its photo, and how it is laid. */
export interface Finish3D {
  picture: string; sample: Sample; design: LayingDesign; direction: LayingDirection;
  /** FIN-04.3: a second tile as a checkerboard or border (laid straight in the first tile's size). */
  second?: { picture: string; sample: Sample; pattern: TwoTilePattern };
}
/** FIN-05: part of a wall with its own finish (along the wall from its starting corner, up from the floor). */
export interface Area3D { wall: number; fromCornerMm: number; fromFloorMm: number; widthMm: number; heightMm: number; look: Finish3D }
export interface Finishes3D { walls: Record<string, Finish3D>; floor?: Finish3D; ceiling?: Finish3D; areas?: Area3D[] }

/** The longest side of a surface picture, in pixels. */
const MAX_PX = 2048;
/** At most this many pixels per millimetre (small walls don't need more). */
const MAX_PX_PER_MM = 0.6;
/** Gaps between tiles and planks, drawn in these colours. */
const GROUT = '#CFC7BA';
const SEAM = '#3A230A';
/** How shiny each kind looks (tiles are glazed; wood is oiled; paper is flat). */
export const FINISH_LOOK: Record<'tile' | 'wood' | 'wallpaper', PaintFinish> = { tile: 'satin', wood: 'eggshell', wallpaper: 'matte' };

/** Pictures made recently, so moving the camera or selecting things never redraws them. */
const made = new Map<string, Texture>();
const KEEP = 24;

/** One piece of the sample as it is drawn: wallpaper is the roll's width by one pattern. */
export function pieceOf(sample: Sample, image: { width: number; height: number }): { w: number; h: number } {
  if (sample.kind === 'wallpaper') return { w: sample.widthMm, h: sample.repeatMm > 0 ? sample.repeatMm : (sample.widthMm * image.height) / Math.max(1, image.width) };
  // A plank lies with its length across; a tile is its width by its height.
  if (sample.kind === 'wood') return { w: sample.lengthMm, h: sample.widthMm };
  return { w: sample.widthMm, h: sample.lengthMm };
}

/** The surface's picture (shared and kept; never disposed by the room). */
export function finishTexture(image: HTMLImageElement, f: Finish3D, widthMm: number, heightMm: number, secondImage?: HTMLImageElement | null): Texture | null {
  if (!(widthMm > 0 && heightMm > 0) || !image.naturalWidth) return null;
  const kind = f.sample.kind === 'wood' || f.sample.kind === 'wallpaper' ? f.sample.kind : 'tile';
  const two = f.second && secondImage?.naturalWidth ? { ...f.second, image: secondImage } : null;
  const design = two ? 'straight' : f.design;
  const key = JSON.stringify([f.picture.length, f.picture.slice(-64), f.sample, design, f.direction, Math.round(widthMm), Math.round(heightMm), two ? [two.picture.length, two.picture.slice(-64), two.pattern] : null]);
  const ready = made.get(key);
  if (ready) { made.delete(key); made.set(key, ready); return ready; }

  const scale = Math.min(MAX_PX_PER_MM, MAX_PX / Math.max(widthMm, heightMm));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(widthMm * scale));
  canvas.height = Math.max(1, Math.round(heightMm * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = kind === 'wood' ? SEAM : GROUT;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const piece = pieceOf(f.sample, { width: image.naturalWidth, height: image.naturalHeight });
  const gap = GROUT_MM[kind];
  // A photo taken the other way round (a plank photographed standing up) is turned to fit.
  const imageTall = image.naturalHeight > image.naturalWidth * 1.15, pieceTall = piece.h > piece.w * 1.15;
  const turnImage = imageTall !== pieceTall && kind !== 'wallpaper';
  // Joints stay visible even when the picture is small (at least about a pixel wide).
  const gapPx = gap > 0 ? Math.max(gap * scale, 1.2) : 0;
  const cell = cellOf(piece, f.direction);
  layPieces(widthMm, heightMm, piece, design, f.direction).forEach((p, i) => {
    // FIN-04.4: in a two-tile design some pieces are the second tile, drawn in the same place.
    const img = two && isSecond(p, cell, widthMm, heightMm, two.pattern) ? two.image : image;
    ctx.save();
    // Canvas y runs down; surface y runs up (the picture is shown the right way up by three.js).
    ctx.translate(p.x * scale, (heightMm - p.y) * scale);
    ctx.rotate((-p.angleDeg * Math.PI) / 180);
    const w = Math.max(0.5, p.w * scale - gapPx), h = Math.max(0.5, p.h * scale - gapPx);
    const turnThis = img === image ? turnImage : (img.naturalHeight > img.naturalWidth * 1.15) !== pieceTall;
    if (turnThis) { ctx.rotate(Math.PI / 2); ctx.drawImage(img, -h / 2, -w / 2, h, w); } else ctx.drawImage(img, -w / 2, -h / 2, w, h);
    if (kind === 'wood') {
      // Real planks differ a little from one another; a light or dark wash on some shows them apart.
      const shade = ((i * 7919) % 11) / 10 - 0.5;
      ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade * 0.16})` : `rgba(58,35,10,${-shade * 0.2})`;
      if (turnThis) ctx.fillRect(-h / 2, -w / 2, h, w); else ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  made.set(key, texture);
  while (made.size > KEEP) { const oldest = made.keys().next().value as string; made.get(oldest)?.dispose(); made.delete(oldest); }
  return texture;
}

/** Photos read once each (by their address), for finishes. */
const images = new Map<string, HTMLImageElement | 'loading' | 'failed'>();
/** Whether a photo asked for is still being read. */
export const finishImageLoading = (url: string) => images.get(url) === 'loading';
/** The photo if it is ready; otherwise starts reading it and calls `ready` when done. */
export function finishImage(url: string, ready: () => void): HTMLImageElement | null {
  const got = images.get(url);
  if (got instanceof HTMLImageElement) return got;
  if (got) return null;
  images.set(url, 'loading');
  const img = new Image();
  img.onload = () => { images.set(url, img); ready(); };
  img.onerror = () => images.set(url, 'failed');
  img.src = url;
  return null;
}
