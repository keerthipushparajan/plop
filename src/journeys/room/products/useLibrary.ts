import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { shapeFor } from '../../../core/product/cartoon';
import { PHOTO_ANGLES, type CartoonColours, type Product } from '../../../core/product/schema';
import { priceIn, type Rates } from '../../../core/rates';
import { isLight, lightOf } from '../../../core/room/light';
import type { Money } from '../../../core/money';
import type { ShownProduct } from '../../../core/room/products';
import type { Curtain, PlacedProduct, RoomFinishes, SurfaceFinish } from '../../../core/room/schema';
import { saveSoon } from '../../lateSaves';
import type { PreviewProduct } from '../../../view3d/CartoonPreview';
import type { Curtain3D } from '../../../view3d/curtain3D';
import type { Finish3D, Finishes3D } from '../../../view3d/finishTexture';

/** PROD-04.2: products used most recently, first. Kept while plop. is open. */
const recentlyUsed: string[] = [];
export function markUsed(productId: string) {
  const i = recentlyUsed.indexOf(productId);
  if (i !== -1) recentlyUsed.splice(i, 1);
  recentlyUsed.unshift(productId);
}

/** Picking a colour sends many changes while the picker is dragged; save once it settles. */
const SAVE_COLOURS_MS = 400;

/** A product that is no longer in the library at all still shows, as a plain box. */
const UNKNOWN = { name: '?', widthMm: 600, depthMm: 600, heightMm: 600, shape: 'box', category: 'Other' } as const;

// The library as the room screen needs it: every product (deleted ones too, since rooms keep
// them), small previews for lists, and larger pictures for the 3D view.
// Prices come in the project's currency wherever it has a rate for them (APP-05.3); `raw` has the
// product as it is in the library, for editing it and for the price as it was typed.
export function useLibrary(currency: string, rates: Rates) {
  const [saved, setProducts] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [thumbs, setThumbs] = useState<Record<string, string | null>>({});
  const [pictures, setPictures] = useState<Record<string, string | null>>({});
  const requested = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    const list = await window.plop.library.list().catch(() => [] as Product[]);
    setProducts(list);
    setReady(true);
    const fronts = [...new Set(list.map((p) => p.photos.front).filter((f): f is string => !!f))];
    setThumbs(await window.plop.library.thumbs(fronts).catch(() => ({})));
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  const products = useMemo(() => saved.map((p) => {
    const price = p.price ? priceIn(p.price, currency, rates) : null;
    return price && price !== p.price ? { ...p, price } : p;
  }), [saved, currency, rates]);
  const raw = useMemo(() => new Map(saved.map((p) => [p.id, p])), [saved]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  /** Loads the larger pictures of the products placed in the room, once each. */
  const wantPictures = useCallback((placed: readonly Pick<PlacedProduct, 'productId'>[]) => {
    const files = new Set<string>();
    for (const pl of placed) { const p = byId.get(pl.productId); if (p) for (const a of PHOTO_ANGLES) { const f = p.photos[a]; if (f) files.add(f); } }
    const missing = [...files].filter((f) => !requested.current.has(f));
    if (!missing.length) return;
    missing.forEach((f) => requested.current.add(f));
    void Promise.all(missing.map(async (f) => [f, await window.plop.library.picture(f).catch(() => null)] as const))
      .then((got) => setPictures((now) => ({ ...now, ...Object.fromEntries(got) })));
  }, [byId]);

  /** Whether every photo of these products has been read (one that can't be read counts as read). */
  const picturesReady = useCallback((ids: Iterable<string>) => ready && [...ids].every((id) => { const p = byId.get(id); return !p || PHOTO_ANGLES.every((a) => !p.photos[a] || p.photos[a]! in pictures); }), [ready, byId, pictures]);

  const shown = useCallback((placed: readonly PlacedProduct[]): ShownProduct[] => placed.filter((pl) => !pl.hidden).map((pl) => {
    const p = byId.get(pl.productId);
    const look = p ?? UNKNOWN;
    const pics: ShownProduct['pictures'] = {};
    if (p) for (const a of PHOTO_ANGLES) { const f = p.photos[a]; const url = f ? pictures[f] : null; if (url) pics[a] = url; }
    // VIEW-05.13: the shape it is drawn as, from its words or category when left on Box.
    const drawn = shapeFor({ ...look, notes: p?.notes ?? '' });
    return {
      id: pl.id, name: look.name, xMm: pl.xMm, yMm: pl.yMm, fromFloorMm: pl.fromFloorMm, turnDeg: pl.turnDeg, mount: pl.mount,
      widthMm: look.widthMm, depthMm: look.depthMm, heightMm: look.heightMm,
      shape: look.shape, category: look.category, colours: p?.colours ?? {}, notes: p?.notes ?? '', cutouts: p?.cutouts ?? {},
      round: drawn === 'round' || drawn === 'lamp', flat: drawn === 'rug' || look.heightMm <= 30, pictures: pics,
      ...(isLight(look, drawn) ? { light: lightOf(pl, look.heightMm) } : {}),
      ...(pl.flowers ? { flowers: pl.flowers } : {}),
    };
  }), [byId, pictures]);

  /** PROD-04.4: a library product as the room would draw it, for the turning cartoon. */
  const preview = useCallback((p: Product): PreviewProduct => {
    const pics: PreviewProduct['pictures'] = {};
    for (const a of PHOTO_ANGLES) { const f = p.photos[a]; const url = f ? pictures[f] : null; if (url) pics[a] = url; }
    return { name: p.name, notes: p.notes, shape: p.shape, category: p.category, widthMm: p.widthMm, depthMm: p.depthMm, heightMm: p.heightMm, pictures: pics, colours: p.colours, cutouts: p.cutouts };
  }, [pictures]);

  /** FIN-03.1: the room's wallpaper, tiles and wood with their sample photos, once those are read. */
  const finishes3D = useCallback((finishes: RoomFinishes): Finishes3D => {
    const photoOf = (id: string) => { const p = byId.get(id); const file = p?.photos.front; const picture = file ? pictures[file] : null; return p?.sample && picture ? { picture, sample: p.sample } : null; };
    const one = (f: SurfaceFinish | undefined): Finish3D | undefined => {
      const got = f ? photoOf(f.productId) : null;
      if (!f || !got) return undefined;
      // FIN-04.3: the second tile joins in once its photo is read.
      const two = f.second ? photoOf(f.second.productId) : null;
      return { ...got, design: f.design, direction: f.direction, ...(two && f.second ? { second: { ...two, pattern: f.second.pattern } } : {}) };
    };
    const walls: Record<string, Finish3D> = {};
    for (const [k, f] of Object.entries(finishes.walls)) { const x = one(f); if (x) walls[k] = x; }
    const floor = one(finishes.floor), ceiling = one(finishes.ceiling);
    const areas = finishes.areas.flatMap((a) => { const look = one(a.finish); return look ? [{ wall: a.wall, fromCornerMm: a.fromCornerMm, fromFloorMm: a.fromFloorMm, widthMm: a.widthMm, heightMm: a.heightMm, look }] : []; });
    return { walls, ...(floor ? { floor } : {}), ...(ceiling ? { ceiling } : {}), areas };
  }, [byId, pictures]);

  /** FIN-09: the room's curtains with their fabric, rod and rod-end photos, once the fabric's is read. */
  const curtains3D = useCallback((curtains: Record<string, Curtain>): Record<string, Curtain3D> => {
    const photo = (id: string | null) => { const f = id ? byId.get(id)?.photos.front : undefined; return f ? pictures[f] ?? null : null; };
    const fabric = (id: string | null) => { const p = id ? byId.get(id) : undefined; const picture = photo(id); return p?.sample && picture ? { picture, widthMm: p.sample.widthMm } : null; };
    const out: Record<string, Curtain3D> = {};
    for (const [openingId, c] of Object.entries(curtains)) {
      const front = fabric(c.fabricId);
      if (front) out[openingId] = { curtain: c, front, back: c.backFabricId ? fabric(c.backFabricId) : null, rod: photo(c.rodId), ends: photo(c.endsId) };
    }
    return out;
  }, [byId, pictures]);

  /** VIEW-05.12: shows picked colours at once; saves to the library when the picking pauses. */
  const saving = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const setColours = useCallback((id: string, colours: CartoonColours) => {
    setProducts((now) => now.map((p) => (p.id === id ? { ...p, colours } : p)));
    clearTimeout(saving.current.get(id));
    saving.current.set(id, setTimeout(() => { saving.current.delete(id); void window.plop.library.setColours(id, colours).catch(() => undefined); }, SAVE_COLOURS_MS));
  }, []);

  /** COST-01.4: a price typed in the cost sheet is the product's own price, everywhere it is used. */
  const setPrice = useCallback((id: string, price: Money | null) => {
    setProducts((now) => now.map((p) => (p.id === id ? { ...p, price } : p)));
    saveSoon(`price ${id}`, () => window.plop.library.setPrice(id, price).then(() => undefined, () => refresh()));
  }, [refresh]);

  return { ready, setPrice, products, byId, raw, thumbs, refresh, wantPictures, picturesReady, shown, preview, finishes3D, curtains3D, setColours, recent: recentlyUsed };
}
