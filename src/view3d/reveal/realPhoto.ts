import { shapeFor } from '../../core/product/cartoon';
import { resampleMask } from '../../core/product/tidy';
import { fillAround, mirrorGlass, shrink } from '../../core/reveal/realPhoto';
import type { RevealTexture } from '../../core/reveal/scene';
import type { ShownProduct } from '../../core/room/products';
import type { ProductLook } from '../cartoonProduct';
import { loadImage } from '../photoPieces';

/** REND-04.3: a product's real photo, ready to wrap round its shape. */
export interface RealPhoto { texture: RevealTexture; mirror: boolean }

const LONGEST = 1024;
/** Mirror glass is found on a small copy of the photo. */
const GLASS_GRID = 200;

export async function realPhotoOf(p: ShownProduct, look: ProductLook | null): Promise<RealPhoto | null> {
  const url = p.pictures.front, shape = look?.shape;
  if (!url || !shape) return null;
  try {
    const img = await loadImage(url);
    const read = (longest: number) => {
      const s = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(4, Math.round(img.naturalWidth * s)); c.height = Math.max(4, Math.round(img.naturalHeight * s));
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return ctx.getImageData(0, 0, c.width, c.height);
    };
    const d = read(LONGEST), { front } = shape;
    const mask = resampleMask(front.mask, front.w, front.h, d.width, d.height);
    fillAround(d.data, shrink(mask, d.width, d.height, Math.ceil(d.width / 140)), d.width, d.height);
    const mirror = shapeFor(p) === 'mirror';
    if (mirror) {
      const s = read(GLASS_GRID), glass = resampleMask(mirrorGlass(s.data, resampleMask(front.mask, front.w, front.h, s.width, s.height), s.width, s.height), s.width, s.height, d.width, d.height);
      for (let i = 0; i < glass.length; i++) d.data[i * 4 + 3] = glass[i] ? 0 : 255;
    } else for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
    return { texture: { w: d.width, h: d.height, data: d.data, repeat: false }, mirror };
  } catch {
    return null;
  }
}
