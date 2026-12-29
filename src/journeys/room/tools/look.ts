import type { CSSProperties } from 'react';
import type { Product } from '../../../core/product/schema';
import type { OnSurface } from '../../../core/room/onSurface';
import type { SurfaceFinish } from '../../../core/room/schema';

export interface SampleLooks { byId: ReadonlyMap<string, Product>; thumbs: Record<string, string | null> }

/** The colour a surface shows with no paint, from the design tokens. */
const ownColour = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim().toUpperCase() || '#FFFFFF';
export const bareColour = (kind: 'wall' | 'walls' | 'floor' | 'ceiling') => ownColour(kind === 'floor' ? '--room-floor' : kind === 'ceiling' ? '--room-ceiling' : '--room-wall');

/** A wallpaper's, tile's or fabric's own picture, for a small swatch. */
export function sampleSwatch(productId: string, { byId, thumbs }: SampleLooks): CSSProperties {
  const photo = byId.get(productId)?.photos.front;
  const thumb = photo ? thumbs[photo] : null;
  return thumb ? { backgroundImage: `url("${thumb}")` } : { background: 'var(--oat)' };
}
const finishSwatch = (f: SurfaceFinish, looks: SampleLooks) => sampleSwatch(f.productId, looks);

/** VIEW-04.1 / FIN-10.2: what a surface looks like, as a small swatch: its finish, its paint, or bare. */
export const surfaceSwatch = (on: OnSurface, kind: 'wall' | 'walls' | 'floor' | 'ceiling', looks: SampleLooks): CSSProperties =>
  (on.cover ? finishSwatch(on.cover, looks) : { background: on.paint?.hex ?? bareColour(kind) });
