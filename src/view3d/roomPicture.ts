import type { Group } from 'three';
import type { ShownProduct } from '../core/room/products';
import { buildRoom, disposeRoom, type Room3D, type RoomColours } from './buildRoom';
import type { ProductLook } from './cartoonProduct';
import { finishImage, finishImageLoading } from './finishTexture';
import { lookKey, lookOnce } from './productLook';

/** COST-04.3: a picture of the room with another design in it, from the view on screen; a data: URL, kept in memory only. */
export type TakePicture = (room: Room3D, products: readonly ShownProduct[]) => Promise<string>;

/**
 * Wallpaper, tile and fabric photos are read the first time they are asked for: this makes
 * something with them, and if any weren't there yet, waits and makes it again.
 */
export async function withPhotos<T>(make: (image: (url: string) => HTMLImageElement | null) => T, drop: (made: T) => void = () => undefined): Promise<T> {
  const wanted = new Set<string>(), image = (url: string) => { wanted.add(url); return finishImage(url, () => undefined); };
  const made = make(image), waiting = () => [...wanted].some(finishImageLoading);
  if (!waiting()) return made;
  const until = performance.now() + PHOTOS_WAIT_MS;
  while (waiting() && performance.now() < until) await pause(40);
  drop(made);
  return make(image);
}

const PICTURE_WIDTH = 640;
const PHOTOS_WAIT_MS = 5000;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** `draw` draws this group once with the room's own camera and light, and gives the canvas it is on. */
export async function roomPicture(room: Room3D, products: readonly ShownProduct[], colours: () => RoomColours | null, draw: (group: Group) => HTMLCanvasElement): Promise<string> {
  const looks = new Map<string, ProductLook | null>();
  for (const p of products) looks.set(lookKey(p), await lookOnce(p));
  const made = await withPhotos((image) => {
    const c = colours();
    if (!c) throw new Error('no 3d view');
    return buildRoom(room, c, null, { list: products, look: (p) => looks.get(lookKey(p)) ?? null }, image);
  }, disposeRoom);
  try {
    const drawn = draw(made);
    // Copied at once: the browser clears the drawing as soon as this turn ends.
    const copy = document.createElement('canvas');
    copy.width = Math.min(PICTURE_WIDTH, drawn.width);
    copy.height = Math.round((copy.width * drawn.height) / Math.max(1, drawn.width));
    copy.getContext('2d')!.drawImage(drawn, 0, 0, copy.width, copy.height);
    return copy.toDataURL('image/png');
  } finally { disposeRoom(made); }
}
